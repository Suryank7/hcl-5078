package com.hcl.api_management_service.service;

import com.hcl.api_management_service.exception.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Upstream target policy for route targets.
 * AUDIT mode logs violations without blocking saves. ENFORCE mode rejects them.
 */
@Component
public class UpstreamPolicy {

    private static final Logger LOGGER = LoggerFactory.getLogger(UpstreamPolicy.class);

    private static final Set<String> BLOCKED_HOSTNAMES = Set.of(
            "metadata.google.internal", "metadata");

    private static final List<String> BLOCKED_IP_LITERALS = List.of(
            "169.254.169.254", "169.254.170.2", "100.100.100.200", "fd00:ec2::254");

    private static final Pattern IPV4_LITERAL = Pattern.compile(
            "^\\d{1,3}(\\.\\d{1,3}){3}$");
    private static final Pattern IPV6_LITERAL = Pattern.compile(
            "^[0-9a-fA-F:.]+$");

    private final boolean enforce;
    private final List<String> allowedHostPatterns;
    private final List<InetAddress> allowedAddresses;
    private final List<Cidr> allowedCidrs;
    private final Set<Integer> allowedPorts;
    private final List<InetAddress> blockedAddresses;

    public UpstreamPolicy(
            @Value("${gateway.upstream.policy-mode:AUDIT}") String policyMode,
            @Value("${gateway.upstream.allowed-hosts:}") String allowedHosts,
            @Value("${gateway.upstream.allowed-ports:}") String allowedPorts) {
        this.enforce = "ENFORCE".equalsIgnoreCase(policyMode == null ? "" : policyMode.trim());

        List<String> patterns = new ArrayList<String>();
        List<InetAddress> addresses = new ArrayList<InetAddress>();
        List<Cidr> cidrs = new ArrayList<Cidr>();

        if (allowedHosts != null) {
            for (String raw : allowedHosts.split(",")) {
                String entry = raw.trim().toLowerCase(Locale.ENGLISH);
                if (entry.isEmpty()) {
                    continue;
                }
                if (entry.contains("/")) {
                    Cidr cidr = parseCidr(entry);
                    if (cidr == null) {
                        LOGGER.warn("Ignoring invalid upstream allowlist CIDR entry: {}", entry);
                    } else {
                        cidrs.add(cidr);
                    }
                } else if (isIpLiteral(stripBrackets(entry))) {
                    try {
                        addresses.add(InetAddress.getByName(stripBrackets(entry)));
                    } catch (UnknownHostException exception) {
                        LOGGER.warn("Ignoring invalid upstream allowlist IP entry: {}", entry);
                    }
                } else {
                    patterns.add(entry);
                }
            }
        }

        this.allowedHostPatterns = patterns;
        this.allowedAddresses = addresses;
        this.allowedCidrs = cidrs;

        Set<Integer> ports = new LinkedHashSet<Integer>();
        if (allowedPorts != null) {
            for (String raw : allowedPorts.split(",")) {
                String entry = raw.trim();
                if (entry.isEmpty()) {
                    continue;
                }
                try {
                    ports.add(Integer.parseInt(entry));
                } catch (NumberFormatException exception) {
                    LOGGER.warn("Ignoring invalid upstream allowlist port entry: {}", entry);
                }
            }
        }
        this.allowedPorts = ports;

        if (this.enforce && !allowlistConfigured()) {
            throw new IllegalStateException(
                    "ENFORCE upstream policy requires a non-empty upstream allowlist "
                            + "(GATEKEEPER_UPSTREAM_ALLOWED_HOSTS)");
        }

        List<InetAddress> blocked = new ArrayList<InetAddress>();
        for (String literal : BLOCKED_IP_LITERALS) {
            try {
                blocked.add(InetAddress.getByName(literal));
            } catch (UnknownHostException exception) {
                LOGGER.warn("Could not parse blocked address {}", literal);
            }
        }
        this.blockedAddresses = blocked;
    }

    public void validateTarget(String targetBaseUrl) {
        URI uri;
        try {
            uri = URI.create(targetBaseUrl);
        } catch (IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "targetBaseUrl must be a valid HTTP or HTTPS URL");
        }

        if (uri.getUserInfo() != null && !uri.getUserInfo().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "targetBaseUrl must not include credentials");
        }

        if (uri.getHost() == null || uri.getHost().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "targetBaseUrl must include a host");
        }

        List<String> violations = evaluate(uri);
        if (violations.isEmpty()) {
            return;
        }

        if (isEnforce()) {
            throw new ApiException(HttpStatus.BAD_REQUEST,
                    "targetBaseUrl is not allowed by upstream policy: "
                            + String.join("; ", violations));
        }

        LOGGER.warn("upstream_policy_audit target={} violations=\"{}\" mode=AUDIT action=would_block",
                uri, String.join("; ", violations));
    }

    public List<String> evaluate(URI uri) {
        Set<String> violations = new LinkedHashSet<String>();

        String rawHost = uri.getHost();
        if (rawHost == null || rawHost.isBlank()) {
            violations.add("target URL has no host");
            return new ArrayList<String>(violations);
        }

        String host = stripBrackets(rawHost).toLowerCase(Locale.ENGLISH);
        int port = effectivePort(uri);

        if (BLOCKED_HOSTNAMES.contains(host)) {
            violations.add("metadata hostname " + host);
        }

        if (!allowedPorts.isEmpty() && !allowedPorts.contains(port)) {
            violations.add("port " + port + " is not in allowed ports");
        }

        List<InetAddress> addresses = resolve(host);
        for (InetAddress address : addresses) {
            if (isBlockedAddress(address)) {
                violations.add("blocked address " + address.getHostAddress());
            }
        }

        if (allowlistConfigured() && !matchesAllowlist(host, addresses)) {
            violations.add("host " + host + " is not in the upstream allowlist");
        }

        return new ArrayList<String>(violations);
    }

    public boolean isEnforce() {
        return enforce;
    }

    public boolean allowlistConfigured() {
        return !allowedHostPatterns.isEmpty() || !allowedAddresses.isEmpty() || !allowedCidrs.isEmpty();
    }

    private List<InetAddress> resolve(String host) {
        try {
            return Arrays.asList(InetAddress.getAllByName(host));
        } catch (UnknownHostException exception) {
            return List.of();
        }
    }

    private boolean matchesAllowlist(String host, List<InetAddress> addresses) {
        for (String pattern : allowedHostPatterns) {
            if (pattern.startsWith("*.")) {
                if (host.endsWith(pattern.substring(1))) {
                    return true;
                }
            } else if (pattern.equals(host)) {
                return true;
            }
        }

        for (InetAddress address : addresses) {
            for (InetAddress allowed : allowedAddresses) {
                if (Arrays.equals(allowed.getAddress(), address.getAddress())) {
                    return true;
                }
            }
            for (Cidr cidr : allowedCidrs) {
                if (cidr.contains(address)) {
                    return true;
                }
            }
        }

        return false;
    }

    private boolean isBlockedAddress(InetAddress address) {
        if (address.isLoopbackAddress()
                || address.isLinkLocalAddress()
                || address.isAnyLocalAddress()
                || address.isMulticastAddress()) {
            return true;
        }

        byte[] bytes = address.getAddress();

        if (bytes.length == 4) {
            int first = bytes[0] & 0xFF;
            if (first == 0 || first == 255) {
                return true;
            }
        } else if (bytes.length == 16) {
            boolean mapped = true;
            for (int i = 0; i < 10; i++) {
                if (bytes[i] != 0) {
                    mapped = false;
                    break;
                }
            }
            if (mapped && (bytes[10] & 0xFF) == 0xFF && (bytes[11] & 0xFF) == 0xFF) {
                int mappedFirst = bytes[12] & 0xFF;
                return mappedFirst == 0 || mappedFirst == 127 || mappedFirst == 255;
            }
        }

        for (InetAddress blocked : blockedAddresses) {
            if (Arrays.equals(blocked.getAddress(), bytes)) {
                return true;
            }
        }
        return false;
    }

    private int effectivePort(URI uri) {
        if (uri.getPort() != -1) {
            return uri.getPort();
        }
        return "https".equalsIgnoreCase(uri.getScheme()) ? 443 : 80;
    }

    private String stripBrackets(String host) {
        if (host.startsWith("[") && host.endsWith("]")) {
            return host.substring(1, host.length() - 1);
        }
        return host;
    }

    private boolean isIpLiteral(String host) {
        if (IPV4_LITERAL.matcher(host).matches()) {
            return true;
        }
        return host.contains(":") && IPV6_LITERAL.matcher(host).matches();
    }

    private Cidr parseCidr(String entry) {
        String[] parts = entry.split("/", 2);
        if (parts.length != 2) {
            return null;
        }
        String network = stripBrackets(parts[0]);
        if (!isIpLiteral(network)) {
            return null;
        }
        try {
            int prefix = Integer.parseInt(parts[1]);
            InetAddress address = InetAddress.getByName(network);
            int maxBits = address.getAddress().length * 8;
            if (prefix < 0 || prefix > maxBits) {
                return null;
            }
            return new Cidr(address.getAddress(), prefix);
        } catch (Exception exception) {
            return null;
        }
    }

    private static final class Cidr {
        private final byte[] network;
        private final int prefix;

        private Cidr(byte[] network, int prefix) {
            this.network = network;
            this.prefix = prefix;
        }

        private boolean contains(InetAddress address) {
            byte[] candidate = address.getAddress();
            if (candidate.length != network.length) {
                return false;
            }
            int fullBytes = prefix / 8;
            int remainingBits = prefix % 8;
            for (int i = 0; i < fullBytes; i++) {
                if (candidate[i] != network[i]) {
                    return false;
                }
            }
            if (remainingBits == 0) {
                return true;
            }
            int mask = 0xFF << (8 - remainingBits);
            return (candidate[fullBytes] & mask) == (network[fullBytes] & mask);
        }
    }
}

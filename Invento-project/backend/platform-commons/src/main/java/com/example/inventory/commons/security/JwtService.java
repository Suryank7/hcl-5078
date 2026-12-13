package com.example.inventory.commons.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.Date;
import java.util.List;
import java.util.Set;

/**
 * Issues and validates HS256 access tokens. Every service validates the token itself,
 * so the gateway is not a single point of trust.
 */
@Service
public class JwtService {

    private final JwtProperties properties;
    private final SecretKey key;

    public JwtService(JwtProperties properties) {
        this.properties = properties;
        this.key = Keys.hmacShaKeyFor(properties.getSecret().getBytes(StandardCharsets.UTF_8));
    }

    public String issueAccessToken(String userId, String username, Collection<String> roles,
                                   Collection<String> authorities) {
        return issueAccessToken(userId, username, roles, authorities, properties.getAccessTokenTtl());
    }

    public String issueAccessToken(String userId, String username, Collection<String> roles,
                                   Collection<String> authorities, Duration ttl) {
        Instant now = Instant.now();
        return Jwts.builder()
                .issuer(properties.getIssuer())
                .subject(userId)
                .claim(AuthenticatedUser.CLAIM_USER_ID, userId)
                .claim(AuthenticatedUser.CLAIM_USERNAME, username)
                .claim(AuthenticatedUser.CLAIM_ROLES, List.copyOf(roles))
                .claim(AuthenticatedUser.CLAIM_AUTHORITIES, List.copyOf(authorities))
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(ttl)))
                .signWith(key)
                .compact();
    }

    public Claims parse(String token) throws JwtException {
        return Jwts.parser()
                .verifyWith(key)
                .requireIssuer(properties.getIssuer())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    public AuthenticatedUser toUser(Claims claims) {
        return new AuthenticatedUser(
                claims.get(AuthenticatedUser.CLAIM_USER_ID, String.class),
                claims.get(AuthenticatedUser.CLAIM_USERNAME, String.class),
                toStringSet(claims.get(AuthenticatedUser.CLAIM_ROLES)),
                toStringSet(claims.get(AuthenticatedUser.CLAIM_AUTHORITIES)));
    }

    @SuppressWarnings("unchecked")
    private Set<String> toStringSet(Object raw) {
        if (raw instanceof Collection<?> collection) {
            return collection.stream().map(String::valueOf).collect(java.util.stream.Collectors.toUnmodifiableSet());
        }
        return Set.of();
    }
}

package com.hcl.api_management_service.service;

import com.hcl.api_management_service.entity.ManagementUser;
import com.hcl.api_management_service.entity.OrganizationStatus;
import com.hcl.api_management_service.repository.ManagementUserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.time.Instant;

@Component
public class SsoSuccessHandler implements AuthenticationSuccessHandler {

    private final ManagementUserRepository userRepository;
    private final JwtEncoder jwtEncoder;
    private final long expirationSeconds;
    private final String frontendUrl;

    public SsoSuccessHandler(ManagementUserRepository userRepository,
                             JwtEncoder jwtEncoder,
                             @Value("${security.jwt.expiration-seconds}") long expirationSeconds,
                             @Value("${gatekeeper.frontend.url:http://127.0.0.1:8088}") String frontendUrl) {
        this.userRepository = userRepository;
        this.jwtEncoder = jwtEncoder;
        this.expirationSeconds = expirationSeconds;
        this.frontendUrl = frontendUrl;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
                                       Authentication authentication) throws IOException {
        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();
        String username = oauthUser.getAttribute("email");
        if (username == null || username.isBlank()) {
            username = oauthUser.getAttribute("sub");
        }
        if (username == null || username.isBlank()) {
            response.sendRedirect(frontendUrl + "/sign-in?error=sso_missing_identity");
            return;
        }

        ManagementUser user = userRepository.findByUsername(username).orElse(null);
        if (user == null || !user.isEnabled()) {
            response.sendRedirect(frontendUrl + "/sign-in?error=sso_user_not_provisioned");
            return;
        }
        if (user.getOrganization() != null
                && user.getOrganization().getStatus() != OrganizationStatus.ACTIVE) {
            response.sendRedirect(frontendUrl + "/sign-in?error=sso_organization_inactive");
            return;
        }

        Instant issuedAt = Instant.now();
        String role = user.getRole().getName();
        Long organizationId = user.getOrganization() == null ? null : user.getOrganization().getId();

        JwtClaimsSet.Builder claims = JwtClaimsSet.builder()
                .issuer("gatekeeper-api-management")
                .issuedAt(issuedAt)
                .expiresAt(issuedAt.plusSeconds(expirationSeconds))
                .subject(user.getUsername())
                .claim("role", role);
        if (organizationId != null) {
            claims.claim("organizationId", organizationId);
        }

        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(
                JwtEncoderParameters.from(header, claims.build())).getTokenValue();

        response.sendRedirect(frontendUrl + "/sso/callback?token=" + token);
    }
}

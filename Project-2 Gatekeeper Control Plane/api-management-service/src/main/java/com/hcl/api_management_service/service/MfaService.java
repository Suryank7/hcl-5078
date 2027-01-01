package com.hcl.api_management_service.service;

import com.hcl.api_management_service.dto.responseDto.MfaEnrollmentResponse;
import com.hcl.api_management_service.entity.ManagementUser;
import com.hcl.api_management_service.exception.ApiException;
import com.hcl.api_management_service.repository.ManagementUserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

@Service
public class MfaService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final String ISSUER = "Gatekeeper";

    private final ManagementUserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final MfaSecretEncryptor encryptor;

    public MfaService(ManagementUserRepository userRepository, PasswordEncoder passwordEncoder,
                      MfaSecretEncryptor encryptor) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.encryptor = encryptor;
    }

    @Transactional
    public MfaEnrollmentResponse enroll() {
        ManagementUser user = getCurrentUser();
        String secret = generateSecret();
        user.setMfaSecret(encryptor.encrypt(secret));
        user.setMfaEnabled(false);
        userRepository.save(user);
        return new MfaEnrollmentResponse(secret, provisioningUri(user.getUsername(), secret));
    }

    @Transactional
    public void verifyEnrollment(String code) {
        ManagementUser user = getCurrentUser();
        if (user.getMfaSecret() == null || user.getMfaSecret().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MFA enrollment has not been started");
        }
        String secret = encryptor.decrypt(user.getMfaSecret());
        if (!verifyCode(secret, code)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid MFA code");
        }
        user.setMfaEnabled(true);
        userRepository.save(user);
    }

    @Transactional
    public void disable(String password, String code) {
        ManagementUser user = getCurrentUser();
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid username or password");
        }
        if (!user.isMfaEnabled() || user.getMfaSecret() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MFA is not enabled");
        }
        String secret = encryptor.decrypt(user.getMfaSecret());
        if (!verifyCode(secret, code)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid MFA code");
        }
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        userRepository.save(user);
    }

    public boolean verifyCodeForUser(ManagementUser user, String code) {
        if (!user.isMfaEnabled() || user.getMfaSecret() == null) {
            return true;
        }
        String secret = encryptor.decrypt(user.getMfaSecret());
        return verifyCode(secret, code);
    }

    public static boolean verifyCode(String secret, String code) {
        if (secret == null || secret.isBlank() || code == null || !code.matches("\\d{6}")) {
            return false;
        }
        long time = Instant.now().getEpochSecond() / 30;
        for (long t = time - 1; t <= time + 1; t++) {
            if (generateTotp(secret, t).equals(code)) {
                return true;
            }
        }
        return false;
    }

    public static String generateSecret() {
        byte[] bytes = new byte[20];
        RANDOM.nextBytes(bytes);
        return base32Encode(bytes);
    }

    private static String provisioningUri(String username, String secret) {
        return "otpauth://totp/" + ISSUER + ":" + username
                + "?secret=" + secret + "&issuer=" + ISSUER + "&algorithm=SHA1&digits=6&period=30";
    }

    private static String generateTotp(String secret, long time) {
        try {
            byte[] key = base32Decode(secret);
            byte[] data = ByteBuffer.allocate(8).putLong(time).array();
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(data);
            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                    | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8)
                    | (hash[offset + 3] & 0xFF);
            int otp = binary % 1_000_000;
            return String.format("%06d", otp);
        } catch (Exception exception) {
            throw new IllegalStateException("TOTP generation failed", exception);
        }
    }

    private ManagementUser getCurrentUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!(authentication instanceof JwtAuthenticationToken)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "User identity is missing");
        }
        String username = authentication.getName();
        return userRepository.findByUsername(username)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));
    }

    private static final String BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    private static String base32Encode(byte[] data) {
        StringBuilder result = new StringBuilder();
        int buffer = 0;
        int bitsLeft = 0;
        for (byte b : data) {
            buffer = (buffer << 8) | (b & 0xFF);
            bitsLeft += 8;
            while (bitsLeft >= 5) {
                result.append(BASE32_ALPHABET.charAt((buffer >> (bitsLeft - 5)) & 0x1F));
                bitsLeft -= 5;
            }
        }
        if (bitsLeft > 0) {
            result.append(BASE32_ALPHABET.charAt((buffer << (5 - bitsLeft)) & 0x1F));
        }
        return result.toString();
    }

    private static byte[] base32Decode(String secret) {
        String cleaned = secret.replace("=", "").toUpperCase();
        int buffer = 0;
        int bitsLeft = 0;
        java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream();
        for (char c : cleaned.toCharArray()) {
            int value = BASE32_ALPHABET.indexOf(c);
            if (value < 0) {
                continue;
            }
            buffer = (buffer << 5) | value;
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                output.write((buffer >> (bitsLeft - 8)) & 0xFF);
                bitsLeft -= 8;
            }
        }
        return output.toByteArray();
    }
}

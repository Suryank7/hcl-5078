package com.hcl.api_management_service.service;

import org.junit.jupiter.api.Test;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.time.Instant;
import java.util.Base64;

import static org.assertj.core.api.Assertions.assertThat;

class MfaServiceTest {

    private static final String SECRET = "JBSWY3DPEHPK3PXP";

    @Test
    void rejectsInvalidCode() {
        assertThat(MfaService.verifyCode(SECRET, "000000")).isFalse();
        assertThat(MfaService.verifyCode(SECRET, null)).isFalse();
        assertThat(MfaService.verifyCode(null, "123456")).isFalse();
        assertThat(MfaService.verifyCode(SECRET, "12345")).isFalse();
    }

    @Test
    void acceptsCurrentCode() throws Exception {
        String code = generateTotp(SECRET, 0);
        assertThat(MfaService.verifyCode(SECRET, code)).isTrue();
    }

    @Test
    void acceptsAdjacentWindow() throws Exception {
        String code = generateTotp(SECRET, -1);
        assertThat(MfaService.verifyCode(SECRET, code)).isTrue();
    }

    private static String generateTotp(String secret, int offsetSeconds) throws Exception {
        byte[] key = base32Decode(secret);
        long time = (Instant.now().getEpochSecond() + offsetSeconds) / 30;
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
    }

    private static byte[] base32Decode(String secret) {
        String cleaned = secret.replace("=", "").toUpperCase();
        int buffer = 0;
        int bitsLeft = 0;
        java.io.ByteArrayOutputStream output = new java.io.ByteArrayOutputStream();
        for (char c : cleaned.toCharArray()) {
            int value = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c);
            if (value < 0) continue;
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

package com.hcl.api_management_service.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
class MfaSecretEncryptorTest {

    @Autowired
    private MfaSecretEncryptor encryptor;

    @Test
    void roundTripsSecret() {
        String plaintext = "JBSWY3DPEHPK3PXP";
        String ciphertext = encryptor.encrypt(plaintext);
        assertThat(ciphertext).isNotEqualTo(plaintext);
        assertThat(encryptor.decrypt(ciphertext)).isEqualTo(plaintext);
    }

    @Test
    void nullHandling() {
        assertThat(encryptor.encrypt(null)).isNull();
        assertThat(encryptor.decrypt(null)).isNull();
        assertThat(encryptor.decrypt("")).isNull();
    }
}

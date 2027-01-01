package com.hcl.api_management_service.dto.responseDto;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class MfaEnrollmentResponse {
    private String secret;
    private String otpauthUri;
}

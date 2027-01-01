package com.hcl.api_management_service.dto.requestDto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class MfaDisableRequest {
    @NotBlank
    private String password;

    @NotBlank
    @Pattern(regexp = "\\d{6}")
    private String code;
}

package com.hcl.api_management_service.dto.requestDto;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
public class RecordApiKeyUsageRequest {
    @NotBlank
    private String hash;
}

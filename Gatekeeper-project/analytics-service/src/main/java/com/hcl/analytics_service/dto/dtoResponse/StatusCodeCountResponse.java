package com.hcl.analytics_service.dto.dtoResponse;

import lombok.AllArgsConstructor;
import lombok.Getter;

@Getter
@AllArgsConstructor
public class StatusCodeCountResponse {

    private Integer statusCode;
    private Long count;
}

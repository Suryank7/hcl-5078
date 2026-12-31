package com.hcl.smart_gateway_service.dto.responseDto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CachedResponse {
    private int status;
    private Map<String, List<String>> headers;
    private String body;
    private String requestHash;
}

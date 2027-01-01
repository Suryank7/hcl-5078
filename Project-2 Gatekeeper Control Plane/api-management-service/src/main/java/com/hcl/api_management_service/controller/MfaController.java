package com.hcl.api_management_service.controller;

import com.hcl.api_management_service.dto.requestDto.MfaDisableRequest;
import com.hcl.api_management_service.dto.requestDto.MfaVerifyRequest;
import com.hcl.api_management_service.dto.responseDto.MfaEnrollmentResponse;
import com.hcl.api_management_service.service.MfaService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth/mfa")
public class MfaController {

    private final MfaService mfaService;

    public MfaController(MfaService mfaService) {
        this.mfaService = mfaService;
    }

    @PostMapping("/enroll")
    public ResponseEntity<MfaEnrollmentResponse> enroll() {
        return ResponseEntity.ok(mfaService.enroll());
    }

    @PostMapping("/verify")
    public ResponseEntity<Void> verify(@Valid @RequestBody MfaVerifyRequest request) {
        mfaService.verifyEnrollment(request.getCode());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/disable")
    public ResponseEntity<Void> disable(@Valid @RequestBody MfaDisableRequest request) {
        mfaService.disable(request.getPassword(), request.getCode());
        return ResponseEntity.noContent().build();
    }
}

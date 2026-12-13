package com.example.inventory.stock;

import com.example.inventory.commons.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Set;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class InventorySecurityIT {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtService jwtService;

    private String token(Set<String> roles, List<String> authorities) {
        return "Bearer " + jwtService.issueAccessToken("user-1", "tester", roles, authorities);
    }

    @Test
    void requestWithoutTokenIsRejected() throws Exception {
        mockMvc.perform(get("/api/v1/inventory"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
    }

    @Test
    void invalidTokenIsRejected() throws Exception {
        mockMvc.perform(get("/api/v1/inventory").header("Authorization", "Bearer not-a-real-token"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void viewerCanReadInventory() throws Exception {
        mockMvc.perform(get("/api/v1/inventory")
                        .header("Authorization", token(Set.of("VIEWER"), List.of("INVENTORY_READ"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    @Test
    void viewerCannotAdjustStock() throws Exception {
        mockMvc.perform(post("/api/v1/inventory/adjustments")
                        .header("Authorization", token(Set.of("VIEWER"), List.of("INVENTORY_READ")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"warehouseId":"wh-1","productId":"p-1","quantityDelta":-1,"reason":"test"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void internalReservationEndpointRequiresServiceKey() throws Exception {
        mockMvc.perform(post("/api/v1/internal/reservations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .header("Idempotency-Key", "key-1")
                        .content("""
                                {"orderId":"ORD-1","warehouseId":"wh-1","lines":[{"productId":"p-1","quantity":1}]}
                                """))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_SERVICE_KEY"));
    }
}

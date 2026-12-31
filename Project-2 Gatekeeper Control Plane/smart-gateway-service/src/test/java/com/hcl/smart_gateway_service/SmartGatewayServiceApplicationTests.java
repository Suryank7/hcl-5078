package com.hcl.smart_gateway_service;

import com.hcl.smart_gateway_service.client.ManagementApiClient;
import com.hcl.smart_gateway_service.dto.responseDto.GatewayRoute;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

@SpringBootTest
@ActiveProfiles("test")
class SmartGatewayServiceApplicationTests {

	@TestConfiguration
	static class TestConfig {
		@Bean
		@Primary
		ManagementApiClient testManagementApiClient() {
			return new ManagementApiClient("http://localhost:8081", "gateway-service", "test") {
				@Override
				public List<GatewayRoute> fetchActiveRoutes() {
					return List.of();
				}
			};
		}
	}

	@Test
	void contextLoads() {
	}

}

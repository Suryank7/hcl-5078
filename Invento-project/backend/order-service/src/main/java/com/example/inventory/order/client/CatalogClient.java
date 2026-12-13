package com.example.inventory.order.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.math.BigDecimal;
import java.util.List;

@FeignClient(name = "catalog-service", configuration = InternalFeignConfig.class)
public interface CatalogClient {

    @GetMapping("/api/v1/internal/products")
    List<CatalogProduct> byIds(@RequestParam("ids") List<String> ids);

    record CatalogProduct(String id, String sku, String name, BigDecimal unitPrice, Integer reorderLevel,
                          boolean active) {
    }
}

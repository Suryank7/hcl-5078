package com.example.inventory.stock.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@FeignClient(name = "catalog-service", configuration = InternalFeignConfig.class)
public interface CatalogClient {

    @GetMapping("/api/v1/internal/products")
    List<CatalogProduct> byIds(@RequestParam("ids") List<String> ids);
}

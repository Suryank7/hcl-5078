package com.example.inventory.catalog.controller;

import com.example.inventory.catalog.dto.ProductDto;
import com.example.inventory.catalog.service.ProductService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * Service-to-service lookup. Not routed by the public gateway and guarded by the shared
 * internal service key.
 */
@RestController
@RequestMapping("/api/v1/internal/products")
@Tag(name = "Internal product lookup")
public class InternalProductController {

    private final ProductService productService;

    public InternalProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    @Operation(summary = "Batch lookup of products by id for other services")
    public List<ProductDto.InternalResponse> byIds(@RequestParam List<String> ids) {
        return productService.findInternal(ids);
    }
}

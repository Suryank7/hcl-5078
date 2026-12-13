package com.example.inventory.catalog.controller;

import com.example.inventory.catalog.dto.ProductDto;
import com.example.inventory.catalog.dto.StatusRequest;
import com.example.inventory.catalog.service.ProductService;
import com.example.inventory.commons.api.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/products")
@Tag(name = "Products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Search products with filters and pagination")
    public PageResponse<ProductDto.Response> search(@RequestParam(required = false) String q,
                                                    @RequestParam(required = false) String categoryId,
                                                    @RequestParam(required = false) String supplierId,
                                                    @RequestParam(required = false) Boolean active,
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "20") int size,
                                                    @RequestParam(defaultValue = "name,asc") String sort) {
        return productService.search(q, categoryId, supplierId, active, PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), 100), parseSort(sort)));
    }

    @GetMapping("/{productId}")
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "Get a product")
    public ProductDto.Response get(@PathVariable String productId) {
        return productService.get(productId);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    @Operation(summary = "Create a product")
    public ResponseEntity<ProductDto.Response> create(@Valid @RequestBody ProductDto.Request request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.create(request));
    }

    @PutMapping("/{productId}")
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    @Operation(summary = "Update a product")
    public ProductDto.Response update(@PathVariable String productId,
                                      @Valid @RequestBody ProductDto.Request request) {
        return productService.update(productId, request);
    }

    @PatchMapping("/{productId}/status")
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    @Operation(summary = "Activate or deactivate a product")
    public ProductDto.Response updateStatus(@PathVariable String productId,
                                            @Valid @RequestBody StatusRequest request) {
        return productService.setActive(productId, request.active());
    }

    private Sort parseSort(String sort) {
        String[] parts = sort.split(",");
        String property = parts[0].isBlank() ? "name" : parts[0].trim();
        Sort.Direction direction = parts.length > 1 && "desc".equalsIgnoreCase(parts[1].trim())
                ? Sort.Direction.DESC : Sort.Direction.ASC;
        return Sort.by(direction, property);
    }
}

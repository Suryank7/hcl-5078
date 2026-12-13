package com.example.inventory.catalog.controller;

import com.example.inventory.catalog.dto.CategoryDto;
import com.example.inventory.catalog.dto.StatusRequest;
import com.example.inventory.catalog.service.CategoryService;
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
@RequestMapping("/api/v1/categories")
@Tag(name = "Categories")
public class CategoryController {

    private final CategoryService categoryService;

    public CategoryController(CategoryService categoryService) {
        this.categoryService = categoryService;
    }

    @GetMapping
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    @Operation(summary = "List categories")
    public PageResponse<CategoryDto.Response> list(@RequestParam(required = false) String q,
                                                   @RequestParam(required = false) Boolean active,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "50") int size) {
        return categoryService.search(q, active, PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), 100), Sort.by("name").ascending()));
    }

    @GetMapping("/{categoryId}")
    @PreAuthorize("hasAuthority('CATALOG_READ')")
    public CategoryDto.Response get(@PathVariable String categoryId) {
        return categoryService.get(categoryId);
    }

    @PostMapping
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    @Operation(summary = "Create a category")
    public ResponseEntity<CategoryDto.Response> create(@Valid @RequestBody CategoryDto.Request request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryService.create(request));
    }

    @PutMapping("/{categoryId}")
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    public CategoryDto.Response update(@PathVariable String categoryId,
                                       @Valid @RequestBody CategoryDto.Request request) {
        return categoryService.update(categoryId, request);
    }

    @PatchMapping("/{categoryId}/status")
    @PreAuthorize("hasAuthority('CATALOG_WRITE')")
    public CategoryDto.Response updateStatus(@PathVariable String categoryId,
                                             @Valid @RequestBody StatusRequest request) {
        return categoryService.setActive(categoryId, request.active());
    }
}

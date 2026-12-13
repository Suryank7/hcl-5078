package com.example.inventory.catalog.service;

import com.example.inventory.catalog.dto.CategoryDto;
import com.example.inventory.catalog.entity.Category;
import com.example.inventory.catalog.repository.CategoryRepository;
import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
public class CategoryService {

    private final CategoryRepository categoryRepository;

    public CategoryService(CategoryRepository categoryRepository) {
        this.categoryRepository = categoryRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<CategoryDto.Response> search(String q, Boolean active, Pageable pageable) {
        String term = (q == null || q.isBlank()) ? null : q.trim();
        Page<Category> page = categoryRepository.search(term, active, pageable);
        List<CategoryDto.Response> content = page.getContent().stream().map(this::toResponse).toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public CategoryDto.Response get(String id) {
        return toResponse(find(id));
    }

    @Transactional
    public CategoryDto.Response create(CategoryDto.Request request) {
        String name = request.name().trim();
        if (categoryRepository.existsByNameIgnoreCase(name)) {
            throw BusinessException.conflict("DUPLICATE_CATEGORY_NAME", "A category with this name already exists.");
        }
        Category category = new Category();
        category.setName(name);
        category.setDescription(request.description());
        category.setActive(request.active() == null || request.active());
        category.setCreatedAt(Instant.now());
        category.setUpdatedAt(Instant.now());
        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public CategoryDto.Response update(String id, CategoryDto.Request request) {
        Category category = find(id);
        String name = request.name().trim();
        categoryRepository.findByNameIgnoreCase(name)
                .filter(existing -> !existing.getId().equals(id))
                .ifPresent(existing -> {
                    throw BusinessException.conflict("DUPLICATE_CATEGORY_NAME", "A category with this name already exists.");
                });
        category.setName(name);
        category.setDescription(request.description());
        if (request.active() != null) {
            category.setActive(request.active());
        }
        category.setUpdatedAt(Instant.now());
        return toResponse(categoryRepository.save(category));
    }

    @Transactional
    public CategoryDto.Response setActive(String id, boolean active) {
        Category category = find(id);
        category.setActive(active);
        category.setUpdatedAt(Instant.now());
        return toResponse(categoryRepository.save(category));
    }

    Category find(String id) {
        return categoryRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Category not found."));
    }

    CategoryDto.Response toResponse(Category category) {
        return new CategoryDto.Response(category.getId(), category.getName(), category.getDescription(),
                category.isActive(), category.getCreatedAt(), category.getUpdatedAt());
    }

    static String normalise(String value) {
        return value == null ? null : value.trim().toUpperCase(Locale.ROOT);
    }
}

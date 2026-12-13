package com.example.inventory.catalog.service;

import com.example.inventory.catalog.dto.ProductDto;
import com.example.inventory.catalog.entity.Category;
import com.example.inventory.catalog.entity.Product;
import com.example.inventory.catalog.entity.Supplier;
import com.example.inventory.catalog.repository.CategoryRepository;
import com.example.inventory.catalog.repository.ProductRepository;
import com.example.inventory.catalog.repository.SupplierRepository;
import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.commons.api.PageResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Locale;

@Service
public class ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final SupplierRepository supplierRepository;

    public ProductService(ProductRepository productRepository, CategoryRepository categoryRepository,
                          SupplierRepository supplierRepository) {
        this.productRepository = productRepository;
        this.categoryRepository = categoryRepository;
        this.supplierRepository = supplierRepository;
    }

    @Transactional(readOnly = true)
    public PageResponse<ProductDto.Response> search(String q, String categoryId, String supplierId,
                                                    Boolean active, Pageable pageable) {
        String term = (q == null || q.isBlank()) ? null : q.trim();
        Page<Product> page = productRepository.search(term, blankToNull(categoryId), blankToNull(supplierId),
                active, pageable);
        List<ProductDto.Response> content = page.getContent().stream().map(this::toResponse).toList();
        return PageResponse.of(content, page.getNumber(), page.getSize(), page.getTotalElements());
    }

    @Transactional(readOnly = true)
    public ProductDto.Response get(String id) {
        return toResponse(find(id));
    }

    @Transactional(readOnly = true)
    public List<ProductDto.InternalResponse> findInternal(Collection<String> ids) {
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        return productRepository.findByIdIn(ids).stream()
                .map(product -> new ProductDto.InternalResponse(product.getId(), product.getSku(), product.getName(),
                        product.getUnitPrice(), product.getReorderLevel(), product.isActive()))
                .toList();
    }

    @Transactional
    public ProductDto.Response create(ProductDto.Request request) {
        String sku = request.sku().trim().toUpperCase(Locale.ROOT);
        if (productRepository.existsBySkuIgnoreCase(sku)) {
            throw BusinessException.conflict("DUPLICATE_SKU", "A product with this SKU already exists.");
        }
        Product product = new Product();
        product.setSku(sku);
        apply(product, request);
        product.setActive(request.active() == null || request.active());
        product.setCreatedAt(Instant.now());
        product.setUpdatedAt(Instant.now());
        return toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductDto.Response update(String id, ProductDto.Request request) {
        Product product = find(id);
        String sku = request.sku().trim().toUpperCase(Locale.ROOT);
        if (!product.getSku().equalsIgnoreCase(sku) && productRepository.existsBySkuIgnoreCase(sku)) {
            throw BusinessException.conflict("DUPLICATE_SKU", "A product with this SKU already exists.");
        }
        product.setSku(sku);
        apply(product, request);
        if (request.active() != null) {
            product.setActive(request.active());
        }
        product.setUpdatedAt(Instant.now());
        return toResponse(productRepository.save(product));
    }

    @Transactional
    public ProductDto.Response setActive(String id, boolean active) {
        Product product = find(id);
        product.setActive(active);
        product.setUpdatedAt(Instant.now());
        return toResponse(productRepository.save(product));
    }

    @Transactional(readOnly = true)
    public Product find(String id) {
        return productRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("RESOURCE_NOT_FOUND", "Product not found."));
    }

    private void apply(Product product, ProductDto.Request request) {
        product.setName(request.name().trim());
        product.setDescription(request.description());
        product.setUnitPrice(request.unitPrice());
        product.setReorderLevel(request.reorderLevel());
        product.setCategory(resolveCategory(request.categoryId()));
        product.setSupplier(resolveSupplier(request.supplierId()));
    }

    private Category resolveCategory(String categoryId) {
        if (categoryId == null || categoryId.isBlank()) {
            return null;
        }
        return categoryRepository.findById(categoryId)
                .orElseThrow(() -> BusinessException.badRequest("INVALID_CATEGORY", "Category does not exist."));
    }

    private Supplier resolveSupplier(String supplierId) {
        if (supplierId == null || supplierId.isBlank()) {
            return null;
        }
        return supplierRepository.findById(supplierId)
                .orElseThrow(() -> BusinessException.badRequest("INVALID_SUPPLIER", "Supplier does not exist."));
    }

    private ProductDto.Response toResponse(Product product) {
        return new ProductDto.Response(
                product.getId(),
                product.getSku(),
                product.getName(),
                product.getDescription(),
                product.getCategory() == null ? null : product.getCategory().getId(),
                product.getCategory() == null ? null : product.getCategory().getName(),
                product.getSupplier() == null ? null : product.getSupplier().getId(),
                product.getSupplier() == null ? null : product.getSupplier().getName(),
                product.getUnitPrice(),
                product.getReorderLevel(),
                product.isActive(),
                product.getCreatedAt(),
                product.getUpdatedAt());
    }

    private String blankToNull(String value) {
        return (value == null || value.isBlank()) ? null : value;
    }
}

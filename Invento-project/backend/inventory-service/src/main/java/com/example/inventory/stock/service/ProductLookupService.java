package com.example.inventory.stock.service;

import com.example.inventory.commons.api.BusinessException;
import com.example.inventory.stock.client.CatalogClient;
import com.example.inventory.stock.client.CatalogProduct;
import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Reads product master data through the Catalog Service API. A short cache avoids a call
 * per row when listing balances; stock ownership stays in this service.
 */
@Service
public class ProductLookupService {

    private static final Logger log = LoggerFactory.getLogger(ProductLookupService.class);
    private static final Duration CACHE_TTL = Duration.ofSeconds(30);

    private final CatalogClient catalogClient;
    private final Map<String, CacheEntry> cache = new ConcurrentHashMap<>();

    public ProductLookupService(CatalogClient catalogClient) {
        this.catalogClient = catalogClient;
    }

    public Map<String, CatalogProduct> byIds(Collection<String> ids) {
        List<String> missing = ids.stream().filter(id -> !cache.containsKey(id)
                || cache.get(id).expiresAt().isBefore(Instant.now())).distinct().toList();
        if (!missing.isEmpty()) {
            try {
                List<CatalogProduct> fetched = catalogClient.byIds(missing);
                Instant expiresAt = Instant.now().plus(CACHE_TTL);
                fetched.forEach(product -> cache.put(product.id(), new CacheEntry(product, expiresAt)));
            } catch (FeignException ex) {
                log.warn("Catalog lookup failed: {}", ex.getMessage());
                throw BusinessException.dependencyUnavailable("The product catalogue is temporarily unavailable.");
            }
        }
        Map<String, CatalogProduct> result = new LinkedHashMap<>();
        ids.forEach(id -> {
            CacheEntry entry = cache.get(id);
            if (entry != null) {
                result.put(id, entry.product());
            }
        });
        return result;
    }

    public CatalogProduct requireActive(String productId) {
        Map<String, CatalogProduct> products = byIds(Set.of(productId));
        CatalogProduct product = products.get(productId);
        if (product == null) {
            throw BusinessException.badRequest("INVALID_PRODUCT", "Product does not exist: " + productId);
        }
        if (!product.active()) {
            throw BusinessException.badRequest("PRODUCT_INACTIVE", "Product is not active: " + product.sku());
        }
        return product;
    }

    public Map<String, CatalogProduct> safeMap(Collection<String> ids) {
        try {
            return byIds(ids);
        } catch (BusinessException ex) {
            log.warn("Continuing without product enrichment: {}", ex.getMessage());
            return Map.of();
        }
    }

    private record CacheEntry(CatalogProduct product, Instant expiresAt) {
    }
}

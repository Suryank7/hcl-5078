package com.example.inventory.stock.client;

import java.math.BigDecimal;

public record CatalogProduct(
        String id,
        String sku,
        String name,
        BigDecimal unitPrice,
        Integer reorderLevel,
        boolean active
) {
}

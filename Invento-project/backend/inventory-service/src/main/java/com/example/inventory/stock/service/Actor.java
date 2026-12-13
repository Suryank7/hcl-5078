package com.example.inventory.stock.service;

/**
 * The authenticated actor of a stock operation. Used for the audit ledger.
 */
public record Actor(String userId, String userName) {

    public static Actor system() {
        return new Actor("system", "System");
    }
}

package com.hcl.decorator.coffee;

import java.math.BigDecimal;

/** Common component interface for all coffees and coffee decorators. */
public interface Coffee {
    String description();

    BigDecimal cost();
}

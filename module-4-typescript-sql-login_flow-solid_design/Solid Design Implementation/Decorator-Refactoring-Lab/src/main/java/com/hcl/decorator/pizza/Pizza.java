package com.hcl.decorator.pizza;

import java.math.BigDecimal;

/** Common component interface for pizza and pizza decorators. */
public interface Pizza {
    String description();

    BigDecimal cost();
}

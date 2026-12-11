package com.hcl.training.facade;

import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;

/** Enables component scanning for the facade and its subsystem beans. */
@Configuration
@ComponentScan(basePackages = "com.hcl.training.facade")
public class SpringFacadeConfiguration {
}

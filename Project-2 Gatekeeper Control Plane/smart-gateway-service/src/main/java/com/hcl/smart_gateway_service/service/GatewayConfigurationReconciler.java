package com.hcl.smart_gateway_service.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class GatewayConfigurationReconciler {

    private static final Logger LOGGER =
            LoggerFactory.getLogger(GatewayConfigurationReconciler.class);

    private final GatewayConfigurationLoader configurationLoader;

    public GatewayConfigurationReconciler(GatewayConfigurationLoader configurationLoader) {
        this.configurationLoader = configurationLoader;
    }

    @Scheduled(fixedDelayString = "${gateway.reconciliation.fixed-delay-ms:15000}",
            initialDelayString = "${gateway.reconciliation.initial-delay-ms:15000}")
    public void reconcile() {
        LOGGER.debug("Running periodic gateway configuration reconciliation");
        configurationLoader.refreshSafely();
    }
}
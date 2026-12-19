package com.deliverytracker.model;

import java.util.Objects;

public record DeliveryOrder(
        String orderId,
        String customerName,
        String restaurantName,
        String dishSummary,
        String zone,
        DeliveryStatus status,
        int amountCents,
        int etaMinutes,
        String createdAtIso
) {
    public DeliveryOrder {
        orderId = Objects.requireNonNullElse(orderId, "ORD-UNKNOWN").trim();
        customerName = Objects.requireNonNullElse(customerName, "Unknown Customer").trim();
        restaurantName = Objects.requireNonNullElse(restaurantName, "Unknown Kitchen").trim();
        dishSummary = Objects.requireNonNullElse(dishSummary, "Assorted Order").trim();
        zone = Objects.requireNonNullElse(zone, "Unassigned").trim();
        status = Objects.requireNonNullElse(status, DeliveryStatus.PENDING);
        amountCents = Math.max(0, amountCents);
        etaMinutes = Math.max(0, etaMinutes);
        createdAtIso = Objects.requireNonNullElse(createdAtIso, "1970-01-01T00:00:00Z").trim();
    }

    public double amountUsd() {
        return amountCents / 100.0;
    }
}

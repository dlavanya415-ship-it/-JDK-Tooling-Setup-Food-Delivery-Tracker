package com.deliverytracker.service;

import com.deliverytracker.config.ValidationIssue;
import com.deliverytracker.model.DeliveryOrder;

import java.util.List;

public record FilterResult(
        List<DeliveryOrder> matches,
        int totalScanned,
        long elapsedNanos,
        boolean valid,
        List<ValidationIssue> issues
) {
    public FilterResult {
        matches = matches == null ? List.of() : List.copyOf(matches);
        totalScanned = Math.max(0, totalScanned);
        elapsedNanos = Math.max(0L, elapsedNanos);
        issues = issues == null ? List.of() : List.copyOf(issues);
    }

    public double elapsedMillis() {
        return elapsedNanos / 1_000_000.0;
    }
}

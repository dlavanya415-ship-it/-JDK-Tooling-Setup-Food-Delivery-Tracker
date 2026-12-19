package com.deliverytracker.service;

import com.deliverytracker.config.AppConfig;
import com.deliverytracker.config.ValidationIssue;
import com.deliverytracker.config.ValidationIssue.Severity;
import com.deliverytracker.model.DeliveryOrder;
import com.deliverytracker.model.DeliveryStatus;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

public final class OrderFilter {

    private OrderFilter() {
    }

    public static FilterResult filter(List<DeliveryOrder> orders, FilterCriteria criteria, AppConfig config) {
        long startNanos = System.nanoTime();
        List<ValidationIssue> issues = new ArrayList<>();
        AppConfig safeConfig = config == null ? AppConfig.defaults() : config;

        if (orders == null) {
            issues.add(new ValidationIssue(
                    Severity.ERROR,
                    "orders",
                    "Order dataset was null; returning empty match list safely."
            ));
            return new FilterResult(List.of(), 0, System.nanoTime() - startNanos, false, issues);
        }

        FilterCriteria safeCriteria = criteria == null ? FilterCriteria.empty() : criteria;
        if (criteria == null) {
            issues.add(new ValidationIssue(
                    Severity.WARNING,
                    "criteria",
                    "Filter criteria was null; using default unfiltered criteria."
            ));
        }

        String query = safeCriteria.safeQuery();
        if (query.length() > safeConfig.maxQueryLength()) {
            issues.add(new ValidationIssue(
                    Severity.ERROR,
                    "query",
                    "Query length " + query.length() + " exceeds limit of " + safeConfig.maxQueryLength() + " characters."
            ));
            return new FilterResult(List.of(), 0, System.nanoTime() - startNanos, false, issues);
        }

        String statusRaw = safeCriteria.safeStatus();
        DeliveryStatus targetStatus = null;
        if (!"ALL".equalsIgnoreCase(statusRaw)) {
            Optional<DeliveryStatus> parsed = DeliveryStatus.parse(statusRaw);
            if (parsed.isEmpty()) {
                issues.add(new ValidationIssue(
                        Severity.ERROR,
                        "status",
                        "Invalid status '" + statusRaw + "'. Expected ALL or one of: " + DeliveryStatus.validValuesList() + "."
                ));
                return new FilterResult(List.of(), 0, System.nanoTime() - startNanos, false, issues);
            }
            targetStatus = parsed.get();
        }

        String zoneRaw = safeCriteria.safeZone();
        String targetZone = null;
        if (!"ALL".equalsIgnoreCase(zoneRaw)) {
            for (String configuredZone : safeConfig.zones()) {
                if (configuredZone.toLowerCase(Locale.ROOT).equals(zoneRaw.toLowerCase(Locale.ROOT))) {
                    targetZone = configuredZone;
                    break;
                }
            }
            if (targetZone == null) {
                issues.add(new ValidationIssue(
                        Severity.ERROR,
                        "zone",
                        "Unknown zone '" + zoneRaw + "'. Configured zones: " + String.join(", ", safeConfig.zones()) + "."
                ));
                return new FilterResult(List.of(), 0, System.nanoTime() - startNanos, false, issues);
            }
        }

        String lowerQuery = query.toLowerCase(Locale.ROOT);
        boolean hasQuery = !lowerQuery.isEmpty();
        List<DeliveryOrder> matches = new ArrayList<>();

        for (DeliveryOrder order : orders) {
            if (order == null) {
                continue;
            }
            if (targetStatus != null && order.status() != targetStatus) {
                continue;
            }
            if (targetZone != null && !order.zone().equalsIgnoreCase(targetZone)) {
                continue;
            }
            if (hasQuery && !matchesQuery(order, lowerQuery)) {
                continue;
            }
            matches.add(order);
        }

        long elapsedNanos = System.nanoTime() - startNanos;
        return new FilterResult(matches, orders.size(), elapsedNanos, true, issues);
    }

    public static BenchmarkSummary benchmark(
            List<DeliveryOrder> orders,
            FilterCriteria criteria,
            AppConfig config,
            int warmupRuns,
            int measuredRuns
    ) {
        int safeWarmup = Math.max(0, warmupRuns);
        int safeMeasured = Math.max(1, measuredRuns);

        for (int i = 0; i < safeWarmup; i++) {
            filter(orders, criteria, config);
        }

        long[] samples = new long[safeMeasured];
        long sum = 0L;
        int lastMatchCount = 0;

        for (int i = 0; i < safeMeasured; i++) {
            FilterResult result = filter(orders, criteria, config);
            samples[i] = result.elapsedNanos();
            sum += samples[i];
            lastMatchCount = result.matches().size();
        }

        Arrays.sort(samples);
        long min = samples[0];
        long max = samples[safeMeasured - 1];
        long median = samples[safeMeasured / 2];
        double avg = sum / (double) safeMeasured;

        return new BenchmarkSummary(safeWarmup, safeMeasured, lastMatchCount, min, median, avg, max);
    }

    private static boolean matchesQuery(DeliveryOrder order, String lowerQuery) {
        return containsIgnoreCase(order.orderId(), lowerQuery)
                || containsIgnoreCase(order.customerName(), lowerQuery)
                || containsIgnoreCase(order.restaurantName(), lowerQuery)
                || containsIgnoreCase(order.dishSummary(), lowerQuery)
                || containsIgnoreCase(order.zone(), lowerQuery);
    }

    private static boolean containsIgnoreCase(String haystack, String lowerNeedle) {
        if (haystack == null || haystack.isEmpty()) {
            return false;
        }
        int needleLen = lowerNeedle.length();
        int maxStart = haystack.length() - needleLen;
        for (int i = 0; i <= maxStart; i++) {
            if (haystack.regionMatches(true, i, lowerNeedle, 0, needleLen)) {
                return true;
            }
        }
        return false;
    }
}

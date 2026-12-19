package com.deliverytracker.service;

public record BenchmarkSummary(
        int warmupRuns,
        int measuredRuns,
        int matchCount,
        long minNanos,
        long medianNanos,
        double avgNanos,
        long maxNanos
) {
    public double minMillis() {
        return minNanos / 1_000_000.0;
    }

    public double medianMillis() {
        return medianNanos / 1_000_000.0;
    }

    public double avgMillis() {
        return avgNanos / 1_000_000.0;
    }

    public double maxMillis() {
        return maxNanos / 1_000_000.0;
    }
}

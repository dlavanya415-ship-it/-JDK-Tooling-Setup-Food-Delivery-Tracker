package com.deliverytracker.config;

import java.util.List;

public record AppConfig(
        String appName,
        int recordCount,
        long seed,
        List<String> zones,
        String defaultQuery,
        String defaultStatus,
        String defaultZone,
        int maxQueryLength,
        int maxDisplayRows,
        int maxRecordCount,
        int maxConfigBytes,
        int warmupRuns,
        int measuredRuns
) {
    public static final int DEFAULT_RECORD_COUNT = 25_000;
    public static final long DEFAULT_SEED = 20261219L;
    public static final int DEFAULT_MAX_QUERY_LENGTH = 128;
    public static final int DEFAULT_MAX_DISPLAY_ROWS = 12;
    public static final int DEFAULT_MAX_RECORD_COUNT = 200_000;
    public static final int DEFAULT_MAX_CONFIG_BYTES = 65_536;
    public static final int DEFAULT_WARMUP_RUNS = 3;
    public static final int DEFAULT_MEASURED_RUNS = 7;

    public static final List<String> DEFAULT_ZONES = List.of(
            "Downtown",
            "Midtown",
            "Harbor",
            "University",
            "Westside",
            "Eastgate"
    );

    public AppConfig {
        zones = (zones == null || zones.isEmpty()) ? DEFAULT_ZONES : List.copyOf(zones);
        appName = (appName == null || appName.isBlank()) ? "Food Delivery Tracker" : appName.trim();
        defaultQuery = defaultQuery == null ? "" : defaultQuery.trim();
        defaultStatus = (defaultStatus == null || defaultStatus.isBlank()) ? "ALL" : defaultStatus.trim();
        defaultZone = (defaultZone == null || defaultZone.isBlank()) ? "ALL" : defaultZone.trim();
    }

    public static AppConfig defaults() {
        return new AppConfig(
                "Food Delivery Tracker",
                DEFAULT_RECORD_COUNT,
                DEFAULT_SEED,
                DEFAULT_ZONES,
                "",
                "ALL",
                "ALL",
                DEFAULT_MAX_QUERY_LENGTH,
                DEFAULT_MAX_DISPLAY_ROWS,
                DEFAULT_MAX_RECORD_COUNT,
                DEFAULT_MAX_CONFIG_BYTES,
                DEFAULT_WARMUP_RUNS,
                DEFAULT_MEASURED_RUNS
        );
    }
}

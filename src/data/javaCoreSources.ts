export interface JavaSourceDef {
  path: string;
  language: 'java' | 'xml' | 'properties' | 'bash' | 'yaml' | 'markdown' | 'gitignore';
  category: 'Build & Tooling' | 'Configuration' | 'Source (main)' | 'Tests (junit5)' | 'Documentation';
  description: string;
  executable?: boolean;
  content: string;
}

export const JAVA_CORE_SOURCES: JavaSourceDef[] = [
  {
    path: 'src/main/java/com/deliverytracker/model/DeliveryStatus.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Enumerates valid delivery lifecycle states with safe case-insensitive parsing.',
    content: `package com.deliverytracker.model;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;

public enum DeliveryStatus {
    PENDING("Pending"),
    PREPARING("Preparing"),
    OUT_FOR_DELIVERY("Out for Delivery"),
    DELIVERED("Delivered"),
    CANCELLED("Cancelled");

    private final String displayName;

    DeliveryStatus(String displayName) {
        this.displayName = displayName;
    }

    public String displayName() {
        return displayName;
    }

    public static Optional<DeliveryStatus> parse(String raw) {
        if (raw == null || raw.isBlank()) {
            return Optional.empty();
        }
        String normalized = raw.trim()
                .toUpperCase(Locale.ROOT)
                .replace('-', '_')
                .replace(' ', '_');
        for (DeliveryStatus status : values()) {
            if (status.name().equals(normalized)) {
                return Optional.of(status);
            }
        }
        return Optional.empty();
    }

    public static String validValuesList() {
        return Arrays.stream(values())
                .map(Enum::name)
                .collect(Collectors.joining(", "));
    }
}
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/model/DeliveryOrder.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Immutable JDK 21 record representing a single food delivery order.',
    content: `package com.deliverytracker.model;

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
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/config/ValidationIssue.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Structured validation warning/error payload used across config and filter pipelines.',
    content: `package com.deliverytracker.config;

import java.util.Objects;

public record ValidationIssue(Severity severity, String field, String message) {

    public enum Severity {
        WARNING,
        ERROR
    }

    public ValidationIssue {
        severity = Objects.requireNonNullElse(severity, Severity.WARNING);
        field = Objects.requireNonNullElse(field, "general");
        message = Objects.requireNonNullElse(message, "Validation issue detected");
    }

    @Override
    public String toString() {
        return "[" + severity + "] " + field + ": " + message;
    }
}
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/config/AppConfig.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Immutable configuration record with documented safe defaults.',
    content: `package com.deliverytracker.config;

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
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/config/ConfigLoader.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Loads config.properties externally with size guards, path checks, safe defaults, and upfront validation.',
    content: `package com.deliverytracker.config;

import com.deliverytracker.config.ValidationIssue.Severity;
import com.deliverytracker.model.DeliveryStatus;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Properties;
import java.util.Set;

public final class ConfigLoader {

    public static final String DEFAULT_RESOURCE = "/config.properties";
    private static final int HARD_MAX_CONFIG_BYTES = 262_144;

    private ConfigLoader() {
    }

    public record LoadResult(AppConfig config, String source, List<ValidationIssue> issues) {
        public LoadResult {
            config = config == null ? AppConfig.defaults() : config;
            source = (source == null || source.isBlank()) ? "defaults" : source;
            issues = issues == null ? List.of() : List.copyOf(issues);
        }

        public boolean hasIssues() {
            return !issues.isEmpty();
        }
    }

    public static LoadResult loadFromClasspath() {
        return loadFromClasspath(DEFAULT_RESOURCE);
    }

    public static LoadResult loadFromClasspath(String resourcePath) {
        List<ValidationIssue> issues = new ArrayList<>();
        String normalized = (resourcePath == null || resourcePath.isBlank()) ? DEFAULT_RESOURCE : resourcePath.trim();
        if (!normalized.startsWith("/")) {
            normalized = "/" + normalized;
        }
        try (InputStream stream = ConfigLoader.class.getResourceAsStream(normalized)) {
            if (stream == null) {
                issues.add(new ValidationIssue(
                        Severity.WARNING,
                        "config",
                        "Resource '" + normalized + "' not found; using safe built-in defaults."
                ));
                return new LoadResult(AppConfig.defaults(), "defaults (resource missing)", issues);
            }
            byte[] bytes = readBounded(stream, HARD_MAX_CONFIG_BYTES, issues, normalized);
            if (bytes == null) {
                return new LoadResult(AppConfig.defaults(), "defaults (oversized resource)", issues);
            }
            Properties props = parseUtf8Properties(bytes);
            LoadResult parsed = loadFromProperties(props, "classpath:" + normalized);
            List<ValidationIssue> combined = new ArrayList<>(issues);
            combined.addAll(parsed.issues());
            return new LoadResult(parsed.config(), parsed.source(), combined);
        } catch (IOException ex) {
            issues.add(new ValidationIssue(
                    Severity.ERROR,
                    "config",
                    "Failed to read '" + normalized + "' (" + ex.getMessage() + "); falling back to defaults."
            ));
            return new LoadResult(AppConfig.defaults(), "defaults (read error)", issues);
        }
    }

    public static LoadResult loadFromPath(Path path) {
        List<ValidationIssue> issues = new ArrayList<>();
        if (path == null) {
            issues.add(new ValidationIssue(Severity.ERROR, "config.path", "Config path is null; using defaults."));
            return new LoadResult(AppConfig.defaults(), "defaults (null path)", issues);
        }
        String raw = path.toString();
        if (raw.contains("..")) {
            issues.add(new ValidationIssue(
                    Severity.ERROR,
                    "config.path",
                    "Path traversal segments ('..') are not allowed; using defaults."
            ));
            return new LoadResult(AppConfig.defaults(), "defaults (rejected path)", issues);
        }
        if (!Files.exists(path) || !Files.isRegularFile(path)) {
            issues.add(new ValidationIssue(
                    Severity.ERROR,
                    "config.path",
                    "Config file does not exist or is not a regular file: " + path
            ));
            return new LoadResult(AppConfig.defaults(), "defaults (missing file)", issues);
        }
        try {
            long size = Files.size(path);
            if (size > HARD_MAX_CONFIG_BYTES) {
                issues.add(new ValidationIssue(
                        Severity.ERROR,
                        "config.path",
                        "Config file exceeds " + HARD_MAX_CONFIG_BYTES + " byte limit (" + size + " bytes); using defaults."
                ));
                return new LoadResult(AppConfig.defaults(), "defaults (oversized file)", issues);
            }
            try (InputStream stream = Files.newInputStream(path)) {
                byte[] bytes = readBounded(stream, HARD_MAX_CONFIG_BYTES, issues, path.toString());
                if (bytes == null) {
                    return new LoadResult(AppConfig.defaults(), "defaults (oversized file)", issues);
                }
                Properties props = parseUtf8Properties(bytes);
                LoadResult parsed = loadFromProperties(props, "file:" + path.getFileName());
                List<ValidationIssue> combined = new ArrayList<>(issues);
                combined.addAll(parsed.issues());
                return new LoadResult(parsed.config(), parsed.source(), combined);
            }
        } catch (IOException | SecurityException ex) {
            issues.add(new ValidationIssue(
                    Severity.ERROR,
                    "config.path",
                    "Unable to load config file (" + ex.getMessage() + "); using defaults."
            ));
            return new LoadResult(AppConfig.defaults(), "defaults (io error)", issues);
        }
    }

    public static LoadResult loadFromProperties(Properties props, String source) {
        List<ValidationIssue> issues = new ArrayList<>();
        if (props == null) {
            issues.add(new ValidationIssue(Severity.WARNING, "config", "Properties object was null; using defaults."));
            return new LoadResult(AppConfig.defaults(), source, issues);
        }

        String appName = readString(props, "app.name", "Food Delivery Tracker", 80, issues);
        int maxConfigBytes = readInt(props, "limits.maxConfigBytes", AppConfig.DEFAULT_MAX_CONFIG_BYTES, 1_024, HARD_MAX_CONFIG_BYTES, issues);
        int maxRecordCount = readInt(props, "limits.maxRecordCount", AppConfig.DEFAULT_MAX_RECORD_COUNT, 1, 1_000_000, issues);
        int recordCount = readInt(props, "dataset.recordCount", AppConfig.DEFAULT_RECORD_COUNT, 0, maxRecordCount, issues);
        long seed = readLong(props, "dataset.seed", AppConfig.DEFAULT_SEED, issues);
        List<String> zones = readZones(props, "dataset.zones", AppConfig.DEFAULT_ZONES, issues);

        int maxQueryLength = readInt(props, "filter.maxQueryLength", AppConfig.DEFAULT_MAX_QUERY_LENGTH, 1, 512, issues);
        String defaultQuery = readString(props, "filter.defaultQuery", "", maxQueryLength, issues);
        String defaultStatus = readStatusOrAll(props, "filter.defaultStatus", "ALL", issues);
        String defaultZone = readZoneOrAll(props, "filter.defaultZone", "ALL", zones, issues);
        int maxDisplayRows = readInt(props, "filter.maxDisplayRows", AppConfig.DEFAULT_MAX_DISPLAY_ROWS, 1, 100, issues);

        int warmupRuns = readInt(props, "benchmark.warmupRuns", AppConfig.DEFAULT_WARMUP_RUNS, 0, 20, issues);
        int measuredRuns = readInt(props, "benchmark.measuredRuns", AppConfig.DEFAULT_MEASURED_RUNS, 1, 50, issues);

        AppConfig config = new AppConfig(
                appName,
                recordCount,
                seed,
                zones,
                defaultQuery,
                defaultStatus,
                defaultZone,
                maxQueryLength,
                maxDisplayRows,
                maxRecordCount,
                maxConfigBytes,
                warmupRuns,
                measuredRuns
        );
        return new LoadResult(config, source, issues);
    }

    private static byte[] readBounded(InputStream stream, int maxBytes, List<ValidationIssue> issues, String label)
            throws IOException {
        byte[] buffer = stream.readNBytes(maxBytes + 1);
        if (buffer.length > maxBytes) {
            issues.add(new ValidationIssue(
                    Severity.ERROR,
                    "config.size",
                    "Configuration '" + label + "' exceeds maximum allowed size of " + maxBytes + " bytes."
            ));
            return null;
        }
        return buffer;
    }

    private static Properties parseUtf8Properties(byte[] bytes) throws IOException {
        Properties props = new Properties();
        try (InputStreamReader reader = new InputStreamReader(new ByteArrayInputStream(bytes), StandardCharsets.UTF_8)) {
            props.load(reader);
        }
        return props;
    }

    private static String readString(Properties props, String key, String fallback, int maxLen, List<ValidationIssue> issues) {
        String raw = props.getProperty(key);
        if (raw == null) {
            return fallback;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return fallback;
        }
        if (trimmed.length() > maxLen) {
            issues.add(new ValidationIssue(
                    Severity.WARNING,
                    key,
                    "Value length " + trimmed.length() + " exceeds max " + maxLen + "; using default."
            ));
            return fallback;
        }
        return trimmed;
    }

    private static int readInt(
            Properties props,
            String key,
            int fallback,
            int min,
            int max,
            List<ValidationIssue> issues
    ) {
        String raw = props.getProperty(key);
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            int parsed = Integer.parseInt(raw.trim());
            if (parsed < min || parsed > max) {
                issues.add(new ValidationIssue(
                        Severity.WARNING,
                        key,
                        "Value " + parsed + " outside allowed range [" + min + ", " + max + "]; using default " + fallback + "."
                ));
                return fallback;
            }
            return parsed;
        } catch (NumberFormatException ex) {
            issues.add(new ValidationIssue(
                    Severity.WARNING,
                    key,
                    "Expected integer but got '" + truncate(raw.trim(), 32) + "'; using default " + fallback + "."
            ));
            return fallback;
        }
    }

    private static long readLong(Properties props, String key, long fallback, List<ValidationIssue> issues) {
        String raw = props.getProperty(key);
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        try {
            return Long.parseLong(raw.trim());
        } catch (NumberFormatException ex) {
            issues.add(new ValidationIssue(
                    Severity.WARNING,
                    key,
                    "Expected long integer but got '" + truncate(raw.trim(), 32) + "'; using default " + fallback + "."
            ));
            return fallback;
        }
    }

    private static List<String> readZones(Properties props, String key, List<String> fallback, List<ValidationIssue> issues) {
        String raw = props.getProperty(key);
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        Set<String> cleaned = new LinkedHashSet<>();
        for (String part : raw.split(",")) {
            String zone = part.trim();
            if (zone.isEmpty()) {
                continue;
            }
            if (zone.length() > 40) {
                issues.add(new ValidationIssue(
                        Severity.WARNING,
                        key,
                        "Ignored zone exceeding 40 characters: '" + truncate(zone, 24) + "...'."
                ));
                continue;
            }
            cleaned.add(zone);
            if (cleaned.size() >= 32) {
                issues.add(new ValidationIssue(Severity.WARNING, key, "Capped configured zones at 32 entries."));
                break;
            }
        }
        if (cleaned.isEmpty()) {
            issues.add(new ValidationIssue(Severity.WARNING, key, "No valid zones configured; using defaults."));
            return fallback;
        }
        return List.copyOf(cleaned);
    }

    private static String readStatusOrAll(Properties props, String key, String fallback, List<ValidationIssue> issues) {
        String raw = props.getProperty(key);
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        String trimmed = raw.trim();
        if ("ALL".equalsIgnoreCase(trimmed)) {
            return "ALL";
        }
        return DeliveryStatus.parse(trimmed)
                .map(Enum::name)
                .orElseGet(() -> {
                    issues.add(new ValidationIssue(
                            Severity.WARNING,
                            key,
                            "Unknown status '" + truncate(trimmed, 32) + "'; using default '" + fallback + "'."
                    ));
                    return fallback;
                });
    }

    private static String readZoneOrAll(
            Properties props,
            String key,
            String fallback,
            List<String> zones,
            List<ValidationIssue> issues
    ) {
        String raw = props.getProperty(key);
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        String trimmed = raw.trim();
        if ("ALL".equalsIgnoreCase(trimmed)) {
            return "ALL";
        }
        for (String zone : zones) {
            if (zone.toLowerCase(Locale.ROOT).equals(trimmed.toLowerCase(Locale.ROOT))) {
                return zone;
            }
        }
        issues.add(new ValidationIssue(
                Severity.WARNING,
                key,
                "Zone '" + truncate(trimmed, 32) + "' not in dataset.zones; using default '" + fallback + "'."
        ));
        return fallback;
    }

    private static String truncate(String value, int max) {
        return value.length() <= max ? value : value.substring(0, max) + "...";
    }
}
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/service/OrderGenerator.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Deterministic SplittableRandom seeder generating 25,000 orders timed with System.nanoTime().',
    content: `package com.deliverytracker.service;

import com.deliverytracker.config.AppConfig;
import com.deliverytracker.config.ValidationIssue;
import com.deliverytracker.config.ValidationIssue.Severity;
import com.deliverytracker.model.DeliveryOrder;
import com.deliverytracker.model.DeliveryStatus;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.SplittableRandom;

public final class OrderGenerator {

    private static final String[] FIRST_NAMES = {
            "Aarav", "Maya", "Liam", "Sofia", "Noah", "Priya", "Ethan", "Hannah",
            "Daniel", "Zara", "Lucas", "Nadia", "Oliver", "Ananya", "Mateo", "Chloe"
    };

    private static final String[] LAST_NAMES = {
            "Patel", "Rivera", "Kim", "Bennett", "Singh", "Morales", "Chen", "Foster",
            "Brooks", "Nair", "Alvarez", "Hughes", "Sharma", "Park", "Reed", "Gomez"
    };

    private static final String[] RESTAURANTS = {
            "Saffron Table", "Harbor Noodle House", "Woodfire Bistro", "Green Bowl Co",
            "Cedar Street Tacos", "Koi Ramen Bar", "Copper Kettle Curry", "Brick Oven Pizza",
            "Linden Bakery", "Sunburst Falafel", "Bamboo Dumplings", "North Pier Burgers"
    };

    private static final String[] DISHES = {
            "Spicy Tonkotsu Ramen", "Paneer Tikka Bowl", "Margherita Flatbread", "Crispy Tofu Wrap",
            "Smoked Brisket Tacos", "Harvest Grain Salad", "Garlic Butter Udon", "Falafel Mezze Box",
            "Chicken Biryani", "Pork Soup Dumplings", "Classic Smash Burger", "Roasted Veggie Pasta"
    };

    private static final DeliveryStatus[] STATUS_POOL = {
            DeliveryStatus.DELIVERED,
            DeliveryStatus.DELIVERED,
            DeliveryStatus.DELIVERED,
            DeliveryStatus.OUT_FOR_DELIVERY,
            DeliveryStatus.OUT_FOR_DELIVERY,
            DeliveryStatus.PREPARING,
            DeliveryStatus.PREPARING,
            DeliveryStatus.PENDING,
            DeliveryStatus.CANCELLED
    };

    private static final Instant BASE_TIMESTAMP = Instant.parse("2026-12-19T08:00:00Z");

    private OrderGenerator() {
    }

    public record SeedResult(List<DeliveryOrder> orders, long elapsedNanos, List<ValidationIssue> issues) {
        public SeedResult {
            orders = orders == null ? List.of() : List.copyOf(orders);
            elapsedNanos = Math.max(0L, elapsedNanos);
            issues = issues == null ? List.of() : List.copyOf(issues);
        }

        public double elapsedMillis() {
            return elapsedNanos / 1_000_000.0;
        }
    }

    public static SeedResult generate(AppConfig config) {
        AppConfig safe = config == null ? AppConfig.defaults() : config;
        return generate(safe.recordCount(), safe.seed(), safe.zones(), safe.maxRecordCount());
    }

    public static SeedResult generate(int requestedCount, long seed, List<String> zones, int maxAllowedCount) {
        long startNanos = System.nanoTime();
        List<ValidationIssue> issues = new ArrayList<>();

        int safeMax = maxAllowedCount <= 0 ? AppConfig.DEFAULT_MAX_RECORD_COUNT : maxAllowedCount;
        int effectiveCount = requestedCount;
        if (effectiveCount < 0) {
            issues.add(new ValidationIssue(
                    Severity.WARNING,
                    "dataset.recordCount",
                    "Negative record count " + requestedCount + " clamped to 0."
            ));
            effectiveCount = 0;
        } else if (effectiveCount > safeMax) {
            issues.add(new ValidationIssue(
                    Severity.WARNING,
                    "dataset.recordCount",
                    "Record count " + requestedCount + " exceeds limit " + safeMax + "; clamped to " + safeMax + "."
            ));
            effectiveCount = safeMax;
        }

        List<String> effectiveZones = (zones == null || zones.isEmpty()) ? AppConfig.DEFAULT_ZONES : zones;
        if (zones == null || zones.isEmpty()) {
            issues.add(new ValidationIssue(
                    Severity.WARNING,
                    "dataset.zones",
                    "Zones list was empty; using default delivery zones."
            ));
        }

        SplittableRandom random = new SplittableRandom(seed);
        List<DeliveryOrder> orders = new ArrayList<>(effectiveCount);
        int zoneCount = effectiveZones.size();

        for (int i = 0; i < effectiveCount; i++) {
            String orderId = "ORD-" + (100_001 + i);
            String customer = FIRST_NAMES[random.nextInt(FIRST_NAMES.length)]
                    + " " + LAST_NAMES[random.nextInt(LAST_NAMES.length)];
            String restaurant = RESTAURANTS[random.nextInt(RESTAURANTS.length)];
            String dish = DISHES[random.nextInt(DISHES.length)];
            String zone = effectiveZones.get(random.nextInt(zoneCount));
            DeliveryStatus status = STATUS_POOL[random.nextInt(STATUS_POOL.length)];
            int amountCents = 850 + random.nextInt(6_650);
            int etaMinutes = status == DeliveryStatus.DELIVERED || status == DeliveryStatus.CANCELLED
                    ? 0
                    : 10 + random.nextInt(46);
            String createdAtIso = BASE_TIMESTAMP.minus(random.nextInt(2_880), ChronoUnit.MINUTES).toString();

            orders.add(new DeliveryOrder(
                    orderId,
                    customer,
                    restaurant,
                    dish,
                    zone,
                    status,
                    amountCents,
                    etaMinutes,
                    createdAtIso
            ));
        }

        long elapsedNanos = System.nanoTime() - startNanos;
        return new SeedResult(orders, elapsedNanos, issues);
    }
}
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/service/FilterCriteria.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Immutable query/status/zone filter criteria record.',
    content: `package com.deliverytracker.service;

public record FilterCriteria(String query, String statusRaw, String zoneRaw) {

    public static FilterCriteria empty() {
        return new FilterCriteria("", "ALL", "ALL");
    }

    public String safeQuery() {
        return query == null ? "" : query.trim();
    }

    public String safeStatus() {
        return (statusRaw == null || statusRaw.isBlank()) ? "ALL" : statusRaw.trim();
    }

    public String safeZone() {
        return (zoneRaw == null || zoneRaw.isBlank()) ? "ALL" : zoneRaw.trim();
    }
}
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/service/FilterResult.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Filter response record carrying matched orders, nanoTime duration, and validation issues.',
    content: `package com.deliverytracker.service;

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
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/service/BenchmarkSummary.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Summary record capturing min, median, average, and max nanoTime durations across runs.',
    content: `package com.deliverytracker.service;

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
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/service/OrderFilter.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Non-crashing, zero-regex linear filter and System.nanoTime() benchmarker for delivery records.',
    content: `package com.deliverytracker.service;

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
`,
  },
  {
    path: 'src/main/java/com/deliverytracker/Main.java',
    language: 'java',
    category: 'Source (main)',
    description: 'Clean JDK 21 entry point supporting external config, CLI overrides, seeding, filtering, and timing output.',
    content: `package com.deliverytracker;

import com.deliverytracker.config.AppConfig;
import com.deliverytracker.config.ConfigLoader;
import com.deliverytracker.config.ConfigLoader.LoadResult;
import com.deliverytracker.config.ValidationIssue;
import com.deliverytracker.model.DeliveryOrder;
import com.deliverytracker.model.DeliveryStatus;
import com.deliverytracker.service.BenchmarkSummary;
import com.deliverytracker.service.FilterCriteria;
import com.deliverytracker.service.FilterResult;
import com.deliverytracker.service.OrderFilter;
import com.deliverytracker.service.OrderGenerator;
import com.deliverytracker.service.OrderGenerator.SeedResult;

import java.nio.file.Path;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

public final class Main {

    private Main() {
    }

    public static void main(String[] args) {
        int exitCode = run(args);
        if (exitCode != 0) {
            System.exit(exitCode);
        }
    }

    public static int run(String[] args) {
        try {
            ParsedArgs parsed = parseArgs(args == null ? new String[0] : args);
            if (parsed.showHelp) {
                printUsage();
                return 0;
            }

            LoadResult loadResult = parsed.configPath != null
                    ? ConfigLoader.loadFromPath(Path.of(parsed.configPath))
                    : ConfigLoader.loadFromClasspath();

            AppConfig config = loadResult.config();
            int recordCount = config.recordCount();
            if (parsed.countOverride != null) {
                try {
                    recordCount = Integer.parseInt(parsed.countOverride.trim());
                } catch (NumberFormatException ex) {
                    System.err.println("[WARNING] --count: Expected integer, got '"
                            + safePreview(parsed.countOverride) + "'. Using config value " + config.recordCount() + ".");
                }
            }

            String query = parsed.queryOverride != null ? parsed.queryOverride : config.defaultQuery();
            String status = parsed.statusOverride != null ? parsed.statusOverride : config.defaultStatus();
            String zone = parsed.zoneOverride != null ? parsed.zoneOverride : config.defaultZone();

            System.out.println("============================================================");
            System.out.println(config.appName() + " (JDK " + Runtime.version().feature() + ")");
            System.out.println("Config source: " + loadResult.source());
            System.out.println("============================================================");

            printIssues("Configuration validation", loadResult.issues());
            printIssues("CLI validation", parsed.issues);

            SeedResult seedResult = OrderGenerator.generate(recordCount, config.seed(), config.zones(), config.maxRecordCount());
            printIssues("Seed validation", seedResult.issues());
            System.out.printf(
                    Locale.ROOT,
                    "Seeded %,d orders in %.3f ms (%,d ns)%n",
                    seedResult.orders().size(),
                    seedResult.elapsedMillis(),
                    seedResult.elapsedNanos()
            );

            FilterCriteria criteria = new FilterCriteria(query, status, zone);
            FilterResult filterResult = OrderFilter.filter(seedResult.orders(), criteria, config);
            printIssues("Filter validation", filterResult.issues());

            System.out.printf(
                    Locale.ROOT,
                    "Filter [query='%s', status='%s', zone='%s'] -> %,d / %,d matched in %.3f ms (%,d ns)%n",
                    safePreview(criteria.safeQuery()),
                    criteria.safeStatus(),
                    criteria.safeZone(),
                    filterResult.matches().size(),
                    filterResult.totalScanned(),
                    filterResult.elapsedMillis(),
                    filterResult.elapsedNanos()
            );

            if (filterResult.valid()) {
                BenchmarkSummary summary = OrderFilter.benchmark(
                        seedResult.orders(),
                        criteria,
                        config,
                        config.warmupRuns(),
                        config.measuredRuns()
                );
                System.out.printf(
                        Locale.ROOT,
                        "Benchmark (%d warmup, %d runs): min=%.3f ms | median=%.3f ms | avg=%.3f ms | max=%.3f ms%n",
                        summary.warmupRuns(),
                        summary.measuredRuns(),
                        summary.minMillis(),
                        summary.medianMillis(),
                        summary.avgMillis(),
                        summary.maxMillis()
                );
                printStatusBreakdown(filterResult.matches());
                printSampleRows(filterResult.matches(), config.maxDisplayRows());
            }

            return 0;
        } catch (RuntimeException ex) {
            System.err.println("[ERROR] Recovered from unexpected error without crashing: " + ex.getMessage());
            return 1;
        }
    }

    private static void printUsage() {
        System.out.println("Usage: java -jar target/food-delivery-tracker-1.0.0.jar [options]");
        System.out.println("  --config=<path>    Load external config.properties file (no '..' traversal)");
        System.out.println("  --count=<int>      Override dataset.recordCount (0..limits.maxRecordCount)");
        System.out.println("  --query=<text>     Filter by order ID, customer, restaurant, dish, or zone");
        System.out.println("  --status=<status>  Filter by ALL or " + DeliveryStatus.validValuesList());
        System.out.println("  --zone=<zone>      Filter by ALL or configured delivery zone");
        System.out.println("  --help             Show this help message");
    }

    private static void printIssues(String heading, List<ValidationIssue> issues) {
        if (issues == null || issues.isEmpty()) {
            return;
        }
        System.out.println(heading + " (" + issues.size() + "):");
        for (ValidationIssue issue : issues) {
            System.out.println("  - " + issue);
        }
    }

    private static void printStatusBreakdown(List<DeliveryOrder> orders) {
        Map<DeliveryStatus, Integer> counts = new EnumMap<>(DeliveryStatus.class);
        for (DeliveryStatus status : DeliveryStatus.values()) {
            counts.put(status, 0);
        }
        for (DeliveryOrder order : orders) {
            counts.put(order.status(), counts.get(order.status()) + 1);
        }
        System.out.println("Status breakdown:");
        for (Map.Entry<DeliveryStatus, Integer> entry : counts.entrySet()) {
            System.out.printf(Locale.ROOT, "  %-18s %,d%n", entry.getKey().displayName(), entry.getValue());
        }
    }

    private static void printSampleRows(List<DeliveryOrder> orders, int maxRows) {
        int limit = Math.min(Math.max(1, maxRows), orders.size());
        System.out.println("Sample matches (showing " + limit + " of " + orders.size() + "):");
        if (limit == 0) {
            System.out.println("  (no matching orders)");
            return;
        }
        System.out.printf(
                Locale.ROOT,
                "  %-10s %-16s %-22s %-11s %-17s %8s %6s%n",
                "Order ID", "Customer", "Restaurant", "Zone", "Status", "Total", "ETA"
        );
        for (int i = 0; i < limit; i++) {
            DeliveryOrder o = orders.get(i);
            System.out.printf(
                    Locale.ROOT,
                    "  %-10s %-16s %-22s %-11s %-17s $%7.2f %4dm%n",
                    o.orderId(),
                    clip(o.customerName(), 16),
                    clip(o.restaurantName(), 22),
                    clip(o.zone(), 11),
                    o.status().displayName(),
                    o.amountUsd(),
                    o.etaMinutes()
            );
        }
    }

    private static String clip(String value, int width) {
        return value.length() <= width ? value : value.substring(0, Math.max(0, width - 1)) + "~";
    }

    private static String safePreview(String raw) {
        if (raw == null) {
            return "";
        }
        return raw.length() <= 48 ? raw : raw.substring(0, 48) + "...(" + raw.length() + " chars)";
    }

    private static ParsedArgs parseArgs(String[] args) {
        ParsedArgs parsed = new ParsedArgs();
        for (String arg : args) {
            if (arg == null || arg.isBlank()) {
                continue;
            }
            if ("--help".equals(arg) || "-h".equals(arg)) {
                parsed.showHelp = true;
            } else if (arg.startsWith("--config=")) {
                parsed.configPath = arg.substring("--config=".length());
            } else if (arg.startsWith("--count=")) {
                parsed.countOverride = arg.substring("--count=".length());
            } else if (arg.startsWith("--query=")) {
                parsed.queryOverride = arg.substring("--query=".length());
            } else if (arg.startsWith("--status=")) {
                parsed.statusOverride = arg.substring("--status=".length());
            } else if (arg.startsWith("--zone=")) {
                parsed.zoneOverride = arg.substring("--zone=".length());
            } else {
                parsed.issues.add(new ValidationIssue(
                        ValidationIssue.Severity.WARNING,
                        "cli",
                        "Ignored unrecognized argument: '" + safePreview(arg) + "'."
                ));
            }
        }
        return parsed;
    }

    private static final class ParsedArgs {
        boolean showHelp;
        String configPath;
        String countOverride;
        String queryOverride;
        String statusOverride;
        String zoneOverride;
        final List<ValidationIssue> issues = new java.util.ArrayList<>();
    }
}
`,
  },
];

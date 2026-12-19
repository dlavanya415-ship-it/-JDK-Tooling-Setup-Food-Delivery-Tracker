package com.deliverytracker.config;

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

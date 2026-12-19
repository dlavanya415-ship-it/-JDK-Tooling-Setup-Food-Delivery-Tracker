package com.deliverytracker;

import com.deliverytracker.config.AppConfig;
import com.deliverytracker.config.ConfigLoader;
import com.deliverytracker.config.ConfigLoader.LoadResult;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ConfigLoaderTest {

    @Test
    void loadsClasspathConfigWithoutIssues() {
        LoadResult result = ConfigLoader.loadFromClasspath();
        assertEquals(25_000, result.config().recordCount());
        assertEquals(6, result.config().zones().size());
        assertFalse(result.hasIssues(), () -> "Unexpected issues: " + result.issues());
    }

    @Test
    void fallsBackToDefaultsWhenResourceMissing() {
        LoadResult result = ConfigLoader.loadFromClasspath("/does-not-exist.properties");
        assertEquals(AppConfig.DEFAULT_RECORD_COUNT, result.config().recordCount());
        assertTrue(result.hasIssues());
    }

    @Test
    void handlesNullPropertiesSafely() {
        LoadResult result = ConfigLoader.loadFromProperties(null, "test-null");
        assertEquals(AppConfig.DEFAULT_RECORD_COUNT, result.config().recordCount());
        assertTrue(result.hasIssues());
    }

    @Test
    void rejectsWrongTypesAndOutOfRangeValuesWithDefaults() {
        Properties props = new Properties();
        props.setProperty("dataset.recordCount", "not-a-number");
        props.setProperty("dataset.seed", "abc_seed");
        props.setProperty("filter.maxQueryLength", "-50");
        props.setProperty("filter.maxDisplayRows", "9999");
        props.setProperty("filter.defaultStatus", "TELEPORTED");
        props.setProperty("filter.defaultZone", "Mars");
        props.setProperty("benchmark.measuredRuns", "0");

        LoadResult result = ConfigLoader.loadFromProperties(props, "test-invalid");
        AppConfig cfg = result.config();

        assertEquals(AppConfig.DEFAULT_RECORD_COUNT, cfg.recordCount());
        assertEquals(AppConfig.DEFAULT_SEED, cfg.seed());
        assertEquals(AppConfig.DEFAULT_MAX_QUERY_LENGTH, cfg.maxQueryLength());
        assertEquals(AppConfig.DEFAULT_MAX_DISPLAY_ROWS, cfg.maxDisplayRows());
        assertEquals("ALL", cfg.defaultStatus());
        assertEquals("ALL", cfg.defaultZone());
        assertEquals(AppConfig.DEFAULT_MEASURED_RUNS, cfg.measuredRuns());
        assertTrue(result.issues().size() >= 7);
    }

    @Test
    void rejectsOversizedConfigFile(@TempDir Path tempDir) throws IOException {
        Path huge = tempDir.resolve("huge.properties");
        String filler = "app.name=" + "x".repeat(270_000);
        Files.writeString(huge, filler, StandardCharsets.UTF_8);

        LoadResult result = ConfigLoader.loadFromPath(huge);
        assertEquals(AppConfig.DEFAULT_RECORD_COUNT, result.config().recordCount());
        assertTrue(result.hasIssues());
    }

    @Test
    void rejectsTraversalPathAndNullPath() {
        LoadResult nullResult = ConfigLoader.loadFromPath(null);
        assertTrue(nullResult.hasIssues());

        LoadResult traversalResult = ConfigLoader.loadFromPath(Path.of("../secret.properties"));
        assertTrue(traversalResult.hasIssues());
        assertEquals(AppConfig.DEFAULT_RECORD_COUNT, traversalResult.config().recordCount());
    }

    @Test
    void handlesBlankAndDuplicateZones() {
        Properties props = new Properties();
        props.setProperty("dataset.zones", " , Downtown , Downtown , Harbor , ");
        LoadResult result = ConfigLoader.loadFromProperties(props, "test-zones");
        assertEquals(2, result.config().zones().size());
        assertEquals("Downtown", result.config().zones().getFirst());
    }
}

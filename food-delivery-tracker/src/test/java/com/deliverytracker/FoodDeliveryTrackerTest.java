package com.deliverytracker;

import com.deliverytracker.config.AppConfig;
import com.deliverytracker.model.DeliveryOrder;
import com.deliverytracker.model.DeliveryStatus;
import com.deliverytracker.service.BenchmarkSummary;
import com.deliverytracker.service.FilterCriteria;
import com.deliverytracker.service.FilterResult;
import com.deliverytracker.service.OrderFilter;
import com.deliverytracker.service.OrderGenerator;
import com.deliverytracker.service.OrderGenerator.SeedResult;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class FoodDeliveryTrackerTest {

    @Test
    void emptyDatasetFiltersGracefully() {
        AppConfig config = AppConfig.defaults();
        FilterResult result = OrderFilter.filter(List.of(), new FilterCriteria("Ramen", "DELIVERED", "Downtown"), config);

        assertTrue(result.valid());
        assertEquals(0, result.totalScanned());
        assertEquals(0, result.matches().size());
        assertTrue(result.elapsedNanos() >= 0L);
    }

    @Test
    void nullDatasetAndNullCriteriaDoNotCrash() {
        AppConfig config = AppConfig.defaults();

        FilterResult nullOrders = OrderFilter.filter(null, FilterCriteria.empty(), config);
        assertFalse(nullOrders.valid());
        assertTrue(nullOrders.matches().isEmpty());

        SeedResult small = OrderGenerator.generate(10, 42L, config.zones(), config.maxRecordCount());
        FilterResult nullCriteria = OrderFilter.filter(small.orders(), null, null);
        assertTrue(nullCriteria.valid());
        assertEquals(10, nullCriteria.matches().size());
        assertFalse(nullCriteria.issues().isEmpty());
    }

    @Test
    void generates25000DeterministicOrdersAndBenchmarksFilter() {
        AppConfig config = AppConfig.defaults();

        SeedResult first = OrderGenerator.generate(config);
        SeedResult second = OrderGenerator.generate(config);

        assertEquals(25_000, first.orders().size());
        assertEquals(first.orders().getFirst(), second.orders().getFirst());
        assertEquals(first.orders().getLast(), second.orders().getLast());
        assertTrue(first.elapsedNanos() > 0L);

        FilterCriteria criteria = new FilterCriteria("Ramen", "DELIVERED", "Downtown");
        FilterResult filtered = OrderFilter.filter(first.orders(), criteria, config);

        assertTrue(filtered.valid());
        assertEquals(25_000, filtered.totalScanned());
        assertTrue(filtered.elapsedNanos() > 0L);
        assertTrue(filtered.matches().stream().allMatch(o ->
                o.status() == DeliveryStatus.DELIVERED && "Downtown".equals(o.zone())));

        BenchmarkSummary summary = OrderFilter.benchmark(first.orders(), criteria, config, 2, 5);
        assertEquals(filtered.matches().size(), summary.matchCount());
        assertTrue(summary.minNanos() <= summary.medianNanos());
        assertTrue(summary.medianNanos() <= summary.maxNanos());
        // Generous ceiling so slow shared CI runners do not flake while catching O(n^2) regressions.
        assertTrue(summary.medianMillis() < 250.0, "Median filter exceeded 250 ms: " + summary.medianMillis());
    }

    @Test
    void rejectsOversizedQueryAndWrongTypeStatusAndZone() {
        AppConfig config = AppConfig.defaults();
        List<DeliveryOrder> orders = OrderGenerator.generate(100, 99L, config.zones(), config.maxRecordCount()).orders();

        String oversized = "a".repeat(config.maxQueryLength() + 1);
        FilterResult overResult = OrderFilter.filter(orders, new FilterCriteria(oversized, "ALL", "ALL"), config);
        assertFalse(overResult.valid());
        assertTrue(overResult.matches().isEmpty());

        FilterResult badStatus = OrderFilter.filter(orders, new FilterCriteria("", "FLYING_DRONE", "ALL"), config);
        assertFalse(badStatus.valid());
        assertTrue(badStatus.matches().isEmpty());

        FilterResult badZone = OrderFilter.filter(orders, new FilterCriteria("", "ALL", "Atlantis"), config);
        assertFalse(badZone.valid());
        assertTrue(badZone.matches().isEmpty());
    }

    @Test
    void clampsNegativeAndOversizedRecordCounts() {
        AppConfig config = AppConfig.defaults();

        SeedResult negative = OrderGenerator.generate(-25, 1L, config.zones(), 1_000);
        assertEquals(0, negative.orders().size());
        assertFalse(negative.issues().isEmpty());

        SeedResult oversized = OrderGenerator.generate(50_000, 1L, config.zones(), 1_000);
        assertEquals(1_000, oversized.orders().size());
        assertFalse(oversized.issues().isEmpty());
    }

    @Test
    void mainEntryPointHandlesWrongTypeArgsWithoutCrashing() {
        int code = Main.run(new String[]{
                "--count=not-a-number",
                "--status=UNKNOWN",
                "--zone=Nowhere",
                "--query=" + "z".repeat(200),
                "--unexpected-flag"
        });
        assertEquals(0, code);
    }
}

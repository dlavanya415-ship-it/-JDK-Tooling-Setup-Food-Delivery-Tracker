package com.deliverytracker.service;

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

package com.deliverytracker;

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

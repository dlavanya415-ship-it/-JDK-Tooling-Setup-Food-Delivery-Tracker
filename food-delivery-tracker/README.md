# Food Delivery Tracker — JDK 21 Maven Setup

A clean, production-ready **Level 17 JDK Tooling Setup** project for a Food Delivery Tracker built with **Java 21**, **Maven 3.9+**, **JUnit 5**, and **GitHub Actions CI**.

## 1. Project Layout

```text
food-delivery-tracker/
├── .github/workflows/ci.yml
├── .gitignore
├── pom.xml
├── run.sh
├── README.md
└── src/
    ├── main/
    │   ├── java/com/deliverytracker/
    │   │   ├── Main.java
    │   │   ├── config/
    │   │   │   ├── AppConfig.java
    │   │   │   ├── ConfigLoader.java
    │   │   │   └── ValidationIssue.java
    │   │   ├── model/
    │   │   │   ├── DeliveryOrder.java
    │   │   │   └── DeliveryStatus.java
    │   │   └── service/
    │   │       ├── BenchmarkSummary.java
    │   │       ├── FilterCriteria.java
    │   │       ├── FilterResult.java
    │   │       ├── OrderFilter.java
    │   │       └── OrderGenerator.java
    │   └── resources/
    │       └── config.properties
    └── test/java/com/deliverytracker/
        ├── ConfigLoaderTest.java
        └── FoodDeliveryTrackerTest.java
```

## 2. IntelliJ IDEA Setup (JDK 21)

1. Open IntelliJ IDEA and select **File -> Open...**, then choose `food-delivery-tracker/pom.xml` and click **Open as Project**.
2. Open **File -> Project Structure -> Project**:
   - **SDK**: select **JDK 21** (e.g., Eclipse Temurin 21).
   - **Language level**: **21 - Record patterns, pattern matching for switch**.
3. Open **Settings -> Build, Execution, Deployment -> Build Tools -> Maven**:
   - Confirm Maven auto-loads dependencies (`org.junit.jupiter:junit-jupiter:5.11.4`).
4. Run `com.deliverytracker.Main` directly from the editor gutter, or execute the Maven `test` lifecycle goal.

## 3. Git Tracking & Initialization Commands

```bash
cd food-delivery-tracker
git init -b main
git add .
git status
git commit -m "chore: initial JDK 21 Maven food delivery tracker setup"
# Optional: attach remote and push to trigger GitHub Actions CI
git remote add origin https://github.com/<your-user>/food-delivery-tracker.git
git push -u origin main
```

## 4. One-Command Build, Test & Run

```bash
chmod +x run.sh
./run.sh
```

Optional flags:

```bash
./run.sh --query=Ramen --status=DELIVERED --zone=Downtown
./run.sh --count=25000 --skip-tests
./run.sh --config=/path/to/custom.properties
./run.sh --skip-run
```

Direct Maven commands:

```bash
mvn -B clean test
mvn -B package
java -jar target/food-delivery-tracker-1.0.0.jar --query=Tacos --status=ALL --zone=ALL
```

## 5. Externalized Configuration (`src/main/resources/config.properties`)

| Property Key | Default | Valid Range / Values | Purpose |
| :--- | :--- | :--- | :--- |
| `app.name` | `Food Delivery Tracker` | 1–80 chars | Display name printed in CLI header |
| `dataset.recordCount` | `25000` | `0..limits.maxRecordCount` | Number of deterministic records to seed |
| `dataset.seed` | `20261219` | Any signed 64-bit `long` | PRNG seed for reproducible output |
| `dataset.zones` | `Downtown,Midtown,Harbor,University,Westside,Eastgate` | 1–32 CSV entries (<=40 chars each) | Valid delivery zones |
| `filter.defaultQuery` | *(empty)* | `0..filter.maxQueryLength` | Startup search query |
| `filter.defaultStatus` | `ALL` | `ALL` or `DeliveryStatus` enum | Startup status filter |
| `filter.defaultZone` | `ALL` | `ALL` or member of `dataset.zones` | Startup zone filter |
| `filter.maxQueryLength` | `128` | `1..512` | Hard upper bound on query length |
| `filter.maxDisplayRows` | `12` | `1..100` | Console preview row limit |
| `limits.maxRecordCount` | `200000` | `1..1000000` | Memory guard for record generation |
| `limits.maxConfigBytes` | `65536` | `1024..262144` | File size guard for external configs |
| `benchmark.warmupRuns` | `3` | `0..20` | JIT warmup passes before measurement |
| `benchmark.measuredRuns` | `7` | `1..50` | Measured filter passes using `System.nanoTime()` |

## 6. Measured Seed & Filter Timings (`System.nanoTime()`)

> Note: This project was generated inside a browser/Node.js workspace where `java` and `mvn` are not pre-installed. Run `./run.sh` on your local JDK 21 machine to capture true JVM timings and replace the placeholder cells below.

| Scenario | Records | Warmup / Runs | Seed (ms) | Filter Min (ms) | Filter Median (ms) | Filter Max (ms) |
| :--- | ---: | :---: | :---: | :---: | :---: | :---: |
| Unfiltered baseline | 25,000 | 3 / 7 | *(run ./run.sh)* | *(run ./run.sh)* | *(run ./run.sh)* | *(run ./run.sh)* |
| Query `Ramen`, Status `DELIVERED`, Zone `Downtown` | 25,000 | 3 / 7 | *(run ./run.sh)* | *(run ./run.sh)* | *(run ./run.sh)* | *(run ./run.sh)* |
| Empty dataset edge case | 0 | 0 / 1 | *(run ./run.sh)* | *(run ./run.sh)* | *(run ./run.sh)* | *(run ./run.sh)* |

## 7. Architecture & Design Notes

- **Immutable Data Models**: `DeliveryOrder`, `AppConfig`, `FilterCriteria`, `FilterResult`, `BenchmarkSummary`, and `ValidationIssue` are implemented as JDK 21 `record` types to prevent accidental mutation across passes.
- **Deterministic Seeding**: `OrderGenerator` uses `java.util.SplittableRandom` with a configurable seed so benchmark comparisons remain reproducible across developers and CI runs.
- **Non-Crashing Validation**: Invalid, null, blank, wrong-type, or oversized inputs never bubble out as uncaught exceptions; every stage returns structured `ValidationIssue` entries with clear warnings/errors.
- **Linear, Zero-Regex Filtering**: `OrderFilter` avoids regex compilation and matches substrings via `String.regionMatches(true, ...)`, keeping GC allocations low and eliminating catastrophic backtracking risk.
- **CI Integration**: `.github/workflows/ci.yml` executes automatically on every `git push`, running `mvn -B clean test package`, a CLI smoke test, and uploading Surefire reports.

## 8. Security Check

| Control | Implementation |
| :--- | :--- |
| No hardcoded secrets | Zero API keys, tokens, or credentials exist in code or `config.properties`. |
| Externalized configuration | All runtime knobs live in `src/main/resources/config.properties` or `--config=<path>`. |
| Path traversal guard | `ConfigLoader.loadFromPath` rejects `..` segments and verifies regular files. |
| Bounded resource reads | Config reads are capped via `readNBytes(maxBytes + 1)`; dataset count is clamped via `limits.maxRecordCount`. |
| ReDoS prevention | Zero regex usage in user query filtering. |
| Input bounds & type validation | Strict parsing for ints, longs, enums, zones, and `maxQueryLength`. |
| Minimal dependency footprint | Zero runtime third-party dependencies; only JUnit 5 (`test` scope). |
| Safe compiler defaults | Maven compiler runs with `-Xlint:all` and explicit UTF-8 + `release=21`. |

## 9. Trade-Offs Report

- **Linear Scan vs. Inverted Index (25k records)**: A linear scan over 25,000 immutable records uses negligible extra memory, stays trivial to audit, and finishes in single-digit milliseconds on JDK 21. At 500k+ records or sub-millisecond SLA requirements, introduce a pre-tokenized inverted index or embedded SQLite/PostgreSQL FTS.
- **Properties File vs. YAML/JSON**: `java.util.Properties` requires zero runtime libraries and ships with the JDK. Complex nested schemas would justify Jackson/SnakeYAML later.
- **Clamping vs. Fail-Fast on Bad Config**: This tracker falls back to safe defaults with explicit `WARNING`/`ERROR` messages so CLI exploration never crashes unexpectedly. Strict production services serving financial state should fail fast during startup when critical keys fail validation.
- **Zero-Allocation `regionMatches` vs. Full Unicode Collation**: `regionMatches(true, ...)` avoids per-row string allocations and is ideal for ASCII/Latin delivery data. Internationalized search across accented scripts should adopt `java.text.Collator` or normalized search fields.
- **Maven vs. Gradle**: Maven's declarative XML lifecycle and ubiquitous IntelliJ IDEA / CI caching keep tooling predictable for Level 17 onboarding.

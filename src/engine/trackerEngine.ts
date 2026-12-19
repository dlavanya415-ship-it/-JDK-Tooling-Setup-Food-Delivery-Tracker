export type DeliveryStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export const ALL_STATUSES: DeliveryStatus[] = [
  'PENDING',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

export const STATUS_DISPLAY: Record<DeliveryStatus, string> = {
  PENDING: 'Pending',
  PREPARING: 'Preparing',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export interface DeliveryOrder {
  orderId: string;
  customerName: string;
  restaurantName: string;
  dishSummary: string;
  zone: string;
  status: DeliveryStatus;
  amountCents: number;
  etaMinutes: number;
  createdAtIso: string;
  searchIndex: string;
}

export interface ValidationIssue {
  severity: 'WARNING' | 'ERROR';
  field: string;
  message: string;
}

export interface AppConfig {
  appName: string;
  recordCount: number;
  seed: number;
  zones: string[];
  defaultQuery: string;
  defaultStatus: string;
  defaultZone: string;
  maxQueryLength: number;
  maxDisplayRows: number;
  maxRecordCount: number;
  maxConfigBytes: number;
  warmupRuns: number;
  measuredRuns: number;
}

export const DEFAULT_ZONES = [
  'Downtown',
  'Midtown',
  'Harbor',
  'University',
  'Westside',
  'Eastgate',
];

export const HARD_MAX_CONFIG_BYTES = 262_144;

export function defaultConfig(): AppConfig {
  return {
    appName: 'Food Delivery Tracker',
    recordCount: 25_000,
    seed: 20261219,
    zones: [...DEFAULT_ZONES],
    defaultQuery: '',
    defaultStatus: 'ALL',
    defaultZone: 'ALL',
    maxQueryLength: 128,
    maxDisplayRows: 12,
    maxRecordCount: 200_000,
    maxConfigBytes: 65_536,
    warmupRuns: 3,
    measuredRuns: 7,
  };
}

export interface ConfigLoadResult {
  config: AppConfig;
  source: string;
  bytes: number;
  parsedKeys: number;
  issues: ValidationIssue[];
}

export function parseStatus(raw: string | null | undefined): DeliveryStatus | null {
  if (!raw || !raw.trim()) return null;
  const normalized = raw.trim().toUpperCase().replace(/-/g, '_').replace(/ /g, '_');
  return (ALL_STATUSES as string[]).includes(normalized)
    ? (normalized as DeliveryStatus)
    : null;
}

function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max)}...`;
}

export function parsePropertiesText(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('!')) {
      continue;
    }
    const eqIdx = trimmed.indexOf('=');
    const colonIdx = trimmed.indexOf(':');
    let sepIdx = -1;
    if (eqIdx >= 0 && colonIdx >= 0) {
      sepIdx = Math.min(eqIdx, colonIdx);
    } else {
      sepIdx = Math.max(eqIdx, colonIdx);
    }
    if (sepIdx <= 0) continue;
    const key = trimmed.slice(0, sepIdx).trim();
    const val = trimmed.slice(sepIdx + 1).trim();
    result[key] = val;
  }
  return result;
}

export function loadAndValidateConfig(
  propertiesText: string | null | undefined,
  source = 'src/main/resources/config.properties',
): ConfigLoadResult {
  const issues: ValidationIssue[] = [];
  const defaults = defaultConfig();

  if (propertiesText == null) {
    issues.push({
      severity: 'WARNING',
      field: 'config',
      message: 'Properties input was null; using safe built-in defaults.',
    });
    return { config: defaults, source: 'defaults (null input)', bytes: 0, parsedKeys: 0, issues };
  }

  const bytes = new TextEncoder().encode(propertiesText).length;
  if (bytes > HARD_MAX_CONFIG_BYTES) {
    issues.push({
      severity: 'ERROR',
      field: 'config.size',
      message: `Configuration '${source}' exceeds maximum allowed size of ${HARD_MAX_CONFIG_BYTES.toLocaleString()} bytes (${bytes.toLocaleString()} bytes); using defaults.`,
    });
    return { config: defaults, source: 'defaults (oversized file)', bytes, parsedKeys: 0, issues };
  }

  const props = parsePropertiesText(propertiesText);
  const parsedKeys = Object.keys(props).length;

  const readString = (key: string, fallback: string, maxLen: number): string => {
    const raw = props[key];
    if (raw == null) return fallback;
    const trimmed = raw.trim();
    if (!trimmed) return fallback;
    if (trimmed.length > maxLen) {
      issues.push({
        severity: 'WARNING',
        field: key,
        message: `Value length ${trimmed.length} exceeds max ${maxLen}; using default.`,
      });
      return fallback;
    }
    return trimmed;
  };

  const readInt = (key: string, fallback: number, min: number, max: number): number => {
    const raw = props[key];
    if (raw == null || !raw.trim()) return fallback;
    const trimmed = raw.trim();
    if (!/^-?\d+$/.test(trimmed)) {
      issues.push({
        severity: 'WARNING',
        field: key,
        message: `Expected integer but got '${truncate(trimmed, 32)}'; using default ${fallback}.`,
      });
      return fallback;
    }
    const parsed = Number.parseInt(trimmed, 10);
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
      issues.push({
        severity: 'WARNING',
        field: key,
        message: `Value ${trimmed} outside allowed range [${min}, ${max}]; using default ${fallback}.`,
      });
      return fallback;
    }
    return parsed;
  };

  const readZones = (key: string, fallback: string[]): string[] => {
    const raw = props[key];
    if (raw == null || !raw.trim()) return [...fallback];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const part of raw.split(',')) {
      const zone = part.trim();
      if (!zone) continue;
      if (zone.length > 40) {
        issues.push({
          severity: 'WARNING',
          field: key,
          message: `Ignored zone exceeding 40 characters: '${truncate(zone, 24)}...'.`,
        });
        continue;
      }
      if (!seen.has(zone)) {
        seen.add(zone);
        out.push(zone);
      }
      if (out.length >= 32) {
        issues.push({
          severity: 'WARNING',
          field: key,
          message: 'Capped configured zones at 32 entries.',
        });
        break;
      }
    }
    if (out.length === 0) {
      issues.push({
        severity: 'WARNING',
        field: key,
        message: 'No valid zones configured; using defaults.',
      });
      return [...fallback];
    }
    return out;
  };

  const appName = readString('app.name', defaults.appName, 80);
  const maxConfigBytes = readInt(
    'limits.maxConfigBytes',
    defaults.maxConfigBytes,
    1_024,
    HARD_MAX_CONFIG_BYTES,
  );
  const maxRecordCount = readInt(
    'limits.maxRecordCount',
    defaults.maxRecordCount,
    1,
    1_000_000,
  );
  const recordCount = readInt('dataset.recordCount', defaults.recordCount, 0, maxRecordCount);
  const seed = readInt('dataset.seed', defaults.seed, -2_147_483_648, 2_147_483_647);
  const zones = readZones('dataset.zones', defaults.zones);
  const maxQueryLength = readInt('filter.maxQueryLength', defaults.maxQueryLength, 1, 512);
  const defaultQuery = readString('filter.defaultQuery', '', maxQueryLength);

  let defaultStatus = 'ALL';
  const rawStatus = props['filter.defaultStatus'];
  if (rawStatus && rawStatus.trim() && rawStatus.trim().toUpperCase() !== 'ALL') {
    const parsedStatus = parseStatus(rawStatus);
    if (parsedStatus) {
      defaultStatus = parsedStatus;
    } else {
      issues.push({
        severity: 'WARNING',
        field: 'filter.defaultStatus',
        message: `Unknown status '${truncate(rawStatus.trim(), 32)}'; using default 'ALL'.`,
      });
    }
  }

  let defaultZone = 'ALL';
  const rawZone = props['filter.defaultZone'];
  if (rawZone && rawZone.trim() && rawZone.trim().toUpperCase() !== 'ALL') {
    const match = zones.find((z) => z.toLowerCase() === rawZone.trim().toLowerCase());
    if (match) {
      defaultZone = match;
    } else {
      issues.push({
        severity: 'WARNING',
        field: 'filter.defaultZone',
        message: `Zone '${truncate(rawZone.trim(), 32)}' not in dataset.zones; using default 'ALL'.`,
      });
    }
  }

  const maxDisplayRows = readInt('filter.maxDisplayRows', defaults.maxDisplayRows, 1, 100);
  const warmupRuns = readInt('benchmark.warmupRuns', defaults.warmupRuns, 0, 20);
  const measuredRuns = readInt('benchmark.measuredRuns', defaults.measuredRuns, 1, 50);

  if (bytes > maxConfigBytes) {
    issues.push({
      severity: 'WARNING',
      field: 'limits.maxConfigBytes',
      message: `Config size (${bytes} B) exceeds configured limits.maxConfigBytes (${maxConfigBytes} B).`,
    });
  }

  return {
    config: {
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
      measuredRuns,
    },
    source,
    bytes,
    parsedKeys,
    issues,
  };
}

const FIRST_NAMES = [
  'Aarav', 'Maya', 'Liam', 'Sofia', 'Noah', 'Priya', 'Ethan', 'Hannah',
  'Daniel', 'Zara', 'Lucas', 'Nadia', 'Oliver', 'Ananya', 'Mateo', 'Chloe',
];

const LAST_NAMES = [
  'Patel', 'Rivera', 'Kim', 'Bennett', 'Singh', 'Morales', 'Chen', 'Foster',
  'Brooks', 'Nair', 'Alvarez', 'Hughes', 'Sharma', 'Park', 'Reed', 'Gomez',
];

const RESTAURANTS = [
  'Saffron Table', 'Harbor Noodle House', 'Woodfire Bistro', 'Green Bowl Co',
  'Cedar Street Tacos', 'Koi Ramen Bar', 'Copper Kettle Curry', 'Brick Oven Pizza',
  'Linden Bakery', 'Sunburst Falafel', 'Bamboo Dumplings', 'North Pier Burgers',
];

const DISHES = [
  'Spicy Tonkotsu Ramen', 'Paneer Tikka Bowl', 'Margherita Flatbread', 'Crispy Tofu Wrap',
  'Smoked Brisket Tacos', 'Harvest Grain Salad', 'Garlic Butter Udon', 'Falafel Mezze Box',
  'Chicken Biryani', 'Pork Soup Dumplings', 'Classic Smash Burger', 'Roasted Veggie Pasta',
];

const STATUS_POOL: DeliveryStatus[] = [
  'DELIVERED',
  'DELIVERED',
  'DELIVERED',
  'OUT_FOR_DELIVERY',
  'OUT_FOR_DELIVERY',
  'PREPARING',
  'PREPARING',
  'PENDING',
  'CANCELLED',
];

const BASE_EPOCH_MS = Date.parse('2026-12-19T08:00:00Z');

// Fast deterministic PRNG (Mulberry32) mirroring deterministic SplittableRandom seeding
function createPrng(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedResult {
  orders: DeliveryOrder[];
  elapsedMs: number;
  elapsedNanos: number;
  issues: ValidationIssue[];
}

export function generateOrders(
  requestedCount: number,
  seed: number,
  zones: string[],
  maxAllowedCount = 200_000,
): SeedResult {
  const start = performance.now();
  const issues: ValidationIssue[] = [];
  const safeMax = maxAllowedCount <= 0 ? 200_000 : maxAllowedCount;

  let effectiveCount = Number.isFinite(requestedCount) ? Math.trunc(requestedCount) : 0;
  if (effectiveCount < 0) {
    issues.push({
      severity: 'WARNING',
      field: 'dataset.recordCount',
      message: `Negative record count ${requestedCount} clamped to 0.`,
    });
    effectiveCount = 0;
  } else if (effectiveCount > safeMax) {
    issues.push({
      severity: 'WARNING',
      field: 'dataset.recordCount',
      message: `Record count ${requestedCount} exceeds limit ${safeMax}; clamped to ${safeMax}.`,
    });
    effectiveCount = safeMax;
  }

  const effectiveZones = !zones || zones.length === 0 ? DEFAULT_ZONES : zones;
  if (!zones || zones.length === 0) {
    issues.push({
      severity: 'WARNING',
      field: 'dataset.zones',
      message: 'Zones list was empty; using default delivery zones.',
    });
  }

  const nextRand = createPrng(seed);
  const orders: DeliveryOrder[] = new Array(effectiveCount);
  const zLen = effectiveZones.length;

  for (let i = 0; i < effectiveCount; i++) {
    const orderId = `ORD-${100_001 + i}`;
    const customerName = `${FIRST_NAMES[(nextRand() * FIRST_NAMES.length) | 0]} ${
      LAST_NAMES[(nextRand() * LAST_NAMES.length) | 0]
    }`;
    const restaurantName = RESTAURANTS[(nextRand() * RESTAURANTS.length) | 0];
    const dishSummary = DISHES[(nextRand() * DISHES.length) | 0];
    const zone = effectiveZones[(nextRand() * zLen) | 0];
    const status = STATUS_POOL[(nextRand() * STATUS_POOL.length) | 0];
    const amountCents = 850 + ((nextRand() * 6_650) | 0);
    const etaMinutes =
      status === 'DELIVERED' || status === 'CANCELLED' ? 0 : 10 + ((nextRand() * 46) | 0);
    const createdAtIso = new Date(BASE_EPOCH_MS - ((nextRand() * 2_880) | 0) * 60_000).toISOString();
    const searchIndex = `${orderId}|${customerName}|${restaurantName}|${dishSummary}|${zone}`.toLowerCase();

    orders[i] = {
      orderId,
      customerName,
      restaurantName,
      dishSummary,
      zone,
      status,
      amountCents,
      etaMinutes,
      createdAtIso,
      searchIndex,
    };
  }

  const elapsedMs = performance.now() - start;
  return {
    orders,
    elapsedMs,
    elapsedNanos: Math.round(elapsedMs * 1_000_000),
    issues,
  };
}

export interface FilterCriteria {
  query: string | null;
  statusRaw: string | null;
  zoneRaw: string | null;
}

export interface FilterResult {
  matches: DeliveryOrder[];
  totalScanned: number;
  elapsedMs: number;
  elapsedNanos: number;
  valid: boolean;
  issues: ValidationIssue[];
}

export function filterOrders(
  orders: DeliveryOrder[] | null,
  criteria: FilterCriteria | null,
  config: AppConfig | null,
): FilterResult {
  const start = performance.now();
  const issues: ValidationIssue[] = [];
  const safeConfig = config ?? defaultConfig();

  if (orders == null) {
    issues.push({
      severity: 'ERROR',
      field: 'orders',
      message: 'Order dataset was null; returning empty match list safely.',
    });
    const elapsedMs = performance.now() - start;
    return { matches: [], totalScanned: 0, elapsedMs, elapsedNanos: Math.round(elapsedMs * 1_000_000), valid: false, issues };
  }

  const safeCriteria: FilterCriteria = criteria ?? { query: '', statusRaw: 'ALL', zoneRaw: 'ALL' };
  if (criteria == null) {
    issues.push({
      severity: 'WARNING',
      field: 'criteria',
      message: 'Filter criteria was null; using default unfiltered criteria.',
    });
  }

  const query = (safeCriteria.query ?? '').trim();
  if (query.length > safeConfig.maxQueryLength) {
    issues.push({
      severity: 'ERROR',
      field: 'query',
      message: `Query length ${query.length} exceeds limit of ${safeConfig.maxQueryLength} characters.`,
    });
    const elapsedMs = performance.now() - start;
    return { matches: [], totalScanned: 0, elapsedMs, elapsedNanos: Math.round(elapsedMs * 1_000_000), valid: false, issues };
  }

  const statusRaw = (safeCriteria.statusRaw ?? '').trim() || 'ALL';
  let targetStatus: DeliveryStatus | null = null;
  if (statusRaw.toUpperCase() !== 'ALL') {
    const parsed = parseStatus(statusRaw);
    if (!parsed) {
      issues.push({
        severity: 'ERROR',
        field: 'status',
        message: `Invalid status '${truncate(statusRaw, 32)}'. Expected ALL or one of: ${ALL_STATUSES.join(', ')}.`,
      });
      const elapsedMs = performance.now() - start;
      return { matches: [], totalScanned: 0, elapsedMs, elapsedNanos: Math.round(elapsedMs * 1_000_000), valid: false, issues };
    }
    targetStatus = parsed;
  }

  const zoneRaw = (safeCriteria.zoneRaw ?? '').trim() || 'ALL';
  let targetZoneLower: string | null = null;
  if (zoneRaw.toUpperCase() !== 'ALL') {
    const found = safeConfig.zones.find((z) => z.toLowerCase() === zoneRaw.toLowerCase());
    if (!found) {
      issues.push({
        severity: 'ERROR',
        field: 'zone',
        message: `Unknown zone '${truncate(zoneRaw, 32)}'. Configured zones: ${safeConfig.zones.join(', ')}.`,
      });
      const elapsedMs = performance.now() - start;
      return { matches: [], totalScanned: 0, elapsedMs, elapsedNanos: Math.round(elapsedMs * 1_000_000), valid: false, issues };
    }
    targetZoneLower = found.toLowerCase();
  }

  const lowerQuery = query.toLowerCase();
  const hasQuery = lowerQuery.length > 0;
  const matches: DeliveryOrder[] = [];

  for (let i = 0; i < orders.length; i++) {
    const order = orders[i];
    if (!order) continue;
    if (targetStatus !== null && order.status !== targetStatus) continue;
    if (targetZoneLower !== null && order.zone.toLowerCase() !== targetZoneLower) continue;
    if (hasQuery && !order.searchIndex.includes(lowerQuery)) continue;
    matches.push(order);
  }

  const elapsedMs = performance.now() - start;
  return {
    matches,
    totalScanned: orders.length,
    elapsedMs,
    elapsedNanos: Math.round(elapsedMs * 1_000_000),
    valid: true,
    issues,
  };
}

export interface BenchmarkSummary {
  warmupRuns: number;
  measuredRuns: number;
  matchCount: number;
  minMs: number;
  medianMs: number;
  avgMs: number;
  maxMs: number;
  samplesMs: number[];
}

export function benchmarkFilter(
  orders: DeliveryOrder[],
  criteria: FilterCriteria,
  config: AppConfig,
  warmupRuns: number,
  measuredRuns: number,
): BenchmarkSummary {
  const safeWarmup = Math.max(0, warmupRuns);
  const safeMeasured = Math.max(1, measuredRuns);

  for (let i = 0; i < safeWarmup; i++) {
    filterOrders(orders, criteria, config);
  }

  const samplesMs: number[] = [];
  let sum = 0;
  let lastCount = 0;

  for (let i = 0; i < safeMeasured; i++) {
    const res = filterOrders(orders, criteria, config);
    samplesMs.push(res.elapsedMs);
    sum += res.elapsedMs;
    lastCount = res.matches.length;
  }

  const sorted = [...samplesMs].sort((a, b) => a - b);
  return {
    warmupRuns: safeWarmup,
    measuredRuns: safeMeasured,
    matchCount: lastCount,
    minMs: sorted[0],
    medianMs: sorted[Math.floor(sorted.length / 2)],
    avgMs: sum / safeMeasured,
    maxMs: sorted[sorted.length - 1],
    samplesMs,
  };
}

export interface TestCaseResult {
  suite: 'ConfigLoaderTest' | 'FoodDeliveryTrackerTest';
  name: string;
  category: 'Config & Guards' | 'Empty Dataset' | '25k Benchmark' | 'Invalid Inputs';
  passed: boolean;
  elapsedMs: number;
  detail: string;
}

function runCase(
  suite: TestCaseResult['suite'],
  name: string,
  category: TestCaseResult['category'],
  fn: () => string,
): TestCaseResult {
  const start = performance.now();
  try {
    const detail = fn();
    return { suite, name, category, passed: true, elapsedMs: performance.now() - start, detail };
  } catch (err) {
    return {
      suite,
      name,
      category,
      passed: false,
      elapsedMs: performance.now() - start,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

function assert(cond: boolean, message: string): void {
  if (!cond) throw new Error(message);
}

export function runMirroredJunitSuite(defaultPropertiesText: string): TestCaseResult[] {
  const cfg = defaultConfig();

  return [
    runCase('ConfigLoaderTest', 'loadsClasspathConfigWithoutIssues', 'Config & Guards', () => {
      const res = loadAndValidateConfig(defaultPropertiesText);
      assert(res.config.recordCount === 25_000, `Expected 25000, got ${res.config.recordCount}`);
      assert(res.config.zones.length === 6, `Expected 6 zones, got ${res.config.zones.length}`);
      assert(res.issues.length === 0, `Unexpected issues: ${res.issues.map((i) => i.message).join('; ')}`);
      return `Loaded ${res.parsedKeys} keys (${res.bytes} bytes), 0 issues.`;
    }),
    runCase('ConfigLoaderTest', 'fallsBackToDefaultsWhenEmpty', 'Config & Guards', () => {
      const res = loadAndValidateConfig('');
      assert(res.config.recordCount === 25_000, 'Expected default recordCount');
      assert(res.config.maxQueryLength === 128, 'Expected default maxQueryLength');
      return 'Empty config safely populated all 13 default fields.';
    }),
    runCase('ConfigLoaderTest', 'handlesNullPropertiesSafely', 'Invalid Inputs', () => {
      const res = loadAndValidateConfig(null);
      assert(res.config.recordCount === 25_000, 'Expected default recordCount');
      assert(res.issues.length >= 1, 'Expected warning for null properties');
      return `Returned safe defaults with ${res.issues.length} warning.`;
    }),
    runCase('ConfigLoaderTest', 'rejectsWrongTypesAndOutOfRangeValues', 'Invalid Inputs', () => {
      const bad = [
        'dataset.recordCount=not-a-number',
        'dataset.seed=abc_seed',
        'filter.maxQueryLength=-50',
        'filter.maxDisplayRows=9999',
        'filter.defaultStatus=TELEPORTED',
        'filter.defaultZone=Mars',
        'benchmark.measuredRuns=0',
      ].join('\n');
      const res = loadAndValidateConfig(bad);
      assert(res.config.recordCount === 25_000, 'recordCount did not fall back');
      assert(res.config.maxQueryLength === 128, 'maxQueryLength did not fall back');
      assert(res.config.maxDisplayRows === 12, 'maxDisplayRows did not fall back');
      assert(res.config.defaultStatus === 'ALL', 'defaultStatus did not fall back');
      assert(res.config.defaultZone === 'ALL', 'defaultZone did not fall back');
      assert(res.config.measuredRuns === 7, 'measuredRuns did not fall back');
      assert(res.issues.length >= 7, `Expected >=7 warnings, got ${res.issues.length}`);
      return `Caught ${res.issues.length} invalid settings and applied safe defaults.`;
    }),
    runCase('ConfigLoaderTest', 'rejectsOversizedConfigFile', 'Config & Guards', () => {
      const huge = `app.name=${'x'.repeat(270_000)}`;
      const res = loadAndValidateConfig(huge);
      assert(res.config.recordCount === 25_000, 'Expected default fallback');
      assert(res.issues.some((i) => i.severity === 'ERROR'), 'Expected ERROR for oversized file');
      return `Blocked ${res.bytes.toLocaleString()} byte config cleanly (> 262,144 B guard).`;
    }),
    runCase('ConfigLoaderTest', 'handlesBlankAndDuplicateZones', 'Config & Guards', () => {
      const res = loadAndValidateConfig('dataset.zones= , Downtown , Downtown , Harbor , ');
      assert(res.config.zones.length === 2, `Expected 2 zones, got ${res.config.zones.length}`);
      assert(res.config.zones[0] === 'Downtown', 'Expected Downtown first');
      return 'Deduplicated zones to [Downtown, Harbor].';
    }),
    runCase('FoodDeliveryTrackerTest', 'emptyDatasetFiltersGracefully', 'Empty Dataset', () => {
      const res = filterOrders([], { query: 'Ramen', statusRaw: 'DELIVERED', zoneRaw: 'Downtown' }, cfg);
      assert(res.valid, 'Expected valid result');
      assert(res.totalScanned === 0 && res.matches.length === 0, 'Expected 0 matches');
      assert(res.elapsedMs >= 0, 'Expected non-negative duration');
      return `Scanned 0 records in ${res.elapsedMs.toFixed(3)} ms without error.`;
    }),
    runCase('FoodDeliveryTrackerTest', 'nullDatasetAndNullCriteriaDoNotCrash', 'Invalid Inputs', () => {
      const nullOrders = filterOrders(null, { query: '', statusRaw: 'ALL', zoneRaw: 'ALL' }, cfg);
      assert(!nullOrders.valid && nullOrders.matches.length === 0, 'Null orders must be invalid + empty');
      const sample = generateOrders(10, 42, cfg.zones, cfg.maxRecordCount).orders;
      const nullCriteria = filterOrders(sample, null, null);
      assert(nullCriteria.valid && nullCriteria.matches.length === 10, 'Null criteria should return all 10');
      assert(nullCriteria.issues.length >= 1, 'Expected warning for null criteria');
      return 'Null dataset & null criteria handled cleanly without exceptions.';
    }),
    runCase('FoodDeliveryTrackerTest', 'generates25000DeterministicOrders', '25k Benchmark', () => {
      const first = generateOrders(25_000, cfg.seed, cfg.zones, cfg.maxRecordCount);
      const second = generateOrders(25_000, cfg.seed, cfg.zones, cfg.maxRecordCount);
      assert(first.orders.length === 25_000, 'Expected 25,000 orders');
      assert(first.orders[0].orderId === second.orders[0].orderId, 'First order ID mismatch');
      assert(first.orders[24_999].customerName === second.orders[24_999].customerName, 'Last order mismatch');
      return `Seeded 25,000 identical orders in ${first.elapsedMs.toFixed(2)} ms.`;
    }),
    runCase('FoodDeliveryTrackerTest', 'benchmarks25000RecordFilter', '25k Benchmark', () => {
      const seed = generateOrders(25_000, cfg.seed, cfg.zones, cfg.maxRecordCount);
      const criteria: FilterCriteria = { query: 'Ramen', statusRaw: 'DELIVERED', zoneRaw: 'Downtown' };
      const summary = benchmarkFilter(seed.orders, criteria, cfg, 2, 5);
      assert(summary.minMs <= summary.medianMs && summary.medianMs <= summary.maxMs, 'Invalid summary order');
      assert(summary.medianMs < 250, `Median exceeded 250 ms: ${summary.medianMs.toFixed(2)} ms`);
      return `Matched ${summary.matchCount.toLocaleString()} / 25,000 — median ${summary.medianMs.toFixed(3)} ms (min ${summary.minMs.toFixed(3)}, max ${summary.maxMs.toFixed(3)}).`;
    }),
    runCase('FoodDeliveryTrackerTest', 'rejectsOversizedQuery', 'Invalid Inputs', () => {
      const orders = generateOrders(100, 99, cfg.zones, cfg.maxRecordCount).orders;
      const hugeQuery = 'a'.repeat(cfg.maxQueryLength + 1);
      const res = filterOrders(orders, { query: hugeQuery, statusRaw: 'ALL', zoneRaw: 'ALL' }, cfg);
      assert(!res.valid && res.matches.length === 0, 'Expected rejection of oversized query');
      return `Blocked ${hugeQuery.length}-char query (limit ${cfg.maxQueryLength}).`;
    }),
    runCase('FoodDeliveryTrackerTest', 'rejectsWrongTypeStatusAndZone', 'Invalid Inputs', () => {
      const orders = generateOrders(100, 99, cfg.zones, cfg.maxRecordCount).orders;
      const badStatus = filterOrders(orders, { query: '', statusRaw: 'FLYING_DRONE', zoneRaw: 'ALL' }, cfg);
      const badZone = filterOrders(orders, { query: '', statusRaw: 'ALL', zoneRaw: 'Atlantis' }, cfg);
      assert(!badStatus.valid && !badZone.valid, 'Expected both filters to fail validation');
      return 'Rejected unknown status FLYING_DRONE and zone Atlantis safely.';
    }),
    runCase('FoodDeliveryTrackerTest', 'clampsNegativeAndOversizedRecordCounts', 'Invalid Inputs', () => {
      const neg = generateOrders(-25, 1, cfg.zones, 1_000);
      const huge = generateOrders(50_000, 1, cfg.zones, 1_000);
      assert(neg.orders.length === 0 && neg.issues.length >= 1, 'Negative count not clamped');
      assert(huge.orders.length === 1_000 && huge.issues.length >= 1, 'Oversized count not clamped');
      return 'Clamped -25 -> 0 and 50,000 -> 1,000 with explicit warnings.';
    }),
  ];
}

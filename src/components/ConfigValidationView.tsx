import { useMemo, useState } from 'react';
import { CheckCircle2, AlertTriangle, Play } from 'lucide-react';
import { DEFAULT_CONFIG_PROPERTIES } from '../data/projectFiles';
import { loadAndValidateConfig, type AppConfig } from '../engine/trackerEngine';

interface ConfigValidationViewProps {
  rawConfigText: string;
  onRawConfigChange: (nextText: string) => void;
  onApplyConfig: (config: AppConfig) => void;
}

const PRESETS: { id: string; label: string; text: string }[] = [
  {
    id: 'valid',
    label: 'Valid 25k Default',
    text: DEFAULT_CONFIG_PROPERTIES,
  },
  {
    id: 'wrong-type',
    label: 'Wrong Types',
    text: `# Deliberate wrong-type & unknown enum inputs
app.name=Food Delivery Tracker
dataset.recordCount=not-a-number
dataset.seed=abc_seed
dataset.zones=Downtown,Midtown,Harbor
filter.defaultStatus=TELEPORTED
filter.defaultZone=Mars
filter.maxQueryLength=invalid
benchmark.measuredRuns=zero`,
  },
  {
    id: 'bounds',
    label: 'Out-of-Range',
    text: `# Negative and oversized numeric values
dataset.recordCount=-500
limits.maxRecordCount=999999999
filter.maxQueryLength=-12
filter.maxDisplayRows=5000
benchmark.warmupRuns=99
benchmark.measuredRuns=0`,
  },
  {
    id: 'missing',
    label: 'Empty / Defaults',
    text: `# All keys omitted — verifies safe fallback defaults\n`,
  },
  {
    id: 'oversized',
    label: 'Oversized (>256 KB)',
    text: `app.name=${'x'.repeat(270_000)}`,
  },
];

export function ConfigValidationView({
  rawConfigText,
  onRawConfigChange,
  onApplyConfig,
}: ConfigValidationViewProps) {
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);

  const preview = useMemo(
    () => loadAndValidateConfig(rawConfigText, 'src/main/resources/config.properties'),
    [rawConfigText],
  );

  const handleApply = () => {
    onApplyConfig(preview.config);
    setAppliedNotice(
      `Applied ${preview.config.recordCount.toLocaleString()} records (${preview.issues.length} warning${preview.issues.length === 1 ? '' : 's'}) to Live Tracker.`,
    );
    window.setTimeout(() => setAppliedNotice(null), 3500);
  };

  const configRows: { key: string; value: string; note: string }[] = [
    { key: 'app.name', value: preview.config.appName, note: '1–80 chars' },
    { key: 'dataset.recordCount', value: preview.config.recordCount.toLocaleString(), note: `0..${preview.config.maxRecordCount.toLocaleString()}` },
    { key: 'dataset.seed', value: String(preview.config.seed), note: 'Deterministic PRNG seed' },
    { key: 'dataset.zones', value: preview.config.zones.join(', '), note: `${preview.config.zones.length} unique zones` },
    { key: 'filter.defaultQuery', value: preview.config.defaultQuery || '(empty)', note: `max ${preview.config.maxQueryLength} chars` },
    { key: 'filter.defaultStatus', value: preview.config.defaultStatus, note: 'ALL or DeliveryStatus' },
    { key: 'filter.defaultZone', value: preview.config.defaultZone, note: 'ALL or configured zone' },
    { key: 'filter.maxQueryLength', value: String(preview.config.maxQueryLength), note: '1..512 chars' },
    { key: 'filter.maxDisplayRows', value: String(preview.config.maxDisplayRows), note: '1..100 rows' },
    { key: 'limits.maxRecordCount', value: preview.config.maxRecordCount.toLocaleString(), note: 'Memory guard' },
    { key: 'limits.maxConfigBytes', value: `${preview.config.maxConfigBytes.toLocaleString()} B`, note: 'Soft file cap' },
    { key: 'benchmark.warmupRuns', value: String(preview.config.warmupRuns), note: '0..20 passes' },
    { key: 'benchmark.measuredRuns', value: String(preview.config.measuredRuns), note: '1..50 passes' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#0F172A]">
            Externalized Configuration &amp; Upfront Validation
          </h1>
          <p className="mt-1 text-[13px] text-[#475569]">
            Live mirror of <span className="font-mono text-[#0F172A]">ConfigLoader.java</span> reading{' '}
            <span className="font-mono text-[#0F172A]">src/main/resources/config.properties</span> with safe defaults and hard byte limits.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {appliedNotice && (
            <span className="text-[12px] font-medium text-[#15803D]">{appliedNotice}</span>
          )}
          <button
            type="button"
            onClick={handleApply}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#0B57D0] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0842A0]"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Apply to Live Tracker</span>
          </button>
        </div>
      </div>

      {/* Adversarial Preset Selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[12px] font-medium text-[#64748B]">Test presets:</span>
        {PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onRawConfigChange(preset.text)}
            className="whitespace-nowrap shrink-0 rounded-md border border-[#CBD5E1] bg-white px-3 py-1.5 text-[12px] font-medium text-[#334155] transition-colors hover:border-[#0B57D0] hover:text-[#0B57D0]"
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        {/* Left: raw properties editor */}
        <section className="flex flex-col overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
          <div className="flex items-center justify-between border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2.5 text-[12px]">
            <span className="font-mono font-medium text-[#0F172A]">
              src/main/resources/config.properties
            </span>
            <span
              className={`font-mono tabular-nums ${
                preview.bytes > 262_144 ? 'font-semibold text-[#B91C1C]' : 'text-[#64748B]'
              }`}
            >
              {preview.bytes.toLocaleString()} / 262,144 B
            </span>
          </div>
          <textarea
            aria-label="config.properties editor"
            value={rawConfigText.length > 8000 ? `${rawConfigText.slice(0, 8000)}\n... [truncated preview of ${rawConfigText.length.toLocaleString()} chars]` : rawConfigText}
            onChange={(e) => onRawConfigChange(e.target.value)}
            spellCheck={false}
            className="min-h-[420px] flex-1 resize-none bg-[#0F172A] p-4 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0] focus:outline-none"
          />
          <div className="border-t border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2 text-[12px] text-[#64748B]">
            {preview.parsedKeys} keys parsed · Source: <span className="font-mono text-[#0F172A]">{preview.source}</span>
          </div>
        </section>

        {/* Right: validated AppConfig + Diagnostics */}
        <div className="flex flex-col gap-6">
          <section className="overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
            <div className="flex items-center justify-between border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2.5">
              <h2 className="text-[13px] font-semibold text-[#0F172A]">
                Validation Diagnostics
              </h2>
              {preview.issues.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#15803D]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clean (0 issues)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#B45309]">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  {preview.issues.length} fallback{preview.issues.length === 1 ? '' : 's'} applied
                </span>
              )}
            </div>
            <div className="max-h-[210px] overflow-y-auto p-4">
              {preview.issues.length === 0 ? (
                <p className="text-[13px] text-[#475569]">
                  All externalized settings passed type, range, zone, and size validation without falling back to defaults.
                </p>
              ) : (
                <ul className="divide-y divide-[#F1F5F9] text-[12.5px]">
                  {preview.issues.map((issue, idx) => (
                    <li key={`${issue.field}-${idx}`} className="py-2 first:pt-0 last:pb-0">
                      <span
                        className={`mr-2 font-mono font-semibold ${
                          issue.severity === 'ERROR' ? 'text-[#B91C1C]' : 'text-[#B45309]'
                        }`}
                      >
                        [{issue.severity}]
                      </span>
                      <span className="font-mono font-medium text-[#0F172A]">{issue.field}:</span>{' '}
                      <span className="text-[#475569]">{issue.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="flex-1 overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
            <div className="border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2.5">
              <h2 className="text-[13px] font-semibold text-[#0F172A]">
                Resolved AppConfig Values
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-[#E2E6EC] text-[11.5px] font-semibold text-[#64748B]">
                    <th className="py-2 pl-4 pr-3">Property Key</th>
                    <th className="px-3 py-2">Effective Value</th>
                    <th className="py-2 pl-3 pr-4">Guard / Bound</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {configRows.map((row) => (
                    <tr key={row.key} className="hover:bg-[#F8FAFC]">
                      <td className="whitespace-nowrap py-2 pl-4 pr-3 font-mono text-[#0F172A]">
                        {row.key}
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-2 font-mono tabular-nums text-[#0B57D0]">
                        {row.value}
                      </td>
                      <td className="whitespace-nowrap py-2 pl-3 pr-4 text-[#64748B]">
                        {row.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

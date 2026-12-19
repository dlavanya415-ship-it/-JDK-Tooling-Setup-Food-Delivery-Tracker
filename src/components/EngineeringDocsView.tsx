import { useState } from 'react';
import { Check, Copy, Timer } from 'lucide-react';
import { benchmarkFilter, defaultConfig, generateOrders } from '../engine/trackerEngine';
import { copyToClipboard } from '../utils/zipExport';

interface MeasuredRow {
  scenario: string;
  records: number;
  seedMs: number;
  minMs: number;
  medianMs: number;
  maxMs: number;
  matches: number;
}

function measureBrowserBenchmarks(): MeasuredRow[] {
  const cfg = defaultConfig();
  const seeded25k = generateOrders(25_000, cfg.seed, cfg.zones, cfg.maxRecordCount);
  const unfiltered = benchmarkFilter(
    seeded25k.orders,
    { query: '', statusRaw: 'ALL', zoneRaw: 'ALL' },
    cfg,
    2,
    5,
  );
  const targeted = benchmarkFilter(
    seeded25k.orders,
    { query: 'Ramen', statusRaw: 'DELIVERED', zoneRaw: 'Downtown' },
    cfg,
    2,
    5,
  );
  const empty = benchmarkFilter(
    [],
    { query: 'Ramen', statusRaw: 'DELIVERED', zoneRaw: 'Downtown' },
    cfg,
    0,
    1,
  );

  return [
    {
      scenario: 'Unfiltered baseline',
      records: 25_000,
      seedMs: seeded25k.elapsedMs,
      minMs: unfiltered.minMs,
      medianMs: unfiltered.medianMs,
      maxMs: unfiltered.maxMs,
      matches: unfiltered.matchCount,
    },
    {
      scenario: 'Ramen + DELIVERED + Downtown',
      records: 25_000,
      seedMs: seeded25k.elapsedMs,
      minMs: targeted.minMs,
      medianMs: targeted.medianMs,
      maxMs: targeted.maxMs,
      matches: targeted.matchCount,
    },
    {
      scenario: 'Empty dataset edge case',
      records: 0,
      seedMs: 0,
      minMs: empty.minMs,
      medianMs: empty.medianMs,
      maxMs: empty.maxMs,
      matches: empty.matchCount,
    },
  ];
}

const GIT_COMMANDS = `cd food-delivery-tracker
git init -b main
git add .
git status
git commit -m "chore: initial JDK 21 Maven food delivery tracker setup"
git remote add origin https://github.com/<your-user>/food-delivery-tracker.git
git push -u origin main`;

const RUN_COMMANDS = `chmod +x run.sh
./run.sh
./run.sh --query=Ramen --status=DELIVERED --zone=Downtown
./run.sh --count=25000 --skip-tests`;

function CopyBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(code);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
      <div className="flex items-center justify-between border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2">
        <span className="text-[12px] font-semibold text-[#0F172A]">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-[11.5px] font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-[#15803D]" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto bg-[#0F172A] p-4 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function EngineeringDocsView() {
  const [rows, setRows] = useState<MeasuredRow[]>(() => measureBrowserBenchmarks());

  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#0F172A]">
          Engineering Report &amp; Setup Guide
        </h1>
        <p className="mt-1 text-[13px] text-[#475569]">
          Mirrors <span className="font-mono text-[#0F172A]">README.md</span> inside the downloadable Maven project: IntelliJ IDEA JDK 21 setup, Git initialization, measured timings, design notes, security check, and trade-offs report.
        </p>
      </div>

      {/* Setup & Git */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold tracking-tight text-[#0F172A]">
          01. Git Initialization &amp; One-Command Runner
        </h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <CopyBlock title="Git tracking commands" code={GIT_COMMANDS} />
          <CopyBlock title="Build, test, and run (run.sh)" code={RUN_COMMANDS} />
        </div>
        <div className="rounded-lg border border-[#E2E6EC] bg-white p-5 text-[13.5px] leading-relaxed text-[#334155]">
          <h3 className="text-[14px] font-semibold text-[#0F172A]">IntelliJ IDEA Setup (JDK 21)</h3>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5">
            <li>Unzip <span className="font-mono text-[#0F172A]">food-delivery-tracker.zip</span> and open <span className="font-mono text-[#0F172A]">pom.xml</span> as a project in IntelliJ IDEA.</li>
            <li>Set Project SDK and Language Level to <strong>JDK 21</strong> (Eclipse Temurin 21 recommended).</li>
            <li>Confirm Maven imports <span className="font-mono text-[#0F172A]">org.junit.jupiter:junit-jupiter:5.11.4</span> and executes <span className="font-mono text-[#0F172A]">mvn -B clean test</span> cleanly.</li>
            <li>Run <span className="font-mono text-[#0F172A]">com.deliverytracker.Main</span> directly or via <span className="font-mono text-[#0F172A]">./run.sh</span>.</li>
          </ol>
        </div>
      </section>

      {/* Benchmarks */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#0F172A]">
              02. Measured Seed &amp; Filter Timings
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#64748B]">
              Browser JS values are measured live right now. JDK 21 and Maven are not installed in this preview container, so local JVM <span className="font-mono text-[#0F172A]">System.nanoTime()</span> columns remain blank until you run <span className="font-mono text-[#0F172A]">./run.sh</span> locally.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setRows(measureBrowserBenchmarks())}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#CBD5E1] bg-white px-3.5 text-[12.5px] font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Re-measure Live</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E2E6EC] bg-white">
          <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                <th className="py-2.5 pl-4 pr-3">Scenario</th>
                <th className="px-3 py-2.5 text-right">Records</th>
                <th className="px-3 py-2.5 text-right">Matches</th>
                <th className="px-3 py-2.5 text-right">Seed (JS ms)</th>
                <th className="px-3 py-2.5 text-right">Filter Min (JS)</th>
                <th className="px-3 py-2.5 text-right">Filter Median (JS)</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Local JDK 21 nanoTime</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] tabular-nums">
              {rows.map((r) => (
                <tr key={r.scenario} className="hover:bg-[#F8FAFC]">
                  <td className="py-2.5 pl-4 pr-3 font-medium text-[#0F172A]">{r.scenario}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[#334155]">
                    {r.records.toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[#334155]">
                    {r.matches.toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[#0F172A]">
                    {r.seedMs.toFixed(2)} ms
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[#334155]">
                    {r.minMs.toFixed(3)} ms
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-[12px] font-semibold text-[#0B57D0]">
                    {r.medianMs.toFixed(3)} ms
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-right font-mono text-[12px] text-[#64748B]">
                    Run ./run.sh
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Design Notes */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight text-[#0F172A]">
          03. Architecture &amp; Design Notes
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[
            {
              title: 'Immutable JDK 21 Records',
              body: 'DeliveryOrder, AppConfig, FilterCriteria, FilterResult, BenchmarkSummary, and ValidationIssue are immutable records, eliminating cross-pass state mutation.',
            },
            {
              title: 'Deterministic Seeding',
              body: 'OrderGenerator uses SplittableRandom with a configurable seed (default 20261219) so 25,000-record benchmarks are repeatable on any developer laptop or CI node.',
            },
            {
              title: 'Non-Crashing Validation Pipeline',
              body: 'Wrong-type numbers, invalid enums/zones, missing files, null datasets, and oversized queries produce structured ValidationIssue entries instead of unhandled exceptions.',
            },
            {
              title: 'Zero-Regex Substring Scan',
              body: 'OrderFilter avoids regular expressions entirely and uses String.regionMatches(true, ...) to avoid heap churn per row and eliminate ReDoS backtracking risk.',
            },
          ].map((note) => (
            <div key={note.title} className="rounded-lg border border-[#E2E6EC] bg-white p-4">
              <h3 className="text-[14px] font-semibold text-[#0F172A]">{note.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[#475569]">{note.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Security Check */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight text-[#0F172A]">
          04. Security Check
        </h2>
        <div className="overflow-x-auto rounded-lg border border-[#E2E6EC] bg-white">
          <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                <th className="py-2.5 pl-4 pr-3">Control</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="py-2.5 pl-3 pr-4">Implementation Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {[
                ['No hardcoded secrets', 'Verified', 'Zero API keys, tokens, or passwords in code or config.properties.'],
                ['Externalized configuration', 'Verified', 'All thresholds, seeds, zones, and defaults live outside Java classes.'],
                ['Path traversal guard', 'Verified', 'ConfigLoader.loadFromPath rejects ".." segments and verifies regular files.'],
                ['Bounded memory & file reads', 'Verified', 'readNBytes(maxBytes + 1) caps config reads; dataset count clamps to limits.maxRecordCount.'],
                ['ReDoS prevention', 'Verified', 'No regex compilation on user-supplied search queries.'],
                ['Minimal dependency surface', 'Verified', 'Zero third-party runtime dependencies; only JUnit 5 in test scope.'],
                ['Strict compiler lint', 'Verified', 'maven-compiler-plugin runs with release=21, UTF-8, and -Xlint:all.'],
              ].map(([control, status, detail]) => (
                <tr key={control} className="hover:bg-[#F8FAFC]">
                  <td className="whitespace-nowrap py-2.5 pl-4 pr-3 font-medium text-[#0F172A]">
                    {control}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[12px] font-semibold text-[#15803D]">
                    {status}
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-[#475569]">{detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Trade-offs */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight text-[#0F172A]">
          05. Engineering Trade-Offs Report
        </h2>
        <div className="overflow-x-auto rounded-lg border border-[#E2E6EC] bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[12px] font-semibold text-[#475569]">
                <th className="py-2.5 pl-4 pr-3">Decision</th>
                <th className="px-3 py-2.5">Chosen Option</th>
                <th className="py-2.5 pl-3 pr-4">Trade-Off &amp; When to Revisit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {[
                ['Query strategy', 'Linear scan', 'Low memory and simple code at 25k records; add an inverted index or FTS past ~500k records.'],
                ['Config format', 'java.util.Properties', 'Zero runtime dependencies and JDK built-in; switch to YAML/JSON only for nested schemas.'],
                ['Bad config handling', 'Safe default + warning', 'Prevents CLI crashes during exploration; strict billing services should fail fast at boot.'],
                ['Case-insensitive match', 'regionMatches(true)', 'Zero per-row string allocation for ASCII/Latin; use Collator for full multilingual sorting.'],
                ['Build tool', 'Maven 3.9+', 'Declarative lifecycle and reliable IntelliJ/CI caching; Gradle suits large multi-module polyglot builds.'],
              ].map(([decision, chosen, tradeoff]) => (
                <tr key={decision} className="hover:bg-[#F8FAFC]">
                  <td className="whitespace-nowrap py-2.5 pl-4 pr-3 font-medium text-[#0F172A]">
                    {decision}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[12px] text-[#0B57D0]">
                    {chosen}
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-[#475569]">{tradeoff}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

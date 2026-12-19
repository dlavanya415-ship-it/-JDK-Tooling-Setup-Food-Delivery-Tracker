import { useMemo, useState } from 'react';
import { Check, Copy, Play } from 'lucide-react';
import { DEFAULT_CONFIG_PROPERTIES, PROJECT_FILES } from '../data/projectFiles';
import { runMirroredJunitSuite, type TestCaseResult } from '../engine/trackerEngine';
import { copyToClipboard } from '../utils/zipExport';

const CATEGORIES: ('All' | TestCaseResult['category'])[] = [
  'All',
  'Config & Guards',
  'Empty Dataset',
  '25k Benchmark',
  'Invalid Inputs',
];

export function TestSuiteView() {
  const [results, setResults] = useState<TestCaseResult[]>(() =>
    runMirroredJunitSuite(DEFAULT_CONFIG_PROPERTIES),
  );
  const [category, setCategory] = useState<'All' | TestCaseResult['category']>('All');
  const [copiedCi, setCopiedCi] = useState(false);

  const ciFile = useMemo(
    () => PROJECT_FILES.find((f) => f.path === '.github/workflows/ci.yml'),
    [],
  );

  const filtered = useMemo(
    () => (category === 'All' ? results : results.filter((r) => r.category === category)),
    [results, category],
  );

  const passedCount = results.filter((r) => r.passed).length;
  const failedCount = results.length - passedCount;
  const totalMs = results.reduce((acc, r) => acc + r.elapsedMs, 0);

  const handleRerun = () => {
    setResults(runMirroredJunitSuite(DEFAULT_CONFIG_PROPERTIES));
  };

  const handleCopyCi = async () => {
    if (!ciFile) return;
    const ok = await copyToClipboard(ciFile.content);
    if (ok) {
      setCopiedCi(true);
      window.setTimeout(() => setCopiedCi(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#0F172A]">
            JUnit 5 Test Suite &amp; GitHub Actions CI
          </h1>
          <p className="mt-1 text-[13px] text-[#475569]">
            Live execution of all 13 mirrored assertions from{' '}
            <span className="font-mono text-[#0F172A]">ConfigLoaderTest.java</span> and{' '}
            <span className="font-mono text-[#0F172A]">FoodDeliveryTrackerTest.java</span>. Wired to run on every push in{' '}
            <span className="font-mono text-[#0F172A]">.github/workflows/ci.yml</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRerun}
          className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md bg-[#0B57D0] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#0842A0]"
        >
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Run All 13 Tests</span>
        </button>
      </div>

      {/* Summary strip */}
      <section className="grid grid-cols-2 divide-y divide-[#E2E6EC] rounded-lg border border-[#E2E6EC] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="px-5 py-3.5">
          <div className="text-[12px] font-medium text-[#64748B]">Passed</div>
          <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#15803D]">
            {passedCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] font-medium text-[#64748B]">Failed</div>
          <div
            className={`mt-0.5 font-mono text-xl font-semibold tabular-nums ${
              failedCount > 0 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
            }`}
          >
            {failedCount}
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] font-medium text-[#64748B]">Total Runtime</div>
          <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#0F172A]">
            {totalMs.toFixed(1)} ms
          </div>
        </div>
        <div className="px-5 py-3.5">
          <div className="text-[12px] font-medium text-[#64748B]">CI Trigger</div>
          <div className="mt-0.5 font-mono text-xl font-semibold text-[#0F172A]">on: push</div>
        </div>
      </section>

      {/* Results table */}
      <section className="overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2.5">
          <div className="flex items-center gap-1 overflow-x-auto" role="group" aria-label="Test category filter">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                  category === cat
                    ? 'bg-white text-[#0B57D0] shadow-xs ring-1 ring-[#CBD5E1]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <span className="text-[12px] text-[#64748B] tabular-nums">
            Showing {filtered.length} of {results.length} test cases
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-[12px] font-semibold text-[#475569]">
                <th className="py-2.5 pl-4 pr-3">Result</th>
                <th className="px-3 py-2.5">Test Class</th>
                <th className="px-3 py-2.5">Method</th>
                <th className="px-3 py-2.5">Category</th>
                <th className="px-3 py-2.5 text-right">Duration</th>
                <th className="py-2.5 pl-3 pr-4">Assertion Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((test) => (
                <tr key={`${test.suite}.${test.name}`} className="hover:bg-[#F8FAFC]">
                  <td
                    className={`whitespace-nowrap py-2.5 pl-4 pr-3 font-mono text-[12px] font-semibold ${
                      test.passed ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {test.passed ? 'PASS' : 'FAIL'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[12px] text-[#334155]">
                    {test.suite}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-[12px] font-medium text-[#0F172A]">
                    {test.name}()
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-[12px] text-[#475569]">
                    {test.category}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono text-[12px] tabular-nums text-[#475569]">
                    {test.elapsedMs.toFixed(2)} ms
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-[12.5px] text-[#334155]">{test.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* GitHub Actions workflow */}
      {ciFile && (
        <section className="overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
          <div className="flex items-center justify-between gap-3 border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2.5">
            <div>
              <span className="font-mono text-[12.5px] font-semibold text-[#0F172A]">
                {ciFile.path}
              </span>
              <span className="mx-2 text-[#CBD5E1]" aria-hidden="true">·</span>
              <span className="text-[12px] text-[#64748B]">
                Temurin JDK 21 · Maven cache · Surefire artifact upload
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyCi}
              className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
            >
              {copiedCi ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy YAML</span>
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto bg-[#0F172A] p-4 font-mono text-[12.5px] leading-relaxed text-[#E2E8F0]">
            <code>{ciFile.content}</code>
          </pre>
        </section>
      )}
    </div>
  );
}

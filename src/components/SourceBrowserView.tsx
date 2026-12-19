import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Search } from 'lucide-react';
import {
  FILE_CATEGORIES,
  PROJECT_FILES,
  PROJECT_NAME,
  type JavaSourceDef,
} from '../data/projectFiles';
import { copyToClipboard, downloadSingleFile } from '../utils/zipExport';

function shortFileName(path: string): string {
  return path.split('/').pop() ?? path;
}

export function SourceBrowserView() {
  const [selectedPath, setSelectedPath] = useState<string>('pom.xml');
  const [fileFilter, setFileFilter] = useState('');
  const [copied, setCopied] = useState(false);

  const visibleFiles = useMemo(() => {
    const q = fileFilter.trim().toLowerCase();
    if (!q) return PROJECT_FILES;
    return PROJECT_FILES.filter(
      (f) => f.path.toLowerCase().includes(q) || f.description.toLowerCase().includes(q),
    );
  }, [fileFilter]);

  const activeFile: JavaSourceDef = useMemo(() => {
    return PROJECT_FILES.find((f) => f.path === selectedPath) ?? PROJECT_FILES[0];
  }, [selectedPath]);

  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(activeFile.content);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#0F172A]">
          Maven Project Files ({PROJECT_FILES.length})
        </h1>
        <p className="mt-1 text-[13px] text-[#475569]">
          Complete JDK 21 Maven project tree under <span className="font-mono text-[#0F172A]">{PROJECT_NAME}/</span>. Use <strong className="font-semibold text-[#0F172A]">Download .zip</strong> in the header to export all files with <span className="font-mono text-[#0F172A]">chmod +x run.sh</span> preserved.
        </p>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
        {/* Left file tree */}
        <aside className="flex flex-col overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
          <div className="border-b border-[#E2E6EC] p-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]"
                aria-hidden="true"
              />
              <input
                type="text"
                value={fileFilter}
                onChange={(e) => setFileFilter(e.target.value)}
                aria-label="Filter project files"
                placeholder="Filter files..."
                className="h-8 w-full rounded-md border border-[#CBD5E1] bg-white pl-8 pr-3 text-[12px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15"
              />
            </div>
          </div>

          <div className="max-h-[620px] flex-1 overflow-y-auto p-2">
            {FILE_CATEGORIES.map((cat) => {
              const items = visibleFiles.filter((f) => f.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat} className="mb-3 last:mb-0">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-[#64748B]">
                    {cat}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((file) => {
                      const active = file.path === activeFile.path;
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                            active
                              ? 'bg-[#EFF6FF] font-semibold text-[#0B57D0]'
                              : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
                          }`}
                        >
                          <FileCode2
                            className={`h-3.5 w-3.5 shrink-0 ${
                              active ? 'text-[#0B57D0]' : 'text-[#94A3B8]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="truncate font-mono text-[12px]">
                            {shortFileName(file.path)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {visibleFiles.length === 0 && (
              <p className="px-2.5 py-6 text-center text-[12px] text-[#64748B]">
                No files match &ldquo;{fileFilter}&rdquo;.
              </p>
            )}
          </div>
        </aside>

        {/* Right code viewer */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-[#E2E6EC] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-mono text-[13px] font-semibold text-[#0F172A]">
                  {activeFile.path}
                </span>
                <span className="text-[12px] text-[#64748B]">
                  {lines.length} lines{activeFile.executable ? ' · executable (0755)' : ''}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-[#475569]">{activeFile.description}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => downloadSingleFile(activeFile)}
                className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#0F172A] hover:bg-[#F1F5F9]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="max-h-[600px] flex-1 overflow-auto bg-[#0F172A] py-3">
            <table className="w-full border-collapse font-mono text-[12.5px] leading-[1.6] text-[#E2E8F0]">
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index} className="hover:bg-white/[0.04]">
                    <td className="w-12 select-none px-3 text-right align-top tabular-nums text-[#64748B]">
                      {index + 1}
                    </td>
                    <td className="whitespace-pre pr-6 align-top">
                      {line.length === 0 ? ' ' : line}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

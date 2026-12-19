import { Download } from 'lucide-react';

export type WorkbenchTab = 'tracker' | 'config' | 'tests' | 'source' | 'docs';

interface TopNavProps {
  activeTab: WorkbenchTab;
  onSelectTab: (tab: WorkbenchTab) => void;
  onDownloadZip: () => void;
  downloading: boolean;
}

const NAV_ITEMS: { id: WorkbenchTab; label: string }[] = [
  { id: 'tracker', label: 'Live Tracker' },
  { id: 'config', label: 'Config & Guards' },
  { id: 'tests', label: 'Test Suite' },
  { id: 'source', label: 'Source Files' },
  { id: 'docs', label: 'Engineering Docs' },
];

export function TopNav({ activeTab, onSelectTab, onDownloadZip, downloading }: TopNavProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E6EC] bg-white">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => onSelectTab('tracker')}
          className="whitespace-nowrap shrink-0 text-[15px] font-bold tracking-[-0.02em] text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0B57D0]"
        >
          Food Delivery Tracker
        </button>

        <nav
          aria-label="Workbench navigation"
          className="flex items-center gap-5 overflow-x-auto sm:gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative h-14 whitespace-nowrap shrink-0 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B57D0] ${
                  active ? 'text-[#0B57D0]' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0B57D0]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={downloading}
            className="inline-flex h-9 items-center gap-2 whitespace-nowrap shrink-0 rounded-md bg-[#0B57D0] px-4 text-[13px] font-semibold text-white transition-colors duration-150 hover:bg-[#0842A0] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{downloading ? 'Packaging...' : 'Download .zip'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

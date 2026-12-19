import { useMemo, useState } from 'react';
import { TopNav, type WorkbenchTab } from './components/TopNav';
import { LiveTrackerView } from './components/LiveTrackerView';
import { ConfigValidationView } from './components/ConfigValidationView';
import { TestSuiteView } from './components/TestSuiteView';
import { SourceBrowserView } from './components/SourceBrowserView';
import { EngineeringDocsView } from './components/EngineeringDocsView';
import { DEFAULT_CONFIG_PROPERTIES } from './data/projectFiles';
import {
  filterOrders,
  generateOrders,
  loadAndValidateConfig,
  type AppConfig,
} from './engine/trackerEngine';
import { downloadProjectZip } from './utils/zipExport';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkbenchTab>('tracker');
  const [rawConfigText, setRawConfigText] = useState(DEFAULT_CONFIG_PROPERTIES);
  const [config, setConfig] = useState<AppConfig>(
    () => loadAndValidateConfig(DEFAULT_CONFIG_PROPERTIES).config,
  );
  const [seedNonce, setSeedNonce] = useState(0);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [downloading, setDownloading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const seedResult = useMemo(() => {
    void seedNonce;
    return generateOrders(config.recordCount, config.seed, config.zones, config.maxRecordCount);
  }, [config.recordCount, config.seed, config.zones, config.maxRecordCount, seedNonce]);

  const filterResult = useMemo(
    () =>
      filterOrders(
        seedResult.orders,
        { query, statusRaw: statusFilter, zoneRaw: zoneFilter },
        config,
      ),
    [seedResult.orders, query, statusFilter, zoneFilter, config],
  );

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      await downloadProjectZip();
      showToast('Downloaded food-delivery-tracker.zip (19 files, run.sh executable).');
    } catch {
      showToast('Could not generate ZIP archive. Download files individually from Source Files.');
    } finally {
      setDownloading(false);
    }
  };

  const handleApplyConfig = (nextConfig: AppConfig) => {
    setConfig(nextConfig);
    setQuery(nextConfig.defaultQuery);
    setStatusFilter(nextConfig.defaultStatus);
    setZoneFilter(nextConfig.defaultZone);
    setActiveTab('tracker');
  };

  const handleRecordCountChange = (count: number) => {
    setConfig((prev) => ({ ...prev, recordCount: count }));
  };

  const handleResetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
    setZoneFilter('ALL');
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#0F172A]">
      <TopNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDownloadZip={handleDownloadZip}
        downloading={downloading}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {activeTab === 'tracker' && (
          <LiveTrackerView
            config={config}
            seedResult={seedResult}
            query={query}
            statusFilter={statusFilter}
            zoneFilter={zoneFilter}
            onQueryChange={setQuery}
            onStatusChange={setStatusFilter}
            onZoneChange={setZoneFilter}
            onRecordCountChange={handleRecordCountChange}
            onReseed={() => setSeedNonce((n) => n + 1)}
            filterResult={filterResult}
            onResetFilters={handleResetFilters}
          />
        )}

        {activeTab === 'config' && (
          <ConfigValidationView
            rawConfigText={rawConfigText}
            onRawConfigChange={setRawConfigText}
            onApplyConfig={handleApplyConfig}
          />
        )}

        {activeTab === 'tests' && <TestSuiteView />}

        {activeTab === 'source' && <SourceBrowserView />}

        {activeTab === 'docs' && <EngineeringDocsView />}
      </main>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 rounded-md bg-[#0F172A] px-4 py-2.5 text-[13px] font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

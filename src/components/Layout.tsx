import React, { useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  ChevronRight,
  Cpu,
  Gauge,
  Info,
  Layers,
  LayoutGrid,
  Leaf,
  Menu,
  X,
} from 'lucide-react';
import { useSmartVeg } from '../context/SmartVegContext';
import { PageId } from '../types/smartveg';

export interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

// Exact 7-page sidebar order; Device Management remains last.
export const SIDEBAR_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
  { id: 'live-monitoring', label: 'Live Monitoring', icon: Activity },
  { id: 'storage-mode', label: 'Storage Mode', icon: Layers },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'freshness-guide', label: 'Freshness Guide', icon: BookOpen },
  { id: 'freshness-prediction', label: 'Freshness Prediction', icon: Gauge },
  { id: 'device-management', label: 'Device Management', icon: Cpu },
];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { activePage, setActivePage, deviceConfig, alerts } = useSmartVeg();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const currentNav = SIDEBAR_ITEMS.find((item) => item.id === activePage) ?? SIDEBAR_ITEMS[0];

  const getStatusIndicator = () => {
    switch (deviceConfig.status) {
      case 'connected':
        return {
          dotClass: 'bg-[#D4F366]',
          ping: true,
          text: 'ESP32 Connected',
          textClass: 'text-[#D4F366]',
        };
      case 'connecting':
        return {
          dotClass: 'bg-amber-400',
          ping: true,
          text: 'Connecting...',
          textClass: 'text-amber-300',
        };
      case 'error':
        return {
          dotClass: 'bg-rose-400',
          ping: false,
          text: 'Communication Error',
          textClass: 'text-rose-300',
        };
      case 'disconnected':
        return {
          dotClass: 'bg-[#8EA295]',
          ping: false,
          text: 'Device Disconnected',
          textClass: 'text-[#C8D4CC]',
        };
      case 'unconfigured':
      default:
        return {
          dotClass: 'bg-[#8EA295]',
          ping: false,
          text: 'Device not configured.',
          textClass: 'text-[#C8D4CC]',
        };
    }
  };

  const statusPill = getStatusIndicator();

  const handleNavigate = (id: PageId) => {
    setActivePage(id);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0B150F] px-4 py-5">
      <div>
        {/* Brand Header */}
        <div className="mb-7 flex items-center gap-3 px-1">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D4F366] text-[#0B150F] shadow-[0_0_20px_rgba(212,243,102,0.22)]">
            <Leaf className="h-5 w-5 stroke-[2.2]" />
          </div>
          <div className="min-w-0">
            <div className="text-[19px] font-bold leading-tight tracking-tight text-white">
              SmartVeg<span className="text-[#D4F366]">.</span>
            </div>
            <div className="text-[11.5px] text-[#839A8B]">IoT Freshness System</div>
          </div>
        </div>

        {/* Navigation */}
        <div className="mb-2.5 px-3 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#6F8678]">
          Workspace
        </div>
        <nav className="space-y-1.5" aria-label="Primary Sidebar">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 ${
                  isActive
                    ? 'border border-[#3F5E45] bg-[#1D3123] text-[#D4F366] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]'
                    : 'border border-transparent text-[#98ADA0] hover:bg-[#132219] hover:text-[#EDF4EF]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-[17px] w-[17px] shrink-0 transition-colors ${
                      isActive ? 'text-[#D4F366]' : 'text-[#7F9587] group-hover:text-[#B9CBC0]'
                    }`}
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === 'alerts' && alerts.length > 0 && (
                  <span className="rounded-full bg-[#2A4231] px-2 py-0.5 text-[11px] font-semibold text-[#D4F366]">
                    {alerts.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Workspace Notice Card */}
      <div className="mt-6 rounded-xl border border-[#203427] bg-[#101D15] p-3.5">
        <div className="mb-1.5 flex items-center gap-2 text-[12.5px] font-semibold text-[#E2ECE5]">
          <Info className="h-4 w-4 shrink-0 text-[#D4F366]" />
          <span>
            {deviceConfig.status === 'connected' ? 'Live Hardware Active' : 'Device not configured.'}
          </span>
        </div>
        <p className="text-[11.5px] leading-relaxed text-[#839A8B]">
          {deviceConfig.status === 'connected'
            ? `Receiving ESP32 telemetry from ${deviceConfig.deviceId}.`
            : 'No ESP32 device or dataset is connected yet. Configure hardware in Device Management.'}
        </p>
      </div>
    </div>
  );

  return (
    <div className="bg-forest-atmosphere flex min-h-screen text-[#F2F6F3]">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden w-[256px] shrink-0 border-r border-[#1E3125] lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[264px] border-r border-[#1E3125] bg-[#0B150F]">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-[#9BB0A2] hover:bg-[#17281E] hover:text-white"
              aria-label="Close navigation menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Breadcrumb & Status Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#1E3125] bg-[#0E1A13]/85 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg border border-[#23382A] bg-[#14231A] p-1.5 text-[#B3C3B8] hover:text-white lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-[13px]">
              <span className="text-[#809587]">Workspace</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#566C5F]" />
              <span className="font-medium text-[#F2F6F3]">{currentNav.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 rounded-full border border-[#263C2E] bg-[#132219] px-3.5 py-1.5 text-[12px] font-medium">
            <span className="relative flex h-2 w-2">
              {statusPill.ping && (
                <span
                  className={`animate-pulse-ring absolute inline-flex h-full w-full rounded-full ${statusPill.dotClass}`}
                />
              )}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${statusPill.dotClass}`} />
            </span>
            <span className={statusPill.textClass}>{statusPill.text}</span>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="animate-fade-up mx-auto max-w-[1240px]">{children}</div>
        </main>
      </div>
    </div>
  );
};

import {
  BarChart3,
  Briefcase,
  CreditCard,
  FolderKanban,
  Globe,
  Layers,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { AuthGate } from './components/AuthGate';
import { CatalogView } from './components/CatalogView';
import { ClientsView } from './components/ClientsView';
import { FinanceView } from './components/FinanceView';
import { OverviewView } from './components/OverviewView';
import { PortalView } from './components/PortalView';
import { ProjectsView } from './components/ProjectsView';
import { TeamView } from './components/TeamView';
import { apiRequest, setAuthToken } from './lib/api';
import type { AuthUser } from './types';

type NavTab = 'overview' | 'projects' | 'catalog' | 'clients' | 'team' | 'finance' | 'analytics' | 'portal';

const NAV_TITLES: Record<NavTab, string> = {
  overview: 'Ringkasan Studio',
  projects: 'Proyek & Pipeline',
  catalog: 'Unit & Paket Layanan',
  clients: 'Klien & Kontak',
  team: 'Tim, Staf & Kru',
  finance: 'Keuangan & Pembayaran',
  analytics: 'Analitik SQL (10 Mission Objectives)',
  portal: 'Portal Pemesanan Klien',
};

export default function App() {
  const [bootLoading, setBootLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [ownerEmail, setOwnerEmail] = useState('owner@fnnstudio.id');
  const [user, setUser] = useState<AuthUser | null>(null);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    apiRequest<{ needsSetup: boolean; ownerEmail: string }>('/api/auth/status')
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setOwnerEmail(res.ownerEmail);
      })
      .catch(() => {})
      .finally(() => setBootLoading(false));
  }, []);

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setSelectedProjectId(null);
    setActiveTab('overview');
  };

  if (bootLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        needsSetup={needsSetup}
        ownerEmail={ownerEmail}
        onAuthenticated={(u) => {
          setUser(u);
          setNeedsSetup(false);
        }}
      />
    );
  }

  const isClient = user.role === 'klien';
  const navItems: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = isClient
    ? [
        { id: 'overview', label: 'Ringkasan', icon: BarChart3 },
        { id: 'projects', label: 'Proyek Saya', icon: FolderKanban },
        { id: 'portal', label: 'Pesan Layanan Baru', icon: Globe },
      ]
    : [
        { id: 'overview', label: 'Ringkasan', icon: BarChart3 },
        { id: 'projects', label: 'Proyek & Pipeline', icon: FolderKanban },
        { id: 'catalog', label: 'Layanan & Paket', icon: Layers },
        { id: 'clients', label: 'Klien & Kontak', icon: Briefcase },
        { id: 'team', label: 'Tim & Kru', icon: Users },
        ...(user.role === 'owner' || user.role === 'staff'
          ? [{ id: 'finance' as const, label: 'Keuangan & PO', icon: CreditCard }]
          : []),
        { id: 'analytics', label: 'Analitik SQL', icon: BarChart3 },
        { id: 'portal', label: 'Portal Klien', icon: Globe },
      ];

  const handleSelectNav = (tab: NavTab) => {
    setActiveTab(tab);
    if (tab !== 'projects') setSelectedProjectId(null);
    setMobileNavOpen(false);
  };

  const openProjectFromElsewhere = (id: number) => {
    setSelectedProjectId(id);
    setActiveTab('projects');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="border-b border-slate-200 px-6 py-5">
          <div className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            FNN Creative Lab
          </div>
          <div className="mt-0.5 text-xs text-slate-500">Manajemen Proyek Editing</div>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="text-sm font-medium text-slate-900 truncate">{user.nama}</div>
          <div className="text-xs text-slate-500 truncate">
            {user.role} · {user.email}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 flex w-64 flex-col bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <span className="font-display text-base font-bold text-slate-900">FNN Creative Lab</span>
              <button type="button" onClick={() => setMobileNavOpen(false)} className="p-1 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-4">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="truncate text-sm font-medium text-slate-900">
              Studio / {NAV_TITLES[activeTab]}
              {activeTab === 'projects' && selectedProjectId ? ` / #${selectedProjectId}` : ''}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'portal' && (
              <button
                type="button"
                onClick={() => handleSelectNav('portal')}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Portal Pemesanan
              </button>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-6">
          {activeTab === 'overview' && (
            <OverviewView
              user={user}
              onSelectProject={openProjectFromElsewhere}
              onNavigateTab={(t) => handleSelectNav(t)}
            />
          )}
          {activeTab === 'projects' && (
            <ProjectsView
              user={user}
              selectedProjectId={selectedProjectId}
              onSelectProject={setSelectedProjectId}
            />
          )}
          {activeTab === 'catalog' && <CatalogView user={user} />}
          {activeTab === 'clients' && <ClientsView user={user} />}
          {activeTab === 'team' && <TeamView user={user} />}
          {activeTab === 'finance' && <FinanceView onSelectProject={openProjectFromElsewhere} />}
          {activeTab === 'analytics' && <AnalyticsView />}
          {activeTab === 'portal' && <PortalView />}
        </main>
      </div>
    </div>
  );
}

import React from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  FileText,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Plus,
  SearchCode,
} from 'lucide-react';
import type { AppView, ResearchSession } from '../types/intelligence';

interface AppShellProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  activeSession: ResearchSession | null;
  historyCount: number;
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: {
  id: AppView;
  label: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresSession?: boolean;
}[] = [
  { id: 'dashboard', label: 'Overview', mobileLabel: 'Overview', icon: LayoutDashboard },
  { id: 'research', label: 'New Research', mobileLabel: 'Research', icon: SearchCode },
  { id: 'analysis', label: 'Analysis & Scoring', mobileLabel: 'Scoring', icon: BarChart3, requiresSession: true },
  { id: 'outreach', label: 'Outreach Studio', mobileLabel: 'Outreach', icon: Mail, requiresSession: true },
  { id: 'reports', label: 'Executive Report', mobileLabel: 'Report', icon: FileText, requiresSession: true },
  { id: 'history', label: 'Research History', mobileLabel: 'History', icon: History },
];

const MOBILE_TABS: AppView[] = ['dashboard', 'research', 'analysis', 'outreach', 'history'];

export function AppShell({
  activeView,
  onNavigate,
  activeSession,
  historyCount,
  user,
  authReady,
  isSigningIn,
  onSignIn,
  onSignOut,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-[#0A0A0D] text-[#F4F0E8] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-[272px] lg:fixed lg:inset-y-0 border-r border-[rgba(244,240,232,0.08)] bg-[#0E0E13]">
        <div className="px-5 py-6 border-b border-[rgba(244,240,232,0.08)]">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="text-left focus-visible:outline-2 focus-visible:outline-[#C6A86B] rounded"
          >
            <span className="font-display text-lg font-semibold tracking-[0.06em] text-[#F4F0E8] whitespace-nowrap block">
              REGAL INTELLIGENCE
            </span>
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const disabled = Boolean(item.requiresSession && !activeSession);
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onNavigate(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#18181F] text-[#C6A86B] border border-[#C6A86B]/30'
                    : disabled
                      ? 'text-[#9A958B]/40 cursor-not-allowed'
                      : 'text-[#9A958B] hover:text-[#F4F0E8] hover:bg-[#14141A]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'history' && historyCount > 0 && (
                  <span className="font-mono-data text-xs text-[#9A958B]">{historyCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[rgba(244,240,232,0.08)] space-y-3">
          {activeSession && (
            <div className="px-3 py-2.5 rounded-lg bg-[#14141A] border border-[rgba(244,240,232,0.08)]">
              <p className="text-[11px] font-medium text-[#9A958B]">Active Brief</p>
              <p className="text-xs font-medium text-[#F4F0E8] truncate mt-0.5">
                {activeSession.title}
              </p>
              <p className="text-[11px] text-[#9A958B] mt-1 font-mono-data">
                {activeSession.result.prospects.length} prospects
                {activeSession.isDemoData ? ' · Demo' : ''}
              </p>
            </div>
          )}

          {authReady && (
            user ? (
              <div className="px-3 py-2.5 rounded-lg bg-[#14141A] border border-[rgba(244,240,232,0.08)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#F4F0E8] truncate">
                    {user.displayName || 'Signed In'}
                  </p>
                  <p className="text-[11px] text-[#3FA67A] truncate">
                    Cloud Sync Active
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Sign out"
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-[rgba(244,240,232,0.12)] text-[#9A958B] hover:text-[#F4F0E8] transition-colors shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={isSigningIn}
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5 text-[#C6A86B] shrink-0" />
                <span>{isSigningIn ? 'Signing in...' : 'Sign in with Google'}</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onNavigate('research')}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] font-semibold text-sm transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Research</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[272px] flex flex-col min-h-screen">
        {/* Top Header */}
        <header className="no-print sticky top-0 z-30 h-14 bg-[#0A0A0D]/95 backdrop-blur-md border-b border-[rgba(244,240,232,0.08)] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="lg:hidden font-display text-[15px] sm:text-lg font-semibold tracking-[0.04em] text-[#F4F0E8] whitespace-nowrap shrink-0"
            >
              REGAL INTELLIGENCE
            </button>
            <span className="hidden lg:inline text-sm font-medium text-[#9A958B] truncate">
              {NAV_ITEMS.find((n) => n.id === activeView)?.label ?? 'Workspace'}
              {activeSession && activeView !== 'dashboard' && activeView !== 'history'
                ? ` · ${activeSession.title}`
                : ''}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeSession && activeView !== 'reports' && (
              <button
                type="button"
                onClick={() => onNavigate('reports')}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[rgba(244,240,232,0.14)] hover:border-[#C6A86B]/50 text-xs font-medium text-[#F4F0E8] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">Report</span>
                <span className="hidden sm:inline">Export Report</span>
              </button>
            )}
            {authReady && (
              user ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="lg:hidden min-h-[40px] px-3 py-1.5 rounded-lg border border-[rgba(244,240,232,0.14)] text-xs font-medium text-[#9A958B] hover:text-[#F4F0E8] whitespace-nowrap shrink-0"
                >
                  Sign Out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="lg:hidden min-h-[40px] px-3 py-1.5 rounded-lg bg-[#C6A86B] hover:bg-[#D4B97E] text-[#0A0A0D] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {isSigningIn ? 'Signing in...' : 'Sign In'}
                </button>
              )
            )}
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 h-[58px] bg-[#0E0E13]/95 backdrop-blur-md border-t border-[rgba(244,240,232,0.09)] grid grid-cols-5 items-center"
      >
        {MOBILE_TABS.map((tabId) => {
          const item = NAV_ITEMS.find((n) => n.id === tabId)!;
          const Icon = item.icon;
          const disabled = Boolean(item.requiresSession && !activeSession);
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onNavigate(item.id)}
              aria-label={item.label}
              className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'text-[#C6A86B]'
                  : disabled
                    ? 'text-[#9A958B]/35 cursor-not-allowed'
                    : 'text-[#9A958B] hover:text-[#F4F0E8]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

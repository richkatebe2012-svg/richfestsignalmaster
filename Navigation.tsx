import React from 'react';
import { useAppContext, Screen } from '@/contexts/AppContext';
import { useSignalAlert } from '@/contexts/SignalAlertContext';
import { LOGO_IMAGE, APP_SHORT_NAME, APP_TAGLINE } from '@/data/constants';

import ShareButton, { generateReferralShareText } from './ShareButton';
import ShareAppButton from './ShareAppButton';
import MarketConditionBanner from './MarketConditionBanner';
import { MarketClockCompact } from './MarketClockWidget';
import {
  LayoutDashboard, BarChart3, History, TrendingUp, CreditCard, Gift,
  Settings, LogOut, Menu, X, Globe, Shield, Bell, Volume2, Radio, Share2,
  Headphones, Camera, Layers, BookOpen, Radar, DollarSign
} from 'lucide-react';

import { FlaskConical } from 'lucide-react';



const navItems: { id: Screen; label: string; icon: React.ElementType; isNew?: boolean; isHot?: boolean }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'capital_manager', label: 'Capital Manager', icon: DollarSign, isNew: true },
  { id: 'active_pairs', label: 'Active Pairs', icon: Radar, isHot: true },
  { id: 'v2_test', label: 'v2 Test Lab', icon: FlaskConical },
  { id: 'screenshot', label: 'Screenshot Scan', icon: Camera },
  { id: 'multi_pair', label: 'Multi-Pair Scheduler', icon: Layers },
  { id: 'trade_journal', label: 'Trade Journal', icon: BookOpen },
  { id: 'chart', label: 'Chart Viewer', icon: BarChart3 },
  { id: 'history', label: 'Signal History', icon: History },
  { id: 'performance', label: 'Performance', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'sound_settings', label: 'Sound Alerts', icon: Volume2 },
  { id: 'subscription', label: 'Subscription', icon: CreditCard },
  { id: 'payment', label: 'Payment', icon: CreditCard },
  { id: 'referral', label: 'Referrals', icon: Gift },
  { id: 'support', label: 'Customer Support', icon: Headphones },
];







const Navigation: React.FC = () => {
  const { screen, setScreen, user, isAdmin, logout, sidebarOpen, toggleSidebar } = useAppContext();
  const { soundSettings, isPolling, toasts } = useSignalAlert();

  return (
    <>
      {/* Top Bar */}
      <header className="fixed top-0 left-0 right-0 z-50 h-14 bg-[#0a0e17]/95 backdrop-blur-xl border-b border-white/5 flex items-center px-4">
        <button onClick={toggleSidebar} className="lg:hidden p-2 text-gray-400 hover:text-white">
          <Menu className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2 ml-2 lg:ml-0">
          <img src={LOGO_IMAGE} alt="" className="w-7 h-7 rounded-lg" />
          <div className="hidden sm:flex flex-col">
            <span className="text-sm font-bold bg-gradient-to-r from-amber-400 to-yellow-300 bg-clip-text text-transparent leading-tight">{APP_SHORT_NAME}</span>
            <span className="text-[8px] text-gray-500 italic leading-tight">{APP_TAGLINE}</span>
          </div>
        </div>


        {/* ═══ Market Clock Widget — Centered in Header ═══ */}
        <div className="ml-4 hidden md:block">
          <MarketClockCompact />
        </div>

        <div className="ml-auto flex items-center gap-3">
          {/* Market Clock for small screens — more compact */}
          <div className="md:hidden">
            <MarketClockCompact />
          </div>

          {/* Live Polling Indicator */}
          {soundSettings.pollingEnabled && (
            <button
              onClick={() => setScreen('sound_settings')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all hidden sm:flex ${
                isPolling
                  ? 'bg-blue-500/20 border border-blue-500/30 text-blue-400'
                  : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
              }`}
            >
              <Radio className={`w-3 h-3 ${isPolling ? 'animate-pulse' : ''}`} />
              <span className="hidden lg:inline">{isPolling ? 'Scanning' : 'Live'}</span>
              {soundSettings.enabled && <Volume2 className="w-3 h-3" />}
            </button>
          )}

          {/* Alert Badge */}
          {toasts.length > 0 && (
            <div className="relative">
              <button
                onClick={() => setScreen('dashboard')}
                className="p-2 rounded-lg bg-amber-500/20 border border-amber-500/30 text-amber-400 hover:bg-amber-500/30 transition-all"
              >
                <Bell className="w-4 h-4 animate-bounce" />
              </button>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
                <span className="text-[9px] text-white font-bold">{toasts.length}</span>
              </div>
            </div>
          )}

          {/* Share Button */}
          <div className="hidden sm:block">
            <ShareButton
              shareData={generateReferralShareText(
                user?.referral_code || 'RICHFEST-0000',
                user?.name || 'A Richfest Signal Master user'
              )}

              variant="icon"
              iconSize={3.5}
            />
          </div>

          {isAdmin && (
            <button onClick={() => setScreen('admin')} className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-500/20 border border-purple-500/30 rounded-lg text-purple-400 text-xs font-medium hover:bg-purple-500/30 transition-colors hidden sm:flex">
              <Shield className="w-3.5 h-3.5" />
              Admin
            </button>
          )}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-500 to-yellow-400 flex items-center justify-center text-black text-xs font-bold">
              {user?.name?.charAt(0) || 'U'}
            </div>
            <span className="text-xs text-gray-300 hidden lg:block">{user?.name || 'User'}</span>
          </div>
        </div>
      </header>


      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={toggleSidebar} />
      )}

      {/* Sidebar */}
      <aside className={`fixed top-14 left-0 bottom-0 z-40 w-56 bg-[#0d1220] border-r border-white/5 transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="flex flex-col h-full p-3">
          <div className="flex items-center justify-between lg:hidden mb-3">
            <span className="text-sm font-semibold text-white">Menu</span>
            <button onClick={toggleSidebar} className="text-gray-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <nav className="flex-1 space-y-0.5 overflow-y-auto">
            {navItems.map(item => (
              <button
                key={item.id}
                onClick={() => { setScreen(item.id); toggleSidebar(); }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all ${
                  screen === item.id
                    ? item.id === 'screenshot'
                      ? 'bg-violet-500/10 text-violet-400 font-medium'
                      : item.id === 'multi_pair'
                        ? 'bg-orange-500/10 text-orange-400 font-medium'
                        : 'bg-amber-500/10 text-amber-400 font-medium'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.isNew && (
                  <span className="ml-auto px-1.5 py-0.5 bg-violet-500/20 border border-violet-500/30 rounded text-[7px] font-bold text-violet-400 uppercase flex-shrink-0">NEW</span>
                )}
                {item.isHot && (
                  <span className="ml-auto px-1.5 py-0.5 bg-orange-500/20 border border-orange-500/30 rounded text-[7px] font-bold text-orange-400 uppercase flex-shrink-0">HOT</span>
                )}
                {item.id === 'sound_settings' && soundSettings.pollingEnabled && (
                  <div className={`ml-auto w-2 h-2 rounded-full flex-shrink-0 ${isPolling ? 'bg-blue-400 animate-pulse' : 'bg-emerald-400'}`} />
                )}
              </button>
            ))}
          </nav>


          {/* Share App Button in Sidebar */}
          <div className="px-1 mb-2">
            <ShareAppButton variant="sidebar" />
          </div>

          {/* Market Condition Indicator */}
          <div className="px-2 mb-2">
            <MarketConditionBanner compact />
          </div>

          <div className="border-t border-white/5 pt-3 mt-3">
            <div className="px-3 py-2 mb-2">
              <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">Plan</div>
              <div className="text-xs text-amber-400 font-medium capitalize">{user?.subscription_type?.replace('_', ' ') || 'Free Trial'}</div>
            </div>
            <button onClick={logout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-400 hover:text-red-400 hover:bg-red-500/5 transition-all">
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Navigation;

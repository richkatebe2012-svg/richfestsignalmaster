import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { fetchMarketCondition, updateMarketCondition, calculateLocalMarketCondition, MarketCondition } from '@/lib/marketConditionService';
import { fetchActiveAlerts, MarketAlert } from '@/lib/adminMarketService';
import { AlertTriangle, ShieldCheck, AlertCircle, TrendingDown, TrendingUp, RefreshCw, X, ChevronDown, ChevronUp, Activity, BarChart3, Ban, CheckCircle2, Shield, Megaphone, Clock } from 'lucide-react';

interface MarketConditionBannerProps { compact?: boolean; }

interface ExtendedCondition extends MarketCondition {
  is_overridden?: boolean;
  original_status?: string;
  override_by?: string;
  override_at?: string;
}

const MarketConditionBanner: React.FC<MarketConditionBannerProps> = ({ compact = false }) => {
  const { performance, tradeHistory, isLoggedIn } = useAppContext();
  const [condition, setCondition] = useState<ExtendedCondition | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [broadcastAlerts, setBroadcastAlerts] = useState<MarketAlert[]>([]);
  const [dismissedAlerts, setDismissedAlerts] = useState<Set<string>>(new Set());
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const localCondition = calculateLocalMarketCondition(performance.wins, performance.losses);
  const activeCondition: ExtendedCondition = condition || {
    date: new Date().toISOString().split('T')[0], win_rate: localCondition.winRate,
    total_signals: performance.total, winning_signals: performance.wins, losing_signals: performance.losses,
    status: localCondition.status, last_updated: new Date().toISOString(), message: localCondition.message,
  };

  const fetchCond = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    try {
      const r = await fetchMarketCondition();
      if (r.success && r.condition) setCondition(r.condition as ExtendedCondition);
    } catch {}
    finally { setLoading(false); setLastRefresh(new Date()); }
  }, [isLoggedIn]);

  const fetchAlerts = useCallback(async () => {
    if (!isLoggedIn) return;
    try {
      const r = await fetchActiveAlerts();
      if (r.success && r.alerts) setBroadcastAlerts(r.alerts);
    } catch {}
  }, [isLoggedIn]);

  const triggerUpdate = useCallback(async () => {
    if (!isLoggedIn) return;
    setLoading(true);
    try { const r = await updateMarketCondition(); if (r.success && r.condition) setCondition(r.condition as ExtendedCondition); } catch {}
    finally { setLoading(false); setLastRefresh(new Date()); }
  }, [isLoggedIn]);

  useEffect(() => {
    if (!isLoggedIn) return;
    fetchCond();
    fetchAlerts();
    pollRef.current = setInterval(() => { fetchCond(); fetchAlerts(); }, 60000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [isLoggedIn, fetchCond, fetchAlerts]);

  useEffect(() => {
    if (tradeHistory.length > 0 && isLoggedIn) {
      const resolved = tradeHistory.filter(t => t.result !== 'PENDING').length;
      if (resolved >= 3) triggerUpdate();
    }
  }, [tradeHistory.length, isLoggedIn]);

  useEffect(() => { if (activeCondition.status === 'danger') setDismissed(false); }, [activeCondition.status]);

  const handleDismissAlert = (alertId: string) => {
    setDismissedAlerts(prev => new Set([...prev, alertId]));
  };

  if (!isLoggedIn) return null;
  if (dismissed && activeCondition.status !== 'danger') return null;

  const isDanger = activeCondition.status === 'danger';
  const isCaution = activeCondition.status === 'caution';
  const isSafe = activeCondition.status === 'safe';
  const isOverridden = activeCondition.is_overridden;

  // Filter visible broadcast alerts
  const visibleAlerts = broadcastAlerts.filter(a => !dismissedAlerts.has(a.id));

  if (compact) {
    return (
      <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border cursor-pointer transition-all ${isDanger ? 'bg-red-500/15 border-red-500/30' : isCaution ? 'bg-amber-500/15 border-amber-500/30' : 'bg-emerald-500/10 border-emerald-500/20'}`} title={activeCondition.message}>
        {isDanger ? <Ban className="w-4 h-4 text-red-400 animate-pulse" /> : isCaution ? <AlertTriangle className="w-4 h-4 text-amber-400" /> : <ShieldCheck className="w-4 h-4 text-emerald-400" />}
        <span className={`text-xs font-bold ${isDanger ? 'text-red-400' : isCaution ? 'text-amber-400' : 'text-emerald-400'}`}>
          {isDanger ? 'AVOID TRADING' : isCaution ? 'CAUTION' : 'SAFE'}
        </span>
        {activeCondition.win_rate > 0 && <span className={`text-[10px] font-mono ${isDanger ? 'text-red-500/70' : isCaution ? 'text-amber-500/70' : 'text-emerald-500/70'}`}>{activeCondition.win_rate}%</span>}
        {isOverridden && <Shield className="w-3 h-3 text-purple-400" />}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Broadcast Alerts */}
      {visibleAlerts.map(alert => {
        const alertColors = alert.alert_type === 'danger'
          ? 'bg-gradient-to-r from-red-950/60 via-red-900/40 to-red-950/60 border-red-500/30'
          : alert.alert_type === 'warning'
          ? 'bg-gradient-to-r from-amber-950/60 via-amber-900/40 to-amber-950/60 border-amber-500/30'
          : alert.alert_type === 'success'
          ? 'bg-gradient-to-r from-emerald-950/50 via-emerald-900/30 to-emerald-950/50 border-emerald-500/20'
          : 'bg-gradient-to-r from-blue-950/50 via-blue-900/30 to-blue-950/50 border-blue-500/20';
        const alertTextColor = alert.alert_type === 'danger' ? 'text-red-400' : alert.alert_type === 'warning' ? 'text-amber-400' : alert.alert_type === 'success' ? 'text-emerald-400' : 'text-blue-400';
        const AlertIcon = alert.alert_type === 'danger' ? Ban : alert.alert_type === 'warning' ? AlertTriangle : alert.alert_type === 'success' ? ShieldCheck : Megaphone;

        return (
          <div key={alert.id} className={`rounded-2xl border p-4 ${alertColors}`}>
            <div className="flex items-start gap-3">
              <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
                alert.alert_type === 'danger' ? 'bg-red-500/20' : alert.alert_type === 'warning' ? 'bg-amber-500/20' : alert.alert_type === 'success' ? 'bg-emerald-500/20' : 'bg-blue-500/20'
              }`}>
                <AlertIcon className={`w-5 h-5 ${alertTextColor}`} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Megaphone className={`w-3.5 h-3.5 ${alertTextColor}`} />
                  <span className={`text-xs font-bold uppercase tracking-wider ${alertTextColor}`}>Admin Alert</span>
                  {alert.priority === 'critical' && (
                    <span className="px-1.5 py-0.5 bg-red-500/30 text-red-300 text-[9px] font-bold rounded-full animate-pulse">CRITICAL</span>
                  )}
                </div>
                <h4 className={`text-sm font-bold ${alertTextColor}`}>{alert.title}</h4>
                <p className="text-xs text-gray-400 leading-relaxed mt-1">{alert.message}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-[10px] text-gray-600 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(alert.created_at).toLocaleString()}
                  </span>
                  <span className="text-[10px] text-gray-600">by {alert.admin_name}</span>
                </div>
              </div>
              <button onClick={() => handleDismissAlert(alert.id)} className="p-1.5 rounded-lg hover:bg-white/5 text-gray-500 hover:text-gray-300 transition-all">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}

      {/* Market Condition Banner */}
      <div className={`relative rounded-2xl border overflow-hidden transition-all duration-500 ${isDanger ? 'bg-gradient-to-r from-red-950/80 via-red-900/60 to-red-950/80 border-red-500/40 shadow-lg shadow-red-500/10' : isCaution ? 'bg-gradient-to-r from-amber-950/60 via-amber-900/40 to-amber-950/60 border-amber-500/30' : 'bg-gradient-to-r from-emerald-950/50 via-emerald-900/30 to-emerald-950/50 border-emerald-500/20'}`}>
        {isDanger && <div className="absolute inset-0 opacity-10"><div className="absolute inset-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(239,68,68,0.1)_10px,rgba(239,68,68,0.1)_20px)]" /></div>}
        <div className="relative p-4 lg:p-5">
          <div className="flex items-start gap-3">
            <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center ${isDanger ? 'bg-red-500/20 ring-2 ring-red-500/30' : isCaution ? 'bg-amber-500/20 ring-2 ring-amber-500/30' : 'bg-emerald-500/20 ring-2 ring-emerald-500/30'}`}>
              {isDanger ? <AlertTriangle className="w-6 h-6 text-red-400 animate-pulse" /> : isCaution ? <AlertCircle className="w-6 h-6 text-amber-400" /> : <ShieldCheck className="w-6 h-6 text-emerald-400" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h3 className={`text-sm lg:text-base font-bold ${isDanger ? 'text-red-400' : isCaution ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {isDanger ? 'MARKET ALERT — AVOID TRADING' : isCaution ? 'MARKET CAUTION — TRADE CAREFULLY' : 'MARKET SAFE — GOOD CONDITIONS'}
                </h3>
                {isDanger && <span className="px-2 py-0.5 bg-red-500/30 text-red-300 text-[10px] font-bold rounded-full animate-pulse uppercase tracking-wider">Live Alert</span>}
                {isOverridden && (
                  <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-[10px] font-bold rounded-full uppercase tracking-wider flex items-center gap-1">
                    <Shield className="w-3 h-3" />
                    Admin Override
                  </span>
                )}
              </div>
              <p className={`text-xs lg:text-sm leading-relaxed ${isDanger ? 'text-red-300/80' : isCaution ? 'text-amber-300/80' : 'text-emerald-300/70'}`}>{activeCondition.message}</p>

              {/* Override info */}
              {isOverridden && activeCondition.override_by && (
                <div className="mt-2 flex items-center gap-2">
                  <Shield className="w-3 h-3 text-purple-400/60" />
                  <span className="text-[10px] text-purple-400/60">
                    Set by {activeCondition.override_by}
                    {activeCondition.override_at && ` at ${new Date(activeCondition.override_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                  </span>
                </div>
              )}

              {activeCondition.total_signals > 0 && (
                <div className="flex items-center gap-4 mt-3 flex-wrap">
                  <div className="flex items-center gap-1.5"><Activity className={`w-3.5 h-3.5 ${isDanger ? 'text-red-400/60' : isCaution ? 'text-amber-400/60' : 'text-emerald-400/60'}`} /><span className="text-xs text-gray-400">Win Rate: <span className={`font-bold font-mono ${isDanger ? 'text-red-400' : isCaution ? 'text-amber-400' : 'text-emerald-400'}`}>{activeCondition.win_rate}%</span></span></div>
                  <div className="flex items-center gap-1.5"><TrendingUp className="w-3.5 h-3.5 text-emerald-400/60" /><span className="text-xs text-gray-400">Wins: <span className="font-bold text-emerald-400 font-mono">{activeCondition.winning_signals}</span></span></div>
                  <div className="flex items-center gap-1.5"><TrendingDown className="w-3.5 h-3.5 text-red-400/60" /><span className="text-xs text-gray-400">Losses: <span className="font-bold text-red-400 font-mono">{activeCondition.losing_signals}</span></span></div>
                  <div className="flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5 text-gray-500" /><span className="text-xs text-gray-400">Total: <span className="font-bold text-white font-mono">{activeCondition.total_signals}</span></span></div>
                </div>
              )}
              {expanded && (
                <div className={`mt-4 p-3 rounded-xl border ${isDanger ? 'bg-red-950/50 border-red-500/20' : isCaution ? 'bg-amber-950/50 border-amber-500/20' : 'bg-emerald-950/50 border-emerald-500/20'}`}>
                  <h4 className="text-xs font-semibold text-gray-300 mb-2 uppercase tracking-wider">Market Condition Details</h4>
                  <div className="space-y-2 text-xs text-gray-400">
                    <div className="flex justify-between"><span>Status</span><span className={`font-bold uppercase ${isDanger ? 'text-red-400' : isCaution ? 'text-amber-400' : 'text-emerald-400'}`}>{activeCondition.status}</span></div>
                    {isOverridden && activeCondition.original_status && (
                      <div className="flex justify-between"><span>Calculated Status</span><span className="font-bold uppercase text-purple-400">{activeCondition.original_status}</span></div>
                    )}
                    <div className="flex justify-between"><span>Danger Threshold</span><span className="text-red-400 font-mono">≤ 55%</span></div>
                    <div className="flex justify-between"><span>Safe Threshold</span><span className="text-emerald-400 font-mono">≥ 60%</span></div>
                    <div className="flex justify-between"><span>Current Win Rate</span><span className={`font-bold font-mono ${isDanger ? 'text-red-400' : isCaution ? 'text-amber-400' : 'text-emerald-400'}`}>{activeCondition.win_rate}%</span></div>
                    {lastRefresh && <div className="flex justify-between"><span>Last Updated</span><span className="text-gray-500 font-mono">{lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span></div>}
                    <div className="mt-3">
                      <div className="relative h-3 bg-white/5 rounded-full overflow-hidden">
                        <div className="absolute left-0 h-full bg-red-500/10" style={{ width: '55%' }} />
                        <div className="absolute h-full bg-amber-500/10" style={{ left: '55%', width: '5%' }} />
                        <div className="absolute h-full bg-emerald-500/10" style={{ left: '60%', right: 0 }} />
                        <div className={`absolute left-0 h-full rounded-full transition-all duration-700 ${isDanger ? 'bg-red-500' : isCaution ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(activeCondition.win_rate, 100)}%` }} />
                        <div className="absolute top-0 bottom-0 w-px bg-red-400/50" style={{ left: '55%' }} />
                        <div className="absolute top-0 bottom-0 w-px bg-emerald-400/50" style={{ left: '60%' }} />
                      </div>
                      <div className="flex items-center justify-between mt-1"><span className="text-[9px] text-red-400/60">Danger ≤55%</span><span className="text-[9px] text-amber-400/60">Caution</span><span className="text-[9px] text-emerald-400/60">Safe ≥60%</span></div>
                    </div>
                    {isDanger && <div className="mt-3 p-2.5 bg-red-500/10 border border-red-500/20 rounded-lg"><div className="flex items-center gap-2 mb-1"><Ban className="w-3.5 h-3.5 text-red-400" /><span className="text-xs font-bold text-red-400">Trading Advisory</span></div><p className="text-[11px] text-red-300/70 leading-relaxed">We strongly recommend you stop trading until the win rate recovers to 60% or above. Protect your capital by waiting for better conditions.</p></div>}
                    {isSafe && activeCondition.total_signals >= 3 && <div className="mt-3 p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-lg"><div className="flex items-center gap-2 mb-1"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /><span className="text-xs font-bold text-emerald-400">All Clear</span></div><p className="text-[11px] text-emerald-300/70 leading-relaxed">Market conditions are favorable with a {activeCondition.win_rate}% win rate. Trade with confidence.</p></div>}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button onClick={triggerUpdate} disabled={loading} className={`p-2 rounded-lg transition-all ${isDanger ? 'hover:bg-red-500/20 text-red-400/60 hover:text-red-400' : isCaution ? 'hover:bg-amber-500/20 text-amber-400/60 hover:text-amber-400' : 'hover:bg-emerald-500/20 text-emerald-400/60 hover:text-emerald-400'}`} title="Refresh"><RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /></button>
              <button onClick={() => setExpanded(!expanded)} className={`p-2 rounded-lg transition-all ${isDanger ? 'hover:bg-red-500/20 text-red-400/60 hover:text-red-400' : isCaution ? 'hover:bg-amber-500/20 text-amber-400/60 hover:text-amber-400' : 'hover:bg-emerald-500/20 text-emerald-400/60 hover:text-emerald-400'}`}>{expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}</button>
              {!isDanger && <button onClick={() => setDismissed(true)} className="p-2 rounded-lg hover:bg-white/5 text-gray-500 hover:text-gray-300 transition-all"><X className="w-4 h-4" /></button>}
            </div>
          </div>
          {isDanger && <div className="mt-4 h-1 bg-red-500/20 rounded-full overflow-hidden"><div className="h-full bg-red-500 rounded-full animate-pulse" style={{ width: '100%' }} /></div>}
        </div>
      </div>
    </div>
  );
};

export default MarketConditionBanner;

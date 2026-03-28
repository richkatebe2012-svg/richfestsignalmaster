import React, { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { fetchMarketCondition, MarketCondition } from '@/lib/marketConditionService';
import { overrideMarketCondition, clearMarketOverride } from '@/lib/adminMarketService';
import {
  ShieldAlert, ShieldCheck, AlertTriangle, Ban, RefreshCw,
  Zap, ChevronRight, Undo2, Send, Loader2
} from 'lucide-react';

const AdminMarketOverride: React.FC = () => {
  const { user } = useAppContext();
  const [currentCondition, setCurrentCondition] = useState<(MarketCondition & { is_overridden?: boolean; original_status?: string }) | null>(null);
  const [loading, setLoading] = useState(false);
  const [overrideStatus, setOverrideStatus] = useState<'safe' | 'caution' | 'danger'>('danger');
  const [overrideMessage, setOverrideMessage] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadCondition = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetchMarketCondition();
      if (r.success && r.condition) {
        setCurrentCondition(r.condition as any);
      }
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { loadCondition(); }, [loadCondition]);

  const handleOverride = async () => {
    if (!user) return;
    setActionLoading(true);
    setFeedback(null);
    try {
      const r = await overrideMarketCondition({
        override_status: overrideStatus,
        override_message: overrideMessage || undefined,
        admin_id: user.id,
        admin_name: user.name,
      });
      if (r.success) {
        setFeedback({ type: 'success', text: r.message || `Market condition overridden to ${overrideStatus.toUpperCase()}` });
        setOverrideMessage('');
        loadCondition();
      } else {
        setFeedback({ type: 'error', text: r.error || 'Override failed' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Override failed' });
    } finally {
      setActionLoading(false);
    }
  };

  const handleClearOverride = async () => {
    setActionLoading(true);
    setFeedback(null);
    try {
      const r = await clearMarketOverride();
      if (r.success) {
        setFeedback({ type: 'success', text: 'Override cleared. Reverted to calculated status.' });
        loadCondition();
      } else {
        setFeedback({ type: 'error', text: r.error || 'Failed to clear override' });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to clear override' });
    } finally {
      setActionLoading(false);
    }
  };

  const isOverridden = (currentCondition as any)?.is_overridden;
  const effectiveStatus = currentCondition?.status || 'safe';

  const statusConfig = {
    safe: { bg: 'bg-emerald-500/15', border: 'border-emerald-500/30', text: 'text-emerald-400', icon: ShieldCheck, label: 'SAFE TO TRADE' },
    caution: { bg: 'bg-amber-500/15', border: 'border-amber-500/30', text: 'text-amber-400', icon: AlertTriangle, label: 'CAUTION' },
    danger: { bg: 'bg-red-500/15', border: 'border-red-500/30', text: 'text-red-400', icon: Ban, label: 'AVOID TRADING' },
  };

  const currentConfig = statusConfig[effectiveStatus as keyof typeof statusConfig] || statusConfig.safe;
  const StatusIcon = currentConfig.icon;

  return (
    <div className="space-y-5">
      {/* Current Status Display */}
      <div className={`${currentConfig.bg} border ${currentConfig.border} rounded-2xl p-5`}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${currentConfig.bg} ring-2 ${currentConfig.border}`}>
              <StatusIcon className={`w-6 h-6 ${currentConfig.text}`} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Current Market Status</h3>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`text-lg font-bold ${currentConfig.text}`}>{currentConfig.label}</span>
                {isOverridden && (
                  <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-[10px] font-bold rounded-full uppercase tracking-wider">
                    Admin Override
                  </span>
                )}
              </div>
            </div>
          </div>
          <button onClick={loadCondition} disabled={loading} className="p-2 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-all">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Stats Row */}
        {currentCondition && (
          <div className="grid grid-cols-4 gap-3 mt-4">
            <div className="bg-black/20 rounded-xl p-3 text-center">
              <div className={`text-xl font-bold font-mono ${currentConfig.text}`}>{currentCondition.win_rate}%</div>
              <div className="text-[10px] text-gray-500 mt-0.5">Win Rate</div>
            </div>
            <div className="bg-black/20 rounded-xl p-3 text-center">
              <div className="text-xl font-bold font-mono text-white">{currentCondition.total_signals}</div>
              <div className="text-[10px] text-gray-500 mt-0.5">Total</div>
            </div>
            <div className="bg-black/20 rounded-xl p-3 text-center">
              <div className="text-xl font-bold font-mono text-emerald-400">{currentCondition.winning_signals}</div>
              <div className="text-[10px] text-gray-500 mt-0.5">Wins</div>
            </div>
            <div className="bg-black/20 rounded-xl p-3 text-center">
              <div className="text-xl font-bold font-mono text-red-400">{currentCondition.losing_signals}</div>
              <div className="text-[10px] text-gray-500 mt-0.5">Losses</div>
            </div>
          </div>
        )}

        {/* Override info */}
        {isOverridden && (currentCondition as any)?.override_by && (
          <div className="mt-3 p-3 bg-purple-500/10 border border-purple-500/20 rounded-xl">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs text-purple-400 font-medium">Overridden by: </span>
                <span className="text-xs text-purple-300 font-bold">{(currentCondition as any).override_by}</span>
              </div>
              {(currentCondition as any)?.override_at && (
                <span className="text-[10px] text-purple-400/60 font-mono">
                  {new Date((currentCondition as any).override_at).toLocaleString()}
                </span>
              )}
            </div>
            {(currentCondition as any)?.override_message && (
              <p className="text-xs text-purple-300/70 mt-1.5">{(currentCondition as any).override_message}</p>
            )}
          </div>
        )}
      </div>

      {/* Override Controls */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldAlert className="w-5 h-5 text-purple-400" />
          <h3 className="text-sm font-semibold text-white">Manual Override Controls</h3>
        </div>
        <p className="text-xs text-gray-500 mb-4">
          Force the market condition status for all users. This overrides the calculated win rate status.
        </p>

        {/* Status Selector */}
        <div className="grid grid-cols-3 gap-2 mb-4">
          {(['danger', 'caution', 'safe'] as const).map(s => {
            const cfg = statusConfig[s];
            const Icon = cfg.icon;
            const selected = overrideStatus === s;
            return (
              <button
                key={s}
                onClick={() => setOverrideStatus(s)}
                className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                  selected
                    ? `${cfg.bg} ${cfg.border} ring-2 ring-offset-1 ring-offset-[#111827] ${s === 'danger' ? 'ring-red-500/40' : s === 'caution' ? 'ring-amber-500/40' : 'ring-emerald-500/40'}`
                    : 'bg-white/5 border-white/10 hover:border-white/20'
                }`}
              >
                <Icon className={`w-6 h-6 ${selected ? cfg.text : 'text-gray-500'}`} />
                <span className={`text-xs font-bold uppercase ${selected ? cfg.text : 'text-gray-400'}`}>{s}</span>
              </button>
            );
          })}
        </div>

        {/* Custom Message */}
        <div className="mb-4">
          <label className="text-xs text-gray-400 mb-1.5 block">Custom Alert Message (optional)</label>
          <textarea
            value={overrideMessage}
            onChange={e => setOverrideMessage(e.target.value)}
            placeholder={
              overrideStatus === 'danger'
                ? 'e.g., Market manipulation detected. All trading suspended until further notice.'
                : overrideStatus === 'caution'
                ? 'e.g., Unusual volatility detected. Trade with reduced position sizes.'
                : 'e.g., Market conditions have stabilized. Safe to resume normal trading.'
            }
            className="w-full px-4 py-3 bg-black/30 border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 resize-none"
            rows={3}
          />
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3">
          <button
            onClick={handleOverride}
            disabled={actionLoading}
            className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              overrideStatus === 'danger'
                ? 'bg-red-500/20 border border-red-500/30 text-red-400 hover:bg-red-500/30'
                : overrideStatus === 'caution'
                ? 'bg-amber-500/20 border border-amber-500/30 text-amber-400 hover:bg-amber-500/30'
                : 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/30'
            }`}
          >
            {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            Force {overrideStatus.toUpperCase()}
          </button>

          {isOverridden && (
            <button
              onClick={handleClearOverride}
              disabled={actionLoading}
              className="flex items-center gap-2 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm font-medium text-gray-300 hover:bg-white/10 transition-all"
            >
              <Undo2 className="w-4 h-4" />
              Clear Override
            </button>
          )}
        </div>

        {/* Feedback */}
        {feedback && (
          <div className={`mt-3 p-3 rounded-xl text-xs font-medium ${
            feedback.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
          }`}>
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminMarketOverride;

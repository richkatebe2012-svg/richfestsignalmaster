import React, { useState, useEffect, useCallback } from 'react';
import { fetchMarketHistory, MarketConditionRecord } from '@/lib/adminMarketService';
import {
  BarChart3, RefreshCw, TrendingUp, TrendingDown, Calendar,
  AlertTriangle, ShieldCheck, Ban, Loader2
} from 'lucide-react';

const AdminWinRateChart: React.FC = () => {
  const [history, setHistory] = useState<MarketConditionRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState(30);
  const [hoveredDay, setHoveredDay] = useState<MarketConditionRecord | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetchMarketHistory(days);
      if (r.success && r.conditions) {
        setHistory(r.conditions);
      }
    } catch {}
    finally { setLoading(false); }
  }, [days]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const maxSignals = Math.max(...history.map(h => h.total_signals || 0), 1);

  const getStatusColor = (status: string) => {
    if (status === 'danger') return { bar: 'bg-red-500', dot: 'bg-red-400', text: 'text-red-400' };
    if (status === 'caution') return { bar: 'bg-amber-500', dot: 'bg-amber-400', text: 'text-amber-400' };
    return { bar: 'bg-emerald-500', dot: 'bg-emerald-400', text: 'text-emerald-400' };
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const shortDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('en-US', { day: 'numeric' });
  };

  // Calculate averages
  const avgWinRate = history.length > 0
    ? Math.round(history.reduce((sum, h) => sum + (h.win_rate || 0), 0) / history.length)
    : 0;
  const totalSignalsAll = history.reduce((sum, h) => sum + (h.total_signals || 0), 0);
  const dangerDays = history.filter(h => (h.override_status || h.status) === 'danger').length;
  const safeDays = history.filter(h => (h.override_status || h.status) === 'safe').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-blue-400" />
          <h3 className="text-sm font-semibold text-white">Win Rate History</h3>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-white/5 rounded-lg border border-white/10 overflow-hidden">
            {[7, 14, 30].map(d => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-3 py-1.5 text-xs font-medium transition-all ${
                  days === d ? 'bg-blue-500/20 text-blue-400' : 'text-gray-500 hover:text-white'
                }`}
              >
                {d}d
              </button>
            ))}
          </div>
          <button onClick={loadHistory} disabled={loading} className="p-2 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-all">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-4 gap-3">
        <div className="bg-[#0a0e17] rounded-xl p-3 text-center">
          <div className="text-lg font-bold font-mono text-blue-400">{avgWinRate}%</div>
          <div className="text-[10px] text-gray-500">Avg Win Rate</div>
        </div>
        <div className="bg-[#0a0e17] rounded-xl p-3 text-center">
          <div className="text-lg font-bold font-mono text-white">{totalSignalsAll}</div>
          <div className="text-[10px] text-gray-500">Total Signals</div>
        </div>
        <div className="bg-[#0a0e17] rounded-xl p-3 text-center">
          <div className="text-lg font-bold font-mono text-emerald-400">{safeDays}</div>
          <div className="text-[10px] text-gray-500">Safe Days</div>
        </div>
        <div className="bg-[#0a0e17] rounded-xl p-3 text-center">
          <div className="text-lg font-bold font-mono text-red-400">{dangerDays}</div>
          <div className="text-[10px] text-gray-500">Danger Days</div>
        </div>
      </div>

      {/* Chart */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
        </div>
      ) : history.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Calendar className="w-8 h-8 text-gray-600 mb-3" />
          <p className="text-sm text-gray-500">No market condition data available yet</p>
          <p className="text-xs text-gray-600 mt-1">Data will appear as signals are generated</p>
        </div>
      ) : (
        <div className="bg-[#0a0e17] rounded-2xl border border-white/5 p-5">
          {/* Win Rate Line */}
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs text-gray-500">Win Rate %</span>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-[10px] text-gray-500">Safe (≥60%)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-amber-400" />
                <span className="text-[10px] text-gray-500">Caution</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-red-400" />
                <span className="text-[10px] text-gray-500">Danger (≤55%)</span>
              </div>
            </div>
          </div>

          {/* Chart Area */}
          <div className="relative">
            {/* Threshold lines */}
            <div className="absolute left-0 right-0" style={{ bottom: '60%' }}>
              <div className="border-t border-dashed border-emerald-500/30 relative">
                <span className="absolute -top-3 right-0 text-[9px] text-emerald-400/50 font-mono">60%</span>
              </div>
            </div>
            <div className="absolute left-0 right-0" style={{ bottom: '55%' }}>
              <div className="border-t border-dashed border-red-500/30 relative">
                <span className="absolute -top-3 right-0 text-[9px] text-red-400/50 font-mono">55%</span>
              </div>
            </div>

            {/* Bars */}
            <div className="flex items-end gap-[2px] h-48">
              {history.map((day, i) => {
                const effectiveStatus = day.override_status || day.status;
                const colors = getStatusColor(effectiveStatus);
                const heightPercent = Math.max(day.win_rate || 0, 2);
                const isHovered = hoveredDay?.date === day.date;

                return (
                  <div
                    key={day.date}
                    className="flex-1 flex flex-col items-center justify-end relative group cursor-pointer"
                    onMouseEnter={() => setHoveredDay(day)}
                    onMouseLeave={() => setHoveredDay(null)}
                  >
                    {/* Tooltip */}
                    {isHovered && (
                      <div className="absolute bottom-full mb-2 z-10 bg-[#1a1f2e] border border-white/10 rounded-xl p-3 shadow-xl min-w-[160px] left-1/2 -translate-x-1/2">
                        <div className="text-xs font-semibold text-white mb-1.5">{formatDate(day.date)}</div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-gray-400">Win Rate</span>
                            <span className={`font-bold font-mono ${colors.text}`}>{day.win_rate}%</span>
                          </div>
                          <div className="flex justify-between text-[11px]">
                            <span className="text-gray-400">Signals</span>
                            <span className="text-white font-mono">{day.total_signals}</span>
                          </div>
                          <div className="flex justify-between text-[11px]">
                            <span className="text-gray-400">W/L</span>
                            <span className="font-mono">
                              <span className="text-emerald-400">{day.winning_signals}</span>
                              <span className="text-gray-600">/</span>
                              <span className="text-red-400">{day.losing_signals}</span>
                            </span>
                          </div>
                          <div className="flex justify-between text-[11px]">
                            <span className="text-gray-400">Status</span>
                            <span className={`font-bold uppercase ${colors.text}`}>{effectiveStatus}</span>
                          </div>
                          {day.override_status && (
                            <div className="text-[10px] text-purple-400 mt-1 pt-1 border-t border-white/5">
                              Admin Override by {day.override_by || 'Admin'}
                            </div>
                          )}
                        </div>
                        <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-[#1a1f2e] border-r border-b border-white/10 transform rotate-45 -mt-1" />
                      </div>
                    )}

                    {/* Bar */}
                    <div
                      className={`w-full rounded-t-sm transition-all duration-300 ${colors.bar} ${isHovered ? 'opacity-100' : 'opacity-70'}`}
                      style={{ height: `${heightPercent}%`, minHeight: '2px' }}
                    />

                    {/* Override indicator */}
                    {day.override_status && (
                      <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1">
                        <div className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                      </div>
                    )}

                    {/* Date label (show every few) */}
                    {(i % Math.ceil(history.length / 10) === 0 || i === history.length - 1) && (
                      <span className="text-[8px] text-gray-600 mt-1 font-mono whitespace-nowrap">
                        {shortDate(day.date)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Volume bars (secondary) */}
          <div className="mt-3 pt-3 border-t border-white/5">
            <span className="text-[10px] text-gray-600 mb-1 block">Signal Volume</span>
            <div className="flex items-end gap-[2px] h-12">
              {history.map((day) => {
                const heightPercent = maxSignals > 0 ? ((day.total_signals || 0) / maxSignals) * 100 : 0;
                return (
                  <div key={`vol-${day.date}`} className="flex-1 flex items-end">
                    <div
                      className="w-full rounded-t-sm bg-blue-500/30 hover:bg-blue-500/50 transition-all"
                      style={{ height: `${Math.max(heightPercent, 2)}%`, minHeight: '1px' }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminWinRateChart;

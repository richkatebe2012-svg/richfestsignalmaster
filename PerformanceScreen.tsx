import React, { useEffect, useMemo } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { TrendingUp, TrendingDown, Award, BarChart3, Calendar, Clock, Target, Loader2, RefreshCw } from 'lucide-react';
import ShareButton, { generatePerformanceShareText } from './ShareButton';


const PerformanceScreen: React.FC = () => {
  const { performance, signalHistory, tradeHistory, tradeStats, tradeHistoryLoading, loadTradeStats } = useAppContext();

  useEffect(() => {
    loadTradeStats();
  }, []);

  const stats = tradeStats;

  // Use DB stats if available, otherwise fall back to local
  const displayStats = useMemo(() => {
    if (stats) {
      return {
        wins: stats.wins,
        losses: stats.losses,
        total: stats.total,
        winRate: stats.winRate,
        pending: stats.pending,
        avgStrength: stats.avgStrength,
      };
    }
    return {
      ...performance,
      pending: 0,
      avgStrength: 0,
    };
  }, [stats, performance]);

  // Calculate weekly/monthly from DB trades or local history
  const source = tradeHistory.length > 0 ? tradeHistory : [];
  const now = Date.now();
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000;
  const monthAgo = now - 30 * 24 * 60 * 60 * 1000;

  const weeklyTrades = source.filter(t => new Date(t.created_at || t.entry_time).getTime() > weekAgo);
  const monthlyTrades = source.filter(t => new Date(t.created_at || t.entry_time).getTime() > monthAgo);

  const calcRate = (trades: typeof source) => {
    const w = trades.filter(t => t.result === 'WIN').length;
    const l = trades.filter(t => t.result === 'LOSS').length;
    const d = w + l;
    return { wins: w, total: d, rate: d > 0 ? Math.round((w / d) * 100) : 0 };
  };

  const weekly = calcRate(weeklyTrades);
  const monthly = calcRate(monthlyTrades);

  const circumference = 2 * Math.PI * 60;
  const strokeDashoffset = circumference - (displayStats.winRate / 100) * circumference;

  // Top pairs from DB stats
  const topPairs = stats?.pairStats
    ? Object.entries(stats.pairStats)
        .sort(([, a], [, b]) => b.total - a.total)
        .slice(0, 6)
    : [];

  // Recent results from DB or local
  const recentResults = tradeHistory.length > 0
    ? tradeHistory.slice(0, 50)
    : signalHistory.slice(0, 50);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Performance Dashboard</h1>
          <p className="text-xs text-gray-500 mt-0.5">Verified signal performance tracking</p>
        </div>
        <div className="flex items-center gap-2">
          <ShareButton
            shareData={generatePerformanceShareText(displayStats)}
            variant="button"
            iconSize={3.5}
          />
          <button
            onClick={() => loadTradeStats()}
            className="flex items-center gap-1.5 px-3 py-2 bg-[#111827] border border-white/5 rounded-xl text-xs text-gray-400 hover:text-white transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${tradeHistoryLoading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>


      {/* Trust Badge */}
      {displayStats.winRate >= 70 && displayStats.total >= 5 && (
        <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-emerald-500/10 to-transparent border border-emerald-500/20 rounded-2xl">
          <Award className="w-8 h-8 text-emerald-400" />
          <div>
            <h3 className="text-sm font-bold text-emerald-400">High Accuracy Verified System</h3>
            <p className="text-xs text-emerald-500/60">Maintaining {displayStats.winRate}% win rate across {displayStats.total} signals</p>
          </div>
        </div>
      )}

      {/* Main Stats Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Win Rate Circle */}
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-6 flex flex-col items-center">
          <h3 className="text-sm font-semibold text-gray-400 mb-4">Overall Win Rate</h3>
          <div className="relative w-36 h-36">
            <svg className="w-36 h-36 -rotate-90" viewBox="0 0 140 140">
              <circle cx="70" cy="70" r="60" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
              <circle
                cx="70" cy="70" r="60" fill="none"
                stroke={displayStats.winRate >= 70 ? '#00ff88' : displayStats.winRate >= 50 ? '#fbbf24' : '#ff3366'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-3xl font-bold font-mono ${displayStats.winRate >= 70 ? 'text-emerald-400' : displayStats.winRate >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                {displayStats.winRate}%
              </span>
              <span className="text-[10px] text-gray-500 uppercase tracking-wider">Accuracy</span>
            </div>
          </div>
          {displayStats.avgStrength > 0 && (
            <div className="mt-3 text-center">
              <span className="text-xs text-gray-500">Avg Signal Strength: </span>
              <span className="text-sm font-bold text-amber-400 font-mono">{displayStats.avgStrength}</span>
            </div>
          )}
        </div>

        {/* Today Stats */}
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-5">
            <Clock className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Overall Stats</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-400">Total Trades</span>
              <span className="text-lg font-bold text-white font-mono">{displayStats.total}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-400" />
                <span className="text-sm text-gray-400">Wins</span>
              </div>
              <span className="text-lg font-bold text-emerald-400 font-mono">{displayStats.wins}</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-red-400" />
                <span className="text-sm text-gray-400">Losses</span>
              </div>
              <span className="text-lg font-bold text-red-400 font-mono">{displayStats.losses}</span>
            </div>
            {displayStats.pending > 0 && (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-400" />
                  <span className="text-sm text-gray-400">Pending</span>
                </div>
                <span className="text-lg font-bold text-amber-400 font-mono">{displayStats.pending}</span>
              </div>
            )}
            <div className="border-t border-white/5 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-400">Win Rate</span>
                <span className={`text-lg font-bold font-mono ${displayStats.winRate >= 70 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {displayStats.winRate}%
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Period Stats */}
        <div className="space-y-3">
          {[
            { label: 'Weekly', icon: Calendar, wins: weekly.wins, total: weekly.total, rate: weekly.rate },
            { label: 'Monthly', icon: BarChart3, wins: monthly.wins, total: monthly.total, rate: monthly.rate },
            { label: 'Lifetime', icon: Target, wins: displayStats.wins, total: displayStats.total, rate: displayStats.winRate },
          ].map((period, i) => (
            <div key={i} className="bg-[#111827] border border-white/5 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <period.icon className="w-4 h-4 text-gray-500" />
                  <span className="text-sm font-medium text-white">{period.label}</span>
                </div>
                <span className={`text-sm font-bold font-mono ${period.rate >= 70 ? 'text-emerald-400' : period.rate >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                  {period.rate}%
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-gray-500">
                <span>{period.total} signals</span>
                <span className="text-emerald-400">{period.wins}W</span>
                <span className="text-red-400">{period.total - period.wins}L</span>
              </div>
              <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${period.rate >= 70 ? 'bg-emerald-400' : period.rate >= 50 ? 'bg-amber-400' : 'bg-red-400'}`}
                  style={{ width: `${period.rate}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Pairs Performance */}
      {topPairs.length > 0 && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            Top Performing Pairs
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {topPairs.map(([pair, pairStat]) => (
              <div key={pair} className="flex items-center gap-3 px-4 py-3 bg-white/[0.02] rounded-xl">
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-white font-mono truncate">{pair}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[10px] text-emerald-400">{pairStat.wins}W</span>
                    <span className="text-[10px] text-red-400">{pairStat.losses}L</span>
                    <span className="text-[10px] text-gray-500">{pairStat.total} total</span>
                  </div>
                  <div className="mt-1.5 h-1 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${pairStat.winRate >= 70 ? 'bg-emerald-400' : pairStat.winRate >= 50 ? 'bg-amber-400' : 'bg-red-400'}`}
                      style={{ width: `${pairStat.winRate}%` }}
                    />
                  </div>
                </div>
                <div className={`text-lg font-bold font-mono ${
                  pairStat.winRate >= 70 ? 'text-emerald-400' : pairStat.winRate >= 50 ? 'text-amber-400' : 'text-red-400'
                }`}>
                  {pairStat.winRate}%
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Results */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-6">
        <h3 className="text-sm font-semibold text-white mb-4">Recent Results</h3>
        {recentResults.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-4">No results yet. Start trading to build your record.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {recentResults.map((s, i) => (
              <div
                key={s.id || i}
                className={`w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-bold ${
                  s.result === 'WIN' ? 'bg-emerald-500/20 text-emerald-400'
                    : s.result === 'LOSS' ? 'bg-red-500/20 text-red-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
                title={`${s.pair} ${s.direction} ${s.result}`}
              >
                {s.result === 'WIN' ? 'W' : s.result === 'LOSS' ? 'L' : 'P'}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PerformanceScreen;

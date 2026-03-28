import React, { useState, useMemo } from 'react';
import { usePlatform, LiveFeedSnapshot } from '@/contexts/PlatformContext';
import { QUOTEX_ELIGIBLE_ASSETS } from '@/data/constants';
import {
  Search, Eye, EyeOff, ArrowUp, ArrowDown, Activity,
  Wifi, WifiOff, Globe, TrendingUp, TrendingDown
} from 'lucide-react';

const QxLiveFeedPanel: React.FC = () => {
  const { liveFeedActive, liveFeedTicks, getQxLiveFeedSnapshot } = usePlatform();
  const [expanded, setExpanded] = useState(false);
  const [feedFilter, setFeedFilter] = useState<'all' | 'crossover' | 'high_roi'>('all');
  const [feedSearch, setFeedSearch] = useState('');

  const feedSnapshot = useMemo(() => {
    let snap = getQxLiveFeedSnapshot();
    if (feedFilter === 'crossover') snap = snap.filter(s => s.crossoverPending);
    else if (feedFilter === 'high_roi') snap = snap.filter(s => s.roi >= 92);
    if (feedSearch.trim()) {
      const q = feedSearch.toLowerCase();
      snap = snap.filter(s => s.name.toLowerCase().includes(q));
    }
    return snap;
  }, [liveFeedTicks, feedFilter, feedSearch, getQxLiveFeedSnapshot]);

  const crossoverCount = useMemo(() => {
    return getQxLiveFeedSnapshot().filter(s => s.crossoverPending).length;
  }, [liveFeedTicks, getQxLiveFeedSnapshot]);

  const highRoiCount = useMemo(() => {
    return getQxLiveFeedSnapshot().filter(s => s.roi >= 92).length;
  }, [liveFeedTicks, getQxLiveFeedSnapshot]);

  return (
    <div className="bg-[#111827] border border-cyan-500/10 rounded-2xl p-5">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between"
      >
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Activity className="w-4 h-4 text-cyan-400" />
          QX Live Price Feed — OTC Pairs
          <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/30 rounded text-[7px] text-cyan-400 font-bold uppercase">
            {QUOTEX_ELIGIBLE_ASSETS.length} PAIRS
          </span>
          <span className="px-1.5 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded text-[7px] text-purple-400 font-bold uppercase">
            OTC ONLY
          </span>
          <span className="px-1.5 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded text-[7px] text-blue-400 font-bold uppercase">
            3M FIXED
          </span>
          {crossoverCount > 0 && (
            <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[7px] text-amber-400 font-bold uppercase animate-pulse">
              {crossoverCount} XOVER
            </span>
          )}
        </h3>
        {expanded ? <EyeOff className="w-4 h-4 text-gray-500" /> : <Eye className="w-4 h-4 text-gray-500" />}
      </button>

      {expanded && (
        <div className="mt-4 space-y-3">
          {/* Live Feed Status */}
          <div className="flex items-center gap-2 px-3 py-2 bg-cyan-500/5 border border-cyan-500/15 rounded-xl">
            {liveFeedActive ? <Wifi className="w-3.5 h-3.5 text-cyan-400" /> : <WifiOff className="w-3.5 h-3.5 text-red-400" />}
            <span className="text-[10px] text-cyan-400 font-bold">
              QX Live Feed: {liveFeedActive ? `Active (tick #${liveFeedTicks})` : 'Initializing...'} — {QUOTEX_ELIGIBLE_ASSETS.length} OTC pairs connected
            </span>
            <span className="ml-auto text-[10px] text-gray-500">
              {crossoverCount > 0 ? `${crossoverCount} pending crossovers` : 'No pending crossovers'}
            </span>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-2">
            <div className="bg-[#0a0e17] border border-white/5 rounded-xl p-2.5 text-center">
              <div className="text-[8px] text-gray-500 uppercase">Total</div>
              <div className="text-lg font-black text-white font-mono">{QUOTEX_ELIGIBLE_ASSETS.length}</div>
            </div>
            <div className="bg-cyan-500/5 border border-cyan-500/10 rounded-xl p-2.5 text-center">
              <div className="text-[8px] text-gray-500 uppercase">Crossovers</div>
              <div className="text-lg font-black text-cyan-400 font-mono">{crossoverCount}</div>
            </div>
            <div className="bg-purple-500/5 border border-purple-500/10 rounded-xl p-2.5 text-center">
              <div className="text-[8px] text-gray-500 uppercase">ROI {'\u2265'} 92%</div>
              <div className="text-lg font-black text-purple-400 font-mono">{highRoiCount}</div>
            </div>
            <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-2.5 text-center">
              <div className="text-[8px] text-gray-500 uppercase">Bullish</div>
              <div className="text-lg font-black text-emerald-400 font-mono">
                {feedSnapshot.filter(s => s.ema9AboveTma7).length}
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 bg-[#0a0e17] border border-white/5 rounded-xl p-1">
              {(['all', 'crossover', 'high_roi'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setFeedFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                    feedFilter === f
                      ? f === 'crossover'
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : f === 'high_roi'
                          ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                          : 'bg-white/10 text-white border border-white/20'
                      : 'text-gray-500 hover:text-gray-300 border border-transparent'
                  }`}
                >
                  {f === 'all' ? `All (${QUOTEX_ELIGIBLE_ASSETS.length})` :
                   f === 'crossover' ? `Crossover (${crossoverCount})` :
                   `ROI\u226592 (${highRoiCount})`}
                </button>
              ))}
            </div>
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
              <input
                type="text"
                value={feedSearch}
                onChange={(e) => setFeedSearch(e.target.value)}
                placeholder="Search OTC pairs..."
                className="w-full pl-8 pr-3 py-2 bg-[#0a0e17] border border-white/5 rounded-xl text-[10px] text-gray-300 placeholder-gray-600 focus:outline-none focus:border-cyan-500/30"
              />
            </div>
            <span className="text-[10px] text-gray-500 font-mono">
              Showing {feedSnapshot.length} pairs
            </span>
          </div>

          {/* Table Header */}
          <div className="grid grid-cols-12 gap-1 px-3 py-2 bg-[#080c14] border border-white/5 rounded-xl text-[8px] text-gray-500 uppercase font-bold">
            <div className="col-span-2">Pair</div>
            <div className="col-span-1 text-center">ROI</div>
            <div className="col-span-1 text-right">Close</div>
            <div className="col-span-1 text-right">EMA3</div>
            <div className="col-span-1 text-right">TMA5</div>
            <div className="col-span-1 text-center">Gap</div>
            <div className="col-span-1 text-center">RSI</div>
            <div className="col-span-1 text-center">Form%</div>
            <div className="col-span-1 text-center">Position</div>
            <div className="col-span-2 text-center">Status</div>
          </div>


          {/* Table Body */}
          <div className="max-h-[400px] overflow-y-auto space-y-0.5">
            {feedSnapshot.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-gray-500 text-xs">
                {feedFilter === 'crossover' ? 'No pending QX crossovers — waiting for EMA9/TMA7 events...' : 'No pairs match filter'}
              </div>
            ) : (
              feedSnapshot.map((pair, idx) => (
                <div
                  key={pair.name}
                  className={`grid grid-cols-12 gap-1 px-3 py-2 rounded-lg transition-all ${
                    pair.crossoverPending
                      ? pair.crossoverType === 'bullish'
                        ? 'bg-emerald-500/8 border border-emerald-500/15'
                        : 'bg-red-500/8 border border-red-500/15'
                      : idx % 2 === 0
                        ? 'bg-[#0a0e17]/50'
                        : 'bg-[#0d1220]/50'
                  }`}
                >
                  <div className="col-span-2 flex items-center gap-1.5">
                    {pair.crossoverPending && (
                      <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${
                        pair.crossoverType === 'bullish' ? 'bg-emerald-400' : 'bg-red-400'
                      }`} />
                    )}
                    <span className="text-[10px] font-bold text-white font-mono truncate">{pair.name}</span>
                  </div>
                  <div className="col-span-1 text-center">
                    <span className={`text-[10px] font-bold font-mono ${pair.roi >= 92 ? 'text-emerald-400' : 'text-gray-400'}`}>
                      {pair.roi}%
                    </span>
                  </div>
                  <div className="col-span-1 text-right">
                    <span className="text-[10px] text-gray-300 font-mono">{pair.close}</span>
                  </div>
                  <div className="col-span-1 text-right">
                    <span className="text-[10px] text-cyan-400 font-mono">{pair.ema3 ?? pair.ema9}</span>
                  </div>
                  <div className="col-span-1 text-right">
                    <span className="text-[10px] text-blue-400 font-mono">{pair.tma5 ?? pair.tma7}</span>

                  </div>
                  <div className="col-span-1 text-center">
                    <span className="text-[10px] text-gray-400 font-mono">{pair.gap}</span>
                  </div>
                  <div className="col-span-1 text-center">
                    <span className={`text-[10px] font-bold font-mono ${
                      pair.rsi < 30 ? 'text-emerald-400' : pair.rsi > 70 ? 'text-red-400' : 'text-gray-300'
                    }`}>
                      {pair.rsi}
                    </span>
                  </div>
                  <div className="col-span-1 text-center">
                    <div className="flex items-center gap-1">
                      <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${pair.formation >= 50 ? 'bg-emerald-400' : 'bg-gray-500'}`}
                          style={{ width: `${Math.min(100, pair.formation)}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-gray-500 font-mono w-7 text-right">{pair.formation.toFixed(0)}%</span>
                    </div>
                  </div>
                  <div className="col-span-1 text-center">
                    <span className={`text-[10px] font-bold ${pair.ema9AboveTma7 ? 'text-emerald-400' : 'text-red-400'}`}>
                      {pair.ema9AboveTma7 ? (
                        <span className="flex items-center justify-center gap-0.5"><ArrowUp className="w-3 h-3" />Above</span>
                      ) : (
                        <span className="flex items-center justify-center gap-0.5"><ArrowDown className="w-3 h-3" />Below</span>
                      )}
                    </span>
                  </div>
                  <div className="col-span-2 text-center">
                    {pair.crossoverPending ? (
                      <span className={`text-[9px] font-bold px-2 py-0.5 rounded animate-pulse ${
                        pair.crossoverType === 'bullish'
                          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                          : 'bg-red-500/20 text-red-400 border border-red-500/30'
                      }`}>
                        {pair.crossoverType === 'bullish' ? 'BUY XOVER' : 'SELL XOVER'}
                      </span>
                    ) : (
                      <span className="text-[9px] text-gray-600">Monitoring</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-3 py-2 bg-[#080c14] border border-white/5 rounded-xl">
            <div className="flex items-center gap-4">
              <span className="text-[10px] text-gray-500">Total: <span className="text-white font-bold">{QUOTEX_ELIGIBLE_ASSETS.length}</span> OTC pairs</span>
              <span className="text-[10px] text-gray-500">ROI {'\u2265'} 90%: <span className="text-purple-400 font-bold">{QUOTEX_ELIGIBLE_ASSETS.length}</span></span>
              <span className="text-[10px] text-gray-500">Crossovers: <span className="text-cyan-400 font-bold">{crossoverCount}</span></span>
              <span className="text-[10px] text-gray-500">Expiry: <span className="text-blue-400 font-bold">3M Fixed</span></span>
            </div>
            <span className="text-[10px] text-gray-600 font-mono">Feed tick #{liveFeedTicks}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default QxLiveFeedPanel;

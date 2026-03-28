import React, { useState, useMemo } from 'react';
import { usePlatform, QuotexSignal, LiveFeedSnapshot } from '@/contexts/PlatformContext';
import { PLATFORM_CONFIG, PO_ELIGIBLE_ASSETS, COPYRIGHT_TEXT } from '@/data/constants';
import WaxLiveFeedPanel from './WaxLiveFeedPanel';
import AdaptiveSignalCard from './AdaptiveSignalCard';
import {
  Globe, Activity, TrendingUp, Target, Clock,
  Loader2, CheckCircle2, Pause, Play, Search,
  ArrowUpCircle, ArrowDownCircle, Shield, Zap, BarChart3,
  RefreshCw, AlertTriangle, Eye, Timer, XCircle, ChevronDown,
  ChevronUp, Crosshair, Gauge, ShieldCheck, ShieldAlert,
  Flame, Brain, Radio, Trash2, Wifi, WifiOff, EyeOff,
  TrendingDown, ArrowUp, ArrowDown, Filter, Settings, Save,
  RotateCcw, Sliders
} from 'lucide-react';


const PocketOptionEngine: React.FC = () => {
  const {
    pocketOptionState, pocketOptionScan, pocketOptionPause, pocketOptionResume,
    updatePocketOptionResult, pocketOptionSettings, updatePocketOptionSettings,
    pocketOptionClearScan,
    pocketOptionExpiry, setPocketOptionExpiry,
    poAutoScanEnabled, setPoAutoScanEnabled, poAutoScanInterval, setPoAutoScanInterval,
    liveFeedActive, liveFeedTicks, getPoLiveFeedSnapshot,
  } = usePlatform();

  const config = PLATFORM_CONFIG.pocket_option;
  const [scanCount, setScanCount] = useState(0);
  const [showScanLog, setShowScanLog] = useState(false);
  const [showLogicDetail, setShowLogicDetail] = useState(false);
  const [expandedSignal, setExpandedSignal] = useState<string | null>(null);
  const [showLiveFeed, setShowLiveFeed] = useState(false);
  const [feedFilter, setFeedFilter] = useState<'all' | 'crossover' | 'forex' | 'otc'>('all');
  const [feedSearch, setFeedSearch] = useState('');
  const [showConfigEditor, setShowConfigEditor] = useState(false);

  // Engine config editor local state
  const [editConfig, setEditConfig] = useState({ ...pocketOptionSettings });
  const [configDirty, setConfigDirty] = useState(false);

  const handleConfigChange = (key: string, value: number) => {
    setEditConfig(prev => ({ ...prev, [key]: value }));
    setConfigDirty(true);
  };

  const handleConfigSave = () => {
    updatePocketOptionSettings(editConfig);
    setConfigDirty(false);
  };

  const handleConfigReset = () => {
    const defaults = {
      emaPeriod: 9, tmaPeriod: 7, tmaBodyPeriod: 5, rsiPeriod: 14,
      minCandleFormation: 25, minROI: 80, minConfidence: 58,
      falseSignalThreshold: 48, momentumMinScore: 35,
    };
    setEditConfig(defaults);
    updatePocketOptionSettings(defaults);
    setConfigDirty(false);
  };

  const feedSnapshot = useMemo(() => {
    let snap = getPoLiveFeedSnapshot();
    if (feedFilter === 'crossover') snap = snap.filter(s => s.crossoverPending);
    else if (feedFilter === 'forex') snap = snap.filter(s => s.type === 'forex');
    else if (feedFilter === 'otc') snap = snap.filter(s => s.type === 'otc');
    if (feedSearch.trim()) {
      const q = feedSearch.toLowerCase();
      snap = snap.filter(s => s.name.toLowerCase().includes(q));
    }
    return snap;
  }, [liveFeedTicks, feedFilter, feedSearch, getPoLiveFeedSnapshot]);

  const crossoverCount = useMemo(() => {
    return getPoLiveFeedSnapshot().filter(s => s.crossoverPending).length;
  }, [liveFeedTicks, getPoLiveFeedSnapshot]);

  const handleManualScan = () => {
    pocketOptionScan();
    setScanCount(prev => prev + 1);
  };

  const getBehaviorLabel = (type: string) => {
    switch (type) {
      case 'standard': return 'Standard Crossover';
      case 'oversold_entry': return 'Reversal (Oversold)';
      case 'overbought_entry': return 'Reversal (Overbought)';
      default: return type;
    }
  };

  const getBehaviorColor = (type: string) => {
    switch (type) {
      case 'standard': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      case 'oversold_entry': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'overbought_entry': return 'text-red-400 bg-red-500/10 border-red-500/20';
      default: return 'text-gray-400 bg-gray-500/10 border-gray-500/20';
    }
  };

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case 'low': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
      case 'medium': return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
      case 'high': return 'text-red-400 bg-red-500/10 border-red-500/20';
      default: return 'text-gray-400 bg-gray-500/10 border-gray-500/20';
    }
  };

  const wins = pocketOptionState.signalHistory.filter(s => s.result === 'WIN').length;
  const losses = pocketOptionState.signalHistory.filter(s => s.result === 'LOSS').length;
  const total = wins + losses;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* ═══ PO Engine Header ═══ */}
      <div className="bg-gradient-to-r from-[#111827] to-[#0f172a] border border-amber-500/20 rounded-2xl p-5 shadow-lg shadow-amber-500/5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-500/20 to-yellow-500/20 border border-amber-500/30 flex items-center justify-center">
              <Zap className="w-5 h-5 text-amber-400" />
            </div>
            <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  Pocket Option Signal Engine
                  <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[8px] text-amber-400 font-bold uppercase">TMA7 + EMA9</span>
                  <span className="px-1.5 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded text-[8px] text-purple-400 font-bold uppercase">{pocketOptionExpiry === '30 sec' ? '30S' : pocketOptionExpiry === '1 min' ? '1M' : '3M'}</span>

                  <span className="px-1.5 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded text-[8px] text-blue-400 font-bold uppercase">Independent</span>
                </h2>
                <p className="text-[10px] text-gray-500">
                  TMA(7) + EMA(9) Independent Engine | Body {'>'} TMA(5) | Momentum + False Signal Filter | {pocketOptionExpiry} Expiry | {PO_ELIGIBLE_ASSETS.length} pairs | ROI {'\u2265'} 80%
                </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border ${
              liveFeedActive
                ? 'bg-emerald-500/10 border-emerald-500/20'
                : 'bg-red-500/10 border-red-500/20'
            }`}>
              {liveFeedActive ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-red-400" />}
              <span className={`text-[10px] font-bold ${liveFeedActive ? 'text-emerald-400' : 'text-red-400'}`}>
                {liveFeedActive ? 'LIVE' : 'OFFLINE'}
              </span>
            </div>
            {pocketOptionState.currentlyMonitoring && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[10px] text-amber-400 font-bold font-mono">{pocketOptionState.currentlyMonitoring}</span>
              </div>
            )}
            {pocketOptionState.isScanning && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin" />
                <span className="text-[10px] text-amber-400 font-bold">Scanning</span>
              </div>
            )}
            <div className={`w-3 h-3 rounded-full ${pocketOptionState.isPaused ? 'bg-yellow-400' : pocketOptionState.isScanning ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
          </div>
        </div>

        {/* Expiry Toggle */}
        <div className="flex items-center gap-3 mb-4">
          <span className="text-[10px] text-gray-500 uppercase font-bold">Expiry:</span>
          <div className="flex gap-2">
            {(['30 sec', '1 min', '3 min'] as const).map(exp => (
              <button
                key={exp}
                onClick={() => setPocketOptionExpiry(exp)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  pocketOptionExpiry === exp
                    ? exp === '30 sec'
                      ? 'bg-orange-500/20 border border-orange-500/30 text-orange-400'
                      : exp === '1 min'
                        ? 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-400'
                        : 'bg-purple-500/20 border border-purple-500/30 text-purple-400'
                    : 'bg-white/[0.03] border border-white/10 text-gray-500 hover:text-white'
                }`}
              >
                {exp === '30 sec' ? '30 SEC' : exp === '1 min' ? '1 MIN' : '3 MIN'}
              </button>
            ))}
          </div>
        </div>


        {/* Stats Row */}
        <div className="grid grid-cols-6 gap-3 mb-4">
          <div className="bg-[#0a0e17] border border-white/5 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Scans</div>
            <div className="text-xl font-black text-white font-mono">{scanCount}</div>
          </div>
          <div className="bg-[#0a0e17] border border-white/5 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Pairs</div>
            <div className="text-xl font-black text-amber-400 font-mono">{PO_ELIGIBLE_ASSETS.length}</div>
          </div>
          <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Wins</div>
            <div className="text-xl font-black text-emerald-400 font-mono">{wins}</div>
          </div>
          <div className="bg-red-500/5 border border-red-500/10 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Losses</div>
            <div className="text-xl font-black text-red-400 font-mono">{losses}</div>
          </div>
          <div className="bg-amber-500/5 border border-amber-500/10 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Win Rate</div>
            <div className={`text-xl font-black font-mono ${winRate >= 70 ? 'text-emerald-400' : winRate >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
              {winRate}%
            </div>
          </div>
          <div className="bg-purple-500/5 border border-purple-500/10 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Crossovers</div>
            <div className="text-xl font-black text-purple-400 font-mono">{crossoverCount}</div>
          </div>
        </div>

        {/* Scan Controls */}
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={handleManualScan}
            disabled={pocketOptionState.isScanning || pocketOptionState.isPaused}
            className="flex-1 py-3 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold rounded-xl hover:shadow-xl hover:shadow-amber-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {pocketOptionState.isScanning ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing {PO_ELIGIBLE_ASSETS.length} Pairs...</>
            ) : (
              <><Target className="w-4 h-4" /> Scan All PO Pairs</>
            )}
          </button>
          <button
            onClick={() => setPoAutoScanEnabled(!poAutoScanEnabled)}
            className={`px-4 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              poAutoScanEnabled
                ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400'
                : 'bg-white/[0.03] border border-white/10 text-gray-400 hover:text-white'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${poAutoScanEnabled ? 'animate-spin' : ''}`} />
            Auto
            {poAutoScanEnabled && (
              <span className="px-1.5 py-0.5 bg-emerald-500/30 rounded text-[9px] font-bold">{poAutoScanInterval}s</span>
            )}
          </button>
          {poAutoScanEnabled && (
            <select
              value={poAutoScanInterval}
              onChange={(e) => setPoAutoScanInterval(Number(e.target.value))}
              className="px-2 py-3 bg-white/5 border border-white/10 rounded-xl text-xs text-gray-400 focus:outline-none appearance-none cursor-pointer"
            >
              <option value={10}>10s</option>
              <option value={15}>15s</option>
              <option value={20}>20s</option>
              <option value={30}>30s</option>
              <option value={60}>60s</option>
            </select>
          )}
          <button
            onClick={pocketOptionState.isPaused ? pocketOptionResume : pocketOptionPause}
            className={`px-4 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              pocketOptionState.isPaused
                ? 'bg-yellow-500/20 border border-yellow-500/30 text-yellow-400'
                : 'bg-white/[0.03] border border-white/10 text-gray-400 hover:text-white'
            }`}
          >
            {pocketOptionState.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
          <button
            onClick={pocketOptionClearScan}
            className="px-4 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 hover:border-red-500/30"
            title="Clear all active signals and stop auto-scan"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
        </div>

        {poAutoScanEnabled && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] text-emerald-400 font-bold">
              Auto-Scan Active — scanning every {poAutoScanInterval}s across {PO_ELIGIBLE_ASSETS.length} pairs (ROI {'\u2265'} 80%)
            </span>
            <span className="ml-auto text-[10px] text-gray-500">
              {pocketOptionState.lastScanTime ? `Last: ${new Date(pocketOptionState.lastScanTime).toLocaleTimeString()}` : 'Waiting...'}
            </span>
          </div>
        )}

        <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-blue-500/10 border border-blue-500/20 rounded-xl">
          <Wifi className={`w-3.5 h-3.5 ${liveFeedActive ? 'text-blue-400' : 'text-gray-500'}`} />
          <span className="text-[10px] text-blue-400 font-bold">
            Live Price Feed: {liveFeedActive ? `Active (tick #${liveFeedTicks})` : 'Initializing...'} — {PO_ELIGIBLE_ASSETS.length} pairs connected
          </span>
          <span className="ml-auto text-[10px] text-gray-500">
            {crossoverCount > 0 ? `${crossoverCount} pending crossovers` : 'No pending crossovers'}
          </span>
        </div>
      </div>

      {/* ═══ WAX LIVE FEED PANEL ═══ */}
      <WaxLiveFeedPanel />

      {/* ═══ LIVE FEED DISPLAY ═══ */}
      <div className="bg-[#111827] border border-blue-500/10 rounded-2xl p-5">
        <button
          onClick={() => setShowLiveFeed(!showLiveFeed)}
          className="w-full flex items-center justify-between"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Activity className="w-4 h-4 text-blue-400" />
            Live Price Feed — All Currency Pairs
            <span className="px-1.5 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded text-[7px] text-blue-400 font-bold uppercase">
              {PO_ELIGIBLE_ASSETS.length} PAIRS
            </span>
            <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[7px] text-emerald-400 font-bold uppercase">
              ROI {'\u2265'} 80%
            </span>
            {crossoverCount > 0 && (
              <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[7px] text-amber-400 font-bold uppercase animate-pulse">
                {crossoverCount} XOVER
              </span>
            )}
          </h3>
          {showLiveFeed ? <EyeOff className="w-4 h-4 text-gray-500" /> : <Eye className="w-4 h-4 text-gray-500" />}
        </button>

        {showLiveFeed && (
          <div className="mt-4 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-[#0a0e17] border border-white/5 rounded-xl p-1">
                {(['all', 'crossover', 'forex', 'otc'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => setFeedFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                      feedFilter === f
                        ? f === 'crossover'
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                          : f === 'forex'
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : f === 'otc'
                              ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                              : 'bg-white/10 text-white border border-white/20'
                        : 'text-gray-500 hover:text-gray-300 border border-transparent'
                    }`}
                  >
                    {f === 'all' ? `All (${PO_ELIGIBLE_ASSETS.length})` :
                     f === 'crossover' ? `Crossover (${crossoverCount})` :
                     f === 'forex' ? 'Forex' : 'OTC'}
                  </button>
                ))}
              </div>
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
                <input
                  type="text"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value)}
                  placeholder="Search pairs..."
                  className="w-full pl-8 pr-3 py-2 bg-[#0a0e17] border border-white/5 rounded-xl text-[10px] text-gray-300 placeholder-gray-600 focus:outline-none focus:border-blue-500/30"
                />
              </div>
              <span className="text-[10px] text-gray-500 font-mono">
                Showing {feedSnapshot.length} pairs
              </span>
            </div>

            <div className="grid grid-cols-12 gap-1 px-3 py-2 bg-[#080c14] border border-white/5 rounded-xl text-[8px] text-gray-500 uppercase font-bold">
              <div className="col-span-2">Pair</div>
              <div className="col-span-1 text-center">Type</div>
              <div className="col-span-1 text-center">ROI</div>
              <div className="col-span-1 text-right">Close</div>
              <div className="col-span-1 text-right">EMA9</div>
              <div className="col-span-1 text-right">TMA7</div>
              <div className="col-span-1 text-center">Gap</div>
              <div className="col-span-1 text-center">RSI</div>
              <div className="col-span-1 text-center">Form%</div>
              <div className="col-span-1 text-center">Position</div>
              <div className="col-span-1 text-center">Status</div>
            </div>

            <div className="max-h-[400px] overflow-y-auto space-y-0.5">
              {feedSnapshot.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-gray-500 text-xs">
                  {feedFilter === 'crossover' ? 'No pending crossovers — waiting for TMA7/EMA9 events...' : 'No pairs match filter'}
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
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                        pair.type === 'otc' ? 'bg-purple-500/10 text-purple-400' : 'bg-blue-500/10 text-blue-400'
                      }`}>
                        {pair.type === 'otc' ? 'OTC' : 'FX'}
                      </span>
                    </div>
                    <div className="col-span-1 text-center">
                      <span className={`text-[10px] font-bold font-mono ${pair.roi >= 90 ? 'text-emerald-400' : pair.roi >= 85 ? 'text-amber-400' : 'text-gray-400'}`}>
                        {pair.roi}%
                      </span>
                    </div>
                    <div className="col-span-1 text-right">
                      <span className="text-[10px] text-gray-300 font-mono">{pair.close}</span>
                    </div>
                    <div className="col-span-1 text-right">
                      <span className="text-[10px] text-amber-400 font-mono">{pair.ema9}</span>
                    </div>
                    <div className="col-span-1 text-right">
                      <span className="text-[10px] text-blue-400 font-mono">{pair.tma7}</span>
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
                    <div className="col-span-1 text-center">
                      {pair.crossoverPending ? (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded animate-pulse ${
                          pair.crossoverType === 'bullish'
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            : 'bg-red-500/20 text-red-400 border border-red-500/30'
                        }`}>
                          {pair.crossoverType === 'bullish' ? 'BUY' : 'SELL'}
                        </span>
                      ) : (
                        <span className="text-[9px] text-gray-600">—</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between px-3 py-2 bg-[#080c14] border border-white/5 rounded-xl">
              <div className="flex items-center gap-4">
                <span className="text-[10px] text-gray-500">Total: <span className="text-white font-bold">{PO_ELIGIBLE_ASSETS.length}</span> pairs</span>
                <span className="text-[10px] text-gray-500">Forex: <span className="text-blue-400 font-bold">{PO_ELIGIBLE_ASSETS.filter(a => a.type === 'forex').length}</span></span>
                <span className="text-[10px] text-gray-500">OTC: <span className="text-purple-400 font-bold">{PO_ELIGIBLE_ASSETS.filter(a => a.type === 'otc').length}</span></span>
                <span className="text-[10px] text-gray-500">Crossovers: <span className="text-amber-400 font-bold">{crossoverCount}</span></span>
              </div>
              <span className="text-[10px] text-gray-600 font-mono">Feed tick #{liveFeedTicks}</span>
            </div>
          </div>
        )}
      </div>

      {/* ═══ FIXED Signal Generation Logic — PO Independent ═══ */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <button
          onClick={() => setShowLogicDetail(!showLogicDetail)}
          className="w-full flex items-center justify-between"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Brain className="w-4 h-4 text-amber-400" />
            PO Signal Logic — TMA(7) + EMA(9) Independent Engine
            <span className="px-1.5 py-0.5 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30 rounded text-[7px] text-amber-400 font-bold uppercase">{pocketOptionExpiry === '30 sec' ? '30S' : pocketOptionExpiry === '1 min' ? '1M' : '3M'}</span>

            <span className="px-1.5 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded text-[7px] text-blue-400 font-bold uppercase">Independent</span>
          </h3>
          {showLogicDetail ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showLogicDetail && (
          <div className="mt-4 space-y-3">
            {/* PO Independent Engine Notice */}
            <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl">
              <div className="text-[10px] text-blue-400 font-bold mb-1 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Pocket Option Independent Engine
              </div>
              <div className="text-[9px] text-gray-400">
                This engine operates independently from Quotex. PO uses TMA(7) as the primary indicator with EMA(9) as confirmation.
                Different initialization, tick dynamics, crossover detection, signal analysis, and thresholds from the Quotex engine.
              </div>
            </div>

            {/* Primary Indicator — TMA(7) */}
            <div className="p-4 bg-gradient-to-r from-amber-500/5 to-orange-500/5 border border-amber-500/15 rounded-xl">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                  <Crosshair className="w-4 h-4 text-amber-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-amber-400">Primary Indicator — TMA(7) Triangular Moving Average</div>
                  <div className="text-[10px] text-gray-500">TMA(7) is the primary trend indicator for Pocket Option</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg">
                  <div className="text-[10px] font-bold text-amber-400 mb-1">TMA(7) — Primary</div>
                  <div className="text-[9px] text-gray-400">Triangular Moving Average with period 7. Smoother than EMA, provides the baseline trend direction. Slower to react = fewer false signals.</div>
                </div>
                <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg">
                  <div className="text-[10px] font-bold text-cyan-400 mb-1">EMA(9) — Confirmation</div>
                  <div className="text-[9px] text-gray-400">Exponential Moving Average with period 9. Faster-reacting indicator that confirms crossover events against TMA(7). Speed factor: 0.18-0.27.</div>
                </div>
              </div>
            </div>

            {/* Crossover Detection — PO Independent */}
            <div className="p-4 bg-gradient-to-r from-emerald-500/5 to-cyan-500/5 border border-emerald-500/15 rounded-xl">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-400">Crossover Detection — PO Independent Logic</div>
                  <div className="text-[10px] text-gray-500">EMA(9) crossing TMA(7) with PO-specific convergence bias (0.18) and 150-tick persistence</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-lg">
                  <div className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 mb-1"><ArrowUpCircle className="w-3 h-3" /> Bullish Crossover</div>
                  <div className="text-[9px] text-gray-400">EMA(9) crosses ABOVE TMA(7) = BUY signal</div>
                  <div className="text-[8px] text-gray-500 mt-1">Near-crossover detection: gap {'<'} 18% of volatility, 45% trigger chance</div>
                </div>
                <div className="p-3 bg-red-500/5 border border-red-500/10 rounded-lg">
                  <div className="text-[10px] font-bold text-red-400 flex items-center gap-1 mb-1"><ArrowDownCircle className="w-3 h-3" /> Bearish Crossover</div>
                  <div className="text-[9px] text-gray-400">EMA(9) crosses BELOW TMA(7) = SELL signal</div>
                  <div className="text-[8px] text-gray-500 mt-1">Crossover persistence: 150 ticks (vs 100 for Quotex)</div>
                </div>
              </div>
            </div>

            {/* PO-Specific Thresholds */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg text-center">
                <div className="text-[9px] text-gray-500 uppercase">Candle Formation</div>
                <div className="text-sm font-black text-amber-400">{'\u2265'} {pocketOptionSettings.minCandleFormation}%</div>
                <div className="text-[8px] text-gray-600">PO threshold (lower than QX)</div>
              </div>
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg text-center">
                <div className="text-[9px] text-gray-500 uppercase">Body vs TMA(5)</div>
                <div className="text-sm font-black text-orange-400">Body {'>'} TMA5</div>
                <div className="text-[8px] text-gray-600">Tolerance: 0.55x (relaxed)</div>
              </div>
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg text-center">
                <div className="text-[9px] text-gray-500 uppercase">Momentum</div>
                <div className="text-sm font-black text-purple-400">{'\u2265'} {pocketOptionSettings.momentumMinScore}%</div>
                <div className="text-[8px] text-gray-600">PO min score (lower than QX)</div>
              </div>
            </div>

            {/* PO vs QX Comparison */}
            <div className="p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
              <div className="text-[10px] text-amber-400 font-bold mb-2">PO vs Quotex — Key Differences</div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { param: 'Primary Indicator', po: 'TMA(7)', qx: 'EMA(9)' },
                  { param: 'Convergence Bias', po: '0.18 (stronger)', qx: '0.14 (standard)' },
                  { param: 'EMA Speed', po: '0.18-0.27 (faster)', qx: '0.15-0.22 (standard)' },
                  { param: 'Crossover Persistence', po: '150 ticks', qx: '100 ticks' },
                  { param: 'Min Confidence', po: `${pocketOptionSettings.minConfidence}%`, qx: '68%' },
                  { param: 'Body Tolerance', po: '0.55x (relaxed)', qx: '0.65x (stricter)' },
                  { param: 'RSI Range (BUY)', po: '32-80 (wider)', qx: '35-78 (standard)' },
                  { param: 'Expiry', po: '1M / 3M switchable', qx: '3M fixed' },
                ].map((row, i) => (
                  <div key={i} className="flex items-center justify-between px-2 py-1 bg-[#0a0e17] rounded text-[9px]">
                    <span className="text-gray-500">{row.param}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-amber-400 font-bold">{row.po}</span>
                      <span className="text-gray-600">vs</span>
                      <span className="text-cyan-400">{row.qx}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 bg-emerald-500/5 border border-emerald-500/15 rounded-xl">
              <div className="text-[10px] text-emerald-400 font-bold mb-1">6-Point False Signal Filter (PO-Specific Thresholds)</div>
              <div className="text-[9px] text-gray-400">No fake breakout (str {'>'} 18%), no weak momentum ({'\u2265'} 38%), no excessive wick ({'<'} 3.2x), no counter-trend, no low volatility, no rapid reversal</div>
            </div>

            <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl">
              <div className="text-[10px] text-blue-400 font-bold mb-1">ROI Filter — All Pairs {'\u2265'} 80%</div>
              <div className="text-[9px] text-gray-400">All currency pairs (Forex + OTC) with ROI 80% and above are included. {PO_ELIGIBLE_ASSETS.length} total pairs eligible. Quotex uses OTC only with ROI {'\u2265'} 90%.</div>
            </div>
          </div>
        )}
      </div>

      {/* ═══ ADAPTIVE EXECUTION SIGNAL SYSTEM ═══ */}
      <div className="bg-gradient-to-r from-[#111827] to-[#0f172a] border border-indigo-500/20 rounded-2xl p-5 shadow-lg shadow-indigo-500/5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 flex items-center justify-center">
              <Brain className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                Adaptive Execution Signal System
                <span className="px-2 py-0.5 bg-gradient-to-r from-indigo-500/20 to-purple-500/20 border border-indigo-500/30 rounded-full text-[8px] text-indigo-400 font-bold uppercase">
                  Multi-Expiry
                </span>
              </h3>
              <p className="text-[10px] text-gray-500">One signal, one entry time, multiple smart execution options (30s / 1M / 3M)</p>
            </div>
          </div>
          {pocketOptionState.signals.length > 0 && (
            <button
              onClick={pocketOptionClearScan}
              className="flex items-center gap-1 px-2.5 py-1.5 bg-red-500/10 border border-red-500/20 rounded-lg text-[10px] text-red-400 hover:bg-red-500/20 transition-all"
            >
              <Trash2 className="w-3 h-3" /> Clear All
            </button>
          )}
        </div>

        {/* Historical Win Rate by Expiry */}
        {(() => {
          const history = pocketOptionState.signalHistory;
          const histByExpiry = {
            '30 sec': { wins: history.filter(s => s.expiry === '30 sec' && s.result === 'WIN').length, total: history.filter(s => s.expiry === '30 sec' && s.result !== 'PENDING').length },
            '1 min': { wins: history.filter(s => s.expiry === '1 min' && s.result === 'WIN').length, total: history.filter(s => s.expiry === '1 min' && s.result !== 'PENDING').length },
            '3 min': { wins: history.filter(s => s.expiry === '3 min' && s.result === 'WIN').length, total: history.filter(s => s.expiry === '3 min' && s.result !== 'PENDING').length },
          };
          const hasData = histByExpiry['30 sec'].total > 0 || histByExpiry['1 min'].total > 0 || histByExpiry['3 min'].total > 0;

          return (
            <>
              {/* Win Rate Summary Bar */}
              {hasData && (
                <div className="grid grid-cols-3 gap-3 mb-4">
                  {(['30 sec', '1 min', '3 min'] as const).map(exp => {
                    const d = histByExpiry[exp];
                    const rate = d.total > 0 ? Math.round((d.wins / d.total) * 100) : 0;
                    return (
                      <div key={exp} className="bg-[#0a0e17] border border-white/5 rounded-xl p-3 text-center">
                        <div className="text-[9px] text-gray-500 uppercase mb-1">{exp === '30 sec' ? '30s Win%' : exp === '1 min' ? '1M Win%' : '3M Win%'}</div>
                        <div className={`text-xl font-black font-mono ${rate >= 70 ? 'text-emerald-400' : rate >= 50 ? 'text-amber-400' : d.total > 0 ? 'text-red-400' : 'text-gray-600'}`}>
                          {d.total > 0 ? `${rate}%` : '--'}
                        </div>
                        <div className="text-[9px] text-gray-600 mt-0.5">{d.total > 0 ? `${d.wins}W / ${d.total - d.wins}L` : 'No data'}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Active Signals — Adaptive Cards */}
              {pocketOptionState.signals.length === 0 ? (
                <div className="flex items-center gap-3 px-4 py-8 bg-[#0a0e17] border border-white/5 rounded-xl">
                  <Search className="w-6 h-6 text-gray-600" />
                  <div>
                    <div className="text-sm text-gray-400 font-semibold">No active signals</div>
                    <div className="text-[11px] text-gray-600 mt-0.5">
                      {poAutoScanEnabled
                        ? `Auto-scan running — scanning ${PO_ELIGIBLE_ASSETS.length} pairs every ${poAutoScanInterval}s. Signals will appear here with multi-expiry options.`
                        : 'Click "Scan All PO Pairs" or enable Auto-Scan. Each signal includes 30s, 1M, and 3M execution options with AI recommendations.'
                      }
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {pocketOptionState.signals.map((signal, idx) => (
                    <AdaptiveSignalCard
                      key={signal.id}
                      signal={signal}
                      isLatest={idx === 0}
                      onMarkResult={updatePocketOptionResult}
                      onSelectExpiry={(expiry) => setPocketOptionExpiry(expiry)}
                      historyByExpiry={histByExpiry}
                    />
                  ))}
                </div>
              )}
            </>
          );
        })()}
      </div>


      {/* ═══ Scan Log ═══ */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <button
          onClick={() => setShowScanLog(!showScanLog)}
          className="w-full flex items-center justify-between"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-amber-400" />
            PO Scan Log
            <span className="text-[10px] text-gray-500 font-normal">({pocketOptionState.scanLog.length} entries)</span>
          </h3>
          {showScanLog ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showScanLog && pocketOptionState.scanLog.length > 0 && (
          <div className="mt-3 max-h-48 overflow-y-auto bg-[#0a0e17] border border-white/5 rounded-xl p-3 space-y-1">
            {pocketOptionState.scanLog.slice(-30).reverse().map((entry, i) => (
              <div key={i} className={`text-[10px] font-mono ${
                entry.includes('BEST') ? 'text-amber-400 font-bold' :
                entry.includes('2ND') ? 'text-yellow-400' :
                entry.includes('3RD') ? 'text-orange-400' :
                entry.includes('detected') || entry.includes('conf') ? 'text-emerald-400' :
                entry.includes('CLEARED') ? 'text-red-400 font-bold' :
                entry.includes('No qualifying') ? 'text-gray-500' :
                entry.includes('Feed status') ? 'text-blue-400' :
                'text-gray-400'
              }`}>
                {entry}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ═══ Signal History ═══ */}
      {pocketOptionState.signalHistory.length > 0 && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            PO Signal History
            <span className="text-[10px] text-gray-500 font-normal">({pocketOptionState.signalHistory.length})</span>
          </h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {pocketOptionState.signalHistory.slice(0, 20).map((signal) => (
              <div key={signal.id} className="flex items-center justify-between px-3 py-2 bg-[#0a0e17] border border-white/5 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-bold ${signal.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>{signal.direction}</span>
                  <span className="text-xs text-white font-mono">{signal.pair}</span>
                  <span className="text-[9px] text-gray-600">{signal.expiry === '30 sec' ? '30S' : signal.expiry === '1 min' ? '1M' : '3M'}</span>

                  <span className="text-[9px] text-gray-600">Str:{signal.crossover.strength}%</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-gray-500">{signal.confidence}%</span>
                  <span className="text-[10px] text-gray-500">{signal.roi}% ROI</span>
                  {signal.result === 'PENDING' ? (
                    <div className="flex items-center gap-1">
                      <button onClick={() => updatePocketOptionResult(signal.id, 'WIN')} className="text-[9px] text-emerald-400 hover:text-emerald-300 font-bold">W</button>
                      <span className="text-gray-600">/</span>
                      <button onClick={() => updatePocketOptionResult(signal.id, 'LOSS')} className="text-[9px] text-red-400 hover:text-red-300 font-bold">L</button>
                    </div>
                  ) : (
                    <span className={`text-[10px] font-bold ${signal.result === 'WIN' ? 'text-emerald-400' : 'text-red-400'}`}>{signal.result}</span>
                  )}
                  <span className="text-[9px] text-gray-600">{new Date(signal.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ═══ ENGINE CONFIG EDITOR ═══ */}
      <div className="bg-[#111827] border border-amber-500/10 rounded-2xl p-5">
        <button
          onClick={() => {
            if (!showConfigEditor) setEditConfig({ ...pocketOptionSettings });
            setShowConfigEditor(!showConfigEditor);
          }}
          className="w-full flex items-center justify-between"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-amber-400" />
            PO Engine Configuration Editor
            <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[7px] text-amber-400 font-bold uppercase">TMA7 + EMA9</span>
            {configDirty && (
              <span className="px-1.5 py-0.5 bg-yellow-500/20 border border-yellow-500/30 rounded text-[7px] text-yellow-400 font-bold uppercase animate-pulse">UNSAVED</span>
            )}
          </h3>
          {showConfigEditor ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showConfigEditor && (
          <div className="mt-4 space-y-4">
            {/* Current Values Display */}
            <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
              {[
                { label: 'EMA Period', key: 'emaPeriod', min: 3, max: 30, step: 1, color: 'text-amber-400', desc: 'EMA smoothing period' },
                { label: 'TMA Period', key: 'tmaPeriod', min: 3, max: 30, step: 1, color: 'text-blue-400', desc: 'TMA smoothing period' },
                { label: 'TMA Body', key: 'tmaBodyPeriod', min: 3, max: 20, step: 1, color: 'text-purple-400', desc: 'Body comparison period' },
                { label: 'RSI Period', key: 'rsiPeriod', min: 5, max: 30, step: 1, color: 'text-pink-400', desc: 'RSI calculation period' },
                { label: 'Min ROI %', key: 'minROI', min: 50, max: 95, step: 5, color: 'text-emerald-400', desc: 'Minimum pair ROI' },
                { label: 'Min Conf %', key: 'minConfidence', min: 40, max: 95, step: 1, color: 'text-amber-400', desc: 'Min signal confidence' },
                { label: 'Min Form %', key: 'minCandleFormation', min: 10, max: 80, step: 5, color: 'text-orange-400', desc: 'Min candle formation' },
                { label: 'False Sig %', key: 'falseSignalThreshold', min: 30, max: 90, step: 5, color: 'text-red-400', desc: 'False signal threshold' },
                { label: 'Mom Min %', key: 'momentumMinScore', min: 20, max: 80, step: 5, color: 'text-violet-400', desc: 'Min momentum score' },
              ].map((item) => (
                <div key={item.key} className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
                  <div className="text-[9px] text-gray-500 uppercase mb-1">{item.label}</div>
                  <input
                    type="number"
                    value={(editConfig as any)[item.key]}
                    onChange={(e) => handleConfigChange(item.key, Number(e.target.value))}
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    className={`w-full bg-transparent text-xl font-black font-mono ${item.color} border-b border-white/10 focus:border-amber-500/50 focus:outline-none pb-1 mb-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                  />
                  <input
                    type="range"
                    value={(editConfig as any)[item.key]}
                    onChange={(e) => handleConfigChange(item.key, Number(e.target.value))}
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-amber-500 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400"
                  />
                  <div className="text-[8px] text-gray-600 mt-0.5">{item.desc}</div>
                </div>
              ))}

              {/* Read-only fields */}
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
                <div className="text-[9px] text-gray-500 uppercase mb-1">Timeframe</div>
                <div className="text-xl font-black text-cyan-400 font-mono">{pocketOptionExpiry === '30 sec' ? '30S' : pocketOptionExpiry === '1 min' ? '1M' : '3M'}</div>

                <div className="text-[8px] text-gray-600 mt-1">Set via expiry toggle</div>
              </div>
            </div>

            {/* Save / Reset Buttons */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleConfigSave}
                disabled={!configDirty}
                className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                  configDirty
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black hover:shadow-lg hover:shadow-amber-500/25'
                    : 'bg-white/5 border border-white/10 text-gray-500 cursor-not-allowed'
                }`}
              >
                <Save className="w-4 h-4" />
                {configDirty ? 'Save Configuration' : 'No Changes'}
              </button>
              <button
                onClick={handleConfigReset}
                className="px-4 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center gap-2 bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Defaults
              </button>
            </div>

            {/* Active Config Summary */}
            <div className="p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
              <div className="text-[10px] text-amber-400 font-bold mb-1">Active PO Engine Config</div>
              <div className="flex flex-wrap gap-2">
                {[
                  `EMA(${pocketOptionSettings.emaPeriod})`,
                  `TMA(${pocketOptionSettings.tmaPeriod})`,
                  `Body TMA(${pocketOptionSettings.tmaBodyPeriod})`,
                  `RSI(${pocketOptionSettings.rsiPeriod})`,
                  `ROI≥${pocketOptionSettings.minROI}%`,
                  `Conf≥${pocketOptionSettings.minConfidence}%`,
                  `Form≥${pocketOptionSettings.minCandleFormation}%`,
                  `Mom≥${pocketOptionSettings.momentumMinScore}%`,
                  `FalseSig≥${pocketOptionSettings.falseSignalThreshold}%`,
                  `${PO_ELIGIBLE_ASSETS.length} pairs`,
                ].map((tag, i) => (
                  <span key={i} className="px-2 py-0.5 bg-[#0a0e17] border border-white/5 rounded text-[9px] text-gray-400 font-mono">{tag}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="text-center py-3 border-t border-white/5">
        <p className="text-[10px] text-gray-600">{COPYRIGHT_TEXT}</p>
      </div>
    </div>
  );
};

export default PocketOptionEngine;

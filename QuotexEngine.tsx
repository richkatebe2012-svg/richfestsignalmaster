import React, { useState, useMemo } from 'react';
import { usePlatform, QuotexSignal } from '@/contexts/PlatformContext';
import { PLATFORM_CONFIG, QUOTEX_ELIGIBLE_ASSETS, COPYRIGHT_TEXT, IP_NOTICE } from '@/data/constants';
import LiveSignalWindow from './LiveSignalWindow';
import QxLiveFeedPanel from './QxLiveFeedPanel';
import {
  Globe, Activity, TrendingUp, TrendingDown, Target, Clock,
  Loader2, AlertCircle, CheckCircle2, Pause, Play, Search,
  ArrowUpCircle, ArrowDownCircle, Shield, Zap, BarChart3,
  RefreshCw, AlertTriangle, Eye, Timer, XCircle, ChevronDown,
  ChevronUp, Crosshair, Gauge, ShieldCheck, ShieldAlert,
  Flame, Brain, Radio, Waves, Trash2, Wifi, WifiOff,
  ArrowUp, ArrowDown, Save, RotateCcw, Sliders, Settings
} from 'lucide-react';

const QuotexEngine: React.FC = () => {
  const {
    quotexState, quotexScan, quotexPause, quotexResume,
    updateQuotexResult, quotexSettings, updateQuotexSettings,
    qxAutoScanEnabled, setQxAutoScanEnabled, qxAutoScanInterval, setQxAutoScanInterval,
    liveFeedActive, liveFeedTicks, getQxLiveFeedSnapshot,
  } = usePlatform();

  const config = PLATFORM_CONFIG.quotex;
  const [scanCount, setScanCount] = useState(0);
  const [showScanLog, setShowScanLog] = useState(false);
  const [showLogicDetail, setShowLogicDetail] = useState(false);
  const [expandedSignal, setExpandedSignal] = useState<string | null>(null);
  const [showConfigEditor, setShowConfigEditor] = useState(false);

  // Engine config editor local state
  const [editConfig, setEditConfig] = useState({ ...quotexSettings });
  const [configDirty, setConfigDirty] = useState(false);

  const handleConfigChange = (key: string, value: number) => {
    setEditConfig(prev => ({ ...prev, [key]: value }));
    setConfigDirty(true);
  };

  const handleConfigSave = () => {
    updateQuotexSettings(editConfig);
    setConfigDirty(false);
  };

  const handleConfigReset = () => {
    const defaults = {
      emaPeriod: 3, tmaPeriod: 5, tmaBodyPeriod: 5, rsiPeriod: 14,
      minCandleFormation: 35, minROI: 80, minConfidence: 62,
      falseSignalThreshold: 50, momentumMinScore: 38,
    };
    setEditConfig(defaults);
    updateQuotexSettings(defaults);
    setConfigDirty(false);
  };

  const crossoverCount = useMemo(() => {
    return getQxLiveFeedSnapshot().filter(s => s.crossoverPending).length;
  }, [liveFeedTicks, getQxLiveFeedSnapshot]);

  const handleManualScan = () => {
    quotexScan();
    setScanCount(prev => prev + 1);
  };

  const getBehaviorLabel = (type: string) => {
    switch (type) {
      case 'standard': return 'Standard Crossover';
      case 'oversold_entry': return 'Reversal Entry (Oversold)';
      case 'overbought_entry': return 'Reversal Entry (Overbought)';
      default: return type;
    }
  };

  const getBehaviorColor = (type: string) => {
    switch (type) {
      case 'standard': return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/20';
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

  const wins = quotexState.signalHistory.filter(s => s.result === 'WIN').length;
  const losses = quotexState.signalHistory.filter(s => s.result === 'LOSS').length;
  const total = wins + losses;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* ═══ Quotex Engine Header ═══ */}
      <div className="bg-gradient-to-r from-[#111827] to-[#0f172a] border border-cyan-500/20 rounded-2xl p-5 shadow-lg shadow-cyan-500/5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center">
              <Globe className="w-5 h-5 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                Quotex Signal Engine
                <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/30 rounded text-[8px] text-cyan-400 font-bold uppercase">EMA3 x TMA5</span>
                <span className="px-1.5 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded text-[8px] text-purple-400 font-bold uppercase">3M FIXED</span>
                <span className="px-1.5 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded text-[8px] text-blue-400 font-bold uppercase">Independent</span>
              </h2>
              <p className="text-[10px] text-gray-500">
                EMA(3) x TMA(5) Independent Engine | TMA = SMA(5) of SMA(5) | Body {'>'} TMA(5) | EMA Slope + Momentum | 3-Min Fixed Expiry | {QUOTEX_ELIGIBLE_ASSETS.length} OTC pairs | ROI {'\u2265'} 90%
              </p>
            </div>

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
            {quotexState.currentlyMonitoring && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                <Crosshair className="w-3.5 h-3.5 text-purple-400" />
                <span className="text-[10px] text-purple-400 font-bold font-mono">{quotexState.currentlyMonitoring}</span>
              </div>
            )}
            {quotexState.isScanning && (
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-cyan-500/10 border border-cyan-500/20 rounded-lg">
                <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin" />
                <span className="text-[10px] text-cyan-400 font-bold">Scanning</span>
              </div>
            )}
            <div className={`w-3 h-3 rounded-full ${quotexState.isPaused ? 'bg-yellow-400' : quotexState.isScanning ? 'bg-cyan-400 animate-pulse' : 'bg-emerald-400'}`} />
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-6 gap-3 mb-4">
          <div className="bg-[#0a0e17] border border-white/5 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Scans</div>
            <div className="text-xl font-black text-white font-mono">{scanCount}</div>
          </div>
          <div className="bg-[#0a0e17] border border-white/5 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">OTC Pairs</div>
            <div className="text-xl font-black text-cyan-400 font-mono">{QUOTEX_ELIGIBLE_ASSETS.length}</div>
          </div>
          <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Wins</div>
            <div className="text-xl font-black text-emerald-400 font-mono">{wins}</div>
          </div>
          <div className="bg-red-500/5 border border-red-500/10 rounded-xl p-3 text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Losses</div>
            <div className="text-xl font-black text-red-400 font-mono">{losses}</div>
          </div>
          <div className="bg-cyan-500/5 border border-cyan-500/10 rounded-xl p-3 text-center">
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
            disabled={quotexState.isScanning || quotexState.isPaused}
            className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-blue-400 text-white font-bold rounded-xl hover:shadow-xl hover:shadow-cyan-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {quotexState.isScanning ? (
              <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing {QUOTEX_ELIGIBLE_ASSETS.length} OTC Pairs (3M)...</>
            ) : (
              <><Target className="w-4 h-4" /> Scan All QX Pairs (3M Fixed)</>
            )}
          </button>
          <button
            onClick={() => setQxAutoScanEnabled(!qxAutoScanEnabled)}
            className={`px-4 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              qxAutoScanEnabled
                ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400'
                : 'bg-white/[0.03] border border-white/10 text-gray-400 hover:text-white'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${qxAutoScanEnabled ? 'animate-spin' : ''}`} />
            Auto
            {qxAutoScanEnabled && (
              <span className="px-1.5 py-0.5 bg-emerald-500/30 rounded text-[9px] font-bold">{qxAutoScanInterval}s</span>
            )}
          </button>
          {qxAutoScanEnabled && (
            <select
              value={qxAutoScanInterval}
              onChange={(e) => setQxAutoScanInterval(Number(e.target.value))}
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
            onClick={quotexState.isPaused ? quotexResume : quotexPause}
            className={`px-4 py-3 rounded-xl font-bold text-sm transition-all flex items-center gap-2 ${
              quotexState.isPaused
                ? 'bg-yellow-500/20 border border-yellow-500/30 text-yellow-400'
                : 'bg-white/[0.03] border border-white/10 text-gray-400 hover:text-white'
            }`}
          >
            {quotexState.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>
        </div>

        {qxAutoScanEnabled && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] text-emerald-400 font-bold">
              Auto-Scan Active — scanning every {qxAutoScanInterval}s across {QUOTEX_ELIGIBLE_ASSETS.length} OTC pairs (3M Fixed, ROI {'\u2265'} 90%)
            </span>
            <span className="ml-auto text-[10px] text-gray-500">
              {quotexState.lastScanTime ? `Last: ${new Date(quotexState.lastScanTime).toLocaleTimeString()}` : 'Waiting...'}
            </span>
          </div>
        )}

        <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-blue-500/10 border border-blue-500/20 rounded-xl">
          <Wifi className={`w-3.5 h-3.5 ${liveFeedActive ? 'text-blue-400' : 'text-gray-500'}`} />
          <span className="text-[10px] text-blue-400 font-bold">
            Live Price Feed: {liveFeedActive ? `Active (tick #${liveFeedTicks})` : 'Initializing...'} — {QUOTEX_ELIGIBLE_ASSETS.length} OTC pairs connected
          </span>
          <span className="ml-auto text-[10px] text-gray-500">
            {crossoverCount > 0 ? `${crossoverCount} pending crossovers` : 'No pending crossovers'}
          </span>
        </div>
      </div>

      {/* ═══ QX LIVE FEED PANEL ═══ */}
      <QxLiveFeedPanel />

      {/* ═══ FIXED Signal Generation Logic — QX Independent ═══ */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <button
          onClick={() => setShowLogicDetail(!showLogicDetail)}
          className="w-full flex items-center justify-between"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Brain className="w-4 h-4 text-cyan-400" />
            QX Signal Logic — EMA(9) x TMA(7) Independent Engine
            <span className="px-1.5 py-0.5 bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border border-cyan-500/30 rounded text-[7px] text-cyan-400 font-bold uppercase">3M FIXED</span>
            <span className="px-1.5 py-0.5 bg-blue-500/20 border border-blue-500/30 rounded text-[7px] text-blue-400 font-bold uppercase">Independent</span>
          </h3>
          {showLogicDetail ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showLogicDetail && (
          <div className="mt-4 space-y-3">
            {/* QX Independent Engine Notice */}
            <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl">
              <div className="text-[10px] text-blue-400 font-bold mb-1 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" /> Quotex Independent Engine
              </div>
              <div className="text-[9px] text-gray-400">
                This engine operates independently from Pocket Option. QX uses EMA(9) as the primary crossover indicator with TMA(7) as the trend baseline.
                Different initialization, tick dynamics, crossover detection, signal analysis, and thresholds from the PO engine.
              </div>
            </div>

            {/* Primary Indicator — EMA(9) */}
            <div className="p-4 bg-gradient-to-r from-cyan-500/5 to-blue-500/5 border border-cyan-500/15 rounded-xl">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                  <Crosshair className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-cyan-400">Primary Indicator — EMA(9) Exponential Moving Average</div>
                  <div className="text-[10px] text-gray-500">EMA(9) is the primary crossover indicator for Quotex</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg">
                  <div className="text-[10px] font-bold text-cyan-400 mb-1">EMA(9) — Primary</div>
                  <div className="text-[9px] text-gray-400">Exponential Moving Average with period 9. Standard-speed indicator that leads the crossover detection. Speed factor: 0.15-0.22.</div>
                </div>
                <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg">
                  <div className="text-[10px] font-bold text-blue-400 mb-1">TMA(7) — Trend Baseline</div>
                  <div className="text-[9px] text-gray-400">Triangular Moving Average with period 7. Smoother trend baseline that EMA(9) crosses. TMA speed: 0.09-0.135. Convergence bias: 0.14.</div>
                </div>
              </div>
            </div>

            {/* Crossover Detection — QX Independent */}
            <div className="p-4 bg-gradient-to-r from-emerald-500/5 to-cyan-500/5 border border-emerald-500/15 rounded-xl">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4 text-emerald-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-400">Crossover Detection — QX Independent Logic</div>
                  <div className="text-[10px] text-gray-500">EMA(9) crossing TMA(7) with QX-specific convergence bias (0.14) and 100-tick persistence</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-emerald-500/5 border border-emerald-500/10 rounded-lg">
                  <div className="text-[10px] font-bold text-emerald-400 flex items-center gap-1 mb-1"><ArrowUpCircle className="w-3 h-3" /> Bullish Crossover</div>
                  <div className="text-[9px] text-gray-400">EMA(9) crosses ABOVE TMA(7) = BUY signal</div>
                  <div className="text-[8px] text-gray-500 mt-1">Near-crossover: gap {'<'} 14% of volatility, 38% trigger chance</div>
                </div>
                <div className="p-3 bg-red-500/5 border border-red-500/10 rounded-lg">
                  <div className="text-[10px] font-bold text-red-400 flex items-center gap-1 mb-1"><ArrowDownCircle className="w-3 h-3" /> Bearish Crossover</div>
                  <div className="text-[9px] text-gray-400">EMA(9) crosses BELOW TMA(7) = SELL signal</div>
                  <div className="text-[8px] text-gray-500 mt-1">Crossover persistence: 100 ticks (vs 150 for PO)</div>
                </div>
              </div>
            </div>

            {/* QX-Specific Thresholds */}
            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg text-center">
                <div className="text-[9px] text-gray-500 uppercase">Candle Formation</div>
                <div className="text-sm font-black text-cyan-400">{'\u2265'} {quotexSettings.minCandleFormation}%</div>
                <div className="text-[8px] text-gray-600">QX threshold (stricter than PO)</div>
              </div>
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg text-center">
                <div className="text-[9px] text-gray-500 uppercase">Body vs TMA(5)</div>
                <div className="text-sm font-black text-orange-400">Body {'>'} TMA5</div>
                <div className="text-[8px] text-gray-600">Tolerance: 0.65x (stricter)</div>
              </div>
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-lg text-center">
                <div className="text-[9px] text-gray-500 uppercase">Momentum</div>
                <div className="text-sm font-black text-purple-400">{'\u2265'} {quotexSettings.momentumMinScore}%</div>
                <div className="text-[8px] text-gray-600">QX min score (stricter than PO)</div>
              </div>
            </div>

            {/* Momentum Confirmation — Correct QX Values */}
            <div className="p-4 bg-gradient-to-r from-purple-500/5 to-pink-500/5 border border-purple-500/15 rounded-xl">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-purple-500/20 flex items-center justify-center">
                  <Gauge className="w-4 h-4 text-purple-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-purple-400">Momentum Confirmation — QX 4-Factor Scoring</div>
                  <div className="text-[10px] text-gray-500">4-factor momentum scoring with QX-specific thresholds</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'RSI(14)', desc: 'BUY: 35-78 zone | SELL: 22-65 zone', color: 'text-blue-400' },
                  { label: 'MACD Histogram', desc: 'BUY: > -0.0001 | SELL: < 0.0001', color: 'text-green-400' },
                  { label: 'Volume Ratio', desc: 'Above 0.6x average for conviction', color: 'text-amber-400' },
                  { label: 'Trend Alignment', desc: 'Higher timeframe confirmation (80% pass)', color: 'text-pink-400' },
                ].map((item, i) => (
                  <div key={i} className="p-2.5 bg-[#0a0e17] border border-white/5 rounded-lg">
                    <div className={`text-[10px] font-bold ${item.color} mb-0.5`}>{item.label}</div>
                    <div className="text-[9px] text-gray-500">{item.desc}</div>
                  </div>
                ))}
              </div>
              <div className="mt-3 px-3 py-2 bg-purple-500/10 border border-purple-500/20 rounded-lg">
                <div className="text-[10px] text-purple-400">
                  <span className="font-bold">Minimum Score:</span> {quotexSettings.momentumMinScore}% composite momentum required for QX signal confirmation
                </div>
              </div>
            </div>

            {/* False Signal Detection — Correct QX Values */}
            <div className="p-3 bg-emerald-500/5 border border-emerald-500/15 rounded-xl">
              <div className="text-[10px] text-emerald-400 font-bold mb-1">6-Point False Signal Filter (QX-Specific Thresholds)</div>
              <div className="text-[9px] text-gray-400">No fake breakout (str {'>'} 20%), no weak momentum ({'\u2265'} 40%), no excessive wick ({'<'} 3.0x), no counter-trend (85% pass), no low volatility, no rapid reversal (90% pass)</div>
              <div className="text-[9px] text-gray-500 mt-1">Overall threshold: {'\u2265'} {quotexSettings.falseSignalThreshold}% to pass</div>
            </div>

            {/* QX vs PO Comparison */}
            <div className="p-3 bg-cyan-500/5 border border-cyan-500/15 rounded-xl">
              <div className="text-[10px] text-cyan-400 font-bold mb-2">QX vs Pocket Option — Key Differences</div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { param: 'Primary Indicator', qx: 'EMA(9)', po: 'TMA(7)' },
                  { param: 'Convergence Bias', qx: '0.14 (standard)', po: '0.18 (stronger)' },
                  { param: 'EMA Speed', qx: '0.15-0.22 (standard)', po: '0.18-0.27 (faster)' },
                  { param: 'TMA Speed', qx: '0.09-0.135', po: '0.08-0.12' },
                  { param: 'Crossover Persistence', qx: '100 ticks', po: '150 ticks' },
                  { param: 'Min Confidence', qx: `${quotexSettings.minConfidence}%`, po: '58%' },
                  { param: 'Body Tolerance', qx: '0.65x (stricter)', po: '0.55x (relaxed)' },
                  { param: 'RSI Range (BUY)', qx: '35-78 (standard)', po: '32-80 (wider)' },
                  { param: 'False Signal Thresh', qx: `${quotexSettings.falseSignalThreshold}%`, po: '48%' },
                  { param: 'Momentum Min', qx: `${quotexSettings.momentumMinScore}%`, po: '35%' },
                  { param: 'Expiry', qx: '3M fixed', po: '1M / 3M switchable' },
                  { param: 'Asset Filter', qx: 'OTC only, ROI\u226590%', po: 'All pairs, ROI\u226580%' },
                ].map((row, i) => (
                  <div key={i} className="flex items-center justify-between px-2 py-1 bg-[#0a0e17] rounded text-[9px]">
                    <span className="text-gray-500">{row.param}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-cyan-400 font-bold">{row.qx}</span>
                      <span className="text-gray-600">vs</span>
                      <span className="text-amber-400">{row.po}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Broker-Specific */}
            <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl">
              <div className="text-[10px] text-blue-400 font-bold mb-1">ROI Filter — OTC Only {'\u2265'} 90%</div>
              <div className="text-[9px] text-gray-400">Only OTC currency pairs with ROI 90% and above are included. {QUOTEX_ELIGIBLE_ASSETS.length} total pairs eligible. PO uses all pairs (OTC + Forex) with ROI {'\u2265'} 80%.</div>
            </div>
          </div>
        )}
      </div>

      {/* ═══ Active Quotex Signals ═══ */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Zap className="w-4 h-4 text-cyan-400" />
          Active QX Signals
          <span className="text-[10px] text-gray-500 font-normal">(EMA9 x TMA7 | 3M Fixed)</span>
          {quotexState.signals.length > 0 && (
            <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/30 rounded text-[8px] text-cyan-400 font-bold">
              {quotexState.signals.length}
            </span>
          )}
        </h3>

        {quotexState.signals.length === 0 ? (
          <div className="flex items-center gap-3 px-4 py-6 bg-[#0a0e17] border border-white/5 rounded-xl">
            <Search className="w-5 h-5 text-gray-600" />
            <div>
              <div className="text-xs text-gray-400">No active Quotex signals</div>
              <div className="text-[10px] text-gray-600">
                {qxAutoScanEnabled
                  ? `Auto-scan running — scanning ${QUOTEX_ELIGIBLE_ASSETS.length} OTC pairs every ${qxAutoScanInterval}s, waiting for EMA(9) x TMA(7) crossover (3M)...`
                  : 'Click "Scan All QX Pairs" or enable Auto-Scan to detect EMA(9) x TMA(7) crossover setups on OTC pairs (3M Fixed, ROI \u2265 90%)'
                }
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {quotexState.signals.map((signal, idx) => (
              <div
                key={signal.id}
                className={`rounded-xl border transition-all ${
                  signal.direction === 'BUY'
                    ? 'bg-emerald-500/5 border-emerald-500/20'
                    : 'bg-red-500/5 border-red-500/20'
                } ${idx === 0 ? 'ring-1 ring-cyan-500/20' : ''}`}
              >
                <div className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        signal.direction === 'BUY' ? 'bg-emerald-500/20' : 'bg-red-500/20'
                      }`}>
                        {signal.direction === 'BUY' ? (
                          <ArrowUpCircle className="w-5 h-5 text-emerald-400" />
                        ) : (
                          <ArrowDownCircle className="w-5 h-5 text-red-400" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-white font-mono">{signal.pair}</span>
                          <span className={`text-xs font-bold ${signal.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
                            {signal.direction}
                          </span>
                          <span className="text-[9px] text-gray-500 font-mono">3M</span>
                          {idx === 0 && <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/30 rounded text-[7px] text-cyan-400 font-bold uppercase animate-pulse">BEST</span>}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border ${getBehaviorColor(signal.behaviorType)}`}>
                            {getBehaviorLabel(signal.behaviorType)}
                          </span>
                          {signal.pairRank > 0 && (
                            <span className="text-[9px] text-gray-500">Rank #{signal.pairRank}/{signal.totalPairsScanned}</span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-500">Confidence</div>
                      <div className="text-lg font-black text-white font-mono">{signal.confidence}%</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 mb-3">
                    <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
                      <div className="text-[8px] text-gray-500 uppercase">EMA(9)</div>
                      <div className="text-xs font-bold text-cyan-400 font-mono">{signal.indicators.ema9}</div>
                    </div>
                    <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
                      <div className="text-[8px] text-gray-500 uppercase">TMA(7)</div>
                      <div className="text-xs font-bold text-blue-400 font-mono">{signal.indicators.tma7}</div>
                    </div>
                    <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
                      <div className="text-[8px] text-gray-500 uppercase">RSI(14)</div>
                      <div className={`text-xs font-bold font-mono ${
                        signal.indicators.rsi14 < 30 ? 'text-emerald-400' :
                        signal.indicators.rsi14 > 70 ? 'text-red-400' : 'text-gray-300'
                      }`}>
                        {signal.indicators.rsi14}
                      </div>
                    </div>
                    <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
                      <div className="text-[8px] text-gray-500 uppercase">ROI</div>
                      <div className="text-xs font-bold text-purple-400 font-mono">{signal.roi}%</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mb-3">
                    {[
                      { met: signal.conditions.emaCrossedTma, label: 'EMA9 x TMA7', icon: Crosshair },
                      { met: signal.conditions.candleFormed50, label: `Candle ${signal.candleAnalysis.formationPercent.toFixed(0)}%`, icon: Timer },
                      { met: signal.conditions.bodyAboveTma5, label: 'Body > TMA5', icon: Flame },
                      { met: signal.conditions.momentumConfirmed, label: `Mom ${signal.momentum.momentumScore}%`, icon: Gauge },
                      { met: signal.conditions.falseSignalCleared, label: `Safe ${signal.falseSignalCheck.overallScore}%`, icon: ShieldCheck },
                    ].map((cond, i) => (
                      <div key={i} className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-bold border ${
                        cond.met ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'
                      }`}>
                        {cond.met ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {cond.label}
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => setExpandedSignal(expandedSignal === signal.id ? null : signal.id)}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
                  >
                    {expandedSignal === signal.id ? (
                      <><ChevronUp className="w-3 h-3" /> Hide Details</>
                    ) : (
                      <><ChevronDown className="w-3 h-3" /> Show Full Analysis</>
                    )}
                  </button>
                </div>

                {expandedSignal === signal.id && (
                  <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
                    <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
                      <div className="text-[10px] font-bold text-cyan-400 mb-2 flex items-center gap-1.5">
                        <Crosshair className="w-3.5 h-3.5" /> Crossover Analysis (QX Independent)
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="text-center">
                          <div className="text-[8px] text-gray-500 uppercase">Type</div>
                          <div className={`text-xs font-bold ${signal.crossover.type === 'bullish' ? 'text-emerald-400' : 'text-red-400'}`}>
                            {signal.crossover.type.toUpperCase()}
                          </div>
                        </div>
                        <div className="text-center">
                          <div className="text-[8px] text-gray-500 uppercase">Strength</div>
                          <div className="text-xs font-bold text-white font-mono">{signal.crossover.strength}%</div>
                        </div>
                        <div className="text-center">
                          <div className="text-[8px] text-gray-500 uppercase">Gap</div>
                          <div className="text-xs font-bold text-purple-400 font-mono">{signal.crossover.crossoverGap}</div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${signal.crossover.freshCrossover ? 'bg-emerald-500/10 text-emerald-400' : 'bg-gray-500/10 text-gray-400'}`}>
                          {signal.crossover.freshCrossover ? 'Fresh Crossover' : 'Stale'}
                        </span>
                        <span className="text-[9px] text-gray-500">Prev: EMA9 was {signal.crossover.prevCrossoverState} TMA7</span>
                      </div>
                    </div>

                    <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
                      <div className="text-[10px] font-bold text-purple-400 mb-2 flex items-center gap-1.5">
                        <Gauge className="w-3.5 h-3.5" /> Momentum (QX Scoring)
                      </div>
                      <div className="grid grid-cols-2 gap-2 mb-2">
                        {[
                          { label: 'RSI', met: signal.momentum.rsiConfirm, detail: signal.momentum.rsiZone },
                          { label: 'MACD', met: signal.momentum.macdConfirm, detail: signal.momentum.macdTrend },
                          { label: 'Volume', met: signal.momentum.volumeConfirm, detail: `${signal.momentum.volumeRatio}x` },
                          { label: 'Trend', met: signal.momentum.trendAlignment, detail: 'Aligned' },
                        ].map((item, i) => (
                          <div key={i} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg border ${
                            item.met ? 'bg-emerald-500/5 border-emerald-500/10' : 'bg-red-500/5 border-red-500/10'
                          }`}>
                            {item.met ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <XCircle className="w-3 h-3 text-red-400" />}
                            <div>
                              <div className="text-[10px] font-bold text-white">{item.label}</div>
                              <div className="text-[9px] text-gray-500 capitalize">{item.detail}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${signal.momentum.momentumScore >= 75 ? 'bg-emerald-400' : signal.momentum.momentumScore >= 50 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${signal.momentum.momentumScore}%` }} />
                        </div>
                        <span className="text-[10px] font-bold text-white font-mono">{signal.momentum.momentumScore}%</span>
                      </div>
                    </div>

                    <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
                      <div className="text-[10px] font-bold text-red-400 mb-2 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5" /> False Signal Check (QX Thresholds)
                        <span className={`ml-auto px-2 py-0.5 rounded text-[9px] font-bold border ${getRiskColor(signal.falseSignalCheck.risk)}`}>
                          {signal.falseSignalCheck.risk.toUpperCase()} RISK
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 mb-2">
                        {Object.entries(signal.falseSignalCheck.checks).map(([key, passed], i) => (
                          <div key={i} className={`flex items-center gap-1 px-2 py-1 rounded text-[9px] ${passed ? 'text-emerald-400' : 'text-red-400'}`}>
                            {passed ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                            {key.replace(/([A-Z])/g, ' $1').replace('no ', '').trim()}
                          </div>
                        ))}
                      </div>
                      {signal.falseSignalCheck.failedChecks.length > 0 && (
                        <div className="p-2 bg-red-500/5 border border-red-500/10 rounded-lg">
                          {signal.falseSignalCheck.failedChecks.map((msg, i) => (
                            <div key={i} className="text-[9px] text-red-300/70 flex items-center gap-1">
                              <AlertTriangle className="w-2.5 h-2.5" /> {msg}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { label: 'Open', val: signal.indicators.openPrice },
                        { label: 'High', val: signal.indicators.highPrice },
                        { label: 'Low', val: signal.indicators.lowPrice },
                        { label: 'Close', val: signal.indicators.closePrice },
                      ].map((item, i) => (
                        <div key={i} className="bg-[#0a0e17] border border-white/5 rounded-lg p-2 text-center">
                          <div className="text-[8px] text-gray-600 uppercase">{item.label}</div>
                          <div className="text-[10px] text-gray-400 font-mono">{item.val}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="px-4 pb-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-[10px] text-gray-500">ROI: <span className="text-cyan-400 font-bold">{signal.roi}%</span></span>
                    <span className="text-[10px] text-gray-500">Expiry: <span className="text-white font-bold">3 min</span></span>
                    <span className="text-[10px] text-gray-500">Scan: <span className="text-gray-400 font-mono">{signal.scanDuration}ms</span></span>
                  </div>
                  {signal.result === 'PENDING' ? (
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQuotexResult(signal.id, 'WIN')} className="px-3 py-1.5 bg-emerald-500/20 border border-emerald-500/30 rounded-lg text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/30 transition-all">WIN</button>
                      <button onClick={() => updateQuotexResult(signal.id, 'LOSS')} className="px-3 py-1.5 bg-red-500/20 border border-red-500/30 rounded-lg text-[10px] font-bold text-red-400 hover:bg-red-500/30 transition-all">LOSS</button>
                    </div>
                  ) : (
                    <span className={`px-3 py-1.5 rounded-lg text-[10px] font-bold ${signal.result === 'WIN' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>{signal.result}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ═══ Scan Log ═══ */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <button
          onClick={() => setShowScanLog(!showScanLog)}
          className="w-full flex items-center justify-between"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400" />
            QX Scan Log
            <span className="text-[10px] text-gray-500 font-normal">({quotexState.scanLog.length} entries)</span>
          </h3>
          {showScanLog ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showScanLog && quotexState.scanLog.length > 0 && (
          <div className="mt-3 max-h-48 overflow-y-auto bg-[#0a0e17] border border-white/5 rounded-xl p-3 space-y-1">
            {quotexState.scanLog.slice(-30).reverse().map((entry, i) => (
              <div key={i} className={`text-[10px] font-mono ${
                entry.includes('BEST') ? 'text-cyan-400 font-bold' :
                entry.includes('detected') || entry.includes('conf') ? 'text-emerald-400' :
                entry.includes('No qualifying') ? 'text-gray-500' :
                entry.includes('Feed') ? 'text-blue-400' :
                'text-gray-400'
              }`}>
                {entry}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ═══ Signal History ═══ */}
      {quotexState.signalHistory.length > 0 && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            QX Signal History
            <span className="text-[10px] text-gray-500 font-normal">({quotexState.signalHistory.length})</span>
          </h3>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {quotexState.signalHistory.slice(0, 20).map((signal) => (
              <div key={signal.id} className="flex items-center justify-between px-3 py-2 bg-[#0a0e17] border border-white/5 rounded-lg">
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-bold ${signal.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>{signal.direction}</span>
                  <span className="text-xs text-white font-mono">{signal.pair}</span>
                  <span className="text-[9px] text-gray-600">3M</span>
                  <span className="text-[9px] text-gray-600">Str:{signal.crossover.strength}%</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[10px] text-gray-500">{signal.confidence}%</span>
                  <span className="text-[10px] text-gray-500">{signal.roi}% ROI</span>
                  {signal.result === 'PENDING' ? (
                    <div className="flex items-center gap-1">
                      <button onClick={() => updateQuotexResult(signal.id, 'WIN')} className="text-[9px] text-emerald-400 hover:text-emerald-300 font-bold">W</button>
                      <span className="text-gray-600">/</span>
                      <button onClick={() => updateQuotexResult(signal.id, 'LOSS')} className="text-[9px] text-red-400 hover:text-red-300 font-bold">L</button>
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
      <div className="bg-[#111827] border border-cyan-500/10 rounded-2xl p-5">
        <button
          onClick={() => {
            if (!showConfigEditor) setEditConfig({ ...quotexSettings });
            setShowConfigEditor(!showConfigEditor);
          }}
          className="w-full flex items-center justify-between"
        >
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            QX Engine Configuration Editor
            <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/30 rounded text-[7px] text-cyan-400 font-bold uppercase">EMA9 x TMA7</span>
            <span className="px-1.5 py-0.5 bg-purple-500/20 border border-purple-500/30 rounded text-[7px] text-purple-400 font-bold uppercase">3M FIXED</span>
            {configDirty && (
              <span className="px-1.5 py-0.5 bg-yellow-500/20 border border-yellow-500/30 rounded text-[7px] text-yellow-400 font-bold uppercase animate-pulse">UNSAVED</span>
            )}
          </h3>
          {showConfigEditor ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showConfigEditor && (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
              {[
                { label: 'EMA Period', key: 'emaPeriod', min: 3, max: 30, step: 1, color: 'text-cyan-400', desc: 'EMA smoothing period' },
                { label: 'TMA Period', key: 'tmaPeriod', min: 3, max: 30, step: 1, color: 'text-blue-400', desc: 'TMA smoothing period' },
                { label: 'TMA Body', key: 'tmaBodyPeriod', min: 3, max: 20, step: 1, color: 'text-purple-400', desc: 'Body comparison period' },
                { label: 'RSI Period', key: 'rsiPeriod', min: 5, max: 30, step: 1, color: 'text-pink-400', desc: 'RSI calculation period' },
                { label: 'Min ROI %', key: 'minROI', min: 50, max: 95, step: 5, color: 'text-emerald-400', desc: 'Minimum pair ROI' },
                { label: 'Min Conf %', key: 'minConfidence', min: 40, max: 95, step: 1, color: 'text-cyan-400', desc: 'Min signal confidence' },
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
                    className={`w-full bg-transparent text-xl font-black font-mono ${item.color} border-b border-white/10 focus:border-cyan-500/50 focus:outline-none pb-1 mb-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none`}
                  />
                  <input
                    type="range"
                    value={(editConfig as any)[item.key]}
                    onChange={(e) => handleConfigChange(item.key, Number(e.target.value))}
                    min={item.min}
                    max={item.max}
                    step={item.step}
                    className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-cyan-500 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-cyan-400"
                  />
                  <div className="text-[8px] text-gray-600 mt-0.5">{item.desc}</div>
                </div>
              ))}

              {/* Read-only: Expiry (3M Fixed) */}
              <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
                <div className="text-[9px] text-gray-500 uppercase mb-1">Expiry</div>
                <div className="text-xl font-black text-purple-400 font-mono">3M</div>
                <div className="text-[8px] text-gray-600 mt-1">Fixed — not switchable</div>
              </div>
            </div>

            {/* Save / Reset Buttons */}
            <div className="flex items-center gap-3">
              <button
                onClick={handleConfigSave}
                disabled={!configDirty}
                className={`flex-1 py-2.5 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 ${
                  configDirty
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-400 text-white hover:shadow-lg hover:shadow-cyan-500/25'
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
            <div className="p-3 bg-cyan-500/5 border border-cyan-500/15 rounded-xl">
              <div className="text-[10px] text-cyan-400 font-bold mb-1">Active QX Engine Config</div>
              <div className="flex flex-wrap gap-2">
                {[
                  `EMA(${quotexSettings.emaPeriod})`,
                  `TMA(${quotexSettings.tmaPeriod})`,
                  `Body TMA(${quotexSettings.tmaBodyPeriod})`,
                  `RSI(${quotexSettings.rsiPeriod})`,
                  `ROI\u2265${quotexSettings.minROI}%`,
                  `Conf\u2265${quotexSettings.minConfidence}%`,
                  `Form\u2265${quotexSettings.minCandleFormation}%`,
                  `Mom\u2265${quotexSettings.momentumMinScore}%`,
                  `FalseSig\u2265${quotexSettings.falseSignalThreshold}%`,
                  `${QUOTEX_ELIGIBLE_ASSETS.length} OTC pairs`,
                  `3M Fixed`,
                ].map((tag, i) => (
                  <span key={i} className="px-2 py-0.5 bg-[#0a0e17] border border-white/5 rounded text-[9px] text-gray-400 font-mono">{tag}</span>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ═══ LIVE SIGNAL WINDOW — Quotex ═══ */}
      <LiveSignalWindow />

      {/* ═══ Eligible OTC Pairs ═══ */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Globe className="w-4 h-4 text-purple-400" />
          Eligible OTC Pairs
          <span className="text-[10px] text-gray-500 font-normal">({QUOTEX_ELIGIBLE_ASSETS.length} pairs | ROI {'\u2265'} 90% | 3M Fixed)</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-60 overflow-y-auto">
          {QUOTEX_ELIGIBLE_ASSETS.map((asset) => (
            <div key={asset.name} className="flex items-center justify-between px-2.5 py-2 bg-[#0a0e17] border border-white/5 rounded-lg">
              <span className="text-[10px] text-white font-mono truncate">{asset.name}</span>
              <span className="text-[9px] text-purple-400 font-bold font-mono ml-1">{asset.roi}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="mt-6 border-t border-white/5 pt-4 pb-2 text-center space-y-1">
        <p className="text-[10px] text-gray-600">{COPYRIGHT_TEXT}</p>
        <p className="text-[9px] text-gray-700 max-w-xl mx-auto leading-relaxed">{IP_NOTICE}</p>
      </div>
    </div>
  );
};

export default QuotexEngine;

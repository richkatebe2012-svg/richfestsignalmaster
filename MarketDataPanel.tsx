import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  detectMarketType, getMarketProfile, classifyAllAssets, getCandleClockState,
  getExecutionSync, rankPairs, runSignalQualityControl, getInitialFeedState,
  updateFeedHealth, getAdaptiveConfig, getEngineSummary,
  type PairRanking, type LiveDataFeedState, type CandleClockState, type ExecutionSync,
  type MarketDataEngineSummary, type MarketType, type AdaptiveStrategyConfig,
  MARKET_PROFILES,
} from '@/lib/marketDataEngine';
import { ELIGIBLE_ASSETS } from '@/data/constants';
import {
  Wifi, WifiOff, Activity, Clock, Timer, Shield, Zap,
  TrendingUp, TrendingDown, BarChart3, Target, Eye, Radio,
  CheckCircle2, XCircle, AlertTriangle, ChevronDown, ChevronUp,
  Database, Cpu, Signal, Gauge, Layers, RefreshCw, Loader2,
  ArrowUpCircle, ArrowDownCircle, Monitor, Globe, Lock
} from 'lucide-react';

// ─── CANDLE CLOCK WIDGET ─────────────────────────────────────
const CandleClockWidget: React.FC<{ clock: CandleClockState; sync: ExecutionSync }> = ({ clock, sync }) => {
  return (
    <div className="rounded-xl border border-white/5 bg-[#0a0e17] p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Timer className={`w-4 h-4 ${clock.isNearClose ? 'text-red-400 animate-pulse' : 'text-cyan-400'}`} />
          <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Candle Clock</span>
        </div>
        <div className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
          sync.isEntryWindow ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
          clock.isNearClose ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
          'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
        }`}>
          {sync.isEntryWindow ? 'ENTRY WINDOW' : clock.isNearClose ? 'CLOSING' : 'SYNCED'}
        </div>
      </div>

      <div className="flex items-center justify-between mb-2">
        <div className="text-2xl font-black text-white font-mono">
          0:{String(clock.secondsRemaining).padStart(2, '0')}
        </div>
        <div className="text-right">
          <div className="text-[9px] text-gray-500">Progress</div>
          <div className="text-xs font-bold text-white font-mono">{Math.round(clock.progress)}%</div>
        </div>
      </div>

      <div className="h-2 bg-white/5 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ${
            clock.isNearClose ? 'bg-gradient-to-r from-red-500 to-orange-500' :
            clock.progress > 75 ? 'bg-gradient-to-r from-amber-500 to-yellow-500' :
            'bg-gradient-to-r from-cyan-500 to-blue-400'
          }`}
          style={{ width: `${clock.progress}%` }}
        />
      </div>

      <div className="flex items-center justify-between mt-2 text-[9px] text-gray-600">
        <span>Entry at :00</span>
        <span>{clock.secondsElapsed}s elapsed</span>
      </div>
    </div>
  );
};

// ─── FEED HEALTH INDICATOR ───────────────────────────────────
const FeedHealthBadge: React.FC<{ health: LiveDataFeedState['feedHealth']; latency: number }> = ({ health, latency }) => {
  const config = {
    excellent: { bg: 'bg-emerald-500/20', border: 'border-emerald-500/30', text: 'text-emerald-400', icon: Wifi, label: 'EXCELLENT' },
    good: { bg: 'bg-cyan-500/20', border: 'border-cyan-500/30', text: 'text-cyan-400', icon: Wifi, label: 'GOOD' },
    degraded: { bg: 'bg-amber-500/20', border: 'border-amber-500/30', text: 'text-amber-400', icon: AlertTriangle, label: 'DEGRADED' },
    disconnected: { bg: 'bg-red-500/20', border: 'border-red-500/30', text: 'text-red-400', icon: WifiOff, label: 'OFFLINE' },
  }[health];
  const Icon = config.icon;

  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${config.bg} ${config.border}`}>
      <Icon className={`w-4 h-4 ${config.text}`} />
      <div>
        <div className={`text-[10px] font-bold ${config.text}`}>{config.label}</div>
        <div className="text-[9px] text-gray-500">{latency}ms latency</div>
      </div>
    </div>
  );
};

// ─── MARKET TYPE BADGE ───────────────────────────────────────
const MarketTypeBadge: React.FC<{ type: MarketType; compact?: boolean }> = ({ type, compact }) => {
  const isOTC = type === 'OTC';
  if (compact) {
    return (
      <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
        isOTC ? 'bg-purple-500/20 border border-purple-500/30 text-purple-400' : 'bg-blue-500/20 border border-blue-500/30 text-blue-400'
      }`}>
        {isOTC ? 'OTC' : 'LIVE'}
      </span>
    );
  }
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border ${
      isOTC ? 'bg-purple-500/10 border-purple-500/20' : 'bg-blue-500/10 border-blue-500/20'
    }`}>
      {isOTC ? <Lock className={`w-4 h-4 text-purple-400`} /> : <Globe className={`w-4 h-4 text-blue-400`} />}
      <div>
        <div className={`text-[10px] font-bold ${isOTC ? 'text-purple-400' : 'text-blue-400'}`}>
          {isOTC ? 'OTC — Adaptive Mode' : 'NON-OTC — Stable Mode'}
        </div>
        <div className="text-[9px] text-gray-500">
          {isOTC ? 'Stricter filters, double confirmation' : 'Standard confirmation, trend-following'}
        </div>
      </div>
    </div>
  );
};

// ─── QUALITY GRADE BADGE ─────────────────────────────────────
const GradeBadge: React.FC<{ grade: string }> = ({ grade }) => {
  const config = {
    A: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    B: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
    C: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
    D: 'bg-red-500/20 text-red-400 border-red-500/30',
  }[grade] || 'bg-gray-500/20 text-gray-400 border-gray-500/30';

  return (
    <span className={`px-1.5 py-0.5 rounded text-[9px] font-black border ${config}`}>{grade}</span>
  );
};

// ─── PAIR RANKING ROW ────────────────────────────────────────
const PairRankingRow: React.FC<{ ranking: PairRanking; showDetails?: boolean }> = ({ ranking, showDetails }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`rounded-xl border overflow-hidden transition-all ${
      ranking.isTopRanked ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-white/5 bg-white/[0.02]'
    }`}>
      <button onClick={() => setExpanded(!expanded)} className="w-full px-3 py-2.5 flex items-center gap-3 hover:bg-white/[0.02] transition-colors">
        <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-black ${
          ranking.rank <= 3 ? 'bg-emerald-500/20 text-emerald-400' :
          ranking.rank <= 10 ? 'bg-cyan-500/20 text-cyan-400' :
          'bg-white/5 text-gray-500'
        }`}>
          {ranking.rank}
        </div>

        <div className="flex-1 text-left">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white font-mono">{ranking.asset.name}</span>
            <MarketTypeBadge type={ranking.marketType} compact />
            <GradeBadge grade={ranking.qualityGrade} />
          </div>
          <div className="text-[9px] text-gray-500">{ranking.asset.category} | {ranking.asset.roi}% ROI</div>
        </div>

        <div className="text-right">
          <div className={`text-sm font-black font-mono ${
            ranking.overallScore >= 80 ? 'text-emerald-400' :
            ranking.overallScore >= 65 ? 'text-cyan-400' :
            ranking.overallScore >= 50 ? 'text-amber-400' : 'text-red-400'
          }`}>{ranking.overallScore}</div>
          <div className="text-[8px] text-gray-600 uppercase">Score</div>
        </div>

        {expanded ? <ChevronUp className="w-3.5 h-3.5 text-gray-500" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500" />}
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1 border-t border-white/5 space-y-2">
          <div className="grid grid-cols-4 gap-2">
            {[
              { label: 'Volatility', score: ranking.volatilityScore, color: 'text-amber-400' },
              { label: 'Trend', score: ranking.trendStrengthScore, color: 'text-blue-400' },
              { label: 'Indicators', score: ranking.indicatorAlignmentScore, color: 'text-cyan-400' },
              { label: 'Behavior', score: ranking.recentBehaviorScore, color: 'text-purple-400' },
            ].map((item, i) => (
              <div key={i} className="text-center">
                <div className="text-[8px] text-gray-500 uppercase">{item.label}</div>
                <div className={`text-xs font-bold font-mono ${item.color}`}>{item.score}</div>
                <div className="mt-1 h-1 bg-white/5 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${
                    item.score >= 70 ? 'bg-emerald-400' : item.score >= 50 ? 'bg-amber-400' : 'bg-red-400'
                  }`} style={{ width: `${item.score}%` }} />
                </div>
              </div>
            ))}
          </div>

          {ranking.rejectionReasons.length > 0 && (
            <div className="space-y-1">
              {ranking.rejectionReasons.map((reason, i) => (
                <div key={i} className="flex items-center gap-1.5 text-[9px] text-red-400">
                  <XCircle className="w-3 h-3 flex-shrink-0" />
                  {reason}
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 text-[9px] text-gray-500">
            <span className={`px-1.5 py-0.5 rounded ${
              ranking.adaptiveMode === 'ADAPTIVE' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'
            }`}>
              {ranking.adaptiveMode}
            </span>
            <span>Min confluence: {MARKET_PROFILES[ranking.marketType].minConfluenceScore}%</span>
            <span>Risk: {MARKET_PROFILES[ranking.marketType].manipulationRisk}</span>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── ADAPTIVE CONFIG PANEL ───────────────────────────────────
const AdaptiveConfigView: React.FC<{ config: AdaptiveStrategyConfig }> = ({ config }) => {
  const isOTC = config.marketType === 'OTC';

  return (
    <div className={`rounded-xl border p-3 ${
      isOTC ? 'border-purple-500/20 bg-purple-500/5' : 'border-blue-500/20 bg-blue-500/5'
    }`}>
      <div className="flex items-center gap-2 mb-2">
        {isOTC ? <Lock className="w-4 h-4 text-purple-400" /> : <Globe className="w-4 h-4 text-blue-400" />}
        <span className={`text-[10px] font-bold uppercase tracking-wider ${isOTC ? 'text-purple-400' : 'text-blue-400'}`}>
          {isOTC ? 'OTC Adaptive Logic' : 'NON-OTC Stable Logic'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {[
          { label: 'Confirm at 30s', active: config.confirmAt30s },
          { label: 'Confirm at 45s', active: config.confirmAt45s },
          { label: 'Reject weak signals', active: config.rejectWeakCrossovers },

          { label: 'Strong momentum required', active: config.requireStrongMomentum },
          { label: 'Prioritize engulfing', active: config.prioritizeEngulfing },
          { label: 'Prioritize sharp reversals', active: config.prioritizeSharpReversals },
          { label: 'Avoid flat candles', active: config.avoidFlatCandles },
          { label: 'Avoid low volatility', active: config.avoidLowVolatility },
        ].map((item, i) => (
          <div key={i} className="flex items-center gap-1.5">
            {item.active ? (
              <CheckCircle2 className="w-3 h-3 text-emerald-400 flex-shrink-0" />
            ) : (
              <XCircle className="w-3 h-3 text-gray-600 flex-shrink-0" />
            )}
            <span className={`text-[9px] ${item.active ? 'text-gray-300' : 'text-gray-600'}`}>{item.label}</span>
          </div>
        ))}
      </div>

      <div className="mt-2 flex items-center gap-3 text-[9px]">
        <span className={`${isOTC ? 'text-purple-400' : 'text-blue-400'}`}>
          Min confluence: <span className="font-bold">{config.minConfluenceScore}%</span>
        </span>
        <span className={`${isOTC ? 'text-purple-400' : 'text-blue-400'}`}>
          Min momentum: <span className="font-bold">{config.minMomentumScore}</span>
        </span>
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN MARKET DATA PANEL
// ═══════════════════════════════════════════════════════════════
const MarketDataPanel: React.FC = () => {
  const [feedState, setFeedState] = useState<LiveDataFeedState>(getInitialFeedState());
  const [candleClock, setCandleClock] = useState<CandleClockState>(getCandleClockState());
  const [execSync, setExecSync] = useState<ExecutionSync>(getExecutionSync());
  const [rankings, setRankings] = useState<PairRanking[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [showAllRankings, setShowAllRankings] = useState(false);
  const [showOtcConfig, setShowOtcConfig] = useState(false);
  const [showNonOtcConfig, setShowNonOtcConfig] = useState(false);
  const [selectedMarketFilter, setSelectedMarketFilter] = useState<'all' | 'otc' | 'non_otc'>('all');
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Update candle clock every second
  useEffect(() => {
    clockRef.current = setInterval(() => {
      setCandleClock(getCandleClockState());
      setExecSync(getExecutionSync());
      setFeedState(prev => updateFeedHealth(prev));
    }, 1000);
    return () => { if (clockRef.current) clearInterval(clockRef.current); };
  }, []);

  // Initial pair ranking
  useEffect(() => {
    const ranked = rankPairs();
    setRankings(ranked);
  }, []);

  const handleRescan = useCallback(() => {
    setIsScanning(true);
    setTimeout(() => {
      const newRankings = rankPairs();
      setRankings(newRankings);
      setFeedState(prev => ({ ...prev, lastUpdate: Date.now(), candlesSynced: prev.candlesSynced + 1 }));
      setIsScanning(false);
    }, 1500);
  }, []);

  const { otc, nonOtc } = classifyAllAssets();
  const otcConfig = getAdaptiveConfig('OTC');
  const nonOtcConfig = getAdaptiveConfig('NON_OTC');

  const filteredRankings = rankings.filter(r => {
    if (selectedMarketFilter === 'otc') return r.marketType === 'OTC';
    if (selectedMarketFilter === 'non_otc') return r.marketType === 'NON_OTC';
    return true;
  });

  const topRanked = filteredRankings.filter(r => r.isTopRanked);
  const displayRankings = showAllRankings ? filteredRankings.slice(0, 30) : filteredRankings.slice(0, 10);

  return (
    <div className="space-y-4">
      {/* Engine Header */}
      <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/5 to-cyan-500/5 overflow-hidden">
        <div className="px-4 py-3 border-b border-emerald-500/15 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 flex items-center justify-center">
              <Cpu className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                Market Data Engine
                <span className="px-1.5 py-0.5 bg-gradient-to-r from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 rounded text-[8px] text-emerald-400 font-bold uppercase">v10-MDE</span>
              </div>
              <div className="text-[10px] text-gray-500">
                Pocket Option Live Integration | OTC + NON-OTC Adaptive Logic
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FeedHealthBadge health={feedState.feedHealth} latency={feedState.dataLatencyMs} />
          </div>
        </div>

        {/* Quick Stats Bar */}
        <div className="px-4 py-2.5 border-b border-white/5 flex items-center gap-4 flex-wrap text-[10px] text-gray-500">
          <span className="flex items-center gap-1">
            <Database className="w-3 h-3 text-emerald-400" />
            <span className="text-emerald-400 font-bold">{feedState.pairsReceiving}</span> pairs receiving
          </span>
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3 text-purple-400" />
            <span className="text-purple-400 font-bold">{feedState.otcPairsActive}</span> OTC
          </span>
          <span className="flex items-center gap-1">
            <Globe className="w-3 h-3 text-blue-400" />
            <span className="text-blue-400 font-bold">{feedState.nonOtcPairsActive}</span> NON-OTC
          </span>
          <span className="flex items-center gap-1">
            <Signal className="w-3 h-3" />
            Candles synced: <span className="font-mono">{feedState.candlesSynced}</span>
          </span>
          <span className="flex items-center gap-1">
            <Activity className="w-3 h-3" />
            Source: <span className="text-emerald-400 font-bold">Pocket Option</span>
          </span>
        </div>

        {/* Candle Clock + Execution Sync */}
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <CandleClockWidget clock={candleClock} sync={execSync} />

          <div className="rounded-xl border border-white/5 bg-[#0a0e17] p-3">
            <div className="flex items-center gap-2 mb-2">
              <Target className={`w-4 h-4 ${execSync.isEntryWindow ? 'text-emerald-400 animate-pulse' : 'text-gray-400'}`} />
              <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Execution Sync</span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500">Synced with candle</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500">Entry at :00</span>
                <span className={`text-xs font-bold font-mono ${execSync.isEntryWindow ? 'text-emerald-400' : 'text-gray-400'}`}>
                  {execSync.isEntryWindow ? 'NOW' : `${execSync.secondsToEntry}s`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500">Execution ready</span>
                {execSync.executionReady ? (
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[9px] font-bold rounded">READY</span>
                ) : (
                  <span className="px-2 py-0.5 bg-gray-500/20 text-gray-400 text-[9px] font-bold rounded">WAITING</span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500">Candle #</span>
                <span className="text-xs font-mono text-gray-400">{execSync.candleNumber}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Market Type Adaptive Logic */}
      <div className="rounded-2xl border border-white/5 bg-[#111827] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-bold text-white">Intelligent Adaptation Engine</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowOtcConfig(!showOtcConfig)}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                showOtcConfig ? 'bg-purple-500/20 border border-purple-500/30 text-purple-400' : 'bg-white/[0.03] border border-white/10 text-gray-400 hover:text-white'
              }`}>
              <Lock className="w-3 h-3 inline mr-1" /> OTC Logic
            </button>
            <button onClick={() => setShowNonOtcConfig(!showNonOtcConfig)}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                showNonOtcConfig ? 'bg-blue-500/20 border border-blue-500/30 text-blue-400' : 'bg-white/[0.03] border border-white/10 text-gray-400 hover:text-white'
              }`}>
              <Globe className="w-3 h-3 inline mr-1" /> NON-OTC Logic
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-purple-500/20 bg-purple-500/5 p-3">
              <div className="flex items-center gap-2 mb-2">
                <Lock className="w-4 h-4 text-purple-400" />
                <span className="text-[10px] text-purple-400 font-bold uppercase">OTC — Adaptive</span>
              </div>
              <div className="text-lg font-black text-white font-mono">{otc.length}</div>
              <div className="text-[9px] text-gray-500">pairs | Stricter filters</div>
              <div className="mt-2 space-y-1">
                <div className="text-[9px] text-purple-400/70">Min confluence: 85%</div>
                <div className="text-[9px] text-purple-400/70">Reject weak signals</div>

              </div>
            </div>
            <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3">
              <div className="flex items-center gap-2 mb-2">
                <Globe className="w-4 h-4 text-blue-400" />
                <span className="text-[10px] text-blue-400 font-bold uppercase">NON-OTC — Stable</span>
              </div>
              <div className="text-lg font-black text-white font-mono">{nonOtc.length}</div>
              <div className="text-[9px] text-gray-500">pairs | Standard filters</div>
              <div className="mt-2 space-y-1">
                <div className="text-[9px] text-blue-400/70">Standard confirmation (45s)</div>
                <div className="text-[9px] text-blue-400/70">Min confluence: 80%</div>
                <div className="text-[9px] text-blue-400/70">Trend continuation focus</div>
              </div>
            </div>
          </div>

          {showOtcConfig && <AdaptiveConfigView config={otcConfig} />}
          {showNonOtcConfig && <AdaptiveConfigView config={nonOtcConfig} />}
        </div>
      </div>

      {/* Pair Rankings */}
      <div className="rounded-2xl border border-white/5 bg-[#111827] overflow-hidden">
        <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            <span className="text-sm font-bold text-white">Pair Selection Engine</span>
            <span className="px-1.5 py-0.5 bg-cyan-500/20 border border-cyan-500/30 rounded text-[8px] text-cyan-400 font-bold">
              {topRanked.length} TOP
            </span>
          </div>
          <button onClick={handleRescan} disabled={isScanning}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500/20 border border-cyan-500/30 rounded-lg text-[10px] font-bold text-cyan-400 hover:bg-cyan-500/30 transition-all disabled:opacity-50">
            {isScanning ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
            Re-Rank
          </button>
        </div>

        {/* Market Type Filter */}
        <div className="px-4 py-2.5 border-b border-white/5 flex items-center gap-2">
          {[
            { id: 'all' as const, label: `All (${filteredRankings.length})`, color: 'text-gray-400' },
            { id: 'otc' as const, label: `OTC (${rankings.filter(r => r.marketType === 'OTC').length})`, color: 'text-purple-400' },
            { id: 'non_otc' as const, label: `NON-OTC (${rankings.filter(r => r.marketType === 'NON_OTC').length})`, color: 'text-blue-400' },
          ].map(filter => (
            <button key={filter.id} onClick={() => setSelectedMarketFilter(filter.id)}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                selectedMarketFilter === filter.id
                  ? `bg-white/10 border border-white/20 ${filter.color}`
                  : 'bg-white/[0.02] border border-white/5 text-gray-500 hover:text-gray-300'
              }`}>
              {filter.label}
            </button>
          ))}
        </div>

        {/* Rankings List */}
        <div className="p-4 space-y-2 max-h-[400px] overflow-y-auto">
          {displayRankings.map(ranking => (
            <PairRankingRow key={ranking.asset.name} ranking={ranking} />
          ))}

          {filteredRankings.length > 10 && (
            <button onClick={() => setShowAllRankings(!showAllRankings)}
              className="w-full py-2.5 text-center text-[10px] font-bold text-gray-400 hover:text-white bg-white/[0.02] border border-white/5 rounded-xl transition-all">
              {showAllRankings ? 'Show Top 10' : `Show All ${filteredRankings.length} Pairs`}
            </button>
          )}
        </div>
      </div>

      {/* Signal Quality Control Rules */}
      <div className="rounded-2xl border border-white/5 bg-[#111827] p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Shield className="w-4 h-4 text-red-400" />
          Signal Quality Control
          <span className="px-1.5 py-0.5 bg-red-500/20 border border-red-500/30 rounded text-[8px] text-red-400 font-bold uppercase">Critical</span>
        </h3>
        <div className="space-y-2">
          {[
            { label: 'Reject if candle too small (low momentum)', icon: XCircle, color: 'text-red-400' },
            { label: 'Reject if indicators flat or conflicting', icon: XCircle, color: 'text-red-400' },
            { label: 'Reject if market ranging with no structure', icon: XCircle, color: 'text-red-400' },
            { label: 'Reject if sudden spike before entry', icon: XCircle, color: 'text-red-400' },
            { label: 'OTC: Double confirmation at 30s AND 45s', icon: Shield, color: 'text-purple-400' },
            { label: 'OTC: Avoid flat/sideways candles', icon: Shield, color: 'text-purple-400' },
            { label: 'OTC: Avoid low volatility zones', icon: Shield, color: 'text-purple-400' },
            { label: 'Only top-ranked pairs generate signals', icon: CheckCircle2, color: 'text-emerald-400' },
            { label: 'Maximum 2 active signals at any time', icon: CheckCircle2, color: 'text-emerald-400' },
            { label: 'Entry synchronized at :00 of new candle', icon: CheckCircle2, color: 'text-emerald-400' },
          ].map((rule, i) => (
            <div key={i} className="flex items-center gap-2">
              <rule.icon className={`w-3 h-3 ${rule.color} flex-shrink-0`} />
              <span className="text-[10px] text-gray-400">{rule.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Data Source Architecture */}
      <div className="rounded-2xl border border-white/5 bg-[#111827] p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-cyan-400" />
          Data Source Architecture
        </h3>
        <div className="space-y-3">
          <div className="p-3 bg-emerald-500/5 border border-emerald-500/15 rounded-xl">
            <div className="flex items-center gap-2 mb-1">
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[10px] text-emerald-400 font-bold uppercase">Primary: Pocket Option Live Feed</span>
            </div>
            <div className="text-[10px] text-gray-400 leading-relaxed">
              Continuous OHLC data capture from Pocket Option charts. 1-minute candle precision.
              Captures price and proprietary AI signal data in real-time.

            </div>
          </div>
          <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl">
            <div className="flex items-center gap-2 mb-1">
              <Cpu className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-[10px] text-blue-400 font-bold uppercase">Market Type Detection Layer</span>
            </div>
            <div className="text-[10px] text-gray-400 leading-relaxed">
              Auto-detects OTC vs NON-OTC pairs. Applies adaptive logic based on market type.
              NON-OTC = simulated real market. OTC = fully synthetic. Different filter strictness.
            </div>
          </div>
          <div className="p-3 bg-purple-500/5 border border-purple-500/15 rounded-xl">
            <div className="flex items-center gap-2 mb-1">
              <Shield className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-[10px] text-purple-400 font-bold uppercase">Signal Generation (No Screenshots)</span>
            </div>
            <div className="text-[10px] text-gray-400 leading-relaxed">
              Auto mode: Pull live data → Identify active pairs (ROI ≥ 80%) → Apply strategy mode →
              Apply market-type logic → Run confluence scoring (≥80%) → Generate signal → Notify user.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MarketDataPanel;

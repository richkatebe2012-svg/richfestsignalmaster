import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { playAlertSound } from '@/lib/audioEngine';
import type { GlobalPair } from './AdminPairManager';
import {
  Globe, RefreshCw, Loader2, Zap, Target, Camera, Clock,
  TrendingUp, TrendingDown, ArrowUpCircle, ArrowDownCircle,
  AlertTriangle, CheckCircle2, XCircle, Shield, Activity,
  Radio, Play, Pause, BarChart3, Eye, Timer,
  ChevronDown, ChevronUp, Minus, Filter,
  Layers, AlertCircle, Ban, Waves, ArrowRight
} from 'lucide-react';


// ─── Types ───────────────────────────────────────────────────────────────────

interface OTCFilters {
  fakeBreakout: { passed: boolean; description: string; consecutiveCandles: number };
  choppyMarket: { passed: boolean; choppinessPercent: number; description: string };
  momentumSpike: { passed: boolean; alignmentPercent: number; description: string };
  srConfluence: { detected: boolean; strength: string; description: string };
}

interface ConfidenceBreakdown {
  screenshotMatch: number;
  momentumAlignment: number;
  srConfluence: number;
  candleTmaAlignment: number;
  weightedTotal: number;
}

interface SignalPersistence {
  isActive: boolean;
  expiryCandles: number;
  cancelConditions: string[];
}

interface PairRanking {
  tradability: string;
  manipulationRisk: string;
  recommendation: string;
}

interface EntryAlert {
  alertInSeconds: number;
  entryMinute: string;
  prepareMessage: string;
}

interface PairScanResult {
  signal: string;
  confidence: number;
  signalStrength: string;
  direction: string;
  pair: string;
  entryTiming: string;
  entryTimeSeconds: number;
  reasoning: string[];
  screenshotBias: string;
  currentCondition: string;
  overrideActivated: boolean;
  decisionCase: string;
  adaptiveMessage: string;
  trendDirection: string;
  momentum: string;
  tma7Position: string;
  ema9VsTma7: string;
  demarkerZone: string;
  crossoverStatus: string;
  riskLevel: string;
  summary: string;
  error?: string;
  otcFilters?: OTCFilters;
  confidenceBreakdown?: ConfidenceBreakdown;
  signalPersistence?: SignalPersistence;
  pairRanking?: PairRanking;
  entryAlert?: EntryAlert;
}

interface PairWithScan extends GlobalPair {
  scanResult?: PairScanResult;
  isScanning?: boolean;
  scanError?: string;
  lastScanTime?: number;
  countdown?: number;
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

const OTCFilterBadges: React.FC<{ filters: OTCFilters }> = ({ filters }) => {
  const allPassed = filters.fakeBreakout.passed && filters.choppyMarket.passed && filters.momentumSpike.passed;
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <FilterBadge
        label="Breakout"
        passed={filters.fakeBreakout.passed}
        detail={`${filters.fakeBreakout.consecutiveCandles} candles`}
      />
      <FilterBadge
        label="Choppy"
        passed={filters.choppyMarket.passed}
        detail={`${filters.choppyMarket.choppinessPercent}%`}
      />
      <FilterBadge
        label="Momentum"
        passed={filters.momentumSpike.passed}
        detail={`${filters.momentumSpike.alignmentPercent}%`}
      />
      <FilterBadge
        label="S/R"
        passed={filters.srConfluence.detected}
        detail={filters.srConfluence.strength}
      />
      {allPassed && (
        <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[7px] font-bold text-emerald-400 uppercase">
          ALL CLEAR
        </span>
      )}
    </div>
  );
};

const FilterBadge: React.FC<{ label: string; passed: boolean; detail: string }> = ({ label, passed, detail }) => (
  <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold border ${
    passed
      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
      : 'bg-red-500/10 border-red-500/20 text-red-400'
  }`}>
    {passed ? <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 mr-0.5 align-middle" /> : <span className="inline-block w-1.5 h-1.5 rounded-full bg-red-400 mr-0.5 align-middle" />}
    {label}
  </span>
);

const ConfidenceBreakdownBar: React.FC<{ breakdown: ConfidenceBreakdown }> = ({ breakdown }) => {
  const items = [
    { label: 'Pattern Match', value: breakdown.screenshotMatch, weight: '40%', color: 'bg-violet-500' },
    { label: 'Direction Strength', value: breakdown.momentumAlignment, weight: '30%', color: 'bg-cyan-500' },
    { label: 'Zone Confluence', value: breakdown.srConfluence, weight: '20%', color: 'bg-amber-500' },
    { label: 'Price Alignment', value: breakdown.candleTmaAlignment, weight: '10%', color: 'bg-blue-500' },
  ];


  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[9px] text-gray-500 uppercase font-bold">Multi-Layer Confidence</span>
        <span className={`text-xs font-black font-mono ${
          breakdown.weightedTotal >= 70 ? 'text-emerald-400' : breakdown.weightedTotal >= 50 ? 'text-amber-400' : 'text-red-400'
        }`}>
          {breakdown.weightedTotal}%
        </span>
      </div>
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="text-[8px] text-gray-500 w-20 truncate">{item.label}</span>
          <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div className={`h-full rounded-full ${item.color} transition-all`} style={{ width: `${item.value}%` }} />
          </div>
          <span className="text-[8px] text-gray-400 font-mono w-8 text-right">{item.value}%</span>
          <span className="text-[7px] text-gray-600 w-6">{item.weight}</span>
        </div>
      ))}
    </div>
  );
};

const EntryAlertCountdown: React.FC<{ entryAlert: EntryAlert; signal: string; onExpired?: () => void }> = ({ entryAlert, signal, onExpired }) => {
  const [remaining, setRemaining] = useState(entryAlert.alertInSeconds || 30);

  useEffect(() => {
    setRemaining(entryAlert.alertInSeconds || 30);
  }, [entryAlert.alertInSeconds]);

  useEffect(() => {
    if (remaining <= 0) {
      onExpired?.();
      return;
    }
    const timer = setInterval(() => {
      setRemaining(prev => {
        if (prev <= 1) {
          onExpired?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [remaining, onExpired]);

  const isUrgent = remaining <= 10;
  const isWarning = remaining <= 20 && remaining > 10;

  return (
    <div className={`px-3 py-2 rounded-xl border flex items-center gap-3 ${
      remaining <= 0
        ? signal === 'BUY' ? 'bg-emerald-500/15 border-emerald-500/30' : 'bg-red-500/15 border-red-500/30'
        : isUrgent ? 'bg-red-500/10 border-red-500/20 animate-pulse' 
        : isWarning ? 'bg-amber-500/10 border-amber-500/20' 
        : 'bg-white/[0.02] border-white/5'
    }`}>
      <Timer className={`w-4 h-4 flex-shrink-0 ${
        remaining <= 0 ? (signal === 'BUY' ? 'text-emerald-400' : 'text-red-400') :
        isUrgent ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-gray-400'
      }`} />
      <div className="flex-1 min-w-0">
        <div className="text-[10px] text-gray-400 truncate">
          {remaining <= 0 ? 'EXECUTE NOW' : entryAlert.prepareMessage || `Prepare for ${signal}`}
        </div>
      </div>
      <div className={`text-sm font-black font-mono ${
        remaining <= 0 ? (signal === 'BUY' ? 'text-emerald-400' : 'text-red-400') :
        isUrgent ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-white'
      }`}>
        {remaining <= 0 ? 'NOW' : `${remaining}s`}
      </div>
    </div>
  );
};

const PairRankingBadge: React.FC<{ ranking: PairRanking }> = ({ ranking }) => {
  const tradabilityColors: Record<string, string> = {
    high: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    medium: 'bg-amber-500/15 text-amber-400 border-amber-500/25',
    low: 'bg-red-500/15 text-red-400 border-red-500/25',
    no_trade: 'bg-gray-500/15 text-gray-500 border-gray-500/25',
  };
  const manipColors: Record<string, string> = {
    low: 'text-emerald-400',
    medium: 'text-amber-400',
    high: 'text-red-400',
  };

  return (
    <div className="flex items-center gap-2">
      <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase border ${tradabilityColors[ranking.tradability] || tradabilityColors.no_trade}`}>
        {ranking.tradability === 'no_trade' ? 'NO TRADE' : ranking.tradability}
      </span>
      <span className={`text-[7px] font-bold ${manipColors[ranking.manipulationRisk] || 'text-gray-500'}`}>
        {ranking.manipulationRisk === 'high' ? 'HIGH MANIP' : ranking.manipulationRisk === 'medium' ? 'MED MANIP' : 'LOW MANIP'}
      </span>
    </div>
  );
};

// ─── Main Component ──────────────────────────────────────────────────────────

const ActivePairsScanner: React.FC = () => {
  const [pairs, setPairs] = useState<PairWithScan[]>([]);
  const [loading, setLoading] = useState(true);
  const [isScanningAll, setIsScanningAll] = useState(false);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(false);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState(10);
  const [autoRefreshCountdown, setAutoRefreshCountdown] = useState(0);
  const [expandedPair, setExpandedPair] = useState<string | null>(null);
  const [scanAllProgress, setScanAllProgress] = useState({ current: 0, total: 0 });
  const [totalScansRun, setTotalScansRun] = useState(0);
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);

  const autoRefreshRef = useRef(false);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { autoRefreshRef.current = autoRefreshEnabled; }, [autoRefreshEnabled]);

  // Load pairs from database
  const loadPairs = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('global_pairs')
        .select('*')
        .eq('status', 'active')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      setPairs(prev => {
        const existingScanResults = new Map(prev.map(p => [p.id, { scanResult: p.scanResult, lastScanTime: p.lastScanTime }]));
        return (data || []).map(p => ({
          ...p,
          scanResult: existingScanResults.get(p.id)?.scanResult,
          lastScanTime: existingScanResults.get(p.id)?.lastScanTime,
        }));
      });
    } catch (err) {
      console.error('Failed to load pairs:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPairs(); }, [loadPairs]);

  // Scan a single pair
  const scanPair = useCallback(async (pairId: string, isRescan = false) => {
    setPairs(prev => prev.map(p => p.id === pairId ? { ...p, isScanning: true, scanError: undefined } : p));

    const pair = pairs.find(p => p.id === pairId);
    if (!pair) return;

    if (!pair.screenshot_base64) {
      setPairs(prev => prev.map(p => p.id === pairId ? {
        ...p, isScanning: false, scanError: 'No screenshot uploaded for this pair'
      } : p));
      return;
    }

    try {
      const { data, error: fnError } = await supabase.functions.invoke('scan-global-pairs', {
        body: {
          mode: 'scan_single',
          pairId: pair.id,
          pairName: pair.pair_name,
          screenshotBase64: pair.screenshot_base64,
          timeframe: pair.timeframe,
          isRescan,
        },
      });

      if (fnError) throw fnError;

      const result = data?.result as PairScanResult;
      const now = Date.now();

      setPairs(prev => prev.map(p => p.id === pairId ? {
        ...p,
        isScanning: false,
        scanResult: result,
        lastScanTime: now,
        scanError: result?.error || undefined,
      } : p));

      // Update database with scan result
      try {
        await supabase.from('global_pairs').update({
          last_signal: result?.signal || 'NONE',
          last_signal_confidence: result?.confidence || 0,
          last_signal_strength: result?.signalStrength || 'none',
          last_signal_direction: result?.direction || null,
          last_scan_at: new Date().toISOString(),
          last_scan_result: result || null,
          total_scans: (pair.total_scans || 0) + 1,
          updated_at: new Date().toISOString(),
        }).eq('id', pairId);
      } catch {}

      setTotalScansRun(prev => prev + 1);

      // Play alert for strong signals
      if (result?.signal !== 'NO_SIGNAL' && result?.confidence >= 70) {
        try {
          if (result.confidence >= 85) {
            playAlertSound('alarm_urgent', result.signal as 'BUY' | 'SELL', 0.8);
          } else {
            playAlertSound('radar_ping', result.signal as 'BUY' | 'SELL', 0.6);
          }
        } catch {}
      }

    } catch (err: any) {
      setPairs(prev => prev.map(p => p.id === pairId ? {
        ...p, isScanning: false, scanError: err.message || 'Scan failed',
      } : p));
    }
  }, [pairs]);

  // Scan all pairs sequentially
  const scanAllPairs = useCallback(async () => {
    const activePairs = pairs.filter(p => p.screenshot_base64);
    if (activePairs.length === 0) return;

    setIsScanningAll(true);
    setScanAllProgress({ current: 0, total: activePairs.length });

    for (let i = 0; i < activePairs.length; i++) {
      setScanAllProgress({ current: i + 1, total: activePairs.length });
      await scanPair(activePairs[i].id);
      if (i < activePairs.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }
    }

    setIsScanningAll(false);
    setScanAllProgress({ current: 0, total: 0 });
  }, [pairs, scanPair]);

  // Auto-refresh logic
  useEffect(() => {
    if (!autoRefreshEnabled) {
      if (countdownRef.current) clearInterval(countdownRef.current);
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
      setAutoRefreshCountdown(0);
      return;
    }

    setAutoRefreshCountdown(autoRefreshInterval);

    countdownRef.current = setInterval(() => {
      setAutoRefreshCountdown(prev => {
        if (prev <= 1) {
          if (autoRefreshRef.current && !isScanningAll) {
            scanAllPairs();
          }
          return autoRefreshInterval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
      if (scanTimeoutRef.current) clearTimeout(scanTimeoutRef.current);
    };
  }, [autoRefreshEnabled, autoRefreshInterval, scanAllPairs, isScanningAll]);

  // Compute ranked pairs
  const rankedPairs = [...pairs]
    .filter(p => p.scanResult && p.scanResult.signal !== 'NO_SIGNAL' && p.scanResult.confidence > 0)
    .sort((a, b) => (b.scanResult?.confidence || 0) - (a.scanResult?.confidence || 0));

  const bestTrade = rankedPairs[0];
  const secondBestTrade = rankedPairs[1];
  const thirdBestTrade = rankedPairs[2];

  // Top actionable pairs (tradability high/medium with confidence >= 50)
  const actionablePairs = rankedPairs.filter(p => {
    const ranking = p.scanResult?.pairRanking;
    return ranking && (ranking.tradability === 'high' || ranking.tradability === 'medium');
  });

  // No-trade pairs
  const noTradePairs = pairs.filter(p => {
    const result = p.scanResult;
    if (!result) return false;
    return result.signal === 'NO_SIGNAL' || result.pairRanking?.tradability === 'no_trade';
  });

  // Filter summary
  const filterSummary = pairs.reduce((acc, p) => {
    const f = p.scanResult?.otcFilters;
    if (!f) return acc;
    if (!f.fakeBreakout.passed) acc.fakeBreakouts++;
    if (!f.choppyMarket.passed) acc.choppyMarkets++;
    if (!f.momentumSpike.passed) acc.weakMomentum++;
    if (f.srConfluence.detected) acc.srConfluent++;
    return acc;
  }, { fakeBreakouts: 0, choppyMarkets: 0, weakMomentum: 0, srConfluent: 0 });

  const getStrengthColor = (strength: string) => {
    if (strength === 'strong') return 'text-emerald-400';
    if (strength === 'medium') return 'text-amber-400';
    return 'text-red-400';
  };

  const getStrengthBg = (strength: string) => {
    if (strength === 'strong') return 'bg-emerald-500';
    if (strength === 'medium') return 'bg-amber-500';
    return 'bg-red-500';
  };

  const getStrengthWidth = (strength: string) => {
    if (strength === 'strong') return 'w-full';
    if (strength === 'medium') return 'w-2/3';
    return 'w-1/3';
  };

  const scannedPairsCount = pairs.filter(p => p.scanResult).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center">
              <Globe className="w-5 h-5 text-cyan-400" />
            </div>
            OTC Signal Scanner
          </h1>
          <p className="text-xs text-gray-500 mt-1 ml-[52px]">
            AI-powered OTC analysis with manipulation filters &amp; multi-layer confidence scoring
          </p>
        </div>
        {totalScansRun > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-cyan-500/10 border border-cyan-500/20 rounded-xl">
            <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-[10px] text-cyan-400 font-bold">{totalScansRun} scans</span>
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={scanAllPairs}
            disabled={isScanningAll || pairs.length === 0}
            className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-cyan-500/25 transition-all disabled:opacity-40 text-sm"
          >
            {isScanningAll ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Scanning {scanAllProgress.current}/{scanAllProgress.total}...
              </>
            ) : (
              <>
                <Zap className="w-4 h-4" />
                Scan All Pairs
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAutoRefreshEnabled(!autoRefreshEnabled)}
              className={`flex items-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                autoRefreshEnabled
                  ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400'
                  : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white'
              }`}
            >
              {autoRefreshEnabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              Auto-Refresh
              {autoRefreshEnabled && (
                <span className="px-1.5 py-0.5 bg-emerald-500/30 rounded text-[9px] font-bold">
                  {autoRefreshCountdown}s
                </span>
              )}
            </button>

            {autoRefreshEnabled && (
              <select
                value={autoRefreshInterval}
                onChange={(e) => setAutoRefreshInterval(Number(e.target.value))}
                className="px-2 py-3 bg-white/5 border border-white/10 rounded-xl text-xs text-gray-400 focus:outline-none appearance-none cursor-pointer"
              >
                <option value={10}>10s</option>
                <option value={15}>15s</option>
                <option value={30}>30s</option>
                <option value={60}>60s</option>
              </select>
            )}
          </div>

          <button
            onClick={loadPairs}
            className="p-3 rounded-xl bg-white/5 border border-white/10 text-gray-400 hover:text-white hover:bg-white/10 transition-all"
            title="Refresh pair list"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          {isScanningAll && (
            <div className="flex-1 ml-2">
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full transition-all duration-500"
                  style={{ width: `${scanAllProgress.total > 0 ? (scanAllProgress.current / scanAllProgress.total) * 100 : 0}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* OTC Filter Summary (after scanning) */}
      {scannedPairsCount > 0 && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
          <button
            onClick={() => setShowFiltersPanel(!showFiltersPanel)}
            className="w-full flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold text-white">OTC Manipulation Filters</span>
              <span className="px-2 py-0.5 bg-amber-500/15 text-amber-400 text-[9px] font-bold rounded-full border border-amber-500/25">
                {scannedPairsCount} scanned
              </span>
            </div>
            {showFiltersPanel ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
          </button>
          {showFiltersPanel && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className={`p-3 rounded-xl border text-center ${
                filterSummary.fakeBreakouts > 0 ? 'bg-red-500/5 border-red-500/15' : 'bg-emerald-500/5 border-emerald-500/15'
              }`}>
                <Ban className={`w-4 h-4 mx-auto mb-1 ${filterSummary.fakeBreakouts > 0 ? 'text-red-400' : 'text-emerald-400'}`} />
                <div className="text-[9px] text-gray-500 uppercase mb-0.5">Fake Breakouts</div>
                <div className={`text-sm font-bold ${filterSummary.fakeBreakouts > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {filterSummary.fakeBreakouts} detected
                </div>
              </div>
              <div className={`p-3 rounded-xl border text-center ${
                filterSummary.choppyMarkets > 0 ? 'bg-red-500/5 border-red-500/15' : 'bg-emerald-500/5 border-emerald-500/15'
              }`}>
                <Waves className={`w-4 h-4 mx-auto mb-1 ${filterSummary.choppyMarkets > 0 ? 'text-red-400' : 'text-emerald-400'}`} />
                <div className="text-[9px] text-gray-500 uppercase mb-0.5">Choppy Markets</div>
                <div className={`text-sm font-bold ${filterSummary.choppyMarkets > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
                  {filterSummary.choppyMarkets} detected
                </div>
              </div>
              <div className={`p-3 rounded-xl border text-center ${
                filterSummary.weakMomentum > 0 ? 'bg-amber-500/5 border-amber-500/15' : 'bg-emerald-500/5 border-emerald-500/15'
              }`}>
                <Activity className={`w-4 h-4 mx-auto mb-1 ${filterSummary.weakMomentum > 0 ? 'text-amber-400' : 'text-emerald-400'}`} />
                <div className="text-[9px] text-gray-500 uppercase mb-0.5">Weak Momentum</div>
                <div className={`text-sm font-bold ${filterSummary.weakMomentum > 0 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {filterSummary.weakMomentum} pairs
                </div>
              </div>
              <div className={`p-3 rounded-xl border text-center ${
                filterSummary.srConfluent > 0 ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-gray-500/5 border-gray-500/15'
              }`}>
                <Layers className={`w-4 h-4 mx-auto mb-1 ${filterSummary.srConfluent > 0 ? 'text-emerald-400' : 'text-gray-500'}`} />
                <div className="text-[9px] text-gray-500 uppercase mb-0.5">S/R Confluent</div>
                <div className={`text-sm font-bold ${filterSummary.srConfluent > 0 ? 'text-emerald-400' : 'text-gray-500'}`}>
                  {filterSummary.srConfluent} pairs
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Best Trade Highlight */}
      {bestTrade && bestTrade.scanResult && (
        <div className={`rounded-2xl border overflow-hidden ${
          bestTrade.scanResult.signal === 'BUY'
            ? 'bg-gradient-to-r from-emerald-500/10 to-emerald-500/5 border-emerald-500/30'
            : 'bg-gradient-to-r from-red-500/10 to-red-500/5 border-red-500/30'
        }`}>
          <div className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Zap className="w-5 h-5 text-amber-400" />
              <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Best Trade Now</span>
              {bestTrade.scanResult.pairRanking && (
                <PairRankingBadge ranking={bestTrade.scanResult.pairRanking} />
              )}
            </div>
            <div className="flex items-center gap-4">
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                bestTrade.scanResult.signal === 'BUY' ? 'bg-emerald-500/20' : 'bg-red-500/20'
              }`}>
                {bestTrade.scanResult.signal === 'BUY' ? (
                  <ArrowUpCircle className="w-8 h-8 text-emerald-400" />
                ) : (
                  <ArrowDownCircle className="w-8 h-8 text-red-400" />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <span className="text-lg font-black text-white">{bestTrade.pair_name}</span>
                  <span className={`text-xl font-black ${
                    bestTrade.scanResult.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                  }`}>
                    {bestTrade.scanResult.signal}
                  </span>
                </div>
                <div className="text-xs text-gray-400 mt-0.5">{bestTrade.scanResult.adaptiveMessage}</div>
              </div>
              <div className="text-right">
                <div className={`text-3xl font-black font-mono ${
                  bestTrade.scanResult.confidence >= 70 ? 'text-emerald-400' : 'text-amber-400'
                }`}>
                  {bestTrade.scanResult.confidence}%
                </div>
                <div className="text-[9px] text-gray-500 uppercase">Confidence</div>
              </div>
            </div>

            {/* Signal Strength Meter */}
            <div className="mt-4 flex items-center gap-3">
              <span className="text-[10px] text-gray-500 uppercase font-bold">Strength:</span>
              <div className="flex-1 h-3 bg-white/5 rounded-full overflow-hidden">
                <div className={`h-full rounded-full transition-all ${getStrengthBg(bestTrade.scanResult.signalStrength)} ${getStrengthWidth(bestTrade.scanResult.signalStrength)}`} />
              </div>
              <span className={`text-xs font-bold capitalize ${getStrengthColor(bestTrade.scanResult.signalStrength)}`}>
                {bestTrade.scanResult.signalStrength}
              </span>
            </div>

            {/* OTC Filters for Best Trade */}
            {bestTrade.scanResult.otcFilters && (
              <div className="mt-3">
                <OTCFilterBadges filters={bestTrade.scanResult.otcFilters} />
              </div>
            )}

            {/* Entry Alert */}
            {bestTrade.scanResult.entryAlert?.prepareMessage && (
              <div className="mt-3">
                <EntryAlertCountdown
                  entryAlert={bestTrade.scanResult.entryAlert}
                  signal={bestTrade.scanResult.signal}
                />
              </div>
            )}

            {bestTrade.scanResult.overrideActivated && (
              <div className="mt-3 px-3 py-2 bg-orange-500/10 border border-orange-500/20 rounded-lg flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
                <span className="text-[10px] text-orange-400 font-bold">OVERRIDE ACTIVE — Signal based on current market, not screenshot</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Second & Third Best */}
      {(secondBestTrade || thirdBestTrade) && (
        <div className="space-y-2">
          {secondBestTrade && secondBestTrade.scanResult && (
            <div className="px-4 py-3 bg-amber-500/5 border border-amber-500/15 rounded-xl flex items-center gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <div className="flex-1">
                <span className="text-[10px] text-amber-400 font-bold uppercase">2nd Option: </span>
                <span className="text-xs text-white font-bold">{secondBestTrade.pair_name}</span>
                <span className={`ml-2 text-xs font-bold ${
                  secondBestTrade.scanResult.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {secondBestTrade.scanResult.signal}
                </span>
                <span className="ml-2 text-[10px] text-gray-500">{secondBestTrade.scanResult.confidence}% conf</span>
                {secondBestTrade.scanResult.pairRanking && (
                  <span className="ml-2"><PairRankingBadge ranking={secondBestTrade.scanResult.pairRanking} /></span>
                )}
              </div>
            </div>
          )}
          {thirdBestTrade && thirdBestTrade.scanResult && (
            <div className="px-4 py-2.5 bg-white/[0.02] border border-white/5 rounded-xl flex items-center gap-3">
              <Target className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />
              <div className="flex-1">
                <span className="text-[10px] text-gray-500 font-bold uppercase">3rd Option: </span>
                <span className="text-xs text-gray-300 font-bold">{thirdBestTrade.pair_name}</span>
                <span className={`ml-2 text-xs font-bold ${
                  thirdBestTrade.scanResult.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {thirdBestTrade.scanResult.signal}
                </span>
                <span className="ml-2 text-[10px] text-gray-500">{thirdBestTrade.scanResult.confidence}% conf</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 text-cyan-400 animate-spin" />
        </div>
      ) : pairs.length === 0 ? (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-12 text-center">
          <Globe className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <p className="text-sm text-gray-400 mb-1">No Active Pairs Available</p>
          <p className="text-[10px] text-gray-600">Admin has not configured any pairs yet. Please check back later.</p>
        </div>
      ) : (
        /* Pairs Grid */
        <div className="space-y-3">
          {pairs.map((pair) => {
            const result = pair.scanResult;
            const isBest = bestTrade?.id === pair.id;
            const isSecondBest = secondBestTrade?.id === pair.id;
            const isThirdBest = thirdBestTrade?.id === pair.id;
            const isExpanded = expandedPair === pair.id;
            const hasSignal = result && result.signal !== 'NO_SIGNAL';
            const noTrade = result && (result.signal === 'NO_SIGNAL' || result.pairRanking?.tradability === 'no_trade');
            const filtersAllPassed = result?.otcFilters && result.otcFilters.fakeBreakout.passed && result.otcFilters.choppyMarket.passed && result.otcFilters.momentumSpike.passed;

            return (
              <div key={pair.id} className={`bg-[#111827] border rounded-2xl overflow-hidden transition-all ${
                isBest ? 'border-amber-500/30 ring-1 ring-amber-500/10' :
                isSecondBest ? 'border-amber-500/15' :
                isThirdBest ? 'border-white/10' :
                hasSignal ? (result.signal === 'BUY' ? 'border-emerald-500/15' : 'border-red-500/15') :
                'border-white/5'
              }`}>
                {/* Main Row */}
                <div className="p-4 flex items-center gap-4">
                  {/* Screenshot */}
                  <div className="relative w-14 h-10 rounded-lg overflow-hidden bg-black/30 border border-white/10 flex-shrink-0">
                    {pair.screenshot_base64 ? (
                      <img src={pair.screenshot_base64} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Camera className="w-4 h-4 text-gray-600" />
                      </div>
                    )}
                    {pair.isScanning && (
                      <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                        <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />
                      </div>
                    )}
                  </div>

                  {/* Pair Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white">{pair.pair_name}</span>
                      {isBest && (
                        <span className="px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[7px] font-bold text-amber-400 uppercase animate-pulse">
                          BEST
                        </span>
                      )}
                      {isSecondBest && (
                        <span className="px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 rounded text-[7px] font-bold text-amber-400/70 uppercase">
                          2ND
                        </span>
                      )}
                      {isThirdBest && (
                        <span className="px-1.5 py-0.5 bg-white/5 border border-white/10 rounded text-[7px] font-bold text-gray-400 uppercase">
                          3RD
                        </span>
                      )}
                      {noTrade && !isBest && !isSecondBest && (
                        <span className="px-1.5 py-0.5 bg-gray-500/20 border border-gray-500/30 rounded text-[7px] font-bold text-gray-500 uppercase">
                          NO TRADE
                        </span>
                      )}
                      <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${
                        pair.tag === 'trend' ? 'bg-emerald-500/15 text-emerald-400/70' :
                        pair.tag === 'volatile' ? 'bg-orange-500/15 text-orange-400/70' :
                        'bg-blue-500/15 text-blue-400/70'
                      }`}>
                        {pair.tag}
                      </span>
                    </div>
                    {/* OTC Filter Badges inline */}
                    {result?.otcFilters && (
                      <div className="mt-1">
                        <OTCFilterBadges filters={result.otcFilters} />
                      </div>
                    )}
                    {!result?.otcFilters && result && (
                      <div className="text-[10px] text-gray-500 mt-0.5 truncate">
                        {result.summary || result.adaptiveMessage}
                      </div>
                    )}
                    {pair.scanError && (
                      <div className="text-[10px] text-red-400 mt-0.5">{pair.scanError}</div>
                    )}
                  </div>

                  {/* Signal Badge */}
                  {result && (
                    <div className="flex items-center gap-3">
                      {/* Strength Meter */}
                      <div className="hidden sm:flex flex-col items-center gap-1 w-16">
                        <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${getStrengthBg(result.signalStrength)} ${getStrengthWidth(result.signalStrength)}`} />
                        </div>
                        <span className={`text-[8px] font-bold capitalize ${getStrengthColor(result.signalStrength)}`}>
                          {result.signalStrength}
                        </span>
                      </div>

                      {/* Signal */}
                      <div className={`px-3 py-2 rounded-xl text-center min-w-[70px] ${
                        result.signal === 'BUY' ? 'bg-emerald-500/20 border border-emerald-500/30'
                          : result.signal === 'SELL' ? 'bg-red-500/20 border border-red-500/30'
                          : 'bg-gray-500/10 border border-gray-500/20'
                      }`}>
                        <div className={`text-sm font-black ${
                          result.signal === 'BUY' ? 'text-emerald-400' : result.signal === 'SELL' ? 'text-red-400' : 'text-gray-500'
                        }`}>
                          {result.signal === 'NO_SIGNAL' ? 'WAIT' : result.signal}
                        </div>
                        <div className={`text-[9px] font-bold font-mono ${
                          result.confidence >= 70 ? 'text-emerald-400' : result.confidence >= 50 ? 'text-amber-400' : 'text-gray-500'
                        }`}>
                          {result.confidence}%
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => scanPair(pair.id, true)}
                      disabled={pair.isScanning || isScanningAll}
                      className="flex items-center gap-1.5 px-3 py-2 bg-cyan-500/10 border border-cyan-500/20 rounded-lg text-[10px] font-bold text-cyan-400 hover:bg-cyan-500/20 transition-all disabled:opacity-40"
                    >
                      {pair.isScanning ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      <span className="hidden sm:inline">Re-Scan</span>
                    </button>
                    {result && (
                      <button
                        onClick={() => setExpandedPair(isExpanded ? null : pair.id)}
                        className="p-2 rounded-lg hover:bg-white/5 text-gray-500 hover:text-white transition-all"
                      >
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Override Indicator */}
                {result?.overrideActivated && (
                  <div className="px-4 pb-2">
                    <div className="flex items-center gap-2 px-3 py-1.5 bg-orange-500/10 border border-orange-500/20 rounded-lg">
                      <Radio className="w-3 h-3 text-orange-400 animate-pulse" />
                      <span className="text-[9px] text-orange-400 font-bold">OVERRIDE — Case {result.decisionCase}</span>
                    </div>
                  </div>
                )}

                {/* Entry Alert (inline) */}
                {result?.entryAlert?.prepareMessage && result.signal !== 'NO_SIGNAL' && !isExpanded && (
                  <div className="px-4 pb-3">
                    <EntryAlertCountdown entryAlert={result.entryAlert} signal={result.signal} />
                  </div>
                )}

                {/* Expanded Details */}
                {isExpanded && result && (
                  <div className="px-4 pb-4 border-t border-white/5 pt-4 space-y-4">
                    {/* Adaptive Message */}
                    <div className={`px-4 py-3 rounded-xl ${
                      result.overrideActivated ? 'bg-orange-500/5 border border-orange-500/15' : 'bg-white/[0.02] border border-white/5'
                    }`}>
                      <div className="text-[11px] text-gray-300 leading-relaxed">{result.adaptiveMessage}</div>
                    </div>

                    {/* Entry Alert (expanded) */}
                    {result.entryAlert?.prepareMessage && result.signal !== 'NO_SIGNAL' && (
                      <EntryAlertCountdown entryAlert={result.entryAlert} signal={result.signal} />
                    )}

                    {/* Multi-Layer Confidence Breakdown */}
                    {result.confidenceBreakdown && (
                      <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl">
                        <ConfidenceBreakdownBar breakdown={result.confidenceBreakdown} />
                      </div>
                    )}

                    {/* OTC Filters Detail */}
                    {result.otcFilters && (
                      <div className="p-4 bg-white/[0.02] border border-white/5 rounded-xl space-y-3">
                        <div className="flex items-center gap-2 mb-2">
                          <Filter className="w-3.5 h-3.5 text-amber-400" />
                          <span className="text-[10px] text-amber-400 font-bold uppercase">OTC Manipulation Filters</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {/* Fake Breakout */}
                          <div className={`p-3 rounded-lg border ${result.otcFilters.fakeBreakout.passed ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-red-500/5 border-red-500/15'}`}>
                            <div className="flex items-center gap-2 mb-1">
                              {result.otcFilters.fakeBreakout.passed ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <XCircle className="w-3 h-3 text-red-400" />}
                              <span className="text-[9px] font-bold uppercase text-gray-400">Fake Breakout</span>
                              <span className={`ml-auto text-[8px] font-bold ${result.otcFilters.fakeBreakout.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                                {result.otcFilters.fakeBreakout.passed ? 'PASSED' : 'FAILED'}
                              </span>
                            </div>
                            <div className="text-[9px] text-gray-500">{result.otcFilters.fakeBreakout.description}</div>
                            <div className="text-[8px] text-gray-600 mt-0.5">Consecutive candles: {result.otcFilters.fakeBreakout.consecutiveCandles}</div>
                          </div>
                          {/* Choppy Market */}
                          <div className={`p-3 rounded-lg border ${result.otcFilters.choppyMarket.passed ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-red-500/5 border-red-500/15'}`}>
                            <div className="flex items-center gap-2 mb-1">
                              {result.otcFilters.choppyMarket.passed ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <XCircle className="w-3 h-3 text-red-400" />}
                              <span className="text-[9px] font-bold uppercase text-gray-400">Choppy Market</span>
                              <span className={`ml-auto text-[8px] font-bold ${result.otcFilters.choppyMarket.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                                {result.otcFilters.choppyMarket.passed ? 'CLEAR' : 'CHOPPY'}
                              </span>
                            </div>
                            <div className="text-[9px] text-gray-500">{result.otcFilters.choppyMarket.description}</div>
                            <div className="flex items-center gap-1 mt-1">
                              <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${result.otcFilters.choppyMarket.choppinessPercent > 50 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{ width: `${result.otcFilters.choppyMarket.choppinessPercent}%` }} />
                              </div>
                              <span className="text-[7px] text-gray-500">{result.otcFilters.choppyMarket.choppinessPercent}%</span>
                            </div>
                          </div>
                          {/* Momentum Spike */}
                          <div className={`p-3 rounded-lg border ${result.otcFilters.momentumSpike.passed ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-red-500/5 border-red-500/15'}`}>
                            <div className="flex items-center gap-2 mb-1">
                              {result.otcFilters.momentumSpike.passed ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <XCircle className="w-3 h-3 text-red-400" />}
                              <span className="text-[9px] font-bold uppercase text-gray-400">Momentum Spike</span>
                              <span className={`ml-auto text-[8px] font-bold ${result.otcFilters.momentumSpike.passed ? 'text-emerald-400' : 'text-red-400'}`}>
                                {result.otcFilters.momentumSpike.passed ? 'ALIGNED' : 'WEAK'}
                              </span>
                            </div>
                            <div className="text-[9px] text-gray-500">{result.otcFilters.momentumSpike.description}</div>
                            <div className="flex items-center gap-1 mt-1">
                              <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                                <div className={`h-full rounded-full ${result.otcFilters.momentumSpike.alignmentPercent >= 50 ? 'bg-emerald-500' : 'bg-red-500'}`} style={{ width: `${result.otcFilters.momentumSpike.alignmentPercent}%` }} />
                              </div>
                              <span className="text-[7px] text-gray-500">{result.otcFilters.momentumSpike.alignmentPercent}%</span>
                            </div>
                          </div>
                          {/* S/R Confluence */}
                          <div className={`p-3 rounded-lg border ${result.otcFilters.srConfluence.detected ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-gray-500/5 border-gray-500/15'}`}>
                            <div className="flex items-center gap-2 mb-1">
                              {result.otcFilters.srConfluence.detected ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Minus className="w-3 h-3 text-gray-500" />}
                              <span className="text-[9px] font-bold uppercase text-gray-400">S/R Confluence</span>
                              <span className={`ml-auto text-[8px] font-bold capitalize ${
                                result.otcFilters.srConfluence.strength === 'strong' ? 'text-emerald-400' :
                                result.otcFilters.srConfluence.strength === 'moderate' ? 'text-amber-400' : 'text-gray-500'
                              }`}>
                                {result.otcFilters.srConfluence.strength}
                              </span>
                            </div>
                            <div className="text-[9px] text-gray-500">{result.otcFilters.srConfluence.description}</div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Indicators Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                        <div className="text-[8px] text-gray-500 uppercase mb-0.5">Trend</div>
                        <div className={`text-[10px] font-bold capitalize ${
                          result.trendDirection === 'uptrend' ? 'text-emerald-400' : result.trendDirection === 'downtrend' ? 'text-red-400' : 'text-gray-400'
                        }`}>
                          {result.trendDirection}
                        </div>
                      </div>
                      <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                        <div className="text-[8px] text-gray-500 uppercase mb-0.5">Momentum</div>
                        <div className={`text-[10px] font-bold capitalize ${
                          result.momentum === 'strong' ? 'text-emerald-400' : result.momentum === 'moderate' ? 'text-amber-400' : 'text-gray-400'
                        }`}>
                          {result.momentum}
                        </div>
                      </div>
                      <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                        <div className="text-[8px] text-gray-500 uppercase mb-0.5">Signal Status</div>
                        <div className={`text-[10px] font-bold capitalize ${
                          result.crossoverStatus === 'confirmed' ? 'text-emerald-400' : result.crossoverStatus === 'imminent' ? 'text-amber-400' : 'text-gray-400'
                        }`}>
                          {result.crossoverStatus}
                        </div>

                      </div>
                      <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                        <div className="text-[8px] text-gray-500 uppercase mb-0.5">Risk</div>
                        <div className={`text-[10px] font-bold capitalize ${
                          result.riskLevel === 'low' ? 'text-emerald-400' : result.riskLevel === 'medium' ? 'text-amber-400' : 'text-red-400'
                        }`}>
                          {result.riskLevel}
                        </div>
                      </div>
                    </div>
                    {/* AI Analysis Summary */}
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 bg-blue-500/5 border border-blue-500/10 rounded-xl text-center">
                        <div className="text-[8px] text-gray-500 uppercase mb-0.5">Signal Line</div>
                        <div className="text-[10px] font-bold text-blue-400 capitalize">{result.tma7Position?.replace(/_/g, ' ')}</div>
                      </div>
                      <div className="p-2.5 bg-cyan-500/5 border border-cyan-500/10 rounded-xl text-center">
                        <div className="text-[8px] text-gray-500 uppercase mb-0.5">Line Alignment</div>
                        <div className="text-[10px] font-bold text-cyan-400 capitalize">{result.ema9VsTma7?.replace(/_/g, ' ')}</div>
                      </div>
                      <div className="p-2.5 bg-amber-500/5 border border-amber-500/10 rounded-xl text-center">
                        <div className="text-[8px] text-gray-500 uppercase mb-0.5">Oscillator</div>
                        <div className="text-[10px] font-bold text-amber-400 capitalize">{result.demarkerZone}</div>
                      </div>
                    </div>


                    {/* Decision Case & Pair Ranking */}
                    <div className="flex items-center gap-3 px-3 py-2 bg-white/[0.02] border border-white/5 rounded-xl flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] text-gray-500 uppercase">Decision:</span>
                        <span className="text-sm font-black text-white font-mono">Case {result.decisionCase}</span>
                      </div>
                      <div className="w-px h-4 bg-white/10" />
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] text-gray-500 uppercase">Screenshot:</span>
                        <span className={`text-[10px] font-bold capitalize ${
                          result.screenshotBias === 'bullish' ? 'text-emerald-400' : result.screenshotBias === 'bearish' ? 'text-red-400' : 'text-gray-400'
                        }`}>
                          {result.screenshotBias}
                        </span>
                      </div>
                      <div className="w-px h-4 bg-white/10" />
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] text-gray-500 uppercase">Current:</span>
                        <span className={`text-[10px] font-bold capitalize ${
                          result.currentCondition === 'bullish' ? 'text-emerald-400' : result.currentCondition === 'bearish' ? 'text-red-400' : 'text-gray-400'
                        }`}>
                          {result.currentCondition}
                        </span>
                      </div>
                      {result.pairRanking && (
                        <>
                          <div className="w-px h-4 bg-white/10" />
                          <PairRankingBadge ranking={result.pairRanking} />
                        </>
                      )}
                    </div>

                    {/* Signal Persistence */}
                    {result.signalPersistence && (
                      <div className="flex items-center gap-3 px-3 py-2 bg-white/[0.02] border border-white/5 rounded-xl">
                        <div className={`w-2 h-2 rounded-full ${result.signalPersistence.isActive ? 'bg-emerald-400 animate-pulse' : 'bg-red-400'}`} />
                        <span className={`text-[10px] font-bold ${result.signalPersistence.isActive ? 'text-emerald-400' : 'text-red-400'}`}>
                          Signal {result.signalPersistence.isActive ? 'Active' : 'Expired'}
                        </span>
                        {result.signalPersistence.expiryCandles > 0 && (
                          <span className="text-[9px] text-gray-500">
                            Valid for {result.signalPersistence.expiryCandles} candle{result.signalPersistence.expiryCandles > 1 ? 's' : ''}
                          </span>
                        )}
                        {result.signalPersistence.cancelConditions.length > 0 && (
                          <div className="ml-auto flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 text-gray-500" />
                            <span className="text-[8px] text-gray-500">{result.signalPersistence.cancelConditions.length} cancel conditions</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Pair Recommendation */}
                    {result.pairRanking?.recommendation && (
                      <div className="px-3 py-2 bg-white/[0.01] border border-white/5 rounded-lg">
                        <div className="flex items-center gap-2">
                          <ArrowRight className="w-3 h-3 text-cyan-400" />
                          <span className="text-[10px] text-gray-400">{result.pairRanking.recommendation}</span>
                        </div>
                      </div>
                    )}

                    {/* Reasoning */}
                    {result.reasoning && result.reasoning.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[9px] text-gray-500 uppercase font-bold">Reasoning:</span>
                        {result.reasoning.map((r, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <CheckCircle2 className={`w-3 h-3 flex-shrink-0 mt-0.5 ${
                              result.signal === 'BUY' ? 'text-emerald-400' : result.signal === 'SELL' ? 'text-red-400' : 'text-gray-500'
                            }`} />
                            <span className="text-[10px] text-gray-400">{r}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Info Sidebar Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* OTC Signal Logic */}
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <Shield className="w-4 h-4 text-amber-400" />
            OTC Signal Rules
          </h3>
          <div className="space-y-2 text-[10px] text-gray-400">
            <p className="text-amber-400 font-bold">Signal ONLY triggers when ALL pass:</p>
            {[
              'Price confirmed above/below signal line for 2 consecutive candles',
              'Momentum alignment with proprietary indicators',
              'No choppy market detected',
              'Market structure aligns or breaks cleanly',
              'Oscillator confirms directional shift',
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2">
                <Target className="w-3 h-3 text-amber-400 flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
            <div className="mt-3 pt-2 border-t border-white/5">
              <p className="text-[9px] text-gray-500 font-bold uppercase mb-1">Confidence Scoring</p>
              <div className="space-y-0.5">
                <div><span className="text-emerald-400 font-bold">70%+</span> — Recommended execution</div>
                <div><span className="text-amber-400 font-bold">50-70%</span> — Optional / caution</div>
                <div><span className="text-red-400 font-bold">{"<50%"}</span> — Suppressed (NO_SIGNAL)</div>
              </div>
            </div>
            <div className="mt-2 pt-2 border-t border-white/5">
              <p className="text-[9px] text-gray-500 font-bold uppercase mb-1">Decision Cases</p>
              <div className="space-y-0.5">
                <div><span className="text-emerald-400 font-bold">A:</span> Bullish + Bullish = BUY</div>
                <div><span className="text-red-400 font-bold">B:</span> Bullish + Bearish = SELL (override)</div>
                <div><span className="text-emerald-400 font-bold">C:</span> Bearish + Bullish = BUY (override)</div>
                <div><span className="text-red-400 font-bold">D:</span> Bearish + Bearish = SELL</div>
                <div><span className="text-gray-500 font-bold">E:</span> Unclear / Filters Failed = WAIT</div>
              </div>
            </div>
          </div>
        </div>


        {/* How It Works */}
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <Eye className="w-4 h-4 text-cyan-400" />
            OTC Scan Flow
          </h3>
          <div className="space-y-2 text-[10px] text-gray-400">
            {[
              { step: '1', text: 'Screenshot analyzed — candle position, proprietary indicators, S/R zones', color: 'text-violet-400' },
              { step: '2', text: 'Dynamic re-scan — compare current vs screenshot structure', color: 'text-blue-400' },
              { step: '3', text: 'OTC filters applied — fake breakout, choppy, momentum, S/R', color: 'text-amber-400' },
              { step: '4', text: 'Multi-layer confidence scored (40/30/20/10 weights)', color: 'text-cyan-400' },
              { step: '5', text: 'Override logic — flip signal if market contradicts screenshot', color: 'text-orange-400' },
              { step: '6', text: 'Entry alert 30s before — countdown to execution candle', color: 'text-emerald-400' },
              { step: '7', text: 'Signal persistence tracked — auto-cancel if conditions break', color: 'text-pink-400' },
            ].map((item, i) => (

              <div key={i} className="flex items-start gap-2">
                <div className="w-4 h-4 rounded bg-white/5 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className={`text-[8px] font-bold ${item.color}`}>{item.step}</span>
                </div>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-2 border-t border-white/5">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-3 h-3 text-orange-400 flex-shrink-0 mt-0.5" />
              <span className="text-[10px] text-orange-400">
                Screenshot = context only. LIVE data = decision. AI NEVER depends on screenshot timing.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActivePairsScanner;

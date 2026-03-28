import React, { useState, useEffect } from 'react';
import { QuotexSignal } from '@/contexts/PlatformContext';
import {
  ArrowUpCircle, ArrowDownCircle, Clock, Zap, Shield, Timer,
  TrendingUp, TrendingDown, Activity, Brain, Target, Gauge,
  CheckCircle2, AlertTriangle, ChevronDown, ChevronUp, Flame,
  BarChart3, Crosshair, ShieldCheck, ShieldAlert, XCircle
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════
// MULTI-EXPIRY ANALYSIS TYPES
// ═══════════════════════════════════════════════════════════════
export interface ExpiryOption {
  expiry: '30 sec' | '1 min' | '3 min';
  label: string;
  shortLabel: string;
  riskLevel: 'High Risk' | 'Moderate' | 'Safer';
  recommended: boolean;
  winProbability: number;
  color: string;
  bgColor: string;
  borderColor: string;
  gradientFrom: string;
  gradientTo: string;
  icon: React.ElementType;
}

export interface MarketBehaviorAnalysis {
  candleMomentum: {
    bodyToWickRatio: number;
    breakoutStrength: number;
    label: 'Strong' | 'Moderate' | 'Weak';
  };
  volatility: {
    atr: number;
    currentRange: number;
    recentAvg: number;
    level: 'High' | 'Normal' | 'Low';
  };
  indicatorStrength: {
    ema9Slope: number;
    ema9Direction: 'Up' | 'Down' | 'Flat';
    tma7Curvature: number;
    demarkerLevel: number;
    demarkerZone: 'Overbought' | 'Oversold' | 'Neutral';
  };
  recommendedExpiry: '30 sec' | '1 min' | '3 min';
  recommendationReason: string;
}

// ═══════════════════════════════════════════════════════════════
// COMPUTE MARKET BEHAVIOR FROM SIGNAL DATA
// ═══════════════════════════════════════════════════════════════
export function computeMarketBehavior(signal: QuotexSignal): MarketBehaviorAnalysis {
  const bodySize = signal.candleAnalysis.bodySize;
  const totalWick = signal.candleAnalysis.upperWick + signal.candleAnalysis.lowerWick;
  const bodyToWickRatio = totalWick > 0 ? bodySize / totalWick : 10;
  const breakoutStrength = signal.crossover.strength;

  const candleMomentum = {
    bodyToWickRatio: parseFloat(bodyToWickRatio.toFixed(2)),
    breakoutStrength,
    label: (breakoutStrength >= 70 ? 'Strong' : breakoutStrength >= 40 ? 'Moderate' : 'Weak') as 'Strong' | 'Moderate' | 'Weak',
  };

  const atr = signal.indicators.atr14;
  const currentRange = signal.indicators.highPrice - signal.indicators.lowPrice;
  const recentAvg = atr;
  const volLevel = currentRange > recentAvg * 1.3 ? 'High' : currentRange < recentAvg * 0.7 ? 'Low' : 'Normal';

  const volatility = {
    atr: parseFloat(atr.toFixed(6)),
    currentRange: parseFloat(currentRange.toFixed(6)),
    recentAvg: parseFloat(recentAvg.toFixed(6)),
    level: volLevel as 'High' | 'Normal' | 'Low',
  };

  const ema9Slope = signal.earlyDetection?.slopeStrength ?? 0;
  const ema9Direction = ema9Slope > 3 ? 'Up' : ema9Slope < -3 ? 'Down' : 'Flat';
  const tma7Curvature = Math.abs(signal.indicators.tma7 - signal.indicators.prevTma7);
  const demarkerLevel = signal.indicators.demarker;
  const demarkerZone = demarkerLevel > 0.7 ? 'Overbought' : demarkerLevel < 0.3 ? 'Oversold' : 'Neutral';

  const indicatorStrength = {
    ema9Slope: parseFloat(ema9Slope.toFixed(2)),
    ema9Direction: ema9Direction as 'Up' | 'Down' | 'Flat',
    tma7Curvature: parseFloat(tma7Curvature.toFixed(6)),
    demarkerLevel: parseFloat(demarkerLevel.toFixed(3)),
    demarkerZone: demarkerZone as 'Overbought' | 'Oversold' | 'Neutral',
  };

  // Smart Recommendation Logic
  let recommendedExpiry: '30 sec' | '1 min' | '3 min' = '1 min';
  let recommendationReason = '';

  if (volLevel === 'High' && breakoutStrength >= 60 && candleMomentum.label === 'Strong') {
    recommendedExpiry = '30 sec';
    recommendationReason = 'Fast spike detected with high volatility — 30s turbo recommended for quick capture';
  } else if (volLevel === 'Low' || (breakoutStrength >= 50 && candleMomentum.label !== 'Weak')) {
    recommendedExpiry = '1 min';
    recommendationReason = 'Moderate movement with stable direction — 1M provides optimal risk/reward balance';
  } else if (candleMomentum.label === 'Strong' && ema9Direction !== 'Flat') {
    recommendedExpiry = '3 min';
    recommendationReason = 'Strong trend with sustained momentum — 3M allows full trend development';
  } else {
    recommendedExpiry = '1 min';
    recommendationReason = 'Standard market conditions — 1M is the balanced default choice';
  }

  return {
    candleMomentum,
    volatility,
    indicatorStrength,
    recommendedExpiry,
    recommendationReason,
  };
}

// ═══════════════════════════════════════════════════════════════
// COMPUTE WIN PROBABILITIES PER EXPIRY
// ═══════════════════════════════════════════════════════════════
export function computeExpiryWinProbabilities(
  signal: QuotexSignal,
  behavior: MarketBehaviorAnalysis,
  historyByExpiry?: { '30 sec': { wins: number; total: number }; '1 min': { wins: number; total: number }; '3 min': { wins: number; total: number } }
): Record<'30 sec' | '1 min' | '3 min', number> {
  const base = signal.confidence;

  // Compute probability adjustments based on market behavior
  let prob30s = base;
  let prob1m = base;
  let prob3m = base;

  // Volatility adjustments
  if (behavior.volatility.level === 'High') {
    prob30s += 5; // High vol favors quick trades
    prob1m += 2;
    prob3m -= 3; // More uncertainty over longer period
  } else if (behavior.volatility.level === 'Low') {
    prob30s -= 5; // Low vol = less movement in 30s
    prob1m += 1;
    prob3m += 3; // Trend more reliable over time
  }

  // Momentum adjustments
  if (behavior.candleMomentum.label === 'Strong') {
    prob30s += 4;
    prob1m += 3;
    prob3m += 5;
  } else if (behavior.candleMomentum.label === 'Weak') {
    prob30s -= 4;
    prob1m -= 2;
    prob3m -= 1;
  }

  // Indicator direction alignment
  const directionAligned = (signal.direction === 'BUY' && behavior.indicatorStrength.ema9Direction === 'Up') ||
    (signal.direction === 'SELL' && behavior.indicatorStrength.ema9Direction === 'Down');
  if (directionAligned) {
    prob30s += 2;
    prob1m += 3;
    prob3m += 4;
  }

  // Blend with historical data if available
  if (historyByExpiry) {
    const blend = (computed: number, hist: { wins: number; total: number }) => {
      if (hist.total < 5) return computed;
      const histRate = Math.round((hist.wins / hist.total) * 100);
      return Math.round(computed * 0.6 + histRate * 0.4);
    };
    prob30s = blend(prob30s, historyByExpiry['30 sec']);
    prob1m = blend(prob1m, historyByExpiry['1 min']);
    prob3m = blend(prob3m, historyByExpiry['3 min']);
  }

  return {
    '30 sec': Math.min(98, Math.max(40, Math.round(prob30s))),
    '1 min': Math.min(98, Math.max(40, Math.round(prob1m))),
    '3 min': Math.min(98, Math.max(40, Math.round(prob3m))),
  };
}

// ═══════════════════════════════════════════════════════════════
// BUILD EXPIRY OPTIONS
// ═══════════════════════════════════════════════════════════════
function buildExpiryOptions(
  recommended: '30 sec' | '1 min' | '3 min',
  probabilities: Record<'30 sec' | '1 min' | '3 min', number>
): ExpiryOption[] {
  return [
    {
      expiry: '30 sec',
      label: '30 Seconds',
      shortLabel: '30s',
      riskLevel: 'High Risk',
      recommended: recommended === '30 sec',
      winProbability: probabilities['30 sec'],
      color: 'text-orange-400',
      bgColor: 'bg-orange-500/10',
      borderColor: 'border-orange-500/20',
      gradientFrom: 'from-orange-500',
      gradientTo: 'to-amber-400',
      icon: Zap,
    },
    {
      expiry: '1 min',
      label: '1 Minute',
      shortLabel: '1M',
      riskLevel: 'Moderate',
      recommended: recommended === '1 min',
      winProbability: probabilities['1 min'],
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10',
      borderColor: 'border-cyan-500/20',
      gradientFrom: 'from-cyan-500',
      gradientTo: 'to-blue-400',
      icon: Timer,
    },
    {
      expiry: '3 min',
      label: '3 Minutes',
      shortLabel: '3M',
      riskLevel: 'Safer',
      recommended: recommended === '3 min',
      winProbability: probabilities['3 min'],
      color: 'text-purple-400',
      bgColor: 'bg-purple-500/10',
      borderColor: 'border-purple-500/20',
      gradientFrom: 'from-purple-500',
      gradientTo: 'to-indigo-400',
      icon: Shield,
    },
  ];
}

// ═══════════════════════════════════════════════════════════════
// ADAPTIVE SIGNAL CARD COMPONENT
// ═══════════════════════════════════════════════════════════════
interface AdaptiveSignalCardProps {
  signal: QuotexSignal;
  onSelectExpiry?: (expiry: '30 sec' | '1 min' | '3 min') => void;
  onMarkResult?: (id: string, result: 'WIN' | 'LOSS') => void;
  historyByExpiry?: { '30 sec': { wins: number; total: number }; '1 min': { wins: number; total: number }; '3 min': { wins: number; total: number } };
  isLatest?: boolean;
}

const AdaptiveSignalCard: React.FC<AdaptiveSignalCardProps> = ({
  signal,
  onSelectExpiry,
  onMarkResult,
  historyByExpiry,
  isLatest = false,
}) => {
  const [selectedExpiry, setSelectedExpiry] = useState<'30 sec' | '1 min' | '3 min' | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [showBehavior, setShowBehavior] = useState(false);
  const [entryTimeStr, setEntryTimeStr] = useState('');

  // Compute market behavior analysis
  const behavior = computeMarketBehavior(signal);
  const probabilities = computeExpiryWinProbabilities(signal, behavior, historyByExpiry);
  const expiryOptions = buildExpiryOptions(behavior.recommendedExpiry, probabilities);

  // Fixed entry time
  useEffect(() => {
    const ts = new Date(signal.timestamp);
    setEntryTimeStr(ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  }, [signal.timestamp]);

  const handleExpirySelect = (expiry: '30 sec' | '1 min' | '3 min') => {
    setSelectedExpiry(expiry);
    onSelectExpiry?.(expiry);
  };

  const isBuy = signal.direction === 'BUY';

  return (
    <div className={`rounded-2xl border transition-all overflow-hidden ${
      isBuy
        ? 'bg-gradient-to-br from-emerald-500/[0.06] to-emerald-500/[0.02] border-emerald-500/20'
        : 'bg-gradient-to-br from-red-500/[0.06] to-red-500/[0.02] border-red-500/20'
    } ${isLatest ? 'ring-1 ring-amber-500/30 shadow-lg shadow-amber-500/5' : ''}`}>

      {/* ═══ SIGNAL HEADER ═══ */}
      <div className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              isBuy ? 'bg-emerald-500/20 border border-emerald-500/30' : 'bg-red-500/20 border border-red-500/30'
            }`}>
              {isBuy ? (
                <ArrowUpCircle className="w-6 h-6 text-emerald-400" />
              ) : (
                <ArrowDownCircle className="w-6 h-6 text-red-400" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-black text-white tracking-tight">{signal.pair}</span>
                <span className={`text-sm font-black ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>
                  {signal.direction}
                </span>
                {isLatest && (
                  <span className="px-2 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded-full text-[8px] text-amber-400 font-bold uppercase animate-pulse">
                    LATEST
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-[10px] text-gray-500">Confidence</span>
                <span className={`text-sm font-black font-mono ${
                  signal.confidence >= 80 ? 'text-emerald-400' : signal.confidence >= 65 ? 'text-amber-400' : 'text-gray-300'
                }`}>{signal.confidence}%</span>
                <span className="text-[10px] text-gray-600">|</span>
                <span className="text-[10px] text-gray-500">ROI</span>
                <span className="text-[10px] font-bold text-purple-400">{signal.roi}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ UNIFIED ENTRY TIME ═══ */}
        <div className="flex items-center gap-3 px-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl mb-4">
          <Clock className="w-5 h-5 text-amber-400" />
          <div>
            <div className="text-[10px] text-gray-500 uppercase tracking-wider">Entry Time (Fixed)</div>
            <div className="text-xl font-black text-white font-mono tracking-wider">{entryTimeStr}</div>
          </div>
          <div className="ml-auto text-right">
            <div className="text-[10px] text-gray-500 uppercase">Same for all expiries</div>
            <div className="text-[10px] text-amber-400 font-bold">Single Entry Point</div>
          </div>
        </div>

        {/* ═══ MULTI-EXPIRY SELECTION ═══ */}
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Target className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Select Expiry</span>
            <span className="text-[10px] text-gray-500">— Same entry, different durations</span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {expiryOptions.map((opt) => {
              const isSelected = selectedExpiry === opt.expiry;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.expiry}
                  onClick={() => handleExpirySelect(opt.expiry)}
                  className={`relative rounded-xl border-2 p-3 text-center transition-all duration-200 ${
                    isSelected
                      ? `${opt.borderColor} ${opt.bgColor} shadow-lg ring-1 ${opt.borderColor}`
                      : opt.recommended
                        ? `border-white/15 bg-white/[0.03] hover:${opt.bgColor} hover:${opt.borderColor}`
                        : 'border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04]'
                  }`}
                >
                  {opt.recommended && (
                    <div className="absolute -top-2.5 left-1/2 -translate-x-1/2">
                      <span className={`px-2 py-0.5 ${opt.bgColor} border ${opt.borderColor} rounded-full text-[8px] font-bold ${opt.color} uppercase whitespace-nowrap`}>
                        Recommended
                      </span>
                    </div>
                  )}

                  <Icon className={`w-5 h-5 mx-auto mb-1.5 ${isSelected || opt.recommended ? opt.color : 'text-gray-500'}`} />
                  <div className={`text-lg font-black ${isSelected ? opt.color : 'text-white'}`}>{opt.shortLabel}</div>
                  <div className={`text-[10px] font-bold mt-0.5 ${
                    opt.riskLevel === 'High Risk' ? 'text-orange-400/70' :
                    opt.riskLevel === 'Moderate' ? 'text-cyan-400/70' : 'text-purple-400/70'
                  }`}>
                    {opt.riskLevel}
                  </div>

                  {/* Win Probability */}
                  <div className="mt-2 pt-2 border-t border-white/5">
                    <div className={`text-lg font-black font-mono ${
                      opt.winProbability >= 75 ? 'text-emerald-400' :
                      opt.winProbability >= 60 ? 'text-amber-400' : 'text-gray-400'
                    }`}>
                      {opt.winProbability}%
                    </div>
                    <div className="text-[9px] text-gray-600">Win Prob.</div>
                  </div>

                  {isSelected && (
                    <div className={`mt-2 px-2 py-1 ${opt.bgColor} border ${opt.borderColor} rounded-lg`}>
                      <div className={`text-[8px] ${opt.color} font-bold uppercase tracking-wider`}>Selected</div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* ═══ SMART RECOMMENDATION ═══ */}
        <div className="px-4 py-3 bg-gradient-to-r from-amber-500/[0.06] to-yellow-500/[0.03] border border-amber-500/15 rounded-xl mb-4">
          <div className="flex items-center gap-2 mb-1">
            <Brain className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-amber-400">AI Recommendation</span>
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold ${
              behavior.recommendedExpiry === '30 sec' ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
              behavior.recommendedExpiry === '1 min' ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30' :
              'bg-purple-500/20 text-purple-400 border border-purple-500/30'
            }`}>
              {behavior.recommendedExpiry === '30 sec' ? '30s' : behavior.recommendedExpiry === '1 min' ? '1M' : '3M'}
            </span>
          </div>
          <p className="text-[11px] text-gray-400 leading-relaxed">{behavior.recommendationReason}</p>
        </div>

        {/* ═══ HISTORICAL WIN PROBABILITY PER EXPIRY ═══ */}
        {historyByExpiry && (historyByExpiry['30 sec'].total > 0 || historyByExpiry['1 min'].total > 0 || historyByExpiry['3 min'].total > 0) && (
          <div className="px-4 py-3 bg-[#0a0e17] border border-white/5 rounded-xl mb-4">
            <div className="flex items-center gap-2 mb-2">
              <BarChart3 className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-bold text-white">Historical Win Rate by Expiry</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {(['30 sec', '1 min', '3 min'] as const).map(exp => {
                const data = historyByExpiry[exp];
                const rate = data.total > 0 ? Math.round((data.wins / data.total) * 100) : 0;
                const isRec = behavior.recommendedExpiry === exp;
                return (
                  <div key={exp} className={`text-center p-2 rounded-lg border ${isRec ? 'border-amber-500/20 bg-amber-500/5' : 'border-white/5 bg-white/[0.02]'}`}>
                    <div className="text-[10px] text-gray-500 mb-1">{exp === '30 sec' ? '30s' : exp === '1 min' ? '1M' : '3M'}</div>
                    <div className={`text-lg font-black font-mono ${rate >= 70 ? 'text-emerald-400' : rate >= 50 ? 'text-amber-400' : 'text-gray-400'}`}>
                      {data.total > 0 ? `${rate}%` : '--'}
                    </div>
                    <div className="text-[9px] text-gray-600">{data.total > 0 ? `${data.wins}W / ${data.total - data.wins}L` : 'No data'}</div>
                    {isRec && <div className="text-[8px] text-amber-400 font-bold mt-1">Best</div>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ═══ INDICATOR GRID ═══ */}
        <div className="grid grid-cols-4 gap-2 mb-4">
          <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
            <div className="text-[8px] text-gray-500 uppercase">TMA(7)</div>
            <div className="text-xs font-bold text-amber-400 font-mono">{signal.indicators.tma7}</div>
          </div>
          <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
            <div className="text-[8px] text-gray-500 uppercase">EMA(9)</div>
            <div className="text-xs font-bold text-cyan-400 font-mono">{signal.indicators.ema9}</div>
          </div>
          <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
            <div className="text-[8px] text-gray-500 uppercase">RSI(14)</div>
            <div className={`text-xs font-bold font-mono ${
              signal.indicators.rsi14 < 30 ? 'text-emerald-400' :
              signal.indicators.rsi14 > 70 ? 'text-red-400' : 'text-gray-300'
            }`}>{signal.indicators.rsi14}</div>
          </div>
          <div className="bg-[#0a0e17] rounded-lg p-2 text-center">
            <div className="text-[8px] text-gray-500 uppercase">DeMarker</div>
            <div className={`text-xs font-bold font-mono ${
              signal.indicators.demarker > 0.7 ? 'text-red-400' :
              signal.indicators.demarker < 0.3 ? 'text-emerald-400' : 'text-gray-300'
            }`}>{signal.indicators.demarker}</div>
          </div>
        </div>

        {/* ═══ CONDITIONS MET ═══ */}
        <div className="flex flex-wrap gap-2 mb-4">
          {[
            { met: signal.conditions.emaCrossedTma, label: 'TMA7 x EMA9', icon: Crosshair },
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

        {/* ═══ MARKET BEHAVIOR TOGGLE ═══ */}
        <button
          onClick={() => setShowBehavior(!showBehavior)}
          className="w-full flex items-center justify-center gap-1.5 py-2 text-[10px] text-gray-500 hover:text-gray-300 transition-colors border-t border-white/5"
        >
          <Activity className="w-3 h-3" />
          {showBehavior ? 'Hide Market Analysis' : 'Show Market Behavior Analysis'}
          {showBehavior ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>

        {showBehavior && (
          <div className="mt-3 space-y-3">
            {/* Candle Momentum */}
            <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
              <div className="text-[10px] font-bold text-amber-400 mb-2 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5" /> Candle Momentum
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">Body/Wick</div>
                  <div className="text-xs font-bold text-white font-mono">{behavior.candleMomentum.bodyToWickRatio}x</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">Breakout</div>
                  <div className="text-xs font-bold text-white font-mono">{behavior.candleMomentum.breakoutStrength}%</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">Strength</div>
                  <div className={`text-xs font-bold ${
                    behavior.candleMomentum.label === 'Strong' ? 'text-emerald-400' :
                    behavior.candleMomentum.label === 'Moderate' ? 'text-amber-400' : 'text-red-400'
                  }`}>{behavior.candleMomentum.label}</div>
                </div>
              </div>
            </div>

            {/* Volatility */}
            <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
              <div className="text-[10px] font-bold text-blue-400 mb-2 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5" /> Volatility (ATR)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">ATR(14)</div>
                  <div className="text-xs font-bold text-white font-mono">{behavior.volatility.atr}</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">Current</div>
                  <div className="text-xs font-bold text-white font-mono">{behavior.volatility.currentRange}</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">Level</div>
                  <div className={`text-xs font-bold ${
                    behavior.volatility.level === 'High' ? 'text-red-400' :
                    behavior.volatility.level === 'Normal' ? 'text-emerald-400' : 'text-amber-400'
                  }`}>{behavior.volatility.level}</div>
                </div>
              </div>
            </div>

            {/* Indicator Strength */}
            <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
              <div className="text-[10px] font-bold text-purple-400 mb-2 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5" /> Indicator Strength
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">EMA9 Slope</div>
                  <div className={`text-xs font-bold font-mono ${
                    behavior.indicatorStrength.ema9Direction === 'Up' ? 'text-emerald-400' :
                    behavior.indicatorStrength.ema9Direction === 'Down' ? 'text-red-400' : 'text-gray-400'
                  }`}>{behavior.indicatorStrength.ema9Slope} ({behavior.indicatorStrength.ema9Direction})</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">TMA7 Curve</div>
                  <div className="text-xs font-bold text-white font-mono">{behavior.indicatorStrength.tma7Curvature}</div>
                </div>
                <div className="text-center">
                  <div className="text-[8px] text-gray-500 uppercase">DeMarker</div>
                  <div className={`text-xs font-bold ${
                    behavior.indicatorStrength.demarkerZone === 'Overbought' ? 'text-red-400' :
                    behavior.indicatorStrength.demarkerZone === 'Oversold' ? 'text-emerald-400' : 'text-gray-300'
                  }`}>{behavior.indicatorStrength.demarkerLevel} ({behavior.indicatorStrength.demarkerZone})</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ═══ FULL ANALYSIS TOGGLE ═══ */}
        <button
          onClick={() => setShowDetails(!showDetails)}
          className="w-full flex items-center justify-center gap-1.5 py-2 text-[10px] text-gray-500 hover:text-gray-300 transition-colors"
        >
          {showDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {showDetails ? 'Hide Full Analysis' : 'Show Full Analysis'}
        </button>

        {showDetails && (
          <div className="mt-2 space-y-3">
            {/* Crossover Analysis */}
            <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
              <div className="text-[10px] font-bold text-amber-400 mb-2 flex items-center gap-1.5">
                <Crosshair className="w-3.5 h-3.5" /> Crossover Analysis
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
            </div>

            {/* False Signal Check */}
            <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
              <div className="text-[10px] font-bold text-red-400 mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" /> False Signal Check
                <span className={`ml-auto px-2 py-0.5 rounded text-[9px] font-bold border ${
                  signal.falseSignalCheck.risk === 'low' ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' :
                  signal.falseSignalCheck.risk === 'medium' ? 'text-amber-400 bg-amber-500/10 border-amber-500/20' :
                  'text-red-400 bg-red-500/10 border-red-500/20'
                }`}>
                  {signal.falseSignalCheck.risk.toUpperCase()} RISK
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {Object.entries(signal.falseSignalCheck.checks).map(([key, passed], i) => (
                  <div key={i} className={`flex items-center gap-1 px-2 py-1 rounded text-[9px] ${passed ? 'text-emerald-400' : 'text-red-400'}`}>
                    {passed ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {key.replace(/([A-Z])/g, ' $1').replace('no ', '').trim()}
                  </div>
                ))}
              </div>
            </div>

            {/* OHLC */}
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
      </div>

      {/* ═══ FOOTER — Result Marking ═══ */}
      <div className="px-5 pb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-[10px] text-gray-500">ROI: <span className="text-amber-400 font-bold">{signal.roi}%</span></span>
          <span className="text-[10px] text-gray-500">Scan: <span className="text-gray-400 font-mono">{signal.scanDuration}ms</span></span>
          {signal.pairRank > 0 && (
            <span className="text-[10px] text-gray-500">Rank: <span className="text-white font-bold">#{signal.pairRank}/{signal.totalPairsScanned}</span></span>
          )}
        </div>
        {signal.result === 'PENDING' && onMarkResult ? (
          <div className="flex items-center gap-2">
            <button onClick={() => onMarkResult(signal.id, 'WIN')} className="px-3 py-1.5 bg-emerald-500/20 border border-emerald-500/30 rounded-lg text-[10px] font-bold text-emerald-400 hover:bg-emerald-500/30 transition-all">WIN</button>
            <button onClick={() => onMarkResult(signal.id, 'LOSS')} className="px-3 py-1.5 bg-red-500/20 border border-red-500/30 rounded-lg text-[10px] font-bold text-red-400 hover:bg-red-500/30 transition-all">LOSS</button>
          </div>
        ) : (
          <span className={`px-3 py-1.5 rounded-lg text-[10px] font-bold ${signal.result === 'WIN' ? 'bg-emerald-500/20 text-emerald-400' : signal.result === 'LOSS' ? 'bg-red-500/20 text-red-400' : 'bg-gray-500/20 text-gray-400'}`}>{signal.result}</span>
        )}
      </div>
    </div>
  );
};

export default AdaptiveSignalCard;

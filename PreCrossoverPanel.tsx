import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { useSignalAlert } from '@/contexts/SignalAlertContext';
import { playAlertSound } from '@/lib/audioEngine';
import StrategyModeSelector, { StrategyMode } from './StrategyModeSelector';
import {
  detectMarketType, getMarketProfile, getCandleClockState, getExecutionSync,
  getAdaptiveConfig, rankPairs, runSignalQualityControl,
  type MarketType, type CandleClockState, type ExecutionSync, type PairRanking,
  type AdaptiveStrategyConfig, MARKET_PROFILES,
} from '@/lib/marketDataEngine';
import { ELIGIBLE_ASSETS } from '@/data/constants';
import {
  Brain, Target, TrendingUp, TrendingDown, Clock, Zap,
  Activity, BarChart3, Shield, AlertTriangle, CheckCircle2,
  XCircle, Loader2, RefreshCw, Radio, Eye, ArrowUpCircle,
  ArrowDownCircle, Gauge, Waves, CandlestickChart, Crosshair,
  Timer, Bell, ChevronDown, ChevronUp, Sparkles, Layers,
  Wifi, WifiOff, Lock, Globe, Cpu, Database, Signal, Monitor
} from 'lucide-react';

interface StrategyCondition {
  label: string;
  met: boolean;
  detail: string;
}

interface PredictionSignal {
  id: string;
  pair: string;
  assetType: string;
  assetCategory: string;
  direction: 'BUY' | 'SELL';
  probabilityScore: number;
  strategyMode: StrategyMode;
  strategyName: string;
  strategyLabel: string;
  expiryCandles: number;
  expiryDescription: string;
  marketType: MarketType;
  adaptiveMode: string;
  momentum: { score: number; aiSlope: number; filterDivergence: string; signalHistogram: string; details: string[] };
  volume: { score: number; spikeDetected: boolean; spikeRatio: number; details: string[] };
  pattern: { score: number; type: string; name: string; nearKeyLevel: boolean; details: string[] };
  bos: { score: number; swingBreak: boolean; breakDirection: string; details: string[] };
  signalAlignment: { score: number; alignment: string; convergenceRate: number; details: string[] };
  strategyConditions: StrategyCondition[];
  aiFilterValue: number;
  aiScoreValue: number;

  predictedExecutionTime: string;
  notificationTime: string;
  timeoutTime: string;
  entryPrice: string;
  roi: number;
  dataSource: string;
  confluenceFactors: string[];
  qualityChecks: string[];
  pairRankScore: number;
  status: string;
  secondsToExecution: number;
}

interface PredictionState {
  predictions: PredictionSignal[];
  activePredictions: any[];
  isLoading: boolean;
  lastPollTime: number | null;
  scannedAssets: number;
  error: string | null;
}

const FACTOR_COLORS: Record<string, { bg: string; border: string; text: string; icon: any }> = {
  momentum: { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-400', icon: TrendingUp },
  volume: { bg: 'bg-purple-500/10', border: 'border-purple-500/20', text: 'text-purple-400', icon: BarChart3 },
  pattern: { bg: 'bg-amber-500/10', border: 'border-amber-500/20', text: 'text-amber-400', icon: CandlestickChart },
  bos: { bg: 'bg-cyan-500/10', border: 'border-cyan-500/20', text: 'text-cyan-400', icon: Crosshair },
  signalAlignment: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400', icon: Waves },
  tmaEma: { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400', icon: Waves },
};

const STRATEGY_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  'TMA7+EMA9': { bg: 'bg-cyan-500/10', border: 'border-cyan-500/20', text: 'text-cyan-400' },
  'EMA80_BREAKOUT': { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400' },
  'EMA80_REVERSAL': { bg: 'bg-amber-500/10', border: 'border-amber-500/20', text: 'text-amber-400' },
  'EMA20_SMA6_EMA9_CROSS': { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-400' },
  'AI_MODE_A': { bg: 'bg-cyan-500/10', border: 'border-cyan-500/20', text: 'text-cyan-400' },
  'AI_STRATEGY_1': { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400' },
  'AI_STRATEGY_2': { bg: 'bg-amber-500/10', border: 'border-amber-500/20', text: 'text-amber-400' },
  'AI_STRATEGY_3': { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-400' },
};


const ScoreBar: React.FC<{ score: number; label: string; weight: string; factorKey: string; details: string[] }> = ({ score, label, weight, factorKey, details }) => {
  const config = FACTOR_COLORS[factorKey] || FACTOR_COLORS.momentum;
  const Icon = config.icon;
  const [expanded, setExpanded] = useState(false);

  return (
    <div className={`rounded-xl border ${config.border} ${config.bg} overflow-hidden`}>
      <button onClick={() => setExpanded(!expanded)} className="w-full px-3 py-2.5 flex items-center gap-2.5">
        <div className={`w-7 h-7 rounded-lg ${config.bg} border ${config.border} flex items-center justify-center flex-shrink-0`}>
          <Icon className={`w-3.5 h-3.5 ${config.text}`} />
        </div>
        <div className="flex-1 text-left">
          <div className="flex items-center justify-between">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${config.text}`}>{label}</span>
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-gray-500">{weight}</span>
              <span className={`text-xs font-black font-mono ${score >= 70 ? 'text-emerald-400' : score >= 40 ? 'text-amber-400' : 'text-red-400'}`}>{score}</span>
            </div>
          </div>
          <div className="mt-1.5 h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-500 ${score >= 70 ? 'bg-emerald-400' : score >= 40 ? 'bg-amber-400' : 'bg-red-400'}`} style={{ width: `${Math.min(100, score)}%` }} />
          </div>
        </div>
        {details.length > 0 && (expanded ? <ChevronUp className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500 flex-shrink-0" />)}
      </button>
      {expanded && details.length > 0 && (
        <div className="px-3 pb-2.5 pt-0 space-y-1">
          {details.map((d, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <CheckCircle2 className={`w-3 h-3 ${config.text} flex-shrink-0 mt-0.5`} />
              <span className="text-[10px] text-gray-400">{d}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const PredictionCard: React.FC<{ prediction: PredictionSignal; onValidate: (id: string) => void; isValidating: boolean }> = ({ prediction, onValidate, isValidating }) => {
  const [secondsLeft, setSecondsLeft] = useState(prediction.secondsToExecution);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showConditions, setShowConditions] = useState(true);
  const isBuy = prediction.direction === 'BUY';
  const stratColor = STRATEGY_COLORS[prediction.strategyName] || STRATEGY_COLORS['TMA7+EMA9'];
  const isOTC = prediction.marketType === 'OTC';

  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      const execTime = new Date(prediction.predictedExecutionTime).getTime();
      setSecondsLeft(Math.max(0, Math.floor((execTime - now) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [prediction.predictedExecutionTime]);

  const isUrgent = secondsLeft <= 15;
  const isExpired = secondsLeft <= 0;

  return (
    <div className={`rounded-2xl border overflow-hidden transition-all ${
      isExpired ? 'border-gray-500/20 bg-gray-500/5 opacity-60' :
      isUrgent ? `${isBuy ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-red-500/40 bg-red-500/10'} animate-pulse` :
      `${isBuy ? 'border-emerald-500/20 bg-emerald-500/5' : 'border-red-500/20 bg-red-500/5'}`
    }`}>
      {/* Header */}
      <div className={`px-4 py-3 border-b ${isBuy ? 'border-emerald-500/20' : 'border-red-500/20'} flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${isBuy ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
            {isBuy ? <ArrowUpCircle className="w-6 h-6 text-emerald-400" /> : <ArrowDownCircle className="w-6 h-6 text-red-400" />}
          </div>
          <div>
            <div className="text-lg font-black text-white font-mono flex items-center gap-2">
              {prediction.pair}
              {/* Market Type Badge */}
              <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold uppercase ${
                isOTC ? 'bg-purple-500/20 border border-purple-500/30 text-purple-400' : 'bg-blue-500/20 border border-blue-500/30 text-blue-400'
              }`}>
                {isOTC ? 'OTC' : 'LIVE'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className={`text-xs font-bold ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>{prediction.direction}</span>
              <span className="text-[9px] text-gray-500 px-1.5 py-0.5 bg-white/5 rounded">{prediction.assetType?.toUpperCase()}</span>
              <span className="text-[9px] text-gray-500">{prediction.roi}% ROI</span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className={`text-3xl font-black font-mono ${
            prediction.probabilityScore >= 90 ? 'text-emerald-400' :
            prediction.probabilityScore >= 85 ? 'text-cyan-400' : 'text-amber-400'
          }`}>{prediction.probabilityScore}%</div>
          <div className="text-[8px] text-gray-500 uppercase tracking-wider">Probability</div>
        </div>
      </div>

      {/* Market Type + Adaptive Mode Banner */}
      <div className={`px-4 py-2 border-b border-white/5 flex items-center justify-between ${
        isOTC ? 'bg-purple-500/5' : 'bg-blue-500/5'
      }`}>
        <div className="flex items-center gap-2">
          {isOTC ? <Lock className="w-3.5 h-3.5 text-purple-400" /> : <Globe className="w-3.5 h-3.5 text-blue-400" />}
          <span className={`text-[9px] font-bold ${isOTC ? 'text-purple-400' : 'text-blue-400'}`}>
            {isOTC ? 'OTC Adaptive Mode — Stricter Filters' : 'NON-OTC Stable Mode — Standard Filters'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {isOTC && (
            <span className="text-[8px] text-purple-400/70">30s+45s confirm</span>
          )}
          {prediction.pairRankScore > 0 && (
            <span className="px-1.5 py-0.5 bg-white/5 rounded text-[8px] text-gray-400 font-mono">
              Rank: {prediction.pairRankScore}
            </span>
          )}
        </div>
      </div>

      {/* Strategy Badge */}
      <div className={`px-4 py-2.5 border-b border-white/5 flex items-center justify-between ${stratColor.bg}`}>
        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded-lg ${stratColor.bg} border ${stratColor.border} flex items-center justify-center`}>
            {prediction.strategyMode === '1min' ? <Zap className={`w-3.5 h-3.5 ${stratColor.text}`} /> : <Shield className={`w-3.5 h-3.5 ${stratColor.text}`} />}
          </div>
          <span className={`text-[10px] font-bold ${stratColor.text}`}>{prediction.strategyLabel}</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <Timer className={`w-3 h-3 ${stratColor.text}`} />
            <span className={`text-[10px] font-bold ${stratColor.text}`}>{prediction.expiryDescription}</span>
          </div>
          <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${stratColor.border} ${stratColor.text} ${stratColor.bg}`}>
            {prediction.strategyMode === '1min' ? '1 MIN' : '3 MIN'}
          </span>
        </div>
      </div>

      {/* Strategy Conditions */}
      {prediction.strategyConditions && prediction.strategyConditions.length > 0 && (
        <>
          <button
            onClick={() => setShowConditions(!showConditions)}
            className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors border-b border-white/5"
          >
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-gray-400" />
              <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Strategy Conditions</span>
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                prediction.strategyConditions.filter(c => c.met).length === prediction.strategyConditions.length
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'bg-amber-500/20 text-amber-400'
              }`}>
                {prediction.strategyConditions.filter(c => c.met).length}/{prediction.strategyConditions.length}
              </span>
            </div>
            {showConditions ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
          </button>
          {showConditions && (
            <div className="px-4 py-3 border-b border-white/5 space-y-2">
              {prediction.strategyConditions.map((cond, i) => (
                <div key={i} className={`flex items-start gap-2.5 px-3 py-2 rounded-lg ${cond.met ? 'bg-emerald-500/5' : 'bg-red-500/5'}`}>
                  {cond.met ? <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />}
                  <div className="flex-1">
                    <div className={`text-[11px] font-bold ${cond.met ? 'text-emerald-400' : 'text-red-400'}`}>{cond.label}</div>
                    <div className="text-[10px] text-gray-500 font-mono">{cond.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Countdown Timer */}
      <div className="px-4 py-3 border-b border-white/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Timer className={`w-4 h-4 ${isExpired ? 'text-gray-500' : isUrgent ? 'text-red-400 animate-pulse' : 'text-amber-400'}`} />
            <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">
              {isExpired ? 'Execution Window' : 'Time to Execution'}
            </span>
          </div>
          <div className={`text-lg font-black font-mono ${isExpired ? 'text-gray-500' : isUrgent ? 'text-red-400' : 'text-amber-400'}`}>
            {isExpired ? 'READY' : `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`}
          </div>
        </div>
        {!isExpired && (
          <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-1000 ${
              isUrgent ? 'bg-gradient-to-r from-red-500 to-orange-500' :
              secondsLeft <= 30 ? 'bg-gradient-to-r from-amber-500 to-yellow-500' :
              'bg-gradient-to-r from-blue-500 to-cyan-400'
            }`} style={{ width: `${Math.max(5, Math.min(100, (1 - secondsLeft / 90) * 100))}%` }} />
          </div>
        )}
      </div>

      {/* Entry Info + Indicators */}
      <div className="px-4 py-3 border-b border-white/5 grid grid-cols-4 gap-3">
        <div>
          <div className="text-[9px] text-gray-500 uppercase">Entry Price</div>
          <div className="text-sm font-bold text-white font-mono">{prediction.entryPrice}</div>
        </div>
        <div>
          <div className="text-[9px] text-gray-500 uppercase">AI Filter</div>
          <div className={`text-sm font-bold font-mono ${(prediction as any).demarkerValue > 60 || prediction.aiFilterValue > 60 ? 'text-emerald-400' : (prediction as any).demarkerValue < 40 || prediction.aiFilterValue < 40 ? 'text-red-400' : 'text-amber-400'}`}>
            {((prediction as any).demarkerValue ?? prediction.aiFilterValue)?.toFixed(1) || 'N/A'}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-gray-500 uppercase">AI Score</div>
          <div className={`text-sm font-bold font-mono ${(prediction as any).rsiValue > 60 || prediction.aiScoreValue > 60 ? 'text-emerald-400' : (prediction as any).rsiValue < 40 || prediction.aiScoreValue < 40 ? 'text-red-400' : 'text-amber-400'}`}>
            {((prediction as any).rsiValue ?? prediction.aiScoreValue)?.toFixed(1) || 'N/A'}
          </div>
        </div>
        <div>
          <div className="text-[9px] text-gray-500 uppercase">Data</div>
          <div className={`text-sm font-bold font-mono ${prediction.dataSource === 'live' ? 'text-emerald-400' : 'text-gray-400'}`}>
            {prediction.dataSource === 'live' ? 'LIVE' : 'SIM'}
          </div>
        </div>
      </div>


      {/* Quality Checks (from Market Data Engine) */}
      {prediction.qualityChecks && prediction.qualityChecks.length > 0 && (
        <div className="px-4 py-2.5 border-b border-white/5">
          <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1.5 flex items-center gap-1.5">
            <Shield className="w-3 h-3" /> Quality Control
          </div>
          <div className="flex flex-wrap gap-1.5">
            {prediction.qualityChecks.map((check, i) => (
              <span key={i} className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/20 rounded text-[9px] text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5" /> {check}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Candle Tracking Visualization (3-min mode) */}
      {prediction.expiryCandles === 3 && (
        <div className="px-4 py-3 border-b border-white/5">
          <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-2 flex items-center gap-1.5">
            <Activity className="w-3 h-3" /> 3-Candle Expiry Tracking
          </div>
          <div className="flex items-center gap-2">
            {[1, 2, 3].map(candle => (
              <div key={candle} className="flex-1 flex flex-col items-center gap-1">
                <div className={`w-full h-8 rounded-lg border flex items-center justify-center ${
                  candle === 1 ? 'bg-purple-500/10 border-purple-500/20' : 'bg-white/[0.02] border-white/5'
                }`}>
                  <span className={`text-[10px] font-bold ${candle === 1 ? 'text-purple-400' : 'text-gray-500'}`}>
                    Candle {candle}
                  </span>
                </div>
                <span className="text-[8px] text-gray-600">
                  {candle === 1 ? 'Entry' : candle === 3 ? 'Expiry' : '...'}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-2 text-[10px] text-gray-500 text-center">
            Enter at start of Candle 1 → Trade ends after Candle 3 closes
          </div>
        </div>
      )}

      {/* Confluence Factors */}
      {prediction.confluenceFactors.length > 0 && (
        <div className="px-4 py-3 border-b border-white/5">
          <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-2 flex items-center gap-1.5">
            <Layers className="w-3 h-3" /> Confluence Factors
          </div>
          <div className="flex flex-wrap gap-1.5">
            {prediction.confluenceFactors.map((f, i) => (
              <span key={i} className="px-2 py-1 bg-white/5 border border-white/10 rounded-lg text-[10px] text-gray-300">{f}</span>
            ))}
          </div>
        </div>
      )}

      {/* Scoring Breakdown Toggle */}
      <button onClick={() => setShowBreakdown(!showBreakdown)} className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors border-b border-white/5">
        <div className="flex items-center gap-2">
          <Gauge className="w-4 h-4 text-gray-400" />
          <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">5-Factor Scoring</span>
        </div>
        {showBreakdown ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
      </button>

      {showBreakdown && (
        <div className="px-4 py-3 space-y-2">
          <ScoreBar score={prediction.momentum.score} label="Momentum" weight="x0.3" factorKey="momentum" details={prediction.momentum.details} />
          <ScoreBar score={prediction.volume.score} label="Volume" weight="x0.2" factorKey="volume" details={prediction.volume.details} />
          <ScoreBar score={prediction.pattern.score} label="Pattern" weight="x0.2" factorKey="pattern" details={prediction.pattern.details} />
          <ScoreBar score={prediction.bos.score} label="Structure" weight="x0.2" factorKey="bos" details={prediction.bos.details} />
          <ScoreBar score={((prediction as any).tmaEma || prediction.signalAlignment)?.score || 0} label="Signal Alignment" weight="x0.1" factorKey="signalAlignment" details={((prediction as any).tmaEma || prediction.signalAlignment)?.details || []} />
          <div className="mt-3 p-3 bg-[#0a0e17] border border-white/5 rounded-xl">
            <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-2">Weighted Formula</div>
            <div className="text-[10px] text-gray-400 font-mono leading-relaxed">
              ({prediction.momentum.score} x 0.3) + ({prediction.volume.score} x 0.2) + ({prediction.pattern.score} x 0.2) + ({prediction.bos.score} x 0.2) + ({((prediction as any).tmaEma || prediction.signalAlignment)?.score || 0} x 0.1)

            </div>
            <div className="mt-1 text-xs font-bold text-white font-mono">
              = <span className={prediction.probabilityScore >= 85 ? 'text-emerald-400' : 'text-amber-400'}>{prediction.probabilityScore}%</span>
            </div>
          </div>
        </div>
      )}

      {/* Action Button */}
      <div className="px-4 py-3">
        {isExpired ? (
          <button onClick={() => onValidate(prediction.id)} disabled={isValidating}
            className={`w-full py-3 font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2 ${
              isBuy ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-500/20' : 'bg-red-500 hover:bg-red-400 text-white shadow-lg shadow-red-500/20'
            } disabled:opacity-50`}>
            {isValidating ? (<><Loader2 className="w-4 h-4 animate-spin" /> Validating...</>) : (<><Shield className="w-4 h-4" /> Validate & Confirm {prediction.direction}</>)}
          </button>
        ) : (
          <div className={`w-full py-3 rounded-xl text-sm font-bold text-center flex items-center justify-center gap-2 ${
            isBuy ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
          }`}>
            <Bell className="w-4 h-4" />
            Prepare for {prediction.direction} — {prediction.strategyLabel}
          </div>
        )}
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN PANEL
// ═══════════════════════════════════════════════════════════════
interface PreCrossoverPanelProps {
  strategyMode?: StrategyMode | null;
  onSelectMode?: (mode: StrategyMode) => void;
}

const PreCrossoverPanel: React.FC<PreCrossoverPanelProps> = ({ strategyMode: externalMode, onSelectMode: externalSetMode }) => {
  const { soundSettings, audioInitialized } = useSignalAlert();
  // Use external mode from parent if provided, otherwise manage internally
  const [internalMode, setInternalMode] = useState<StrategyMode | null>(null);
  const strategyMode = externalMode !== undefined ? externalMode : internalMode;
  const setStrategyMode = externalSetMode || setInternalMode;

  const [state, setState] = useState<PredictionState>({
    predictions: [], activePredictions: [], isLoading: false, lastPollTime: null, scannedAssets: 0, error: null,
  });
  const [isValidating, setIsValidating] = useState(false);
  const [autoPredict, setAutoPredict] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [showMarketEngine, setShowMarketEngine] = useState(false);
  const [candleClock, setCandleClock] = useState<CandleClockState>(getCandleClockState());
  const autoIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notifiedRef = useRef<Set<string>>(new Set());
  const clockRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Update candle clock
  useEffect(() => {
    clockRef.current = setInterval(() => {
      setCandleClock(getCandleClockState());
    }, 1000);
    return () => { if (clockRef.current) clearInterval(clockRef.current); };
  }, []);

  const fetchPredictions = useCallback(async () => {
    if (!strategyMode) return;
    setState(prev => ({ ...prev, isLoading: true, error: null }));
    try {
      const { data, error } = await supabase.functions.invoke('predict-signal', {
        body: { mode: 'predict', strategyMode },
      });
      if (error) throw error;
      const responseData = data?.data || data;
      if (responseData?.success) {
        const predictions = (responseData.predictions || []).map((p: any) => ({
          ...p,
          marketType: detectMarketType(p.pair),
          adaptiveMode: getMarketProfile(p.pair).mode,
          qualityChecks: p.qualityChecks || [],
          pairRankScore: p.pairRankScore || 0,
        })) as PredictionSignal[];
        setState(prev => ({
          ...prev, predictions, activePredictions: responseData.activePredictions || [],
          isLoading: false, lastPollTime: Date.now(), scannedAssets: responseData.scannedAssets || 0,
        }));
        if (predictions.length > 0 && audioInitialized && soundSettings.enabled) {
          for (const p of predictions) {
            if (!notifiedRef.current.has(p.id)) {
              notifiedRef.current.add(p.id);
              const tone = p.direction === 'BUY' ? soundSettings.buyTone : soundSettings.sellTone;
              playAlertSound(tone, p.direction, soundSettings.volume * 0.7);
            }
          }
        }
      }
    } catch (err: any) {
      setState(prev => ({ ...prev, isLoading: false, error: err?.message || 'Failed to fetch predictions' }));
    }
  }, [audioInitialized, soundSettings, strategyMode]);

  const validatePrediction = useCallback(async (predictionId: string) => {
    setIsValidating(true);
    try {
      const { data, error } = await supabase.functions.invoke('predict-signal', {
        body: { mode: 'validate', predictionId },
      });
      if (error) throw error;
      const responseData = data?.data || data;
      if (responseData?.success) {
        setState(prev => ({
          ...prev,
          predictions: prev.predictions.map(p => p.id === predictionId ? { ...p, status: responseData.validated ? 'CONFIRMED' : 'DISCARDED' } : p),
        }));
        if (audioInitialized && soundSettings.enabled && responseData.validated) {
          playAlertSound('classic_bell', 'BUY', soundSettings.volume);
        }
      }
    } catch (err: any) { console.warn('Validation error:', err); }
    finally { setIsValidating(false); }
  }, [audioInitialized, soundSettings]);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('predict-signal', { body: { mode: 'history', limit: 20 } });
      if (error) throw error;
      const responseData = data?.data || data;
      if (responseData?.success) setHistory(responseData.predictions || []);
    } catch (err) { console.warn('History fetch error:', err); }
    finally { setHistoryLoading(false); }
  }, []);

  useEffect(() => {
    if (autoPredict && strategyMode) {
      fetchPredictions();
      autoIntervalRef.current = setInterval(fetchPredictions, 30000);
    } else {
      if (autoIntervalRef.current) { clearInterval(autoIntervalRef.current); autoIntervalRef.current = null; }
    }
    return () => { if (autoIntervalRef.current) clearInterval(autoIntervalRef.current); };
  }, [autoPredict, fetchPredictions, strategyMode]);

  const activePredictions = state.predictions.filter(p => p.status === 'PENDING');
  const confirmedPredictions = state.predictions.filter(p => p.status === 'CONFIRMED');

  // Classify active predictions by market type
  const otcPredictions = activePredictions.filter(p => p.marketType === 'OTC');
  const nonOtcPredictions = activePredictions.filter(p => p.marketType === 'NON_OTC');

  return (
    <div className="space-y-4">
      {/* Strategy Mode Selector — only show if no external mode provided (fallback) */}
      {externalMode === undefined && (
        <div className="rounded-2xl border border-white/5 bg-[#111827] p-5">
          <StrategyModeSelector
            selectedMode={strategyMode}
            onSelectMode={setStrategyMode}
            disabled={state.isLoading}
          />
        </div>
      )}

      {/* No strategy selected message when controlled by parent */}
      {externalMode !== undefined && !strategyMode && (
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6 text-center">
          <Layers className="w-10 h-10 text-amber-400 mx-auto mb-3" />
          <div className="text-sm font-bold text-amber-400 mb-1">Select a Strategy Mode</div>
          <div className="text-[11px] text-gray-400 max-w-sm mx-auto">
            Use the <span className="text-white font-bold">Strategy Mode</span> selector above to choose between{' '}
            <span className="text-cyan-400 font-bold">1-Min (Proprietary AI Mode A)</span> or{' '}
            <span className="text-purple-400 font-bold">3-Min (Proprietary AI Mode B)</span> before scanning for signals.
          </div>
        </div>
      )}


      {/* Main Panel — only shown when strategy mode is selected */}
      {strategyMode && (

        <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-purple-500/5 to-blue-500/5 overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-purple-500/15 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500/20 to-blue-500/20 border border-purple-500/30 flex items-center justify-center">
                <Brain className="w-5 h-5 text-purple-400" />
              </div>
              <div>
                <div className="text-sm font-bold text-white flex items-center gap-2">
                  {strategyMode === '1min' ? 'AI Signal Scanner — Mode A' : 'AI Signal Scanner — Mode B'}
                  <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                    strategyMode === '1min' ? 'bg-cyan-500/20 border border-cyan-500/30 text-cyan-400' : 'bg-purple-500/20 border border-purple-500/30 text-purple-400'
                  }`}>{strategyMode === '1min' ? '1 MIN' : '3 MIN'}</span>
                  <span className="px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-500/30 rounded text-[8px] text-emerald-400 font-bold uppercase">AI v10</span>
                </div>
                <div className="text-[10px] text-gray-500">
                  Pocket Option Live Data | OTC + NON-OTC Adaptive Logic | Candle-Synced Execution
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">

              {state.isLoading && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-blue-500/10 rounded-lg">
                  <Loader2 className="w-3 h-3 text-blue-400 animate-spin" />
                  <span className="text-[9px] text-blue-400 font-bold">SCANNING</span>
                </div>
              )}
              {autoPredict && (
                <div className="flex items-center gap-1.5 px-2 py-1 bg-purple-500/20 border border-purple-500/30 rounded-full">
                  <div className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                  <span className="text-[9px] font-bold text-purple-400 uppercase">AUTO</span>
                </div>
              )}
              <div className="flex items-center gap-1.5 px-2 py-1 bg-white/5 rounded-lg">
                <Target className="w-3 h-3 text-gray-400" />
                <span className="text-[9px] text-gray-400 font-mono">{activePredictions.length}/2</span>
              </div>
            </div>
          </div>

          {/* Market Data Engine Status Bar */}
          <div className="px-4 py-2 border-b border-white/5 bg-[#0a0e17] flex items-center gap-3 flex-wrap text-[9px]">
            <div className="flex items-center gap-1.5">
              <Wifi className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400 font-bold">LIVE</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Database className="w-3 h-3 text-gray-500" />
              <span className="text-gray-500">Source: <span className="text-emerald-400">Pocket Option</span></span>
            </div>
            <div className="flex items-center gap-1.5">
              <Timer className="w-3 h-3 text-cyan-400" />
              <span className="text-cyan-400 font-mono font-bold">0:{String(candleClock.secondsRemaining).padStart(2, '0')}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-purple-400" />
              <span className="text-gray-500">OTC: <span className="text-purple-400 font-bold">{otcPredictions.length}</span></span>
            </div>
            <div className="flex items-center gap-1.5">
              <Globe className="w-3 h-3 text-blue-400" />
              <span className="text-gray-500">NON-OTC: <span className="text-blue-400 font-bold">{nonOtcPredictions.length}</span></span>
            </div>
            <button onClick={() => setShowMarketEngine(!showMarketEngine)}
              className="ml-auto flex items-center gap-1 px-2 py-1 bg-white/[0.03] border border-white/10 rounded text-[9px] text-gray-400 hover:text-white transition-all">
              <Cpu className="w-3 h-3" />
              {showMarketEngine ? 'Hide' : 'Engine'}
            </button>
          </div>

          {/* Market Engine Quick View */}
          {showMarketEngine && (
            <div className="px-4 py-3 border-b border-white/5 bg-[#0a0e17] space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-2.5 rounded-xl bg-emerald-500/5 border border-emerald-500/15">
                  <div className="text-[8px] text-gray-500 uppercase">Feed Status</div>
                  <div className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                    <Wifi className="w-3 h-3" /> Connected
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-cyan-500/5 border border-cyan-500/15">
                  <div className="text-[8px] text-gray-500 uppercase">Candle Sync</div>
                  <div className="text-xs font-bold text-cyan-400 font-mono">{Math.round(candleClock.progress)}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-purple-500/5 border border-purple-500/15">
                  <div className="text-[8px] text-gray-500 uppercase">OTC Mode</div>
                  <div className="text-xs font-bold text-purple-400">Adaptive</div>
                </div>
                <div className="p-2.5 rounded-xl bg-blue-500/5 border border-blue-500/15">
                  <div className="text-[8px] text-gray-500 uppercase">NON-OTC Mode</div>
                  <div className="text-xs font-bold text-blue-400">Stable</div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[9px] text-gray-500">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Quality control active — rejecting low-momentum, flat, and spike signals</span>
              </div>
              <div className="flex items-center gap-2 text-[9px] text-gray-500">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span>Execution synced at :00 of each candle — no late entries</span>
              </div>
            </div>
          )}

          {/* Controls */}
          <div className="px-4 py-3 border-b border-white/5 flex items-center gap-3 flex-wrap">
            <button onClick={fetchPredictions} disabled={state.isLoading}
              className={`flex items-center gap-2 px-4 py-2.5 font-bold rounded-xl text-xs hover:shadow-lg transition-all disabled:opacity-50 ${
                strategyMode === '1min'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:shadow-cyan-500/20'
                  : 'bg-gradient-to-r from-purple-500 to-blue-500 text-white hover:shadow-purple-500/20'
              }`}>
              {state.isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              Scan for {strategyMode === '1min' ? '1-Min' : '3-Min'} Signals
            </button>

            <button onClick={() => setAutoPredict(!autoPredict)}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-300 ${
                autoPredict ? 'bg-gradient-to-r from-purple-500 to-blue-500' : 'bg-white/10'
              }`}>
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition-transform duration-300 ${autoPredict ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
            <span className={`text-xs font-medium ${autoPredict ? 'text-purple-400' : 'text-gray-500'}`}>Auto (30s)</span>

            <button onClick={() => { setShowHistory(!showHistory); if (!showHistory) fetchHistory(); }}
              className="ml-auto flex items-center gap-1.5 px-3 py-2 bg-white/[0.03] border border-white/10 rounded-xl text-[10px] font-bold text-gray-400 hover:text-white transition-all">
              <Clock className="w-3 h-3" /> History
            </button>
          </div>

          {/* Info Bar */}
          <div className="px-4 py-2.5 border-b border-white/5 flex items-center gap-4 text-[10px] text-gray-500">
            <span className="flex items-center gap-1"><Eye className="w-3 h-3" /> Scanned: {state.scannedAssets}</span>
            <span className="flex items-center gap-1"><Shield className="w-3 h-3" /> Min: 80%</span>
            <span className="flex items-center gap-1"><Target className="w-3 h-3" /> Max: 2</span>
            <span className="flex items-center gap-1"><Timer className="w-3 h-3" /> Timeout: 60s</span>
            {state.lastPollTime && (
              <span className="ml-auto flex items-center gap-1">
                <Clock className="w-3 h-3" />
                Last: {new Date(state.lastPollTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
          </div>

          {/* Error */}
          {state.error && (
            <div className="px-4 py-2.5 bg-red-500/5 border-b border-red-500/15 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              <span className="text-xs text-red-400">{state.error}</span>
            </div>
          )}

          {/* Predictions Content */}
          <div className="p-4">
            {activePredictions.length === 0 && !state.isLoading && (
              <div className="text-center py-8">
                <Brain className="w-12 h-12 text-gray-600 mx-auto mb-3" />
                <div className="text-sm text-gray-400 font-medium">No Active Predictions</div>
                <div className="text-[11px] text-gray-600 mt-1 max-w-sm mx-auto">
                  {strategyMode === '1min'
                    ? 'Scanning for proprietary AI signal setups with 80%+ probability via Pocket Option live data...'
                    : 'Scanning for proprietary AI multi-strategy setups with 80%+ probability via Pocket Option live data...'
                  }

                </div>
                <div className="mt-2 text-[10px] text-gray-600">
                  OTC pairs use adaptive mode (stricter filters) | NON-OTC pairs use stable mode
                </div>
                <button onClick={fetchPredictions} disabled={state.isLoading}
                  className={`mt-4 px-6 py-2.5 border font-bold rounded-xl text-xs transition-all disabled:opacity-50 ${
                    strategyMode === '1min'
                      ? 'bg-cyan-500/20 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/30'
                      : 'bg-purple-500/20 border-purple-500/30 text-purple-400 hover:bg-purple-500/30'
                  }`}>
                  <Sparkles className="w-3.5 h-3.5 inline mr-1.5" />
                  Run {strategyMode === '1min' ? '1-Min' : '3-Min'} Scan
                </button>
              </div>
            )}

            {state.isLoading && activePredictions.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-8">
                <div className="relative">
                  <Loader2 className="w-10 h-10 text-purple-400 animate-spin" />
                  <Brain className="w-5 h-5 text-purple-400 absolute top-2.5 left-2.5" />
                </div>
                <div className="text-sm text-purple-400 font-medium">
                  {strategyMode === '1min' ? 'Analyzing proprietary AI signal patterns...' : 'Analyzing 3-minute AI strategy setups...'}

                </div>
                <div className="text-[10px] text-gray-500">
                  Pocket Option live data | OTC adaptive + NON-OTC stable logic
                </div>
              </div>
            )}

            <div className="space-y-4">
              {activePredictions.map(prediction => (
                <PredictionCard key={prediction.id} prediction={prediction} onValidate={validatePrediction} isValidating={isValidating} />
              ))}
            </div>

            {confirmedPredictions.length > 0 && (
              <div className="mt-4">
                <div className="text-[10px] text-emerald-400 uppercase tracking-wider font-bold mb-2 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3" /> Confirmed Predictions
                </div>
                {confirmedPredictions.map(p => (
                  <div key={p.id} className="flex items-center gap-3 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl mb-2">
                    {p.direction === 'BUY' ? <ArrowUpCircle className="w-5 h-5 text-emerald-400" /> : <ArrowDownCircle className="w-5 h-5 text-red-400" />}
                    <div className="flex-1">
                      <span className="text-sm font-bold text-white font-mono">{p.pair}</span>
                      <span className={`ml-2 text-xs font-bold ${p.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>{p.direction}</span>
                      <span className="ml-2 text-[9px] text-gray-500">{p.strategyLabel}</span>
                      <span className={`ml-2 px-1 py-0.5 rounded text-[7px] font-bold ${
                        p.marketType === 'OTC' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'
                      }`}>{p.marketType === 'OTC' ? 'OTC' : 'LIVE'}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-black text-emerald-400 font-mono">{p.probabilityScore}%</span>
                      <div className="text-[9px] text-gray-500">{p.expiryDescription}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* History */}
      {showHistory && (
        <div className="rounded-2xl border border-white/5 bg-[#111827] overflow-hidden">
          <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-sm font-bold text-white">Prediction History</span>
            </div>
            <button onClick={() => setShowHistory(false)} className="text-xs text-gray-500 hover:text-white">Close</button>
          </div>
          <div className="p-4">
            {historyLoading ? (
              <div className="flex items-center justify-center py-6"><Loader2 className="w-5 h-5 text-gray-400 animate-spin" /></div>
            ) : history.length === 0 ? (
              <div className="text-center py-6 text-sm text-gray-500">No prediction history yet</div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {history.map((h: any, i: number) => {
                  const cf = h.confluence_factors || {};
                  const mType = detectMarketType(h.pair || '');
                  return (
                    <div key={h.id || i} className="flex items-center gap-3 px-3 py-2.5 bg-white/[0.02] border border-white/5 rounded-xl">
                      <div className={`w-2 h-2 rounded-full ${
                        h.status === 'CONFIRMED' ? 'bg-emerald-400' : h.status === 'EXPIRED' ? 'bg-gray-400' : h.status === 'DISCARDED' ? 'bg-red-400' : 'bg-amber-400'
                      }`} />
                      <span className="text-xs font-mono font-bold text-white">{h.pair}</span>
                      <span className={`text-[10px] font-bold ${h.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>{h.direction}</span>
                      <span className={`px-1 py-0.5 rounded text-[7px] font-bold ${
                        mType === 'OTC' ? 'bg-purple-500/20 text-purple-400' : 'bg-blue-500/20 text-blue-400'
                      }`}>{mType === 'OTC' ? 'OTC' : 'LIVE'}</span>
                      <span className="text-[10px] text-gray-500 font-mono">{h.probability_score}%</span>
                      {cf.strategyName && (
                        <span className="text-[9px] text-gray-600 px-1.5 py-0.5 bg-white/5 rounded">{cf.strategyName}</span>
                      )}
                      <span className={`ml-auto px-2 py-0.5 rounded text-[9px] font-bold ${
                        h.status === 'CONFIRMED' ? 'bg-emerald-500/20 text-emerald-400' :
                        h.status === 'EXPIRED' ? 'bg-gray-500/20 text-gray-400' :
                        h.status === 'DISCARDED' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-400'
                      }`}>{h.status}</span>
                      <span className="text-[9px] text-gray-600">{new Date(h.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Scoring Formula Reference */}
      <div className="rounded-2xl border border-white/5 bg-[#111827] p-5">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Gauge className="w-4 h-4 text-purple-400" />
          Probability Scoring Formula
        </h3>
        <div className="p-3 bg-[#0a0e17] border border-white/5 rounded-xl font-mono text-[11px] text-gray-400 leading-relaxed">
          <span className="text-purple-400">Probability</span> = (<span className="text-blue-400">Momentum</span> x 0.3) + (<span className="text-purple-400">Volume</span> x 0.2) + (<span className="text-amber-400">Pattern</span> x 0.2) + (<span className="text-cyan-400">Structure</span> x 0.2) + (<span className="text-emerald-400">Alignment</span> x 0.1)
        </div>
        <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2">
          {[
            { label: 'Momentum', weight: '30%', desc: 'AI directional analysis', color: 'text-blue-400', bg: 'bg-blue-500/10' },
            { label: 'Volume', weight: '20%', desc: 'Spike detection', color: 'text-purple-400', bg: 'bg-purple-500/10' },
            { label: 'Pattern', weight: '20%', desc: 'AI pattern match', color: 'text-amber-400', bg: 'bg-amber-500/10' },
            { label: 'Structure', weight: '20%', desc: 'Market structure', color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
            { label: 'Alignment', weight: '10%', desc: 'Signal alignment', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },

          ].map((f, i) => (
            <div key={i} className={`p-2.5 rounded-xl ${f.bg} border border-white/5`}>
              <div className={`text-[10px] font-bold ${f.color}`}>{f.label}</div>
              <div className="text-lg font-black text-white font-mono">{f.weight}</div>
              <div className="text-[9px] text-gray-500">{f.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default PreCrossoverPanel;

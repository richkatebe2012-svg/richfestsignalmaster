import React, { useState, useRef, useCallback, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { OTC_PAIRS } from '@/data/constants';
import { playAlertSound, playExecutionBell } from '@/lib/audioEngine';
import AutoAnalyzePanel, { AutoAnalyzeToggle, ListeningIndicator, AutoSignalEntry } from '@/components/AutoAnalyzePanel';
import ArrowInterpretationEngine from '@/components/ArrowInterpretationEngine';

import {
  Camera, Upload, Clipboard, Image as ImageIcon, X, Loader2,
  ArrowUpCircle, ArrowDownCircle, Target, Shield, Activity,
  TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, XCircle,
  Eye, Zap, BarChart3, Clock, RefreshCw, ChevronDown, ChevronUp,
  Crosshair, Gauge, AlertCircle, FileImage, Trash2, Info, Timer, Play, Pause,
  Radio, Volume2
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface CandleTimelineEntry {
  label: string;
  open: string;
  close: string;
  prediction: string;
}

interface TimeSync {
  screenshotTime: string;
  screenshotTimeRaw?: string;
  currentCandleOpen: string;
  currentCandleClose: string;
  timeRemainingInCandle: number;
  candleTimeline: CandleTimelineEntry[];
  entryTime: string;
  crossoverExpectedAt: string;
  candlesUntilEntry: number;
  timeUntilEntrySeconds: number;
  timeConfidence: 'high' | 'medium' | 'low';
  timeDetectionMethod: string;
  screenshotAgeSeconds?: number;
  isStale?: boolean;
  staleWarning?: string | null;
  adjustedTimeUntilEntrySeconds?: number;
  timeAdjusted?: boolean;
  adjustedEntryTime?: string;
}

interface AdaptiveRescanIndicators {
  tma7Position: string;
  ema9VsTma7: string;
  demarkerZone: string;
  momentum: string;
}

interface AdaptiveRescan {
  screenshotBias: 'bullish' | 'bearish' | 'neutral';
  screenshotSetup: string;
  currentProjectedCondition: 'bullish' | 'bearish' | 'neutral';
  currentProjectedSetup: string;
  overrideActivated: boolean;
  overrideType: 'none' | 'bullish_to_bearish' | 'bearish_to_bullish' | 'confirmed_continuation';
  decisionCase: 'A' | 'B' | 'C' | 'D' | 'E';
  decisionExplanation: string;
  estimatedCandlesSinceScreenshot: number;
  estimatedTimeSinceScreenshot: string;
  marketShiftDetected: boolean;
  marketShiftDescription: string;
  adaptiveMessage: string;
  reconstructionSteps: string[];
  pastIndicators: AdaptiveRescanIndicators;
  currentProjectedIndicators: AdaptiveRescanIndicators;
  confidenceImpact: string;
  signalReliability: 'high' | 'medium' | 'low';
}

interface ForwardProjection {
  candle1: { direction: string; action: string };
  candle2: { direction: string; action: string };
  candle3: { direction: string; action: string };
  entryCandle: { direction: string; action: string };
}

interface AnalysisResult {
  signal: 'BUY' | 'SELL' | 'NO_SIGNAL';
  confidence: number;
  pair: string;
  entryTiming: string;
  reasoning: string[];
  timeSync?: TimeSync;
  forwardProjection?: ForwardProjection;
  adaptiveRescan?: AdaptiveRescan;
  indicators: {
    estimatedTma7: string;
    estimatedEma9: string;
    estimatedDemarker: string;
    tma7Position: string;
    ema9VsTma7: string;
    priceVsTma7: string;
  };
  crossoverAnalysis: {
    status: string;
    type: string;
    quality: string;
    description: string;
    expectedCandlesUntilCrossover?: number;
  };
  candleAnalysis: {
    currentCandle: string;
    bodyStrength: string;
    wickAnalysis: string;
    trendDirection: string;
    momentum: string;
  };
  riskAssessment: {
    level: string;
    factors: string[];
    recommendation: string;
  };
  signalPersistence: {
    valid: boolean;
    cancelConditions: string[];
    expiryCandles: number;
  };
  summary: string;
}


interface AnalysisMetadata {
  analyzedAt: string;
  model: string;
  timeframe: string;
  candleDurationSeconds?: number;
  pairHint: string | null;
  uploadDelaySeconds?: number;
  serverTime?: string;
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

const CountdownDisplay: React.FC<{ 
  targetSeconds: number; 
  signal: string;
  entryTime: string;
  onExpired: () => void;
}> = ({ targetSeconds, signal, entryTime, onExpired }) => {
  const [remaining, setRemaining] = useState(targetSeconds);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    setRemaining(targetSeconds);
    setIsActive(true);
  }, [targetSeconds]);

  useEffect(() => {
    if (!isActive || remaining <= 0) {
      if (remaining <= 0) onExpired();
      return;
    }
    const interval = setInterval(() => {
      setRemaining(prev => {
        if (prev <= 1) {
          setIsActive(false);
          onExpired();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, remaining, onExpired]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = targetSeconds > 0 ? ((targetSeconds - remaining) / targetSeconds) * 100 : 100;
  const isUrgent = remaining <= 15;
  const isWarning = remaining <= 30 && remaining > 15;

  const signalColor = signal === 'BUY' ? 'emerald' : signal === 'SELL' ? 'red' : 'gray';

  return (
    <div className={`relative rounded-2xl border overflow-hidden ${
      remaining <= 0 
        ? `bg-${signalColor}-500/20 border-${signalColor}-500/40` 
        : isUrgent 
          ? 'bg-red-500/10 border-red-500/30 animate-pulse' 
          : isWarning 
            ? 'bg-amber-500/10 border-amber-500/25' 
            : `bg-${signalColor}-500/5 border-${signalColor}-500/20`
    }`}>
      {/* Progress bar */}
      <div className="absolute top-0 left-0 h-1 bg-white/5 w-full">
        <div 
          className={`h-full transition-all duration-1000 ease-linear ${
            remaining <= 0 ? `bg-${signalColor}-400` : isUrgent ? 'bg-red-400' : isWarning ? 'bg-amber-400' : `bg-${signalColor}-400`
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              remaining <= 0 ? `bg-${signalColor}-500/30` : 'bg-amber-500/20'
            }`}>
              {remaining <= 0 ? (
                <Play className={`w-4 h-4 text-${signalColor}-400`} />
              ) : (
                <Timer className={`w-4 h-4 ${isUrgent ? 'text-red-400' : 'text-amber-400'}`} />
              )}
            </div>
            <div>
              <div className={`text-xs font-bold uppercase tracking-wider ${
                remaining <= 0 ? `text-${signalColor}-400` : isUrgent ? 'text-red-400' : 'text-amber-400'
              }`}>
                {remaining <= 0 ? `EXECUTE ${signal} NOW` : 'Entry Countdown'}
              </div>
              <div className="text-[10px] text-gray-500">
                {remaining <= 0 ? 'Signal is live — enter at candle open' : `Entry at ${entryTime}`}
              </div>
            </div>
          </div>
          {remaining > 0 && (
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${isUrgent ? 'bg-red-400 animate-ping' : isWarning ? 'bg-amber-400 animate-pulse' : 'bg-emerald-400'}`} />
              <span className={`text-[10px] font-bold ${isUrgent ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-emerald-400'}`}>
                {isUrgent ? 'IMMINENT' : isWarning ? 'SOON' : 'WAITING'}
              </span>
            </div>
          )}
        </div>

        {/* Big countdown */}
        <div className="text-center py-3">
          {remaining <= 0 ? (
            <div className={`text-4xl font-black font-mono tracking-wider ${
              signal === 'BUY' ? 'text-emerald-400' : signal === 'SELL' ? 'text-red-400' : 'text-gray-400'
            }`}>
              ENTER NOW
            </div>
          ) : (
            <div className={`text-5xl font-black font-mono tracking-wider ${
              isUrgent ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-white'
            }`}>
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </div>
          )}
          <div className="text-[10px] text-gray-500 mt-1">
            {remaining <= 0 ? `${signal} at ${entryTime}` : `${minutes > 0 ? `${minutes} min ` : ''}${seconds} sec remaining`}
          </div>
        </div>

        {/* Signal badge */}
        <div className="flex items-center justify-center gap-3 mt-2">
          <div className={`px-4 py-1.5 rounded-lg text-xs font-bold ${
            signal === 'BUY' 
              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
              : signal === 'SELL'
                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
          }`}>
            {signal === 'BUY' ? '↑' : signal === 'SELL' ? '↓' : '—'} {signal}
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] text-gray-400 font-mono">
            Entry: {entryTime}
          </div>
        </div>
      </div>
    </div>
  );
};

const CandleTimelineMap: React.FC<{ 
  timeline: CandleTimelineEntry[]; 
  signal: string;
  screenshotTime: string;
  entryTime: string;
}> = ({ timeline, signal, screenshotTime, entryTime }) => {
  if (!timeline || timeline.length === 0) return null;

  return (
    <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
      <div className="px-5 py-3 border-b border-white/5 flex items-center gap-2">
        <Clock className="w-4 h-4 text-amber-400" />
        <span className="text-sm font-bold text-white">Candle Timeline Map</span>
        <span className="ml-auto px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
          LIVE SYNC
        </span>
      </div>
      <div className="p-5">
        {/* Screenshot time indicator */}
        <div className="flex items-center gap-2 mb-4 px-3 py-2 bg-violet-500/10 border border-violet-500/20 rounded-lg">
          <Camera className="w-3.5 h-3.5 text-violet-400" />
          <span className="text-[10px] text-violet-400 font-bold">Screenshot captured at {screenshotTime}</span>
        </div>

        {/* Timeline */}
        <div className="relative">
          {/* Connecting line */}
          <div className="absolute left-[18px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-blue-500/40 via-amber-500/40 to-emerald-500/40" />
          
          <div className="space-y-3">
            {timeline.map((candle, i) => {
              const isEntry = candle.label === 'Entry' || candle.label.toLowerCase().includes('entry');
              const isCurrent = candle.label === 'Current';
              const borderColor = isEntry 
                ? signal === 'BUY' ? 'border-emerald-500/30' : signal === 'SELL' ? 'border-red-500/30' : 'border-gray-500/30'
                : isCurrent ? 'border-blue-500/30' : 'border-white/5';
              const bgColor = isEntry 
                ? signal === 'BUY' ? 'bg-emerald-500/10' : signal === 'SELL' ? 'bg-red-500/10' : 'bg-gray-500/10'
                : isCurrent ? 'bg-blue-500/5' : 'bg-white/[0.02]';

              return (
                <div key={i} className="flex items-start gap-3 relative">
                  {/* Node */}
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 z-10 ${
                    isEntry 
                      ? signal === 'BUY' ? 'bg-emerald-500/20 border border-emerald-500/40' : 'bg-red-500/20 border border-red-500/40'
                      : isCurrent ? 'bg-blue-500/20 border border-blue-500/40' : 'bg-white/5 border border-white/10'
                  }`}>
                    {isEntry ? (
                      <Target className={`w-4 h-4 ${signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`} />
                    ) : isCurrent ? (
                      <Play className="w-4 h-4 text-blue-400" />
                    ) : (
                      <Clock className="w-4 h-4 text-gray-500" />
                    )}
                  </div>

                  {/* Content */}
                  <div className={`flex-1 p-3 rounded-xl border ${borderColor} ${bgColor}`}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${
                          isEntry 
                            ? signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                            : isCurrent ? 'text-blue-400' : 'text-gray-400'
                        }`}>
                          {candle.label}
                        </span>
                        {isEntry && (
                          <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${
                            signal === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
                          }`}>
                            {signal} HERE
                          </span>
                        )}
                        {isCurrent && (
                          <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase bg-blue-500/20 text-blue-400">
                            NOW
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-gray-500 font-mono">
                        {candle.open} — {candle.close}
                      </span>
                    </div>
                    <div className="text-[10px] text-gray-400 leading-relaxed">{candle.prediction}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Entry time highlight */}
        <div className={`mt-4 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border ${
          signal === 'BUY' 
            ? 'bg-emerald-500/10 border-emerald-500/25' 
            : signal === 'SELL'
              ? 'bg-red-500/10 border-red-500/25'
              : 'bg-gray-500/10 border-gray-500/25'
        }`}>
          <Target className={`w-4 h-4 ${signal === 'BUY' ? 'text-emerald-400' : signal === 'SELL' ? 'text-red-400' : 'text-gray-400'}`} />
          <span className={`text-xs font-bold ${signal === 'BUY' ? 'text-emerald-400' : signal === 'SELL' ? 'text-red-400' : 'text-gray-400'}`}>
            Execute {signal} at {entryTime}
          </span>
        </div>
      </div>
    </div>
  );
};

const ForwardProjectionPanel: React.FC<{ 
  projection: ForwardProjection; 
  signal: string;
}> = ({ projection, signal }) => {
  if (!projection) return null;

  const candles = [
    { key: 'candle1', label: 'Candle +1', data: projection.candle1 },
    { key: 'candle2', label: 'Candle +2', data: projection.candle2 },
    { key: 'candle3', label: 'Candle +3', data: projection.candle3 },
    { key: 'entry', label: 'Entry Candle', data: projection.entryCandle },
  ];

  return (
    <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
      <div className="px-5 py-3 border-b border-white/5 flex items-center gap-2">
        <TrendingUp className="w-4 h-4 text-purple-400" />
        <span className="text-sm font-bold text-white">Forward Projection</span>
        <span className="ml-auto px-2 py-0.5 rounded-full text-[9px] font-bold bg-purple-500/20 text-purple-400 border border-purple-500/30">
          AI PREDICTED
        </span>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-2 gap-3">
          {candles.map((c) => {
            const isEntry = c.key === 'entry';
            const isBullish = c.data.direction === 'bullish';
            return (
              <div key={c.key} className={`p-3 rounded-xl border ${
                isEntry 
                  ? signal === 'BUY' ? 'bg-emerald-500/10 border-emerald-500/25' : 'bg-red-500/10 border-red-500/25'
                  : 'bg-white/[0.02] border-white/5'
              }`}>
                <div className="flex items-center gap-2 mb-2">
                  <div className={`w-5 h-5 rounded flex items-center justify-center ${
                    isBullish ? 'bg-emerald-500/20' : 'bg-red-500/20'
                  }`}>
                    {isBullish ? (
                      <TrendingUp className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <TrendingDown className="w-3 h-3 text-red-400" />
                    )}
                  </div>
                  <span className={`text-[10px] font-bold ${isEntry ? (signal === 'BUY' ? 'text-emerald-400' : 'text-red-400') : 'text-gray-400'}`}>
                    {c.label}
                  </span>
                  {isEntry && (
                    <Target className={`w-3 h-3 ml-auto ${signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`} />
                  )}
                </div>
                <div className={`text-[10px] leading-relaxed ${isEntry ? 'text-gray-300' : 'text-gray-500'}`}>
                  {c.data.action}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const StaleWarningBanner: React.FC<{ timeSync: TimeSync }> = ({ timeSync }) => {
  if (!timeSync.isStale) return null;

  const age = timeSync.screenshotAgeSeconds || 0;
  const minutes = Math.floor(age / 60);
  const seconds = age % 60;

  return (
    <div className="flex items-start gap-3 px-4 py-3 bg-amber-500/10 border border-amber-500/25 rounded-xl animate-pulse">
      <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
      <div>
        <div className="text-xs font-bold text-amber-400 mb-0.5">Screenshot Outdated</div>
        <div className="text-[11px] text-amber-400/80 leading-relaxed">
          {timeSync.staleWarning || `Screenshot is ${minutes > 0 ? `${minutes}m ` : ''}${seconds}s old. Signal timing has been auto-adjusted, but accuracy may be reduced.`}
        </div>
        {timeSync.timeAdjusted && timeSync.adjustedEntryTime && (
          <div className="mt-1.5 flex items-center gap-2">
            <span className="text-[10px] text-gray-500">Original entry: {timeSync.entryTime}</span>
            <span className="text-[10px] text-gray-500">→</span>
            <span className="text-[10px] text-amber-400 font-bold">Adjusted entry: {timeSync.adjustedEntryTime}</span>
          </div>
        )}
      </div>
    </div>
  );
};

const TimeSyncInfoCard: React.FC<{ timeSync: TimeSync; signal: string }> = ({ timeSync, signal }) => {
  if (!timeSync || timeSync.screenshotTime === 'not_detected') return null;

  return (
    <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
      <div className="px-5 py-3 border-b border-white/5 flex items-center gap-2">
        <Timer className="w-4 h-4 text-cyan-400" />
        <span className="text-sm font-bold text-white">Time Synchronization</span>
        <span className={`ml-auto px-2 py-0.5 rounded-full text-[9px] font-bold border ${
          timeSync.timeConfidence === 'high' 
            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
            : timeSync.timeConfidence === 'medium'
              ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
              : 'bg-red-500/20 text-red-400 border-red-500/30'
        }`}>
          {timeSync.timeConfidence.toUpperCase()} CONFIDENCE
        </span>
      </div>
      <div className="p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="p-3 bg-violet-500/5 border border-violet-500/15 rounded-xl text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Screenshot Time</div>
            <div className="text-sm font-bold text-violet-400 font-mono">{timeSync.screenshotTime}</div>
          </div>
          <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Candle Open</div>
            <div className="text-sm font-bold text-blue-400 font-mono">{timeSync.currentCandleOpen}</div>
          </div>
          <div className="p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Candle Close</div>
            <div className="text-sm font-bold text-amber-400 font-mono">{timeSync.currentCandleClose}</div>
          </div>
          <div className={`p-3 rounded-xl text-center border ${
            signal === 'BUY' ? 'bg-emerald-500/5 border-emerald-500/15' : signal === 'SELL' ? 'bg-red-500/5 border-red-500/15' : 'bg-gray-500/5 border-gray-500/15'
          }`}>
            <div className="text-[9px] text-gray-500 uppercase mb-1">Entry Time</div>
            <div className={`text-sm font-bold font-mono ${
              signal === 'BUY' ? 'text-emerald-400' : signal === 'SELL' ? 'text-red-400' : 'text-gray-400'
            }`}>
              {timeSync.timeAdjusted ? timeSync.adjustedEntryTime : timeSync.entryTime}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Time Remaining</div>
            <div className="text-sm font-bold text-white font-mono">
              {timeSync.timeRemainingInCandle}s
            </div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Candles to Entry</div>
            <div className="text-sm font-bold text-white font-mono">
              {timeSync.candlesUntilEntry}
            </div>
          </div>
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl text-center">
            <div className="text-[9px] text-gray-500 uppercase mb-1">Detection</div>
            <div className="text-[10px] font-bold text-gray-400 capitalize">
              {timeSync.timeDetectionMethod}
            </div>
          </div>
        </div>

        {timeSync.crossoverExpectedAt && timeSync.crossoverExpectedAt !== 'N/A' && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-cyan-500/5 border border-cyan-500/15 rounded-lg">
            <Crosshair className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-[10px] text-cyan-400 font-bold">
              Signal convergence expected at {timeSync.crossoverExpectedAt}
            </span>

          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Component ──────────────────────────────────────────────────────────

const ScreenshotAnalyzer: React.FC = () => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [metadata, setMetadata] = useState<AnalysisMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedPair, setSelectedPair] = useState<string>('');
  const [selectedTimeframe, setSelectedTimeframe] = useState<string>('1m');
  const [isDragging, setIsDragging] = useState(false);
  const [showIndicators, setShowIndicators] = useState(true);
  const [showCandleAnalysis, setShowCandleAnalysis] = useState(true);
  const [showRisk, setShowRisk] = useState(true);
  const [showTimeline, setShowTimeline] = useState(true);
  const [showProjection, setShowProjection] = useState(true);
  const [entryExpired, setEntryExpired] = useState(false);
  const [isRescanning, setIsRescanning] = useState(false);
  const [showDecisionEngine, setShowDecisionEngine] = useState(true);
  const [showRescanSteps, setShowRescanSteps] = useState(false);
  const [revalidationStatus, setRevalidationStatus] = useState<'active' | 'weakening' | 'cancelled' | null>(null);

  const [analysisHistory, setAnalysisHistory] = useState<Array<{ result: AnalysisResult; image: string; timestamp: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // ─── Auto-Analyze State ──────────────────────────────────────────────────
  const [autoAnalyzeEnabled, setAutoAnalyzeEnabled] = useState(false);
  const [isAutoAnalyzing, setIsAutoAnalyzing] = useState(false);
  const [signalQueue, setSignalQueue] = useState<AutoSignalEntry[]>([]);
  const [autoAnalyzeCount, setAutoAnalyzeCount] = useState(0);
  const autoAnalyzeRef = useRef(false); // ref to track current state in event handlers
  const isAutoAnalyzingRef = useRef(false);

  // Keep ref in sync with state
  useEffect(() => {
    autoAnalyzeRef.current = autoAnalyzeEnabled;
  }, [autoAnalyzeEnabled]);

  useEffect(() => {
    isAutoAnalyzingRef.current = isAutoAnalyzing || isAnalyzing;
  }, [isAutoAnalyzing, isAnalyzing]);

  // Compute strongest signal in queue
  const strongestSignalId = React.useMemo(() => {
    const activeSignals = signalQueue.filter(s => s.result.signal !== 'NO_SIGNAL');
    if (activeSignals.length === 0) return null;
    const strongest = activeSignals.reduce((best, current) => 
      current.result.confidence > best.result.confidence ? current : best
    );
    return strongest.id;
  }, [signalQueue]);


  // Handle file selection
  const handleFileSelect = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG, JPG, JPEG, WebP)');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be less than 10MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      setImagePreview(base64);
      setImageBase64(base64);
      setError(null);
      setAnalysisResult(null);
      setEntryExpired(false);
      setRevalidationStatus(null);
    };
    reader.readAsDataURL(file);
  }, []);

  // Drag & drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, [handleFileSelect]);

  // Clipboard paste handler — with auto-analyze support
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            // Read file to base64
            const reader = new FileReader();
            reader.onload = (ev) => {
              const base64 = ev.target?.result as string;
              setImagePreview(base64);
              setImageBase64(base64);
              setError(null);
              setAnalysisResult(null);
              setEntryExpired(false);
              setRevalidationStatus(null);

              // If auto-analyze is enabled and not currently analyzing, trigger auto-analyze
              if (autoAnalyzeRef.current && !isAutoAnalyzingRef.current) {
                runAutoAnalyze(base64);
              }
            };
            reader.readAsDataURL(file);
          }
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [selectedTimeframe, selectedPair]); // re-bind when settings change

  // ─── Auto-Analyze Engine ───────────────────────────────────────────────────

  const runAutoAnalyze = async (base64Data: string) => {
    if (isAutoAnalyzingRef.current) return;
    setIsAutoAnalyzing(true);
    isAutoAnalyzingRef.current = true;

    try {
      const uploadTimestamp = new Date().toISOString();
      const { data, error: fnError } = await supabase.functions.invoke('analyze-screenshot', {
        body: {
          imageBase64: base64Data,
          timeframe: selectedTimeframe,
          pairHint: selectedPair || undefined,
          uploadTimestamp,
        },
      });

      if (fnError) throw fnError;
      const responseData = data?.data || data;

      if (responseData?.success && responseData.analysis) {
        const analysis = responseData.analysis as AnalysisResult;

        // Also set as current result in the main view
        setAnalysisResult(analysis);
        setMetadata(responseData.metadata);
        setRevalidationStatus('active');
        setEntryExpired(false);

        // Add to regular history
        setAnalysisHistory(prev => [{
          result: analysis,
          image: base64Data,
          timestamp: new Date().toISOString(),
        }, ...prev].slice(0, 10));

        // Calculate countdown seconds for queue entry
        let countdownSec = 0;
        if (analysis.timeSync) {
          const ts = analysis.timeSync;
          if (ts.timeAdjusted && ts.adjustedTimeUntilEntrySeconds !== undefined) {
            countdownSec = Math.max(0, ts.adjustedTimeUntilEntrySeconds);
          } else {
            countdownSec = Math.max(0, ts.timeUntilEntrySeconds || 0);
          }
        }

        // Create queue entry
        const queueEntry: AutoSignalEntry = {
          id: `auto-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          result: analysis,
          imagePreview: base64Data,
          timestamp: Date.now(),
          countdownStartSeconds: countdownSec,
        };

        // Add to signal queue (max 5, newest first)
        setSignalQueue(prev => [queueEntry, ...prev].slice(0, 5));
        setAutoAnalyzeCount(prev => prev + 1);

        // Play sound alert for high-confidence signals (>= 75%)
        if (analysis.signal !== 'NO_SIGNAL' && analysis.confidence >= 75) {
          try {
            if (analysis.confidence >= 90) {
              // Extra-strong alert for very high confidence
              playAlertSound('alarm_urgent', analysis.signal as 'BUY' | 'SELL', 0.85);
            } else if (analysis.confidence >= 85) {
              playAlertSound('power_up', analysis.signal as 'BUY' | 'SELL', 0.8);
            } else {
              playAlertSound('radar_ping', analysis.signal as 'BUY' | 'SELL', 0.7);
            }
          } catch (audioErr) {
            console.warn('Auto-analyze sound alert failed:', audioErr);
          }
        }
      } else {
        console.warn('Auto-analyze: no signal found', responseData?.error);
      }
    } catch (err: any) {
      console.error('Auto-analyze error:', err);
    } finally {
      setIsAutoAnalyzing(false);
      isAutoAnalyzingRef.current = false;
    }
  };

  // Queue management
  const handleDismissQueueEntry = useCallback((id: string) => {
    setSignalQueue(prev => prev.filter(s => s.id !== id));
  }, []);

  const handleExpandQueueEntry = useCallback((entry: AutoSignalEntry) => {
    // Load this signal into the main view
    setAnalysisResult(entry.result);
    setImagePreview(entry.imagePreview);
    setImageBase64(entry.imagePreview);
    setRevalidationStatus('active');
    setEntryExpired(false);
    setError(null);
  }, []);

  const handleClearQueue = useCallback(() => {
    setSignalQueue([]);
  }, []);

  const handleToggleAutoAnalyze = useCallback((enabled: boolean) => {
    setAutoAnalyzeEnabled(enabled);
    if (!enabled) {
      // Optionally keep queue visible even when disabled
    }
  }, []);


  // Analyze screenshot
  const analyzeScreenshot = async () => {
    if (!imageBase64) {
      setError('Please upload a chart screenshot first');
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    setEntryExpired(false);
    setRevalidationStatus(null);

    try {
      const uploadTimestamp = new Date().toISOString();

      const { data, error: fnError } = await supabase.functions.invoke('analyze-screenshot', {
        body: {
          imageBase64,
          timeframe: selectedTimeframe,
          pairHint: selectedPair || undefined,
          uploadTimestamp,
        },
      });

      // Enhanced error handling: extract detailed error from response
      if (fnError) {
        // Try to get a more descriptive error from the data payload
        const detailedError = data?.error || data?.data?.error;
        const details = data?.details || data?.data?.details;
        if (detailedError) {
          throw new Error(`${detailedError}${details ? ` — ${details}` : ''}`);
        }
        // Check if fnError has a useful message beyond the generic one
        const msg = typeof fnError === 'object' && fnError.message ? fnError.message : String(fnError);
        if (msg.includes('non-2xx')) {
          throw new Error('Analysis server error. Please try again in a moment. If the issue persists, try a smaller or different image format.');
        }
        throw new Error(msg);
      }

      const responseData = data?.data || data;

      if (responseData?.success && responseData.analysis) {
        setAnalysisResult(responseData.analysis);
        setMetadata(responseData.metadata);
        setRevalidationStatus('active');
        // Add to history
        setAnalysisHistory(prev => [{
          result: responseData.analysis,
          image: imagePreview!,
          timestamp: new Date().toISOString(),
        }, ...prev].slice(0, 10));
      } else {
        const errorMsg = responseData?.error || 'Analysis failed. Please try again.';
        const errorDetails = responseData?.details || '';
        setError(`${errorMsg}${errorDetails ? ` ${errorDetails}` : ''}`);
      }
    } catch (err: any) {
      console.error('Analysis error:', err);
      setError(err.message || 'Failed to analyze screenshot. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };


  // Clear image
  const clearImage = () => {
    setImagePreview(null);
    setImageBase64(null);
    setAnalysisResult(null);
    setMetadata(null);
    setError(null);
    setEntryExpired(false);
    setRevalidationStatus(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Handle countdown expiry
  const handleCountdownExpired = useCallback(() => {
    setEntryExpired(true);
  }, []);

  // Get confidence color
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 85) return 'text-emerald-400';
    if (confidence >= 70) return 'text-amber-400';
    if (confidence >= 50) return 'text-orange-400';
    return 'text-red-400';
  };

  const getRiskColor = (level: string) => {
    if (level === 'low') return 'text-emerald-400';
    if (level === 'medium') return 'text-amber-400';
    return 'text-red-400';
  };

  const getRiskBg = (level: string) => {
    if (level === 'low') return 'bg-emerald-500/10 border-emerald-500/20';
    if (level === 'medium') return 'bg-amber-500/10 border-amber-500/20';
    return 'bg-red-500/10 border-red-500/20';
  };

  const getCrossoverStatusColor = (status: string) => {
    if (status === 'confirmed') return 'text-emerald-400';
    if (status === 'imminent') return 'text-amber-400';
    if (status === 'developing') return 'text-blue-400';
    return 'text-gray-400';
  };

  // Compute effective entry seconds for countdown
  const getEntryCountdownSeconds = (): number => {
    if (!analysisResult?.timeSync) return 0;
    const ts = analysisResult.timeSync;
    if (ts.timeAdjusted && ts.adjustedTimeUntilEntrySeconds !== undefined) {
      return Math.max(0, ts.adjustedTimeUntilEntrySeconds);
    }
    return Math.max(0, ts.timeUntilEntrySeconds || 0);
  };

  const getEffectiveEntryTime = (): string => {
    if (!analysisResult?.timeSync) return 'N/A';
    const ts = analysisResult.timeSync;
    if (ts.timeAdjusted && ts.adjustedEntryTime) return ts.adjustedEntryTime;
    return ts.entryTime || 'N/A';
  };

  const hasTimeSync = analysisResult?.timeSync && analysisResult.timeSync.screenshotTime !== 'not_detected';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 border border-violet-500/30 flex items-center justify-center">
              <Camera className="w-5 h-5 text-violet-400" />
            </div>
            AI Screenshot Signal Predictor
          </h1>
          <p className="text-xs text-gray-500 mt-1 ml-[52px]">
            Upload a Pocket Option chart screenshot for AI-powered signal prediction with time synchronization
          </p>
        </div>
        {analysisHistory.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-1.5 bg-violet-500/10 border border-violet-500/20 rounded-xl">
            <BarChart3 className="w-3.5 h-3.5 text-violet-400" />
            <span className="text-[10px] text-violet-400 font-bold">{analysisHistory.length} analyses</span>
          </div>
        )}
      </div>

      {/* Info Banner */}
      {/* Info Banner */}
      <div className="flex items-start gap-3 px-4 py-3 bg-gradient-to-r from-violet-500/5 to-cyan-500/5 border border-violet-500/15 rounded-xl">
        <Timer className="w-5 h-5 text-cyan-400 flex-shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-bold text-cyan-400 mb-1">Time-Synchronized Signal Engine</div>
          <div className="text-[11px] text-gray-400 leading-relaxed">
            Upload any Pocket Option chart screenshot — the AI extracts the <span className="text-amber-400 font-semibold">exact time</span> from the chart, 
            maps the <span className="text-blue-400 font-semibold">candle timeline</span>, runs proprietary AI analysis, 
            and generates a signal tied to an <span className="text-emerald-400 font-bold">exact entry time</span> with a live countdown timer.
          </div>
        </div>
      </div>


      {/* ─── Auto-Analyze Mode Toggle ─────────────────────────────────────── */}
      <AutoAnalyzeToggle
        enabled={autoAnalyzeEnabled}
        onToggle={handleToggleAutoAnalyze}
        signalCount={signalQueue.length}
      />

      {/* Listening Indicator — shown when auto-analyze is active */}
      {autoAnalyzeEnabled && (
        <ListeningIndicator
          isAnalyzing={isAutoAnalyzing}
          queueCount={signalQueue.length}
        />
      )}

      {/* ─── Auto-Analyze Signal Queue ────────────────────────────────────── */}
      {signalQueue.length > 0 && (
        <AutoAnalyzePanel
          signalQueue={signalQueue}
          strongestId={strongestSignalId}
          onDismiss={handleDismissQueueEntry}
          onExpand={handleExpandQueueEntry}
          onClearAll={handleClearQueue}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Upload & Results */}
        <div className="lg:col-span-2 space-y-6">

          {/* Upload Area */}
          <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <FileImage className="w-4 h-4 text-violet-400" />
                Chart Screenshot
              </h2>
              {imagePreview && (
                <button onClick={clearImage} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-500/10 border border-red-500/20 rounded-lg text-[10px] font-bold text-red-400 hover:bg-red-500/20 transition-all">
                  <Trash2 className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>

            <div className="p-5">
              {!imagePreview ? (
                <div
                  ref={dropZoneRef}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-violet-400 bg-violet-500/10'
                      : 'border-white/10 hover:border-violet-400/50 hover:bg-violet-500/5'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                    className="hidden"
                  />
                  <div className="space-y-4">
                    <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 border border-violet-500/30 flex items-center justify-center">
                      <Upload className={`w-8 h-8 ${isDragging ? 'text-violet-400 animate-bounce' : 'text-violet-400/60'}`} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white mb-1">
                        {isDragging ? 'Drop your screenshot here' : 'Upload Chart Screenshot'}
                      </p>
                      <p className="text-xs text-gray-500">
                        Drag & drop, click to browse, or <span className="text-violet-400 font-semibold">Ctrl+V</span> to paste from clipboard
                      </p>
                    </div>
                    <div className="flex items-center justify-center gap-4">
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-600">
                        <Upload className="w-3 h-3" />
                        Drag & Drop
                      </div>
                      <div className="w-px h-3 bg-white/10" />
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-600">
                        <ImageIcon className="w-3 h-3" />
                        Browse Files
                      </div>
                      <div className="w-px h-3 bg-white/10" />
                      <div className="flex items-center gap-1.5 text-[10px] text-gray-600">
                        <Clipboard className="w-3 h-3" />
                        Paste (Ctrl+V)
                      </div>
                    </div>
                    <p className="text-[10px] text-gray-600">PNG, JPG, WebP — Max 10MB</p>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="relative rounded-xl overflow-hidden border border-white/10">
                    <img
                      src={imagePreview}
                      alt="Chart screenshot"
                      className="w-full max-h-[400px] object-contain bg-black/50"
                    />
                    <div className="absolute top-3 right-3">
                      <button
                        onClick={clearImage}
                        className="w-8 h-8 rounded-lg bg-black/60 backdrop-blur-sm border border-white/10 flex items-center justify-center text-gray-400 hover:text-white hover:bg-black/80 transition-all"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    {isAnalyzing && (
                      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center gap-3">
                        <div className="relative">
                          <Loader2 className="w-12 h-12 text-violet-400 animate-spin" />
                          <Eye className="w-6 h-6 text-violet-400 absolute top-3 left-3" />
                        </div>
                        <div className="text-sm font-bold text-violet-400 animate-pulse">Analyzing Chart...</div>
                        <div className="text-[10px] text-gray-400 text-center max-w-xs">
                          Extracting time, detecting patterns, running AI analysis, mapping candle timeline & predicting signals
                        </div>

                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Settings Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#111827] border border-white/5 rounded-xl p-4">
              <label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-2 block">
                Pair (Optional)
              </label>
              <select
                value={selectedPair}
                onChange={(e) => setSelectedPair(e.target.value)}
                className="w-full px-3 py-2 bg-[#0a0e17] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-violet-500/50 appearance-none cursor-pointer"
              >
                <option value="">Auto-detect</option>
                {OTC_PAIRS.map(pair => (
                  <option key={pair} value={pair}>{pair}</option>
                ))}
              </select>
            </div>

            <div className="bg-[#111827] border border-white/5 rounded-xl p-4">
              <label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-2 block">
                Timeframe
              </label>
              <select
                value={selectedTimeframe}
                onChange={(e) => setSelectedTimeframe(e.target.value)}
                className="w-full px-3 py-2 bg-[#0a0e17] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-violet-500/50 appearance-none cursor-pointer"
              >
                <option value="1m">1 Minute</option>
                <option value="5m">5 Minutes</option>
                <option value="15m">15 Minutes</option>
                <option value="30m">30 Minutes</option>
                <option value="1h">1 Hour</option>
              </select>
            </div>

            <div className="bg-[#111827] border border-white/5 rounded-xl p-4 flex items-end">
              <button
                onClick={analyzeScreenshot}
                disabled={!imageBase64 || isAnalyzing}
                className="w-full py-2.5 bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white font-bold rounded-lg hover:shadow-lg hover:shadow-violet-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" />
                    Analyze Chart
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Error Display */}
          {error && (
            <div className="flex items-center gap-3 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <span className="text-sm text-red-400">{error}</span>
              <button onClick={() => setError(null)} className="ml-auto text-red-400/60 hover:text-red-400">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Analysis Results */}
          {analysisResult && (
            <div className="space-y-4">
              {/* Stale Warning */}
              {analysisResult.timeSync && <StaleWarningBanner timeSync={analysisResult.timeSync} />}

              {/* Entry Countdown Timer - TOP PRIORITY */}
              {analysisResult.signal !== 'NO_SIGNAL' && hasTimeSync && getEntryCountdownSeconds() > 0 && (
                <CountdownDisplay
                  targetSeconds={getEntryCountdownSeconds()}
                  signal={analysisResult.signal}
                  entryTime={getEffectiveEntryTime()}
                  onExpired={handleCountdownExpired}
                />
              )}

              {/* Entry Expired Notice */}
              {entryExpired && analysisResult.signal !== 'NO_SIGNAL' && (
                <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${
                  analysisResult.signal === 'BUY' 
                    ? 'bg-emerald-500/15 border-emerald-500/30' 
                    : 'bg-red-500/15 border-red-500/30'
                }`}>
                  <Target className={`w-5 h-5 ${analysisResult.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`} />
                  <div>
                    <div className={`text-xs font-bold ${analysisResult.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
                      EXECUTE {analysisResult.signal} NOW
                    </div>
                    <div className="text-[10px] text-gray-400">
                      Entry time reached — place your {analysisResult.signal.toLowerCase()} trade at the candle open
                    </div>
                  </div>
                </div>
              )}

              {/* Revalidation Status */}
              {revalidationStatus && analysisResult.signal !== 'NO_SIGNAL' && (
                <div className="flex items-center gap-3 px-4 py-2 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className={`w-2 h-2 rounded-full ${
                    revalidationStatus === 'active' ? 'bg-emerald-400 animate-pulse' : 
                    revalidationStatus === 'weakening' ? 'bg-amber-400 animate-pulse' : 'bg-red-400'
                  }`} />
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${
                    revalidationStatus === 'active' ? 'text-emerald-400' : 
                    revalidationStatus === 'weakening' ? 'text-amber-400' : 'text-red-400'
                  }`}>
                    Signal {revalidationStatus}
                  </span>
                  <span className="text-[10px] text-gray-500 ml-auto">
                    {revalidationStatus === 'active' ? 'Prediction remains valid' : 
                     revalidationStatus === 'weakening' ? 'Momentum weakening — monitor closely' : 'Signal cancelled — do not enter'}
                  </span>
                </div>
              )}

              {/* Main Signal Card */}
              <div className={`rounded-2xl border overflow-hidden ${
                analysisResult.signal === 'BUY'
                  ? 'bg-emerald-500/10 border-emerald-500/25'
                  : analysisResult.signal === 'SELL'
                  ? 'bg-red-500/10 border-red-500/25'
                  : 'bg-gray-500/10 border-gray-500/25'
              }`}>
                <div className={`px-5 py-4 border-b ${
                  analysisResult.signal === 'BUY' ? 'border-emerald-500/20' : analysisResult.signal === 'SELL' ? 'border-red-500/20' : 'border-gray-500/20'
                } flex items-center justify-between`}>
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                      analysisResult.signal === 'BUY' ? 'bg-emerald-500/20' : analysisResult.signal === 'SELL' ? 'bg-red-500/20' : 'bg-gray-500/20'
                    }`}>
                      {analysisResult.signal === 'BUY' ? (
                        <ArrowUpCircle className="w-7 h-7 text-emerald-400" />
                      ) : analysisResult.signal === 'SELL' ? (
                        <ArrowDownCircle className="w-7 h-7 text-red-400" />
                      ) : (
                        <XCircle className="w-7 h-7 text-gray-400" />
                      )}
                    </div>
                    <div>
                      <div className={`text-xl font-black ${
                        analysisResult.signal === 'BUY' ? 'text-emerald-400' : analysisResult.signal === 'SELL' ? 'text-red-400' : 'text-gray-400'
                      }`}>
                        {analysisResult.signal === 'NO_SIGNAL' ? 'NO SIGNAL' : `${analysisResult.signal} SIGNAL`}
                      </div>
                      <div className="text-xs text-gray-400">{analysisResult.pair || 'Unknown Pair'}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-3xl font-black font-mono ${getConfidenceColor(analysisResult.confidence)}`}>
                      {analysisResult.confidence}%
                    </div>
                    <div className="text-[9px] text-gray-500 uppercase tracking-wider">Confidence</div>
                  </div>
                </div>

                <div className="p-5 space-y-4">
                  <div className="text-sm text-gray-300 leading-relaxed">{analysisResult.summary}</div>

                  {/* Entry Timing with Time Sync */}
                  {analysisResult.signal !== 'NO_SIGNAL' && (
                    <div className={`flex items-center gap-3 px-4 py-3 bg-black/20 rounded-xl ${
                      hasTimeSync ? 'border border-amber-500/15' : ''
                    }`}>
                      <Clock className="w-5 h-5 text-amber-400" />
                      <div className="flex-1">
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider">Entry Timing</div>
                        <div className="text-sm font-bold text-amber-400">
                          {hasTimeSync ? (
                            <>
                              {analysisResult.entryTiming} at{' '}
                              <span className="text-white font-mono">
                                {getEffectiveEntryTime()}
                              </span>
                            </>
                          ) : (
                            analysisResult.entryTiming
                          )}
                        </div>
                      </div>
                      {hasTimeSync && (
                        <div className="text-right">
                          <div className="text-[9px] text-gray-500 uppercase">Candles to entry</div>
                          <div className="text-sm font-bold text-white font-mono">
                            {analysisResult.timeSync?.candlesUntilEntry || 0}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Confidence Bar */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Confidence Level</span>
                      <span className={`text-xs font-bold font-mono ${getConfidenceColor(analysisResult.confidence)}`}>
                        {analysisResult.confidence}%
                      </span>
                    </div>
                    <div className="h-2.5 bg-white/5 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ${
                          analysisResult.confidence >= 85 ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' :
                          analysisResult.confidence >= 70 ? 'bg-gradient-to-r from-amber-500 to-amber-400' :
                          analysisResult.confidence >= 50 ? 'bg-gradient-to-r from-orange-500 to-orange-400' :
                          'bg-gradient-to-r from-red-500 to-red-400'
                        }`}
                        style={{ width: `${analysisResult.confidence}%` }}
                      />
                    </div>
                  </div>

                  {/* Reasoning */}
                  <div>
                    <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-2">Signal Reasoning</div>
                    <div className="space-y-2">
                      {analysisResult.reasoning.map((reason, i) => (
                        <div key={i} className="flex items-start gap-2">
                          <CheckCircle2 className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${
                            analysisResult.signal === 'BUY' ? 'text-emerald-400' : analysisResult.signal === 'SELL' ? 'text-red-400' : 'text-gray-400'
                          }`} />
                          <span className="text-[11px] text-gray-300 leading-relaxed">{reason}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* ─── Adaptive Re-Scan Decision Engine ─────────────────────── */}
              {analysisResult.adaptiveRescan && (
                <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setShowDecisionEngine(!showDecisionEngine)}
                    className="w-full px-5 py-3 border-b border-white/5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-orange-400" />
                      <span className="text-sm font-bold text-white">Adaptive Re-Scan Engine</span>
                      {analysisResult.adaptiveRescan.overrideActivated && (
                        <span className="px-2 py-0.5 rounded-full text-[8px] font-bold uppercase bg-orange-500/20 text-orange-400 border border-orange-500/30 animate-pulse">
                          OVERRIDE ACTIVE
                        </span>
                      )}
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${
                        analysisResult.adaptiveRescan.signalReliability === 'high' 
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                          : analysisResult.adaptiveRescan.signalReliability === 'medium'
                            ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                            : 'bg-red-500/20 text-red-400 border-red-500/30'
                      }`}>
                        {analysisResult.adaptiveRescan.signalReliability} reliability
                      </span>
                    </div>
                    {showDecisionEngine ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                  </button>
                  {showDecisionEngine && (
                    <div className="p-5 space-y-4">
                      {/* Adaptive Message */}
                      <div className={`px-4 py-3 rounded-xl border ${
                        analysisResult.adaptiveRescan.overrideActivated
                          ? 'bg-orange-500/10 border-orange-500/25'
                          : 'bg-emerald-500/5 border-emerald-500/15'
                      }`}>
                        <div className="flex items-start gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                            analysisResult.adaptiveRescan.overrideActivated ? 'bg-orange-500/20' : 'bg-emerald-500/20'
                          }`}>
                            {analysisResult.adaptiveRescan.overrideActivated ? (
                              <AlertTriangle className="w-4 h-4 text-orange-400" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            )}
                          </div>
                          <div>
                            <div className={`text-xs font-bold mb-1 ${
                              analysisResult.adaptiveRescan.overrideActivated ? 'text-orange-400' : 'text-emerald-400'
                            }`}>
                              {analysisResult.adaptiveRescan.overrideActivated ? 'Signal Override Activated' : 'Signal Confirmed'}
                            </div>
                            <div className="text-[11px] text-gray-300 leading-relaxed">
                              {analysisResult.adaptiveRescan.adaptiveMessage}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Past vs Current Comparison */}
                      <div className="grid grid-cols-2 gap-3">
                        {/* Past (Screenshot) */}
                        <div className="p-4 bg-violet-500/5 border border-violet-500/15 rounded-xl">
                          <div className="flex items-center gap-2 mb-3">
                            <Camera className="w-4 h-4 text-violet-400" />
                            <span className="text-[10px] text-violet-400 font-bold uppercase">Screenshot Bias</span>
                          </div>
                          <div className={`text-lg font-black mb-1 capitalize ${
                            analysisResult.adaptiveRescan.screenshotBias === 'bullish' ? 'text-emerald-400' :
                            analysisResult.adaptiveRescan.screenshotBias === 'bearish' ? 'text-red-400' : 'text-gray-400'
                          }`}>
                            {analysisResult.adaptiveRescan.screenshotBias}
                          </div>
                          <div className="text-[10px] text-gray-400 leading-relaxed mb-3">
                            {analysisResult.adaptiveRescan.screenshotSetup}
                          </div>
                          <div className="space-y-1.5 pt-2 border-t border-white/5">
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">Signal Line</span>
                              <span className="text-violet-400 capitalize">{analysisResult.adaptiveRescan.pastIndicators.tma7Position.replace(/_/g, ' ')}</span>
                            </div>
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">Trend Alignment</span>
                              <span className="text-violet-400 capitalize">{analysisResult.adaptiveRescan.pastIndicators.ema9VsTma7.replace(/_/g, ' ')}</span>
                            </div>
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">AI Oscillator</span>
                              <span className="text-violet-400 capitalize">{analysisResult.adaptiveRescan.pastIndicators.demarkerZone}</span>
                            </div>
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">Momentum</span>
                              <span className="text-violet-400 capitalize">{analysisResult.adaptiveRescan.pastIndicators.momentum}</span>
                            </div>

                          </div>
                        </div>

                        {/* Current (Projected) */}
                        <div className={`p-4 rounded-xl border ${
                          analysisResult.adaptiveRescan.currentProjectedCondition === 'bullish' 
                            ? 'bg-emerald-500/5 border-emerald-500/15' 
                            : analysisResult.adaptiveRescan.currentProjectedCondition === 'bearish'
                              ? 'bg-red-500/5 border-red-500/15'
                              : 'bg-gray-500/5 border-gray-500/15'
                        }`}>
                          <div className="flex items-center gap-2 mb-3">
                            <Radio className="w-4 h-4 text-orange-400" />
                            <span className="text-[10px] text-orange-400 font-bold uppercase">Current Live</span>
                          </div>
                          <div className={`text-lg font-black mb-1 capitalize ${
                            analysisResult.adaptiveRescan.currentProjectedCondition === 'bullish' ? 'text-emerald-400' :
                            analysisResult.adaptiveRescan.currentProjectedCondition === 'bearish' ? 'text-red-400' : 'text-gray-400'
                          }`}>
                            {analysisResult.adaptiveRescan.currentProjectedCondition}
                          </div>
                          <div className="text-[10px] text-gray-400 leading-relaxed mb-3">
                            {analysisResult.adaptiveRescan.currentProjectedSetup}
                          </div>
                          <div className="space-y-1.5 pt-2 border-t border-white/5">
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">Signal Line</span>
                              <span className="text-orange-400 capitalize">{analysisResult.adaptiveRescan.currentProjectedIndicators.tma7Position.replace(/_/g, ' ')}</span>
                            </div>
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">Trend Alignment</span>
                              <span className="text-orange-400 capitalize">{analysisResult.adaptiveRescan.currentProjectedIndicators.ema9VsTma7.replace(/_/g, ' ')}</span>
                            </div>
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">AI Oscillator</span>
                              <span className="text-orange-400 capitalize">{analysisResult.adaptiveRescan.currentProjectedIndicators.demarkerZone}</span>
                            </div>
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">Momentum</span>
                              <span className="text-orange-400 capitalize">{analysisResult.adaptiveRescan.currentProjectedIndicators.momentum}</span>
                            </div>

                          </div>
                        </div>
                      </div>

                      {/* Decision Info Row */}
                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                          <div className="text-[9px] text-gray-500 uppercase mb-1">Decision Case</div>
                          <div className="text-xl font-black text-white font-mono">{analysisResult.adaptiveRescan.decisionCase}</div>
                        </div>
                        <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                          <div className="text-[9px] text-gray-500 uppercase mb-1">Time Elapsed</div>
                          <div className="text-[11px] font-bold text-amber-400">{analysisResult.adaptiveRescan.estimatedTimeSinceScreenshot}</div>
                        </div>
                        <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                          <div className="text-[9px] text-gray-500 uppercase mb-1">Candles Passed</div>
                          <div className="text-xl font-black text-white font-mono">{analysisResult.adaptiveRescan.estimatedCandlesSinceScreenshot}</div>
                        </div>
                      </div>

                      {/* Decision Explanation */}
                      <div className="px-4 py-3 bg-white/[0.02] border border-white/5 rounded-xl">
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1">Decision Explanation</div>
                        <div className="text-[11px] text-gray-300 leading-relaxed">{analysisResult.adaptiveRescan.decisionExplanation}</div>
                      </div>

                      {/* Market Shift */}
                      {analysisResult.adaptiveRescan.marketShiftDetected && (
                        <div className="flex items-start gap-3 px-4 py-3 bg-orange-500/5 border border-orange-500/15 rounded-xl">
                          <AlertTriangle className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
                          <div>
                            <div className="text-[10px] text-orange-400 font-bold uppercase mb-0.5">Market Shift Detected</div>
                            <div className="text-[11px] text-gray-400 leading-relaxed">{analysisResult.adaptiveRescan.marketShiftDescription}</div>
                          </div>
                        </div>
                      )}

                      {/* Confidence Impact */}
                      <div className="flex items-center justify-between px-4 py-2 bg-white/[0.01] border border-white/5 rounded-lg">
                        <span className="text-[10px] text-gray-500">Confidence Impact</span>
                        <span className="text-[10px] text-gray-400">{analysisResult.adaptiveRescan.confidenceImpact}</span>
                      </div>

                      {/* Reconstruction Steps */}
                      {analysisResult.adaptiveRescan.reconstructionSteps?.length > 0 && (
                        <div>
                          <button
                            onClick={() => setShowRescanSteps(!showRescanSteps)}
                            className="w-full flex items-center justify-between mb-2"
                          >
                            <div className="flex items-center gap-2">
                              <Activity className="w-3.5 h-3.5 text-gray-400" />
                              <span className="text-[10px] text-gray-400 font-bold uppercase">Reconstruction Steps</span>
                            </div>
                            {showRescanSteps ? <ChevronUp className="w-3.5 h-3.5 text-gray-500" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500" />}
                          </button>
                          {showRescanSteps && (
                            <div className="space-y-2 pl-1">
                              {analysisResult.adaptiveRescan.reconstructionSteps.map((step, i) => (
                                <div key={i} className="flex items-start gap-2">
                                  <div className="w-5 h-5 rounded-full bg-white/5 border border-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                                    <span className="text-[8px] text-gray-500 font-bold">{i + 1}</span>
                                  </div>
                                  <span className="text-[10px] text-gray-400 leading-relaxed">{step}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}


              {/* Time Synchronization Info */}
              {hasTimeSync && (
                <TimeSyncInfoCard timeSync={analysisResult.timeSync!} signal={analysisResult.signal} />
              )}

              {/* Candle Timeline Map */}
              {hasTimeSync && analysisResult.timeSync!.candleTimeline?.length > 0 && (
                <div>
                  <button
                    onClick={() => setShowTimeline(!showTimeline)}
                    className="w-full flex items-center justify-between mb-2"
                  >
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400" />
                      <span className="text-sm font-bold text-white">Candle Timeline Map</span>
                    </div>
                    {showTimeline ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                  </button>
                  {showTimeline && (
                    <CandleTimelineMap
                      timeline={analysisResult.timeSync!.candleTimeline}
                      signal={analysisResult.signal}
                      screenshotTime={analysisResult.timeSync!.screenshotTime}
                      entryTime={getEffectiveEntryTime()}
                    />
                  )}
                </div>
              )}

              {/* Forward Projection */}
              {analysisResult.forwardProjection && (
                <div>
                  <button
                    onClick={() => setShowProjection(!showProjection)}
                    className="w-full flex items-center justify-between mb-2"
                  >
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-purple-400" />
                      <span className="text-sm font-bold text-white">Forward Projection</span>
                    </div>
                    {showProjection ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                  </button>
                  {showProjection && (
                    <ForwardProjectionPanel
                      projection={analysisResult.forwardProjection}
                      signal={analysisResult.signal}
                    />
                  )}
                </div>
              )}

              {/* Signal Analysis */}
              <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-white/5 flex items-center gap-2">
                  <Crosshair className="w-4 h-4 text-cyan-400" />
                  <span className="text-sm font-bold text-white">Signal Analysis</span>

                  {analysisResult.crossoverAnalysis.expectedCandlesUntilCrossover !== undefined && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
                      {analysisResult.crossoverAnalysis.expectedCandlesUntilCrossover === 0 
                        ? 'NOW' 
                        : `${analysisResult.crossoverAnalysis.expectedCandlesUntilCrossover} candle${analysisResult.crossoverAnalysis.expectedCandlesUntilCrossover > 1 ? 's' : ''} away`}
                    </span>
                  )}
                  <span className={`ml-auto px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                    analysisResult.crossoverAnalysis.status === 'confirmed' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                    analysisResult.crossoverAnalysis.status === 'imminent' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                    analysisResult.crossoverAnalysis.status === 'developing' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                    'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                  }`}>
                    {analysisResult.crossoverAnalysis.status}
                  </span>
                </div>
                <div className="p-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
                    <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                      <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Status</div>
                      <div className={`text-sm font-bold capitalize ${getCrossoverStatusColor(analysisResult.crossoverAnalysis.status)}`}>
                        {analysisResult.crossoverAnalysis.status}
                      </div>
                    </div>
                    <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                      <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Type</div>
                      <div className="text-sm font-bold text-white capitalize">
                        {analysisResult.crossoverAnalysis.type.replace(/_/g, ' ')}
                      </div>
                    </div>
                    <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                      <div className="text-[9px] text-gray-500 uppercase tracking-wider mb-1">Quality</div>
                      <div className={`text-sm font-bold capitalize ${
                        analysisResult.crossoverAnalysis.quality === 'perfect' ? 'text-emerald-400' :
                        analysisResult.crossoverAnalysis.quality === 'strong' ? 'text-blue-400' :
                        analysisResult.crossoverAnalysis.quality === 'standard' ? 'text-amber-400' :
                        'text-gray-400'
                      }`}>
                        {analysisResult.crossoverAnalysis.quality}
                      </div>
                    </div>
                  </div>
                  <div className="text-[11px] text-gray-400 leading-relaxed px-1">
                    {analysisResult.crossoverAnalysis.description}
                  </div>
                </div>
              </div>
              {/* AI Signal Metrics */}
              <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
                <button
                  onClick={() => setShowIndicators(!showIndicators)}
                  className="w-full px-5 py-3 border-b border-white/5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Activity className="w-4 h-4 text-blue-400" />
                    <span className="text-sm font-bold text-white">AI Signal Metrics</span>
                    <span className="px-1.5 py-0.5 bg-blue-500/20 rounded text-[8px] font-bold text-blue-400 uppercase">AI Estimated</span>
                  </div>
                  {showIndicators ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                </button>
                {showIndicators && (
                  <div className="p-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-4 bg-blue-500/5 border border-blue-500/15 rounded-xl">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-6 h-6 rounded-lg bg-blue-500/20 flex items-center justify-center">
                            <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
                          </div>
                          <span className="text-[10px] text-blue-400 font-bold uppercase">Signal Line</span>
                        </div>
                        <div className="text-sm font-bold text-white font-mono mb-1">{analysisResult.indicators.estimatedTma7}</div>
                        <div className="text-[10px] text-gray-500">
                          Position: <span className="text-blue-400 capitalize">{analysisResult.indicators.tma7Position.replace(/_/g, ' ')}</span>
                        </div>
                        <div className="text-[10px] text-gray-500">
                          Price vs Signal: <span className="text-blue-400 capitalize">{analysisResult.indicators.priceVsTma7}</span>
                        </div>
                      </div>

                      <div className="p-4 bg-cyan-500/5 border border-cyan-500/15 rounded-xl">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-6 h-6 rounded-lg bg-cyan-500/20 flex items-center justify-center">
                            <Zap className="w-3.5 h-3.5 text-cyan-400" />
                          </div>
                          <span className="text-[10px] text-cyan-400 font-bold uppercase">Trend Line</span>
                        </div>
                        <div className="text-sm font-bold text-white font-mono mb-1">{analysisResult.indicators.estimatedEma9}</div>
                        <div className="text-[10px] text-gray-500">
                          vs Signal: <span className="text-cyan-400 capitalize">{analysisResult.indicators.ema9VsTma7.replace(/_/g, ' ')}</span>
                        </div>
                      </div>

                      <div className="p-4 bg-amber-500/5 border border-amber-500/15 rounded-xl">
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-6 h-6 rounded-lg bg-amber-500/20 flex items-center justify-center">
                            <Gauge className="w-3.5 h-3.5 text-amber-400" />
                          </div>
                          <span className="text-[10px] text-amber-400 font-bold uppercase">AI Oscillator</span>
                        </div>
                        <div className="text-sm font-bold text-white font-mono mb-1">{analysisResult.indicators.estimatedDemarker}</div>
                        <div className="text-[10px] text-gray-500">
                          {Number(analysisResult.indicators.estimatedDemarker) < 30 ? (
                            <span className="text-emerald-400">Oversold zone (bullish)</span>
                          ) : Number(analysisResult.indicators.estimatedDemarker) > 70 ? (
                            <span className="text-red-400">Overbought zone (bearish)</span>
                          ) : (
                            <span className="text-gray-400">Neutral zone</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>


              {/* Candle Analysis */}
              <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
                <button
                  onClick={() => setShowCandleAnalysis(!showCandleAnalysis)}
                  className="w-full px-5 py-3 border-b border-white/5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-purple-400" />
                    <span className="text-sm font-bold text-white">Candle Analysis</span>
                  </div>
                  {showCandleAnalysis ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                </button>
                {showCandleAnalysis && (
                  <div className="p-5">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                        <div className="text-[9px] text-gray-500 uppercase mb-1">Current Candle</div>
                        <div className={`text-sm font-bold capitalize ${
                          analysisResult.candleAnalysis.currentCandle === 'bullish' ? 'text-emerald-400' :
                          analysisResult.candleAnalysis.currentCandle === 'bearish' ? 'text-red-400' : 'text-gray-400'
                        }`}>
                          {analysisResult.candleAnalysis.currentCandle}
                        </div>
                      </div>
                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                        <div className="text-[9px] text-gray-500 uppercase mb-1">Body Strength</div>
                        <div className={`text-sm font-bold capitalize ${
                          analysisResult.candleAnalysis.bodyStrength === 'strong' ? 'text-emerald-400' :
                          analysisResult.candleAnalysis.bodyStrength === 'moderate' ? 'text-amber-400' : 'text-gray-400'
                        }`}>
                          {analysisResult.candleAnalysis.bodyStrength}
                        </div>
                      </div>
                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                        <div className="text-[9px] text-gray-500 uppercase mb-1">Trend</div>
                        <div className={`text-sm font-bold capitalize ${
                          analysisResult.candleAnalysis.trendDirection === 'uptrend' ? 'text-emerald-400' :
                          analysisResult.candleAnalysis.trendDirection === 'downtrend' ? 'text-red-400' : 'text-amber-400'
                        }`}>
                          {analysisResult.candleAnalysis.trendDirection}
                        </div>
                      </div>
                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                        <div className="text-[9px] text-gray-500 uppercase mb-1">Momentum</div>
                        <div className={`text-sm font-bold capitalize ${
                          analysisResult.candleAnalysis.momentum === 'strong' ? 'text-emerald-400' :
                          analysisResult.candleAnalysis.momentum === 'moderate' ? 'text-amber-400' :
                          analysisResult.candleAnalysis.momentum === 'reversing' ? 'text-purple-400' : 'text-gray-400'
                        }`}>
                          {analysisResult.candleAnalysis.momentum}
                        </div>
                      </div>
                      <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl col-span-2">
                        <div className="text-[9px] text-gray-500 uppercase mb-1">Wick Analysis</div>
                        <div className="text-[11px] text-gray-300">{analysisResult.candleAnalysis.wickAnalysis}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Risk Assessment */}
              <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
                <button
                  onClick={() => setShowRisk(!showRisk)}
                  className="w-full px-5 py-3 border-b border-white/5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400" />
                    <span className="text-sm font-bold text-white">Risk Assessment</span>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border ${getRiskBg(analysisResult.riskAssessment.level)}`}>
                      <span className={getRiskColor(analysisResult.riskAssessment.level)}>{analysisResult.riskAssessment.level} Risk</span>
                    </span>
                  </div>
                  {showRisk ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
                </button>
                {showRisk && (
                  <div className="p-5 space-y-3">
                    <div className="text-sm text-gray-300">{analysisResult.riskAssessment.recommendation}</div>
                    {analysisResult.riskAssessment.factors.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">Risk Factors</div>
                        {analysisResult.riskAssessment.factors.map((factor, i) => (
                          <div key={i} className="flex items-start gap-2">
                            <AlertTriangle className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${getRiskColor(analysisResult.riskAssessment.level)}`} />
                            <span className="text-[11px] text-gray-400">{factor}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {analysisResult.signalPersistence && (
                      <div className="mt-3 pt-3 border-t border-white/5">
                        <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-2">Signal Persistence</div>
                        <div className="flex items-center gap-3">
                          <div className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                            analysisResult.signalPersistence.valid ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'
                          }`}>
                            {analysisResult.signalPersistence.valid ? 'Active' : 'Expired'}
                          </div>
                          {analysisResult.signalPersistence.expiryCandles > 0 && (
                            <span className="text-[10px] text-gray-500">
                              Valid for {analysisResult.signalPersistence.expiryCandles} candle{analysisResult.signalPersistence.expiryCandles > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                        {analysisResult.signalPersistence.cancelConditions.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <div className="text-[9px] text-gray-600">Cancel if:</div>
                            {analysisResult.signalPersistence.cancelConditions.map((cond, i) => (
                              <div key={i} className="flex items-start gap-1.5">
                                <XCircle className="w-3 h-3 text-red-400/50 flex-shrink-0 mt-0.5" />
                                <span className="text-[10px] text-gray-500">{cond}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={analyzeScreenshot}
                  disabled={isAnalyzing || isRescanning}
                  className="w-full py-3.5 bg-gradient-to-r from-violet-500/20 to-fuchsia-500/20 border border-violet-500/30 text-violet-400 font-bold rounded-xl hover:from-violet-500/30 hover:to-fuchsia-500/30 transition-all disabled:opacity-40 flex items-center justify-center gap-2 text-sm"
                >
                  <RefreshCw className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
                  Re-analyze Screenshot
                </button>
                <button
                  onClick={async () => {
                    if (!imageBase64) return;
                    setIsRescanning(true);
                    setError(null);
                    setEntryExpired(false);
                    try {
                      const uploadTimestamp = new Date().toISOString();
                      const { data, error: fnError } = await supabase.functions.invoke('analyze-screenshot', {
                        body: {
                          imageBase64,
                          timeframe: selectedTimeframe,
                          pairHint: selectedPair || analysisResult?.pair || undefined,
                          uploadTimestamp,
                          isRescan: true,
                        },
                      });
                      if (fnError) {
                        const detailedError = data?.error || data?.data?.error;
                        throw new Error(detailedError || fnError.message || 'Re-scan failed');
                      }
                      const responseData = data?.data || data;
                      if (responseData?.success && responseData.analysis) {
                        setAnalysisResult(responseData.analysis);
                        setMetadata(responseData.metadata);
                        setRevalidationStatus('active');
                        setAnalysisHistory(prev => [{
                          result: responseData.analysis,
                          image: imagePreview!,
                          timestamp: new Date().toISOString(),
                        }, ...prev].slice(0, 10));
                        // Play override sound if override was activated
                        if (responseData.analysis.adaptiveRescan?.overrideActivated) {
                          try {
                            playAlertSound('alarm_urgent', responseData.analysis.signal as 'BUY' | 'SELL', 0.9);
                          } catch (_) {}
                        }
                      } else {
                        setError(responseData?.error || 'Re-scan failed.');
                      }
                    } catch (err: any) {
                      setError(err.message || 'Re-scan failed.');
                    } finally {
                      setIsRescanning(false);
                    }
                  }}
                  disabled={!imageBase64 || isAnalyzing || isRescanning}
                  className="w-full py-3.5 bg-gradient-to-r from-orange-500/20 to-red-500/20 border border-orange-500/30 text-orange-400 font-bold rounded-xl hover:from-orange-500/30 hover:to-red-500/30 transition-all disabled:opacity-40 flex items-center justify-center gap-2 text-sm"
                >
                  {isRescanning ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Re-Scanning Live...
                    </>
                  ) : (
                    <>
                      <Radio className="w-4 h-4" />
                      Re-Scan Live Override
                    </>
                  )}
                </button>
              </div>

              {/* ─── v6 Arrow Interpretation Engine ─────────────────────── */}
              <ArrowInterpretationEngine
                detectedSignal={analysisResult.signal}
                detectedPair={analysisResult.pair}
                detectedConfidence={analysisResult.confidence}
              />

            </div>
          )}
        </div>



        {/* Right Sidebar */}
        <div className="space-y-6">
          {/* How It Works */}
          <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Eye className="w-4 h-4 text-violet-400" />
              How It Works
            </h3>
            <div className="space-y-3">
              {[
                { step: 1, icon: Camera, label: 'Take Screenshot', desc: 'Screenshot your Pocket Option chart', color: 'text-violet-400', bg: 'bg-violet-500/10' },
                { step: 2, icon: Upload, label: 'Upload Image', desc: 'Drag, drop, paste, or browse to upload', color: 'text-blue-400', bg: 'bg-blue-500/10' },
                { step: 3, icon: Timer, label: 'Time Extraction', desc: 'AI extracts exact time from chart clock', color: 'text-amber-400', bg: 'bg-amber-500/10' },
                { step: 4, icon: Eye, label: 'AI Analyzes', desc: 'Detects patterns & estimates indicators', color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
                { step: 6, icon: Crosshair, label: 'Signal Convergence', desc: 'Predicts upcoming signal events', color: 'text-pink-400', bg: 'bg-pink-500/10' },
                { step: 7, icon: Target, label: 'Timed Signal', desc: 'BUY/SELL with exact entry time & countdown', color: 'text-emerald-400', bg: 'bg-emerald-500/10' },

              ].map((item) => (
                <div key={item.step} className="flex items-start gap-3">
                  <div className={`w-7 h-7 rounded-lg ${item.bg} flex items-center justify-center flex-shrink-0`}>
                    <item.icon className={`w-3.5 h-3.5 ${item.color}`} />
                  </div>
                  <div>
                    <div className={`text-xs font-bold ${item.color}`}>{item.label}</div>
                    <div className="text-[10px] text-gray-500">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Time Sync Innovation */}
          <div className="bg-gradient-to-br from-cyan-500/10 to-blue-500/10 border border-cyan-500/20 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Timer className="w-4 h-4 text-cyan-400" />
              Time Sync Engine
            </h3>
            <div className="space-y-3 text-[11px] text-gray-400 leading-relaxed">
              <p>
                <span className="text-cyan-400 font-bold">Candle Timing Intelligence:</span> The AI extracts the exact time from your screenshot and:
              </p>
              <div className="space-y-1.5 pl-2">
                {[
                  'Detects platform clock time (HH:MM:SS)',
                  'Maps current & future candle open/close times',
                  'Predicts crossover timing 2-3 candles ahead',
                  'Generates entry at exact candle open time',
                  'Live countdown timer to execution',
                  'Auto-adjusts for screenshot delay',
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3 h-3 text-cyan-400 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Adaptive Re-Scan Engine */}
          <div className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border border-orange-500/20 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Radio className="w-4 h-4 text-orange-400" />
              Adaptive Re-Scan
            </h3>
            <div className="space-y-3 text-[11px] text-gray-400 leading-relaxed">
              <p>
                <span className="text-orange-400 font-bold">Live Signal Override:</span> AI analyzes outdated screenshots, reconstructs market structure, and aligns with live price:
              </p>
              <div className="space-y-1.5 pl-2">
                {[
                  'Uses screenshot as reference point only',
                  'Reconstructs past market conditions',
                  'Simulates time shift since capture',
                  'Detects current live market state',
                  'Overrides old bias if market reversed',
                  'Final signal based on CURRENT conditions',
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3 h-3 text-orange-400 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
              <div className="mt-2 pt-2 border-t border-white/5">
                <div className="text-[10px] text-gray-500 font-bold uppercase mb-1">Decision Cases</div>
                <div className="space-y-1">
                  <div className="text-[10px]"><span className="text-emerald-400 font-bold">A:</span> Bullish → Bullish = BUY</div>
                  <div className="text-[10px]"><span className="text-red-400 font-bold">B:</span> Bullish → Bearish = SELL (override)</div>
                  <div className="text-[10px]"><span className="text-emerald-400 font-bold">C:</span> Bearish → Bullish = BUY (override)</div>
                  <div className="text-[10px]"><span className="text-red-400 font-bold">D:</span> Bearish → Bearish = SELL</div>
                  <div className="text-[10px]"><span className="text-gray-500 font-bold">E:</span> Unclear = NO SIGNAL</div>
                </div>
              </div>
            </div>
          </div>

          {/* Key Innovation */}
          <div className="bg-gradient-to-br from-violet-500/10 to-fuchsia-500/10 border border-violet-500/20 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              Key Innovation
            </h3>
            <div className="space-y-3 text-[11px] text-gray-400 leading-relaxed">
              <p>
                <span className="text-violet-400 font-bold">AI + Time Fusion:</span> Combines three powerful engines:
              </p>
              <div className="space-y-1.5 pl-2">
                {[
                  'Proprietary AI signal prediction',
                  'Candle timing precision (exact open/close)',
                  'Forward projection (2-3 candles ahead)',
                  'Signal BEFORE confirmation, entry AFTER',
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3 h-3 text-violet-400 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>



          {/* Tips */}
          <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
            <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-blue-400" />
              Tips for Best Results
            </h3>
            <div className="space-y-2">
              {[
                'Upload screenshots IMMEDIATELY after capture',
                'Ensure the platform clock is visible in screenshot',
                'Use clear, full-screen chart screenshots',
                'Include at least 10-20 visible candles',
                'Candlestick charts work best (not line charts)',
                'Select the correct pair if auto-detect fails',
                'Screenshots older than 60s trigger stale warning',
              ].map((tip, i) => (
                <div key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3 h-3 text-blue-400 flex-shrink-0 mt-0.5" />
                  <span className="text-[10px] text-gray-400">{tip}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Analysis History */}
          {analysisHistory.length > 0 && (
            <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-purple-400" />
                Recent Analyses
              </h3>
              <div className="space-y-2">
                {analysisHistory.map((item, i) => (
                  <div key={i} className="flex items-center gap-3 px-3 py-2 bg-white/[0.02] border border-white/5 rounded-xl">
                    <div className="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0">
                      <img src={item.image} alt="" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-bold ${
                          item.result.signal === 'BUY' ? 'text-emerald-400' :
                          item.result.signal === 'SELL' ? 'text-red-400' : 'text-gray-400'
                        }`}>
                          {item.result.signal}
                        </span>
                        <span className="text-[10px] text-gray-500 truncate">{item.result.pair}</span>
                      </div>
                      <div className="text-[9px] text-gray-600">
                        {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        {' — '}
                        {item.result.confidence}% conf
                        {item.result.timeSync?.entryTime && item.result.timeSync.entryTime !== 'N/A' && (
                          <> — Entry: {item.result.timeSync.entryTime}</>
                        )}
                      </div>
                    </div>
                    <div className={`text-sm font-bold font-mono ${getConfidenceColor(item.result.confidence)}`}>
                      {item.result.confidence}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Metadata */}
          {metadata && (
            <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
              <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
                <Info className="w-4 h-4 text-gray-400" />
                Analysis Info
              </h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-500">Model</span>
                  <span className="text-[10px] text-gray-400 font-mono">{metadata.model}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-500">Timeframe</span>
                  <span className="text-[10px] text-gray-400 font-mono">{metadata.timeframe}</span>
                </div>
                {metadata.candleDurationSeconds && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-500">Candle Duration</span>
                    <span className="text-[10px] text-gray-400 font-mono">{metadata.candleDurationSeconds}s</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-500">Analyzed At</span>
                  <span className="text-[10px] text-gray-400 font-mono">
                    {new Date(metadata.analyzedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
                {metadata.uploadDelaySeconds !== undefined && metadata.uploadDelaySeconds > 0 && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-500">Processing Delay</span>
                    <span className="text-[10px] text-amber-400 font-mono">{metadata.uploadDelaySeconds}s</span>
                  </div>
                )}
                {metadata.pairHint && (
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-500">Pair Hint</span>
                    <span className="text-[10px] text-gray-400 font-mono">{metadata.pairHint}</span>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ScreenshotAnalyzer;

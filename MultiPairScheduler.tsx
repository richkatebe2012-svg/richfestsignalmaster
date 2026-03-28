import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { OTC_PAIRS } from '@/data/constants';
import { playAlertSound, playExecutionBell } from '@/lib/audioEngine';
import { useMarketClock } from '@/contexts/MarketClockContext';
import { MarketClockDashboard } from './MarketClockWidget';
import {
  ConflictWarningBanner,
  ConflictResolutionPanel,
  ConflictIndicatorBadge,
  detectConflicts,
  PAIR_SWITCH_BUFFER_SECONDS,
} from '@/components/PairConflictDetection';
import type { ConflictGroup, ConflictSlotInfo, ConflictResolution } from '@/components/PairConflictDetection';
import {
  Camera, Upload, Image as ImageIcon, X, Loader2,
  ArrowUpCircle, ArrowDownCircle, Target, Shield, Activity,
  TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, XCircle,
  Eye, Zap, BarChart3, Clock, ChevronDown, ChevronUp,
  Crosshair, Gauge, AlertCircle, FileImage, Trash2, Timer, Play,
  Bell, Volume2, ListOrdered, Flame, Award, Hash, Layers, BellRing,
  GitBranch, Wifi
} from 'lucide-react';


// ─── Types ───────────────────────────────────────────────────────────────────

interface PairSlot {
  id: number;
  imagePreview: string | null;
  imageBase64: string | null;
  pairHint: string;
  status: 'empty' | 'loaded' | 'analyzing' | 'done' | 'error';
  result: PairAnalysisResult | null;
  error: string | null;
  analyzedAt: number | null;
  entryCountdownStart: number | null; // timestamp when countdown started
}

interface PairAnalysisResult {
  signal: 'BUY' | 'SELL' | 'NO_SIGNAL';
  confidence: number;
  pair: string;
  entryTiming: string;
  reasoning: string[];
  summary: string;
  timeSync?: {
    screenshotTime: string;
    currentCandleOpen: string;
    currentCandleClose: string;
    timeRemainingInCandle: number;
    entryTime: string;
    crossoverExpectedAt: string;
    candlesUntilEntry: number;
    timeUntilEntrySeconds: number;
    timeConfidence: string;
    adjustedTimeUntilEntrySeconds?: number;
    adjustedEntryTime?: string;
    timeAdjusted?: boolean;
    isStale?: boolean;
    screenshotAgeSeconds?: number;
  };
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
  };
  riskAssessment: {
    level: string;
    factors: string[];
    recommendation: string;
  };
}

// ─── Helper: Get effective entry seconds ─────────────────────────────────────

function getEffectiveEntrySeconds(result: PairAnalysisResult): number {
  if (!result.timeSync) return 0;
  const ts = result.timeSync;
  if (ts.timeAdjusted && ts.adjustedTimeUntilEntrySeconds !== undefined) {
    return Math.max(0, ts.adjustedTimeUntilEntrySeconds);
  }
  return Math.max(0, ts.timeUntilEntrySeconds || 0);
}

function getEffectiveEntryTime(result: PairAnalysisResult): string {
  if (!result.timeSync) return 'N/A';
  const ts = result.timeSync;
  if (ts.timeAdjusted && ts.adjustedEntryTime) return ts.adjustedEntryTime;
  return ts.entryTime || 'N/A';
}

// ─── Slot Countdown Component (Server-Synced) ───────────────────────────────

const SlotCountdown: React.FC<{
  targetSeconds: number;
  startedAt: number;
  signal: string;
  onPreAlert: () => void;
  onExpired: () => void;
}> = ({ targetSeconds, startedAt, signal, onPreAlert, onExpired }) => {
  const { getSyncedTime } = useMarketClock();
  const [remaining, setRemaining] = useState(() => {
    const elapsed = Math.floor((getSyncedTime() - startedAt) / 1000);
    return Math.max(0, targetSeconds - elapsed);
  });
  const preAlertFiredRef = useRef(false);
  const expiredFiredRef = useRef(false);

  useEffect(() => {
    preAlertFiredRef.current = false;
    expiredFiredRef.current = false;
  }, [targetSeconds, startedAt]);

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((getSyncedTime() - startedAt) / 1000);
      const r = Math.max(0, targetSeconds - elapsed);
      setRemaining(r);

      // 30-second pre-alert
      if (r <= 30 && r > 0 && !preAlertFiredRef.current) {
        preAlertFiredRef.current = true;
        onPreAlert();
      }

      // Expired
      if (r <= 0 && !expiredFiredRef.current) {
        expiredFiredRef.current = true;
        onExpired();
        clearInterval(interval);
      }
    }, 500); // 500ms for smoother updates with synced time
    return () => clearInterval(interval);
  }, [targetSeconds, startedAt, onPreAlert, onExpired, getSyncedTime]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const isUrgent = remaining <= 15 && remaining > 0;
  const isPreAlert = remaining <= 30 && remaining > 15;
  const isExpired = remaining <= 0;

  if (isExpired) {
    return (
      <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg animate-pulse ${
        signal === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'
      }`}>
        <Play className="w-3.5 h-3.5" />
        <span className="text-xs font-black">ENTER NOW</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
      isUrgent ? 'bg-red-500/20 text-red-400 animate-pulse' :
      isPreAlert ? 'bg-amber-500/20 text-amber-400' :
      'bg-white/5 text-gray-300'
    }`}>
      <Timer className="w-3.5 h-3.5" />
      <span className="text-sm font-bold font-mono">
        {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
      </span>
      {isPreAlert && (
        <span className="text-[8px] font-black uppercase ml-1">GET READY</span>
      )}
      {isUrgent && (
        <span className="text-[8px] font-black uppercase ml-1">IMMINENT</span>
      )}
      <Wifi className="w-2.5 h-2.5 text-cyan-400/40" title="Server-synced countdown" />
    </div>
  );
};


// ─── Pre-Alert Banner ────────────────────────────────────────────────────────

const PreAlertBanner: React.FC<{
  alerts: Array<{ slotId: number; pair: string; signal: string; entryTime: string }>;
  onDismiss: (slotId: number) => void;
}> = ({ alerts, onDismiss }) => {
  if (alerts.length === 0) return null;

  return (
    <div className="space-y-2">
      {alerts.map((alert) => (
        <div
          key={alert.slotId}
          className={`flex items-center gap-3 px-4 py-3 rounded-xl border animate-pulse ${
            alert.signal === 'BUY'
              ? 'bg-emerald-500/15 border-emerald-500/30'
              : 'bg-red-500/15 border-red-500/30'
          }`}
        >
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            alert.signal === 'BUY' ? 'bg-emerald-500/20' : 'bg-red-500/20'
          }`}>
            <BellRing className={`w-5 h-5 ${
              alert.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
            } animate-bounce`} />
          </div>
          <div className="flex-1">
            <div className={`text-xs font-black uppercase ${
              alert.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
            }`}>
              GET READY: {alert.pair} {alert.signal} at {alert.entryTime}
            </div>
            <div className="text-[10px] text-gray-400">
              Prepare to enter in 30 seconds — Select pair, set trade amount, focus on execution
            </div>
          </div>
          <button
            onClick={() => onDismiss(alert.slotId)}
            className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 hover:text-white transition-all"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};

// ─── Signal Summary Card ─────────────────────────────────────────────────────

const SignalSummaryCard: React.FC<{
  slot: PairSlot;
  rank: number;
  isBestTrade: boolean;
  conflictBadge?: React.ReactNode;
  isSkipped?: boolean;
  onPreAlert: () => void;
  onExpired: () => void;
  onRemove: () => void;
  onExpand: () => void;
}> = ({ slot, rank, isBestTrade, conflictBadge, isSkipped, onPreAlert, onExpired, onRemove, onExpand }) => {
  const result = slot.result!;
  const isBuy = result.signal === 'BUY';
  const isSell = result.signal === 'SELL';
  const isNoSignal = result.signal === 'NO_SIGNAL';
  const entryTime = getEffectiveEntryTime(result);
  const entrySeconds = getEffectiveEntrySeconds(result);
  const hasTimeSync = result.timeSync && result.timeSync.screenshotTime !== 'not_detected';

  const borderColor = isSkipped
    ? 'border-red-500/10 opacity-50'
    : isBestTrade
    ? isBuy ? 'border-emerald-400 shadow-emerald-500/20 shadow-lg' : 'border-red-400 shadow-red-500/20 shadow-lg'
    : isBuy ? 'border-emerald-500/20' : isSell ? 'border-red-500/20' : 'border-white/10';

  const bgColor = isSkipped
    ? 'bg-[#111827]/60'
    : isBestTrade
    ? isBuy ? 'bg-emerald-500/10' : 'bg-red-500/10'
    : 'bg-[#111827]';

  return (
    <div className={`relative rounded-2xl border overflow-hidden transition-all duration-300 ${borderColor} ${bgColor} ${
      isBestTrade && !isSkipped ? 'ring-1 ring-offset-0 ring-offset-transparent' : ''
    } ${isBestTrade && !isSkipped && isBuy ? 'ring-emerald-500/30' : isBestTrade && !isSkipped && isSell ? 'ring-red-500/30' : ''}`}>


      {/* Best Trade Badge */}
      {isBestTrade && !isNoSignal && (
        <div className="absolute -top-0 left-0 right-0 z-10">
          <div className={`flex items-center justify-center gap-1.5 py-1 text-[9px] font-black uppercase tracking-wider ${
            isBuy ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'
          }`}>
            <Flame className="w-3 h-3" />
            BEST TRADE — HIGHEST CONFIDENCE
            <Flame className="w-3 h-3" />
          </div>
        </div>
      )}

      {/* Rank Badge */}
      <div className={`absolute top-2 left-2 z-10 w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black ${
        rank === 1 ? 'bg-amber-500/30 text-amber-400 border border-amber-500/40' :
        rank === 2 ? 'bg-gray-400/20 text-gray-300 border border-gray-400/30' :
        rank === 3 ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' :
        'bg-white/5 text-gray-500 border border-white/10'
      }`} style={{ marginTop: isBestTrade ? '24px' : '0' }}>
        #{rank}
      </div>

      <div className={`p-4 ${isBestTrade ? 'pt-8' : ''}`}>
        <div className="flex items-start gap-3 ml-9">
          {/* Signal Icon */}
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
            isBuy ? 'bg-emerald-500/20' : isSell ? 'bg-red-500/20' : 'bg-gray-500/20'
          }`}>
            {isBuy ? (
              <ArrowUpCircle className="w-6 h-6 text-emerald-400" />
            ) : isSell ? (
              <ArrowDownCircle className="w-6 h-6 text-red-400" />
            ) : (
              <XCircle className="w-6 h-6 text-gray-400" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-lg font-black ${
                isBuy ? 'text-emerald-400' : isSell ? 'text-red-400' : 'text-gray-400'
              }`}>
                {result.signal}
              </span>
              <span className="text-sm text-white font-bold">{result.pair}</span>
              <span className={`text-sm font-bold font-mono ${
                result.confidence >= 85 ? 'text-emerald-400' :
                result.confidence >= 70 ? 'text-amber-400' : 'text-orange-400'
              }`}>
                {result.confidence}%
              </span>
            </div>

            {/* Entry Time & Countdown */}
            {!isNoSignal && hasTimeSync && (
              <div className="flex items-center gap-3 mt-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <Target className={`w-3.5 h-3.5 ${isBuy ? 'text-emerald-400/60' : 'text-red-400/60'}`} />
                  <span className="text-[10px] text-gray-400 font-mono">Entry: <span className="text-white font-bold">{entryTime}</span></span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Bell className={`w-3.5 h-3.5 text-amber-400/60`} />
                  <span className="text-[10px] text-gray-400 font-mono">Alert: <span className="text-amber-400 font-bold">30s before</span></span>
                </div>
              </div>
            )}

            {/* Summary */}
            <div className="text-[10px] text-gray-500 mt-1.5 line-clamp-2">{result.summary}</div>

            {/* Indicators mini row */}
            <div className="flex items-center gap-2 mt-2 flex-wrap">
              <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border ${
                result.crossoverAnalysis.status === 'confirmed' ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/20' :
                result.crossoverAnalysis.status === 'imminent' ? 'bg-amber-500/15 text-amber-400 border-amber-500/20' :
                result.crossoverAnalysis.status === 'developing' ? 'bg-blue-500/15 text-blue-400 border-blue-500/20' :
                'bg-gray-500/15 text-gray-400 border-gray-500/20'
              }`}>
                {result.crossoverAnalysis.status}
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border ${
                result.riskAssessment.level === 'low' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                result.riskAssessment.level === 'medium' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                'bg-red-500/10 text-red-400 border-red-500/20'
              }`}>
                {result.riskAssessment.level} risk
              </span>
              {result.crossoverAnalysis.quality && result.crossoverAnalysis.quality !== 'weak' && (
                <span className="px-1.5 py-0.5 rounded text-[8px] font-bold uppercase bg-purple-500/10 text-purple-400 border border-purple-500/20">
                  {result.crossoverAnalysis.quality}
                </span>
              )}
              {conflictBadge}
            </div>
          </div>

          {/* Countdown & Actions */}

          <div className="flex flex-col items-end gap-2 flex-shrink-0">
            {!isNoSignal && hasTimeSync && entrySeconds > 0 && slot.entryCountdownStart && (
              <SlotCountdown
                targetSeconds={entrySeconds}
                startedAt={slot.entryCountdownStart}
                signal={result.signal}
                onPreAlert={onPreAlert}
                onExpired={onExpired}
              />
            )}
            <div className="flex items-center gap-1">
              <button
                onClick={onExpand}
                className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 hover:text-white hover:bg-white/10 transition-all"
                title="View details"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onRemove}
                className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-all"
                title="Remove"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Confidence bar */}
        <div className="mt-3 ml-9">
          <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-1000 ${
                result.confidence >= 85 ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' :
                result.confidence >= 70 ? 'bg-gradient-to-r from-amber-500 to-amber-400' :
                result.confidence >= 50 ? 'bg-gradient-to-r from-orange-500 to-orange-400' :
                'bg-gradient-to-r from-red-500 to-red-400'
              }`}
              style={{ width: `${result.confidence}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Upload Slot Component ───────────────────────────────────────────────────

const UploadSlot: React.FC<{
  slot: PairSlot;
  onFileSelect: (slotId: number, file: File) => void;
  onPairChange: (slotId: number, pair: string) => void;
  onRemove: (slotId: number) => void;
}> = ({ slot, onFileSelect, onPairChange, onRemove }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) onFileSelect(slot.id, file);
  }, [slot.id, onFileSelect]);

  return (
    <div className={`bg-[#111827] border rounded-xl overflow-hidden transition-all ${
      slot.status === 'loaded' ? 'border-violet-500/30' :
      slot.status === 'analyzing' ? 'border-amber-500/30' :
      slot.status === 'done' ? (slot.result?.signal === 'BUY' ? 'border-emerald-500/30' : slot.result?.signal === 'SELL' ? 'border-red-500/30' : 'border-gray-500/20') :
      slot.status === 'error' ? 'border-red-500/30' :
      'border-white/5'
    }`}>
      {/* Slot header */}
      <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-5 h-5 rounded flex items-center justify-center text-[9px] font-black ${
            slot.status === 'done' && slot.result?.signal === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' :
            slot.status === 'done' && slot.result?.signal === 'SELL' ? 'bg-red-500/20 text-red-400' :
            slot.status === 'analyzing' ? 'bg-amber-500/20 text-amber-400' :
            slot.imagePreview ? 'bg-violet-500/20 text-violet-400' :
            'bg-white/5 text-gray-500'
          }`}>
            {slot.id}
          </div>
          <span className="text-[10px] text-gray-400 font-bold">Pair {slot.id}</span>
          {slot.status === 'analyzing' && <Loader2 className="w-3 h-3 text-amber-400 animate-spin" />}
          {slot.status === 'done' && slot.result?.signal !== 'NO_SIGNAL' && (
            <span className={`text-[9px] font-black ${
              slot.result?.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
            }`}>
              {slot.result?.signal}
            </span>
          )}
        </div>
        {slot.imagePreview && (
          <button onClick={() => onRemove(slot.id)} className="text-gray-500 hover:text-red-400 transition-all">
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="p-2.5">
        {!slot.imagePreview ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border border-dashed rounded-lg p-4 text-center cursor-pointer transition-all ${
              isDragging ? 'border-violet-400 bg-violet-500/10' : 'border-white/10 hover:border-violet-400/50'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => e.target.files?.[0] && onFileSelect(slot.id, e.target.files[0])}
              className="hidden"
            />
            <Upload className={`w-6 h-6 mx-auto mb-1.5 ${isDragging ? 'text-violet-400' : 'text-gray-600'}`} />
            <p className="text-[10px] text-gray-500">Drop or click</p>
          </div>
        ) : (
          <div className="relative">
            <img
              src={slot.imagePreview}
              alt={`Pair ${slot.id}`}
              className="w-full h-20 object-cover rounded-lg"
            />
            {slot.status === 'analyzing' && (
              <div className="absolute inset-0 bg-black/60 rounded-lg flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-violet-400 animate-spin" />
              </div>
            )}
            {slot.status === 'done' && slot.result && (
              <div className={`absolute inset-0 rounded-lg flex items-center justify-center ${
                slot.result.signal === 'BUY' ? 'bg-emerald-500/30' :
                slot.result.signal === 'SELL' ? 'bg-red-500/30' : 'bg-gray-500/30'
              }`}>
                <div className="text-center">
                  <div className={`text-lg font-black ${
                    slot.result.signal === 'BUY' ? 'text-emerald-400' :
                    slot.result.signal === 'SELL' ? 'text-red-400' : 'text-gray-400'
                  }`}>
                    {slot.result.signal === 'NO_SIGNAL' ? 'NO SIG' : slot.result.signal}
                  </div>
                  <div className="text-[10px] text-white font-bold">{slot.result.confidence}%</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Pair selector */}
        <select
          value={slot.pairHint}
          onChange={(e) => onPairChange(slot.id, e.target.value)}
          className="w-full mt-2 px-2 py-1.5 bg-[#0a0e17] border border-white/10 rounded-lg text-[10px] text-white focus:outline-none focus:border-violet-500/50 appearance-none cursor-pointer"
        >
          <option value="">Auto-detect</option>
          {OTC_PAIRS.map(pair => (
            <option key={pair} value={pair}>{pair}</option>
          ))}
        </select>
      </div>
    </div>
  );
};

// ─── Expanded Detail Modal ───────────────────────────────────────────────────

const ExpandedDetail: React.FC<{
  slot: PairSlot;
  onClose: () => void;
}> = ({ slot, onClose }) => {
  const result = slot.result;
  if (!result) return null;

  const isBuy = result.signal === 'BUY';
  const isSell = result.signal === 'SELL';
  const entryTime = getEffectiveEntryTime(result);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-[#0d1117] border border-white/10 rounded-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className={`px-5 py-4 border-b flex items-center justify-between ${
          isBuy ? 'border-emerald-500/20' : isSell ? 'border-red-500/20' : 'border-white/5'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              isBuy ? 'bg-emerald-500/20' : isSell ? 'bg-red-500/20' : 'bg-gray-500/20'
            }`}>
              {isBuy ? <ArrowUpCircle className="w-5 h-5 text-emerald-400" /> :
               isSell ? <ArrowDownCircle className="w-5 h-5 text-red-400" /> :
               <XCircle className="w-5 h-5 text-gray-400" />}
            </div>
            <div>
              <div className={`text-lg font-black ${isBuy ? 'text-emerald-400' : isSell ? 'text-red-400' : 'text-gray-400'}`}>
                {result.signal} — {result.pair}
              </div>
              <div className="text-[10px] text-gray-500">Confidence: {result.confidence}% | Entry: {entryTime}</div>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-gray-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Screenshot */}
          {slot.imagePreview && (
            <img src={slot.imagePreview} alt="" className="w-full max-h-48 object-contain rounded-xl border border-white/10" />
          )}

          {/* Summary */}
          <div className="text-sm text-gray-300">{result.summary}</div>

          {/* Reasoning */}
          <div>
            <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-2">Signal Reasoning</div>
            <div className="space-y-1.5">
              {result.reasoning.map((r, i) => (
                <div key={i} className="flex items-start gap-2">
                  <CheckCircle2 className={`w-3.5 h-3.5 flex-shrink-0 mt-0.5 ${
                    isBuy ? 'text-emerald-400' : isSell ? 'text-red-400' : 'text-gray-400'
                  }`} />
                  <span className="text-[11px] text-gray-300">{r}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Indicators */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 bg-blue-500/5 border border-blue-500/15 rounded-xl text-center">
              <div className="text-[8px] text-gray-500 uppercase mb-1">AI Score A</div>
              <div className="text-xs font-bold text-blue-400 font-mono">{result.indicators.estimatedTma7}</div>
            </div>
            <div className="p-3 bg-cyan-500/5 border border-cyan-500/15 rounded-xl text-center">
              <div className="text-[8px] text-gray-500 uppercase mb-1">AI Score B</div>
              <div className="text-xs font-bold text-cyan-400 font-mono">{result.indicators.estimatedEma9}</div>
            </div>
            <div className="p-3 bg-amber-500/5 border border-amber-500/15 rounded-xl text-center">
              <div className="text-[8px] text-gray-500 uppercase mb-1">AI Filter</div>
              <div className="text-xs font-bold text-amber-400 font-mono">{result.indicators.estimatedDemarker}</div>
            </div>

          </div>

          {/* Risk */}
          <div className={`p-3 rounded-xl border ${
            result.riskAssessment.level === 'low' ? 'bg-emerald-500/5 border-emerald-500/15' :
            result.riskAssessment.level === 'medium' ? 'bg-amber-500/5 border-amber-500/15' :
            'bg-red-500/5 border-red-500/15'
          }`}>
            <div className="text-[10px] text-gray-500 uppercase font-bold mb-1">Risk Assessment</div>
            <div className="text-xs text-gray-300">{result.riskAssessment.recommendation}</div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Main Component ──────────────────────────────────────────────────────────

const MultiPairScheduler: React.FC = () => {
  const [slots, setSlots] = useState<PairSlot[]>(
    Array.from({ length: 5 }, (_, i) => ({
      id: i + 1,
      imagePreview: null,
      imageBase64: null,
      pairHint: '',
      status: 'empty',
      result: null,
      error: null,
      analyzedAt: null,
      entryCountdownStart: null,
    }))
  );

  const [isAnalyzingAll, setIsAnalyzingAll] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [preAlerts, setPreAlerts] = useState<Array<{ slotId: number; pair: string; signal: string; entryTime: string }>>([]);
  const [expandedSlotId, setExpandedSlotId] = useState<number | null>(null);
  const [selectedTimeframe, setSelectedTimeframe] = useState('1m');
  const [showExecutionOrder, setShowExecutionOrder] = useState(true);

  // ─── Conflict Detection State ──────────────────────────────────────────────
  const [conflicts, setConflicts] = useState<ConflictGroup[]>([]);
  const [showConflictDetails, setShowConflictDetails] = useState(false);
  const [appliedConflictGroupIds, setAppliedConflictGroupIds] = useState<Set<string>>(new Set());
  const [skippedSlotIds, setSkippedSlotIds] = useState<Set<number>>(new Set());

  // Get analyzed slots sorted by priority (confidence)
  const analyzedSlots = useMemo(() => {
    return slots
      .filter(s => s.status === 'done' && s.result && s.result.signal !== 'NO_SIGNAL')
      .sort((a, b) => (b.result!.confidence) - (a.result!.confidence));
  }, [slots]);

  // Best trade = highest confidence
  const bestTradeSlotId = useMemo(() => {
    if (analyzedSlots.length === 0) return null;
    return analyzedSlots[0].id;
  }, [analyzedSlots]);

  // Execution order (sorted by entry time proximity)
  const executionOrder = useMemo(() => {
    return [...analyzedSlots].sort((a, b) => {
      const aSeconds = getEffectiveEntrySeconds(a.result!);
      const bSeconds = getEffectiveEntrySeconds(b.result!);
      return aSeconds - bSeconds;
    });
  }, [analyzedSlots]);

  // ─── Conflict Detection Engine ─────────────────────────────────────────────
  useEffect(() => {
    if (analyzedSlots.length < 2) {
      setConflicts([]);
      setAppliedConflictGroupIds(new Set());
      setSkippedSlotIds(new Set());
      return;
    }
    // Build ConflictSlotInfo from analyzed slots
    const slotInfos: ConflictSlotInfo[] = analyzedSlots
      .filter(s => s.entryCountdownStart && s.result?.timeSync)
      .map(s => {
        const result = s.result!;
        const entrySeconds = getEffectiveEntrySeconds(result);
        const absoluteEntryMs = s.entryCountdownStart! + (entrySeconds * 1000);
        return {
          slotId: s.id,
          pair: result.pair,
          signal: result.signal as 'BUY' | 'SELL',
          confidence: result.confidence,
          riskLevel: result.riskAssessment.level,
          entrySeconds,
          absoluteEntryMs,
          countdownStart: s.entryCountdownStart!,
          originalEntryTime: getEffectiveEntryTime(result),
        };
      });
    const detected = detectConflicts(slotInfos);
    setConflicts(detected);
    // Reset applied state when conflicts change
    setAppliedConflictGroupIds(new Set());
    setSkippedSlotIds(new Set());
  }, [analyzedSlots]);

  // ─── Conflict Handlers ─────────────────────────────────────────────────────
  const handleAutoResolveAll = useCallback(() => {
    const newApplied = new Set<string>();
    const newSkipped = new Set<number>();
    conflicts.forEach(group => {
      newApplied.add(group.id);
      group.resolutions.forEach(res => {
        if (res.action === 'SKIP') {
          newSkipped.add(res.slotId);
        }
        if (res.action === 'DELAY' && res.delaySeconds > 0) {
          // Adjust the countdown timer for delayed slots
          setSlots(prev => prev.map(s => {
            if (s.id !== res.slotId || !s.result?.timeSync) return s;
            const currentEntry = getEffectiveEntrySeconds(s.result);
            return {
              ...s,
              result: {
                ...s.result,
                timeSync: {
                  ...s.result.timeSync!,
                  adjustedTimeUntilEntrySeconds: currentEntry + res.delaySeconds,
                  adjustedEntryTime: res.adjustedEntryTime,
                  timeAdjusted: true,
                },
              },
            };
          }));
        }
      });
    });
    setAppliedConflictGroupIds(newApplied);
    setSkippedSlotIds(newSkipped);
    setShowConflictDetails(true);
    try { playAlertSound('digital_chime', 'BUY', 0.5); } catch {}
  }, [conflicts]);

  const handleApplyResolution = useCallback((groupId: string, resolutions: ConflictResolution[]) => {
    setAppliedConflictGroupIds(prev => new Set([...prev, groupId]));
    const newSkipped = new Set(skippedSlotIds);
    resolutions.forEach(res => {
      if (res.action === 'SKIP') newSkipped.add(res.slotId);
      if (res.action === 'DELAY' && res.delaySeconds > 0) {
        setSlots(prev => prev.map(s => {
          if (s.id !== res.slotId || !s.result?.timeSync) return s;
          const currentEntry = getEffectiveEntrySeconds(s.result);
          return {
            ...s,
            result: {
              ...s.result,
              timeSync: {
                ...s.result.timeSync!,
                adjustedTimeUntilEntrySeconds: currentEntry + res.delaySeconds,
                adjustedEntryTime: res.adjustedEntryTime,
                timeAdjusted: true,
              },
            },
          };
        }));
      }
    });
    setSkippedSlotIds(newSkipped);
  }, [skippedSlotIds]);

  const handleDismissConflict = useCallback((groupId: string) => {
    setConflicts(prev => prev.filter(g => g.id !== groupId));
  }, []);

  // Stats
  const totalAnalyzed = slots.filter(s => s.status === 'done').length;
  const buyCount = analyzedSlots.filter(s => s.result!.signal === 'BUY').length;
  const sellCount = analyzedSlots.filter(s => s.result!.signal === 'SELL').length;
  const avgConfidence = analyzedSlots.length > 0
    ? Math.round(analyzedSlots.reduce((sum, s) => sum + s.result!.confidence, 0) / analyzedSlots.length)
    : 0;
  const loadedCount = slots.filter(s => s.imagePreview !== null).length;

  // Handle file select for a slot
  const handleFileSelect = useCallback((slotId: number, file: File) => {
    if (!file.type.startsWith('image/')) return;
    if (file.size > 10 * 1024 * 1024) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      setSlots(prev => prev.map(s =>
        s.id === slotId
          ? { ...s, imagePreview: base64, imageBase64: base64, status: 'loaded', result: null, error: null, analyzedAt: null, entryCountdownStart: null }
          : s
      ));
    };
    reader.readAsDataURL(file);
  }, []);

  // Handle pair hint change
  const handlePairChange = useCallback((slotId: number, pair: string) => {
    setSlots(prev => prev.map(s =>
      s.id === slotId ? { ...s, pairHint: pair } : s
    ));
  }, []);

  // Remove slot image
  const handleRemoveSlot = useCallback((slotId: number) => {
    setSlots(prev => prev.map(s =>
      s.id === slotId
        ? { ...s, imagePreview: null, imageBase64: null, status: 'empty', result: null, error: null, pairHint: '', analyzedAt: null, entryCountdownStart: null }
        : s
    ));
    setPreAlerts(prev => prev.filter(a => a.slotId !== slotId));
  }, []);

  // Analyze a single slot
  const analyzeSlot = useCallback(async (slot: PairSlot): Promise<PairAnalysisResult | null> => {
    if (!slot.imageBase64) return null;

    try {
      const uploadTimestamp = new Date().toISOString();
      const { data, error: fnError } = await supabase.functions.invoke('analyze-screenshot', {
        body: {
          imageBase64: slot.imageBase64,
          timeframe: selectedTimeframe,
          pairHint: slot.pairHint || undefined,
          uploadTimestamp,
        },
      });

      if (fnError) throw fnError;
      const responseData = data?.data || data;

      if (responseData?.success && responseData.analysis) {
        return responseData.analysis as PairAnalysisResult;
      }
      return null;
    } catch (err: any) {
      console.error(`Analysis error for slot ${slot.id}:`, err);
      return null;
    }
  }, [selectedTimeframe]);

  // Analyze all loaded slots
  const analyzeAllSlots = useCallback(async () => {
    const loadedSlots = slots.filter(s => s.imageBase64 && s.status !== 'analyzing');
    if (loadedSlots.length === 0) return;

    setIsAnalyzingAll(true);
    setAnalysisProgress(0);
    setPreAlerts([]);

    // Mark all as analyzing
    setSlots(prev => prev.map(s =>
      s.imageBase64 ? { ...s, status: 'analyzing', result: null, error: null, entryCountdownStart: null } : s
    ));

    // Analyze each slot sequentially (to avoid overwhelming the API)
    let completed = 0;
    for (const slot of loadedSlots) {
      try {
        const result = await analyzeSlot(slot);
        const now = Date.now();
        setSlots(prev => prev.map(s =>
          s.id === slot.id
            ? {
                ...s,
                status: result ? 'done' : 'error',
                result: result || null,
                error: result ? null : 'Analysis failed',
                analyzedAt: now,
                entryCountdownStart: result && result.signal !== 'NO_SIGNAL' ? now : null,
              }
            : s
        ));
      } catch {
        setSlots(prev => prev.map(s =>
          s.id === slot.id ? { ...s, status: 'error', error: 'Analysis failed' } : s
        ));
      }
      completed++;
      setAnalysisProgress(Math.round((completed / loadedSlots.length) * 100));
    }

    setIsAnalyzingAll(false);

    // Play completion sound
    try {
      playAlertSound('digital_chime', 'BUY', 0.6);
    } catch {}
  }, [slots, analyzeSlot]);

  // Pre-alert handler
  const handlePreAlert = useCallback((slotId: number) => {
    const slot = slots.find(s => s.id === slotId);
    if (!slot?.result || slot.result.signal === 'NO_SIGNAL') return;

    const entryTime = getEffectiveEntryTime(slot.result);

    setPreAlerts(prev => {
      if (prev.some(a => a.slotId === slotId)) return prev;
      return [...prev, {
        slotId,
        pair: slot.result!.pair,
        signal: slot.result!.signal,
        entryTime,
      }];
    });

    // Play pre-alert sound
    try {
      playAlertSound('alarm_urgent', slot.result.signal as 'BUY' | 'SELL', 0.85);
    } catch {}
  }, [slots]);

  // Entry expired handler
  const handleEntryExpired = useCallback((slotId: number) => {
    const slot = slots.find(s => s.id === slotId);
    if (!slot?.result || slot.result.signal === 'NO_SIGNAL') return;

    // Play execution bell
    try {
      playExecutionBell(0.9);
    } catch {}
  }, [slots]);

  // Dismiss pre-alert
  const handleDismissPreAlert = useCallback((slotId: number) => {
    setPreAlerts(prev => prev.filter(a => a.slotId !== slotId));
  }, []);

  const expandedSlot = expandedSlotId ? slots.find(s => s.id === expandedSlotId) : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-bold text-white flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 flex items-center justify-center">
              <Layers className="w-5 h-5 text-orange-400" />
            </div>
            Multi-Pair Signal Scheduler
          </h1>
          <p className="text-xs text-gray-500 mt-1 ml-[52px]">
            Upload up to 5 currency pair screenshots — AI analyzes each independently with exact entry timing & 30-second pre-alerts
          </p>
        </div>
        {totalAnalyzed > 0 && (
          <div className="flex items-center gap-2">
            {buyCount > 0 && (
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                {buyCount} BUY
              </span>
            )}
            {sellCount > 0 && (
              <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-red-500/15 text-red-400 border border-red-500/20">
                {sellCount} SELL
              </span>
            )}
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-violet-500/15 text-violet-400 border border-violet-500/20">
              Avg: {avgConfidence}%
            </span>
          </div>
        )}
      </div>

      {/* Info Banner */}
      <div className="flex items-start gap-3 px-4 py-3 bg-gradient-to-r from-orange-500/5 to-red-500/5 border border-orange-500/15 rounded-xl">
        <Zap className="w-5 h-5 text-orange-400 flex-shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-bold text-orange-400 mb-1">5-Pair Smart Execution System</div>
          <div className="text-[11px] text-gray-400 leading-relaxed">
            Upload screenshots of different currency pairs. The AI analyzes each independently, predicts exact entry times, 
            ranks by <span className="text-amber-400 font-semibold">confidence</span>, and alerts you <span className="text-red-400 font-semibold">30 seconds before</span> each 
            entry. Execute trades in the <span className="text-emerald-400 font-semibold">optimal sequence</span>.
          </div>
        </div>
      </div>

      {/* Pre-Alert Banners */}
      <PreAlertBanner alerts={preAlerts} onDismiss={handleDismissPreAlert} />

      {/* Upload Slots Grid */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-violet-400" />
            <span className="text-sm font-bold text-white">Screenshot Slots</span>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-violet-500/20 text-violet-400 border border-violet-500/30">
              {loadedCount}/5 loaded
            </span>
          </div>
          <select
            value={selectedTimeframe}
            onChange={(e) => setSelectedTimeframe(e.target.value)}
            className="px-3 py-1.5 bg-[#0a0e17] border border-white/10 rounded-lg text-[10px] text-white focus:outline-none focus:border-violet-500/50 appearance-none cursor-pointer"
          >
            <option value="1m">1 Min Candles</option>
            <option value="5m">5 Min Candles</option>
            <option value="15m">15 Min Candles</option>
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {slots.map(slot => (
            <UploadSlot
              key={slot.id}
              slot={slot}
              onFileSelect={handleFileSelect}
              onPairChange={handlePairChange}
              onRemove={handleRemoveSlot}
            />
          ))}
        </div>
      </div>

      {/* Analyze Button */}
      <div className="flex items-center gap-3">
        <button
          onClick={analyzeAllSlots}
          disabled={loadedCount === 0 || isAnalyzingAll}
          className="flex-1 py-3.5 bg-gradient-to-r from-orange-500 to-red-500 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-orange-500/25 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
        >
          {isAnalyzingAll ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Analyzing {loadedCount} Pairs... ({analysisProgress}%)
            </>
          ) : (
            <>
              <Eye className="w-4 h-4" />
              Analyze All {loadedCount} Pair{loadedCount !== 1 ? 's' : ''}
            </>
          )}
        </button>

        {isAnalyzingAll && (
          <div className="w-32">
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-orange-500 to-red-500 rounded-full transition-all duration-500"
                style={{ width: `${analysisProgress}%` }}
              />
            </div>
            <div className="text-[9px] text-gray-500 text-center mt-1">{analysisProgress}% complete</div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* SIGNAL SUMMARY DASHBOARD                                               */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}

      {analyzedSlots.length > 0 && (
        <div className="space-y-4">
          {/* ─── Conflict Warning Banner ─────────────────────────────────── */}
          <ConflictWarningBanner
            conflicts={conflicts}
            onViewDetails={() => setShowConflictDetails(true)}
            onAutoResolve={handleAutoResolveAll}
          />

          {/* ─── Conflict Resolution Panel ───────────────────────────────── */}
          <ConflictResolutionPanel
            conflicts={conflicts}
            isOpen={showConflictDetails}
            onToggle={() => setShowConflictDetails(!showConflictDetails)}
            onApplyResolution={handleApplyResolution}
            onDismissConflict={handleDismissConflict}
            appliedGroupIds={appliedConflictGroupIds}
          />

          {/* Dashboard Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-amber-400" />
              <span className="text-lg font-bold text-white">Signal Summary</span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                {analyzedSlots.length} SIGNAL{analyzedSlots.length !== 1 ? 'S' : ''}
              </span>
            </div>
          </div>

          {/* Priority-Ranked Signal Cards */}
          <div className="space-y-3">
            {analyzedSlots.map((slot, index) => (
              <SignalSummaryCard
                key={slot.id}
                slot={slot}
                rank={index + 1}
                isBestTrade={slot.id === bestTradeSlotId}
                isSkipped={skippedSlotIds.has(slot.id)}
                conflictBadge={
                  conflicts.length > 0 ? (
                    <ConflictIndicatorBadge
                      slotId={slot.id}
                      conflicts={conflicts}
                      appliedGroupIds={appliedConflictGroupIds}
                    />
                  ) : undefined
                }
                onPreAlert={() => handlePreAlert(slot.id)}
                onExpired={() => handleEntryExpired(slot.id)}
                onRemove={() => handleRemoveSlot(slot.id)}
                onExpand={() => setExpandedSlotId(slot.id)}
              />
            ))}
          </div>


          {/* Execution Sequence */}
          {executionOrder.length > 1 && (
            <div className="bg-[#0d1117] border border-amber-500/20 rounded-2xl overflow-hidden">
              <button
                onClick={() => setShowExecutionOrder(!showExecutionOrder)}
                className="w-full px-5 py-3 border-b border-amber-500/10 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2">
                  <ListOrdered className="w-4 h-4 text-amber-400" />
                  <span className="text-sm font-bold text-white">Execution Sequence</span>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                    OPTIMIZED ORDER
                  </span>
                </div>
                {showExecutionOrder ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
              </button>

              {showExecutionOrder && (
                <div className="p-5">
                  <div className="text-[10px] text-gray-500 mb-3">
                    Execute trades in this order based on entry time proximity and confidence:
                  </div>
                  <div className="relative">
                    {/* Connecting line */}
                    <div className="absolute left-[18px] top-4 bottom-4 w-0.5 bg-gradient-to-b from-amber-500/40 to-emerald-500/40" />

                    <div className="space-y-3">
                      {executionOrder.map((slot, i) => {
                        const result = slot.result!;
                        const isBuy = result.signal === 'BUY';
                        const entryTime = getEffectiveEntryTime(result);
                        const entrySeconds = getEffectiveEntrySeconds(result);
                        const minutes = Math.floor(entrySeconds / 60);
                        const seconds = entrySeconds % 60;

                        return (
                          <div key={slot.id} className="flex items-center gap-3 relative">
                            {/* Step number */}
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 z-10 text-xs font-black ${
                              i === 0 ? (isBuy ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40' : 'bg-red-500/20 text-red-400 border border-red-500/40') :
                              'bg-white/5 text-gray-400 border border-white/10'
                            }`}>
                              {i + 1}
                            </div>

                            {/* Content */}
                            <div className={`flex-1 flex items-center justify-between p-3 rounded-xl border ${
                              i === 0 ? (isBuy ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-red-500/5 border-red-500/20') :
                              'bg-white/[0.02] border-white/5'
                            }`}>
                              <div className="flex items-center gap-2">
                                <span className={`text-sm font-black ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>
                                  {result.signal}
                                </span>
                                <span className="text-xs text-white font-bold">{result.pair}</span>
                                <span className={`text-xs font-bold font-mono ${
                                  result.confidence >= 85 ? 'text-emerald-400' : 'text-amber-400'
                                }`}>
                                  {result.confidence}%
                                </span>
                                {i === 0 && (
                                  <span className="px-1.5 py-0.5 rounded text-[7px] font-black uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                    FIRST
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] text-gray-500 font-mono">
                                  Entry: {entryTime}
                                </span>
                                {entrySeconds > 0 && (
                                  <span className="text-[10px] text-amber-400 font-mono font-bold">
                                    {minutes > 0 ? `${minutes}m ` : ''}{seconds}s
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Stats Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#111827] border border-white/5 rounded-xl p-4 text-center">
              <div className="text-[9px] text-gray-500 uppercase mb-1">Pairs Analyzed</div>
              <div className="text-2xl font-black text-white">{totalAnalyzed}</div>
            </div>
            <div className="bg-[#111827] border border-white/5 rounded-xl p-4 text-center">
              <div className="text-[9px] text-gray-500 uppercase mb-1">Active Signals</div>
              <div className="text-2xl font-black text-violet-400">{analyzedSlots.length}</div>
            </div>
            <div className="bg-[#111827] border border-white/5 rounded-xl p-4 text-center">
              <div className="text-[9px] text-gray-500 uppercase mb-1">Avg Confidence</div>
              <div className={`text-2xl font-black ${
                avgConfidence >= 85 ? 'text-emerald-400' : avgConfidence >= 70 ? 'text-amber-400' : 'text-orange-400'
              }`}>{avgConfidence}%</div>
            </div>
            <div className="bg-[#111827] border border-white/5 rounded-xl p-4 text-center">
              <div className="text-[9px] text-gray-500 uppercase mb-1">Best Trade</div>
              <div className={`text-lg font-black ${
                analyzedSlots[0]?.result?.signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
              }`}>
                {analyzedSlots[0]?.result?.pair || 'N/A'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty state when no signals yet */}
      {totalAnalyzed === 0 && !isAnalyzingAll && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-8 text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-orange-500/20 to-red-500/20 border border-orange-500/30 flex items-center justify-center mb-4">
            <Layers className="w-8 h-8 text-orange-400/60" />
          </div>
          <h3 className="text-sm font-bold text-white mb-2">No Signals Yet</h3>
          <p className="text-[11px] text-gray-500 max-w-md mx-auto leading-relaxed">
            Upload 1-5 currency pair screenshots above, then click "Analyze All" to generate signals with exact entry timing, 
            priority ranking, and 30-second pre-execution alerts.
          </p>

          {/* How it works */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg mx-auto">
            {[
              { icon: Camera, label: 'Upload 1-5 Screenshots', desc: 'Different currency pairs', color: 'text-violet-400', bg: 'bg-violet-500/10' },
              { icon: Eye, label: 'AI Analyzes Each', desc: 'Independent time-synced analysis', color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
              { icon: Bell, label: '30s Pre-Alert', desc: 'Sound alert before each entry', color: 'text-amber-400', bg: 'bg-amber-500/10' },
            ].map((item, i) => (
              <div key={i} className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                <div className={`w-8 h-8 rounded-lg ${item.bg} flex items-center justify-center mx-auto mb-2`}>
                  <item.icon className={`w-4 h-4 ${item.color}`} />
                </div>
                <div className={`text-[10px] font-bold ${item.color} mb-0.5`}>{item.label}</div>
                <div className="text-[9px] text-gray-500">{item.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Right sidebar info (inline for this view) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Strategy */}
        <div className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border border-orange-500/20 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-400" />
            Execution Strategy
          </h3>
          <div className="space-y-2 text-[11px] text-gray-400 leading-relaxed">
            {[
              'Analyze now — Predict future — Alert before — Execute on time',
              'Each pair analyzed independently with full time synchronization',
              'Signals ranked by confidence % and momentum strength',
              '30-second pre-alert gives you time to prepare',
              'Execute in optimal sequence: highest confidence first',
              'Eliminates emotional and late entries completely',
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3 h-3 text-orange-400 flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Smart Validity */}
        <div className="bg-gradient-to-br from-cyan-500/10 to-blue-500/10 border border-cyan-500/20 rounded-2xl p-5">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <Shield className="w-4 h-4 text-cyan-400" />
            Smart Validity Control
          </h3>
          <div className="space-y-2 text-[11px] text-gray-400 leading-relaxed">
            {[
              'Real-time synchronization tracks live clock',
              'Matches predicted entry times precisely',
              'Triggers alerts at exactly 30 seconds before entry',
              'If conditions weaken, signal accuracy adjusts',
              'Stale screenshots auto-detected with warnings',
              'Multiple pairs handled simultaneously',
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2">
                <CheckCircle2 className="w-3 h-3 text-cyan-400 flex-shrink-0 mt-0.5" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Expanded Detail Modal */}
      {expandedSlot && expandedSlot.result && (
        <ExpandedDetail
          slot={expandedSlot}
          onClose={() => setExpandedSlotId(null)}
        />
      )}
    </div>
  );
};

export default MultiPairScheduler;

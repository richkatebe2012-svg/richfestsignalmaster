import React, { useState, useEffect, useCallback } from 'react';
import {
  ArrowUpCircle, ArrowDownCircle, Target, Timer, X, Zap,
  TrendingUp, TrendingDown, Clock, AlertTriangle, Eye,
  Volume2, Radio, Crosshair, ChevronRight, Maximize2, Minimize2,
  Hourglass
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface AutoSignalEntry {
  id: string;
  result: {
    signal: 'BUY' | 'SELL' | 'NO_SIGNAL';
    confidence: number;
    pair: string;
    entryTiming: string;
    reasoning: string[];
    summary: string;
    timeSync?: {
      screenshotTime: string;
      entryTime: string;
      timeUntilEntrySeconds: number;
      adjustedTimeUntilEntrySeconds?: number;
      adjustedEntryTime?: string;
      timeAdjusted?: boolean;
      candlesUntilEntry: number;
      crossoverExpectedAt: string;
      isStale?: boolean;
    };
    crossoverAnalysis: {
      status: string;
      type: string;
      quality: string;
    };
    indicators: {
      estimatedTma7: string;
      estimatedEma9: string;
    };
  };
  imagePreview: string;
  timestamp: number; // ms since epoch
  countdownStartSeconds: number;
}

const SIGNAL_DISPLAY_DURATION = 60; // 60 seconds display per signal

// ─── 60-Second Display Countdown Bar ─────────────────────────────────────────

const DisplayCountdownBar: React.FC<{
  appearedAt: number;
  signal: string;
  onExpired?: () => void;
}> = ({ appearedAt, signal, onExpired }) => {
  const [remaining, setRemaining] = useState(() => {
    const elapsed = Math.floor((Date.now() - appearedAt) / 1000);
    return Math.max(0, SIGNAL_DISPLAY_DURATION - elapsed);
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - appearedAt) / 1000);
      const r = Math.max(0, SIGNAL_DISPLAY_DURATION - elapsed);
      setRemaining(r);
      if (r <= 0) {
        clearInterval(interval);
        onExpired?.();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [appearedAt, onExpired]);

  const progress = (remaining / SIGNAL_DISPLAY_DURATION) * 100;
  const isUrgent = remaining <= 15;
  const isCritical = remaining <= 5;
  const isBuy = signal === 'BUY';

  const barColor = isCritical
    ? 'from-red-500 to-red-400'
    : isUrgent
    ? 'from-amber-500 to-yellow-400'
    : isBuy
    ? 'from-emerald-500 to-emerald-400'
    : 'from-red-500 to-pink-400';

  return (
    <div className="w-full mt-2 pt-2 border-t border-white/5">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1">
          <Hourglass className={`w-2.5 h-2.5 ${
            isCritical ? 'text-red-400 animate-pulse' :
            isUrgent ? 'text-amber-400 animate-pulse' :
            'text-gray-500'
          }`} />
          <span className={`text-[8px] font-bold ${
            isCritical ? 'text-red-400' :
            isUrgent ? 'text-amber-400' : 'text-gray-500'
          }`}>
            {remaining <= 0 ? 'EXPIRED' :
             isCritical ? `Expiring ${remaining}s` :
             isUrgent ? `${remaining}s left` :
             `Display: ${remaining}s`}
          </span>
        </div>
        <span className={`text-[8px] font-mono font-bold ${
          isCritical ? 'text-red-400' :
          isUrgent ? 'text-amber-400' : 'text-gray-600'
        }`}>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </span>
      </div>
      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-1000 ease-linear ${
            isCritical ? 'animate-pulse' : ''
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};

// ─── Mini Countdown (entry timer) ────────────────────────────────────────────

const MiniCountdown: React.FC<{
  targetSeconds: number;
  startedAt: number;
  signal: string;
}> = ({ targetSeconds, startedAt, signal }) => {
  const [remaining, setRemaining] = useState(() => {
    const elapsed = Math.floor((Date.now() - startedAt) / 1000);
    return Math.max(0, targetSeconds - elapsed);
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      const r = Math.max(0, targetSeconds - elapsed);
      setRemaining(r);
      if (r <= 0) clearInterval(interval);
    }, 1000);
    return () => clearInterval(interval);
  }, [targetSeconds, startedAt]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const isUrgent = remaining <= 15 && remaining > 0;
  const isExpired = remaining <= 0;

  if (isExpired) {
    return (
      <span className={`text-xs font-black font-mono animate-pulse ${
        signal === 'BUY' ? 'text-emerald-400' : 'text-red-400'
      }`}>
        NOW
      </span>
    );
  }

  return (
    <span className={`text-xs font-bold font-mono ${
      isUrgent ? 'text-red-400 animate-pulse' : 'text-amber-400'
    }`}>
      {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
    </span>
  );
};

// ─── Mini Signal Card ────────────────────────────────────────────────────────

const MiniSignalCard: React.FC<{
  entry: AutoSignalEntry;
  isStrongest: boolean;
  onDismiss: (id: string) => void;
  onExpand: (entry: AutoSignalEntry) => void;
  index: number;
}> = ({ entry, isStrongest, onDismiss, onExpand, index }) => {
  const { result } = entry;
  const isBuy = result.signal === 'BUY';
  const isSell = result.signal === 'SELL';
  const isNoSignal = result.signal === 'NO_SIGNAL';

  const entryTime = result.timeSync?.timeAdjusted
    ? result.timeSync.adjustedEntryTime || result.timeSync.entryTime
    : result.timeSync?.entryTime || 'N/A';

  const borderColor = isStrongest
    ? isBuy ? 'border-emerald-400 shadow-emerald-500/20 shadow-lg' : isSell ? 'border-red-400 shadow-red-500/20 shadow-lg' : 'border-gray-500/30'
    : isBuy ? 'border-emerald-500/20' : isSell ? 'border-red-500/20' : 'border-white/5';

  const bgColor = isStrongest
    ? isBuy ? 'bg-emerald-500/15' : isSell ? 'bg-red-500/15' : 'bg-gray-500/10'
    : isBuy ? 'bg-emerald-500/5' : isSell ? 'bg-red-500/5' : 'bg-white/[0.02]';

  return (
    <div
      className={`relative rounded-xl border ${borderColor} ${bgColor} transition-all duration-300 ${
        isStrongest ? 'ring-1 ring-offset-0' : ''
      } ${isStrongest && isBuy ? 'ring-emerald-500/30' : isStrongest && isSell ? 'ring-red-500/30' : ''}`}
    >
      {/* Strongest badge */}
      {isStrongest && !isNoSignal && (
        <div className="absolute -top-2 left-3 z-10">
          <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider ${
            isBuy ? 'bg-emerald-500 text-white' : 'bg-red-500 text-white'
          }`}>
            STRONGEST
          </span>
        </div>
      )}

      <div className="p-3">
        <div className="flex items-center gap-2.5">
          {/* Signal icon */}
          <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
            isBuy ? 'bg-emerald-500/20' : isSell ? 'bg-red-500/20' : 'bg-gray-500/20'
          }`}>
            {isBuy ? (
              <ArrowUpCircle className="w-5 h-5 text-emerald-400" />
            ) : isSell ? (
              <ArrowDownCircle className="w-5 h-5 text-red-400" />
            ) : (
              <X className="w-5 h-5 text-gray-400" />
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className={`text-sm font-black ${
                isBuy ? 'text-emerald-400' : isSell ? 'text-red-400' : 'text-gray-400'
              }`}>
                {result.signal}
              </span>
              <span className={`text-xs font-bold font-mono ${
                result.confidence >= 85 ? 'text-emerald-400' :
                result.confidence >= 70 ? 'text-amber-400' : 'text-orange-400'
              }`}>
                {result.confidence}%
              </span>
              <span className="text-[10px] text-gray-500 truncate">{result.pair}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              {result.timeSync && result.timeSync.screenshotTime !== 'not_detected' && (
                <div className="flex items-center gap-1">
                  <Target className={`w-3 h-3 ${isBuy ? 'text-emerald-400/60' : isSell ? 'text-red-400/60' : 'text-gray-500'}`} />
                  <span className="text-[9px] text-gray-500 font-mono">Entry: {entryTime}</span>
                </div>
              )}
              <span className="text-[9px] text-gray-600">
                {result.crossoverAnalysis.status !== 'none' && (
                  <span className={`capitalize ${
                    result.crossoverAnalysis.status === 'confirmed' ? 'text-emerald-400/60' :
                    result.crossoverAnalysis.status === 'imminent' ? 'text-amber-400/60' : 'text-blue-400/60'
                  }`}>
                    {result.crossoverAnalysis.type.replace(/_/g, ' ')}
                  </span>
                )}
              </span>
            </div>
          </div>

          {/* Entry Countdown */}
          {!isNoSignal && entry.countdownStartSeconds > 0 && result.timeSync && (
            <div className="flex flex-col items-center flex-shrink-0">
              <MiniCountdown
                targetSeconds={entry.countdownStartSeconds}
                startedAt={entry.timestamp}
                signal={result.signal}
              />
              <span className="text-[8px] text-gray-600 mt-0.5">entry</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-1 flex-shrink-0">
            <button
              onClick={() => onExpand(entry)}
              className="w-6 h-6 rounded flex items-center justify-center bg-white/5 hover:bg-white/10 text-gray-500 hover:text-white transition-all"
              title="View details"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
            <button
              onClick={() => onDismiss(entry.id)}
              className="w-6 h-6 rounded flex items-center justify-center bg-white/5 hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-all"
              title="Dismiss"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Strongest summary */}
        {isStrongest && !isNoSignal && (
          <div className="mt-2 pt-2 border-t border-white/5">
            <div className="flex items-center gap-2 text-[9px] text-gray-500">
              <Zap className={`w-3 h-3 ${isBuy ? 'text-emerald-400' : 'text-red-400'}`} />
              <span className="truncate">{result.summary}</span>
            </div>
          </div>
        )}

        {/* ═══ 60-SECOND DISPLAY COUNTDOWN BAR ═══ */}
        {/* Shows how long this signal has been displayed and when it expires */}
        {!isNoSignal && (
          <DisplayCountdownBar
            appearedAt={entry.timestamp}
            signal={result.signal}
            onExpired={() => {/* Parent handles expiry via queue management */}}
          />
        )}
      </div>
    </div>
  );
};

// ─── Listening Indicator ─────────────────────────────────────────────────────

export const ListeningIndicator: React.FC<{
  isAnalyzing: boolean;
  queueCount: number;
}> = ({ isAnalyzing, queueCount }) => {
  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-violet-500/10 via-fuchsia-500/10 to-cyan-500/10 border border-violet-500/25 rounded-xl">
      <div className="relative flex-shrink-0">
        {/* Pulsing rings */}
        <div className="absolute inset-0 w-10 h-10 rounded-full bg-violet-500/20 animate-ping" style={{ animationDuration: '2s' }} />
        <div className="absolute inset-1 w-8 h-8 rounded-full bg-violet-500/15 animate-ping" style={{ animationDuration: '2.5s', animationDelay: '0.5s' }} />
        <div className="relative w-10 h-10 rounded-full bg-gradient-to-br from-violet-500/30 to-fuchsia-500/30 border border-violet-500/40 flex items-center justify-center">
          {isAnalyzing ? (
            <Eye className="w-5 h-5 text-violet-400 animate-pulse" />
          ) : (
            <Radio className="w-5 h-5 text-violet-400" />
          )}
        </div>
      </div>
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-violet-400">
            {isAnalyzing ? 'Analyzing Screenshot...' : 'Auto-Analyze Active'}
          </span>
          <div className="flex gap-0.5">
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className="w-1 h-3 bg-violet-400 rounded-full animate-pulse"
                style={{ animationDelay: `${i * 0.2}s`, animationDuration: '1s' }}
              />
            ))}
          </div>
        </div>
        <div className="text-[10px] text-gray-500">
          {isAnalyzing
            ? 'Processing pasted screenshot with AI vision...'
            : 'Listening for clipboard screenshots — paste with Ctrl+V'}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {queueCount > 0 && (
          <div className="px-2 py-1 bg-violet-500/20 border border-violet-500/30 rounded-lg">
            <span className="text-[10px] font-bold text-violet-400">{queueCount}/5</span>
          </div>
        )}
        <Volume2 className="w-4 h-4 text-violet-400/60" />
      </div>
    </div>
  );
};

// ─── Auto-Analyze Toggle ─────────────────────────────────────────────────────

export const AutoAnalyzeToggle: React.FC<{
  enabled: boolean;
  onToggle: (val: boolean) => void;
  signalCount: number;
}> = ({ enabled, onToggle, signalCount }) => {
  return (
    <div className={`flex items-center justify-between px-4 py-3 rounded-xl border transition-all ${
      enabled
        ? 'bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10 border-violet-500/30'
        : 'bg-[#111827] border-white/5 hover:border-white/10'
    }`}>
      <div className="flex items-center gap-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all ${
          enabled ? 'bg-violet-500/20 border border-violet-500/40' : 'bg-white/5 border border-white/10'
        }`}>
          <Zap className={`w-4.5 h-4.5 ${enabled ? 'text-violet-400' : 'text-gray-500'}`} />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className={`text-sm font-bold ${enabled ? 'text-violet-400' : 'text-gray-400'}`}>
              Auto-Analyze Mode
            </span>
            {enabled && (
              <span className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-violet-500/20 text-violet-400 border border-violet-500/30 animate-pulse">
                LIVE
              </span>
            )}
            {signalCount > 0 && (
              <span className="px-1.5 py-0.5 rounded text-[8px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30">
                {signalCount} signal{signalCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>
          <span className="text-[10px] text-gray-500">
            {enabled ? 'Auto-processes pasted screenshots with sound alerts' : 'Toggle to auto-analyze pasted screenshots'}
          </span>
        </div>
      </div>

      {/* Toggle Switch */}
      <button
        onClick={() => onToggle(!enabled)}
        className={`relative w-12 h-6 rounded-full transition-all duration-300 flex-shrink-0 ${
          enabled
            ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/30'
            : 'bg-white/10'
        }`}
      >
        <div className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-md transition-all duration-300 ${
          enabled ? 'left-[26px]' : 'left-0.5'
        }`} />
      </button>
    </div>
  );
};

// ─── Signal Queue Panel ──────────────────────────────────────────────────────

const AutoAnalyzePanel: React.FC<{
  signalQueue: AutoSignalEntry[];
  strongestId: string | null;
  onDismiss: (id: string) => void;
  onExpand: (entry: AutoSignalEntry) => void;
  onClearAll: () => void;
}> = ({ signalQueue, strongestId, onDismiss, onExpand, onClearAll }) => {
  const [collapsed, setCollapsed] = useState(false);

  if (signalQueue.length === 0) return null;

  const activeSignals = signalQueue.filter(s => s.result.signal !== 'NO_SIGNAL');
  const buyCount = signalQueue.filter(s => s.result.signal === 'BUY').length;
  const sellCount = signalQueue.filter(s => s.result.signal === 'SELL').length;

  return (
    <div className="bg-[#0d1117] border border-violet-500/20 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-3 border-b border-violet-500/10 bg-gradient-to-r from-violet-500/5 to-fuchsia-500/5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative">
              <Crosshair className="w-4 h-4 text-violet-400" />
              <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-violet-400 rounded-full animate-ping" />
            </div>
            <span className="text-sm font-bold text-white">Auto-Analyze Signal Queue</span>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-violet-500/20 text-violet-400 border border-violet-500/30">
              {signalQueue.length}/5
            </span>
          </div>
          <div className="flex items-center gap-2">
            {buyCount > 0 && (
              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">
                {buyCount} BUY
              </span>
            )}
            {sellCount > 0 && (
              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-red-500/15 text-red-400 border border-red-500/20">
                {sellCount} SELL
              </span>
            )}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="w-6 h-6 rounded flex items-center justify-center bg-white/5 hover:bg-white/10 text-gray-500 hover:text-white transition-all"
            >
              {collapsed ? <Maximize2 className="w-3 h-3" /> : <Minimize2 className="w-3 h-3" />}
            </button>
            <button
              onClick={onClearAll}
              className="px-2 py-1 rounded text-[9px] font-bold bg-red-500/10 text-red-400 border border-red-500/20 hover:bg-red-500/20 transition-all"
            >
              Clear All
            </button>
          </div>
        </div>
      </div>

      {/* Queue */}
      {!collapsed && (
        <div className="p-4 space-y-2.5">
          {signalQueue.map((entry, index) => (
            <MiniSignalCard
              key={entry.id}
              entry={entry}
              isStrongest={entry.id === strongestId}
              onDismiss={onDismiss}
              onExpand={onExpand}
              index={index}
            />
          ))}

          {/* Queue stats + display info */}
          {activeSignals.length > 0 && (
            <div className="flex items-center justify-between pt-2 border-t border-white/5">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-3 h-3 text-gray-500" />
                <span className="text-[9px] text-gray-500">
                  Avg confidence: {Math.round(activeSignals.reduce((sum, s) => sum + s.result.confidence, 0) / activeSignals.length)}%
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Hourglass className="w-3 h-3 text-amber-400/50" />
                <span className="text-[9px] text-amber-400/60">
                  {SIGNAL_DISPLAY_DURATION}s display per signal
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AutoAnalyzePanel;

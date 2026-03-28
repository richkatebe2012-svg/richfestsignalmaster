import React, { useState, useCallback } from 'react';
import { useMarketClock } from '@/contexts/MarketClockContext';
import {
  Clock, Wifi, WifiOff, RefreshCw, ChevronDown, ChevronUp,
  Zap, Activity, Radio, Signal, Timer
} from 'lucide-react';

// ─── Circular Progress Ring ──────────────────────────────────────────────────

const CircularProgress: React.FC<{
  progress: number;
  size: number;
  strokeWidth: number;
  colorClass: string;
  bgColorClass: string;
  children?: React.ReactNode;
}> = ({ progress, size, strokeWidth, colorClass, bgColorClass, children }) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={bgColorClass}
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={`${colorClass} transition-all duration-100`}
        />
      </svg>
      {/* Center content */}
      <div className="absolute inset-0 flex items-center justify-center">
        {children}
      </div>
    </div>
  );
};

// ─── Compact Header Widget ───────────────────────────────────────────────────

export const MarketClockCompact: React.FC = () => {
  const {
    serverTime,
    secondsRemaining,
    candleProgress,
    isSynced,
    isSyncing,
    syncQuality,
    forceSync,
  } = useMarketClock();

  const timeStr = new Date(serverTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const isUrgent = secondsRemaining <= 10;
  const isWarning = secondsRemaining <= 20 && secondsRemaining > 10;

  const progressColor = isUrgent
    ? 'text-red-500'
    : isWarning
    ? 'text-amber-500'
    : 'text-cyan-500';

  const progressBg = 'text-white/[0.06]';

  const syncColor = syncQuality === 'excellent' ? 'text-emerald-400' :
    syncQuality === 'good' ? 'text-cyan-400' :
    syncQuality === 'fair' ? 'text-amber-400' : 'text-red-400';

  return (
    <button
      onClick={forceSync}
      className="flex items-center gap-2 px-2.5 py-1.5 bg-[#0d1220]/80 border border-white/[0.06] rounded-xl hover:border-cyan-500/30 hover:bg-cyan-500/[0.03] transition-all group"
      title={`Market Clock${isSynced ? ` (Synced - ${syncQuality})` : ' (Not synced)'}\nClick to re-sync`}
    >
      {/* Circular candle progress */}
      <CircularProgress
        progress={candleProgress}
        size={28}
        strokeWidth={2.5}
        colorClass={progressColor}
        bgColorClass={progressBg}
      >
        <span className={`text-[8px] font-black font-mono ${
          isUrgent ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-white'
        }`}>
          {secondsRemaining}
        </span>
      </CircularProgress>

      {/* Time display */}
      <div className="flex flex-col items-start">
        <span className="text-[10px] font-bold text-white font-mono leading-none">
          {timeStr}
        </span>
        <div className="flex items-center gap-1 mt-0.5">
          {isSyncing ? (
            <RefreshCw className="w-2 h-2 text-cyan-400 animate-spin" />
          ) : isSynced ? (
            <div className={`w-1.5 h-1.5 rounded-full ${
              syncQuality === 'excellent' ? 'bg-emerald-400' :
              syncQuality === 'good' ? 'bg-cyan-400' :
              syncQuality === 'fair' ? 'bg-amber-400' : 'bg-red-400'
            }`} />
          ) : (
            <WifiOff className="w-2 h-2 text-red-400" />
          )}
          <span className={`text-[7px] uppercase font-bold ${syncColor}`}>
            {isSyncing ? 'SYNC' : isSynced ? 'LIVE' : 'OFFLINE'}
          </span>
        </div>
      </div>
    </button>
  );
};

// ─── Full Dashboard Widget ───────────────────────────────────────────────────

export const MarketClockDashboard: React.FC<{ className?: string }> = ({ className = '' }) => {
  const {
    serverTime,
    serverOffset,
    secondsRemaining,
    secondsElapsed,
    candleProgress,
    currentCandleOpen,
    nextCandleOpen,
    isSynced,
    isSyncing,
    lastSyncTime,
    syncCount,
    latencyMs,
    syncQuality,
    forceSync,
  } = useMarketClock();

  const [showDetails, setShowDetails] = useState(false);

  const timeStr = new Date(serverTime).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const candleOpenStr = new Date(currentCandleOpen).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const nextCandleStr = new Date(nextCandleOpen).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const isUrgent = secondsRemaining <= 10;
  const isWarning = secondsRemaining <= 20 && secondsRemaining > 10;

  const progressColor = isUrgent
    ? 'text-red-500'
    : isWarning
    ? 'text-amber-500'
    : 'text-cyan-500';

  const progressBg = 'text-white/[0.06]';

  const syncQualityColor = syncQuality === 'excellent' ? 'text-emerald-400' :
    syncQuality === 'good' ? 'text-cyan-400' :
    syncQuality === 'fair' ? 'text-amber-400' : 'text-red-400';

  const syncQualityBg = syncQuality === 'excellent' ? 'bg-emerald-500/10 border-emerald-500/20' :
    syncQuality === 'good' ? 'bg-cyan-500/10 border-cyan-500/20' :
    syncQuality === 'fair' ? 'bg-amber-500/10 border-amber-500/20' : 'bg-red-500/10 border-red-500/20';

  return (
    <div className={`bg-[#0d1117] border border-cyan-500/15 rounded-2xl overflow-hidden ${className}`}>
      {/* Header */}
      <div className="px-5 py-3 border-b border-white/5 flex items-center justify-between bg-gradient-to-r from-cyan-500/[0.03] to-blue-500/[0.03]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 flex items-center justify-center">
            <Clock className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              Market Clock
              <span className={`px-1.5 py-0.5 rounded text-[7px] font-black uppercase border ${syncQualityBg} ${syncQualityColor}`}>
                {isSynced ? syncQuality : 'OFFLINE'}
              </span>
            </div>
            <div className="text-[9px] text-gray-500">Server-Synced Single Source of Truth</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={forceSync}
            disabled={isSyncing}
            className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 hover:text-cyan-400 hover:bg-cyan-500/10 transition-all disabled:opacity-40"
            title="Force re-sync with server"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-cyan-400' : ''}`} />
          </button>
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center text-gray-500 hover:text-white transition-all"
          >
            {showDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Clock Display */}
      <div className="p-5">
        <div className="flex items-center gap-5">
          {/* Circular Progress */}
          <CircularProgress
            progress={candleProgress}
            size={80}
            strokeWidth={4}
            colorClass={progressColor}
            bgColorClass={progressBg}
          >
            <div className="text-center">
              <div className={`text-lg font-black font-mono leading-none ${
                isUrgent ? 'text-red-400 animate-pulse' : isWarning ? 'text-amber-400' : 'text-white'
              }`}>
                {secondsRemaining}
              </div>
              <div className="text-[7px] text-gray-500 uppercase mt-0.5">sec</div>
            </div>
          </CircularProgress>

          {/* Time Info */}
          <div className="flex-1 space-y-2.5">
            {/* Server Time */}
            <div>
              <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-0.5">Server Time</div>
              <div className="text-xl font-black text-white font-mono tracking-wide">{timeStr}</div>
            </div>

            {/* Candle Info Row */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2 bg-white/[0.02] border border-white/5 rounded-lg">
                <div className="text-[8px] text-gray-500 uppercase mb-0.5">Candle Opened</div>
                <div className="text-[11px] font-bold text-gray-300 font-mono">{candleOpenStr}</div>
              </div>
              <div className={`p-2 border rounded-lg ${
                isUrgent ? 'bg-red-500/5 border-red-500/15' :
                isWarning ? 'bg-amber-500/5 border-amber-500/15' :
                'bg-cyan-500/5 border-cyan-500/15'
              }`}>
                <div className="text-[8px] text-gray-500 uppercase mb-0.5">Next Candle</div>
                <div className={`text-[11px] font-bold font-mono ${
                  isUrgent ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-cyan-400'
                }`}>{nextCandleStr}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[9px] text-gray-500 font-mono">{secondsElapsed}s elapsed</span>
            <span className={`text-[9px] font-bold font-mono ${
              isUrgent ? 'text-red-400' : isWarning ? 'text-amber-400' : 'text-cyan-400'
            }`}>{secondsRemaining}s remaining</span>
          </div>
          <div className="h-2 bg-white/5 rounded-full overflow-hidden relative">
            <div
              className={`h-full rounded-full transition-all duration-100 ${
                isUrgent ? 'bg-gradient-to-r from-red-600 to-red-400' :
                isWarning ? 'bg-gradient-to-r from-amber-600 to-amber-400' :
                'bg-gradient-to-r from-cyan-600 to-cyan-400'
              }`}
              style={{ width: `${candleProgress}%` }}
            />
            {/* Tick marks at 15s intervals */}
            {[25, 50, 75].map(pct => (
              <div
                key={pct}
                className="absolute top-0 bottom-0 w-px bg-white/10"
                style={{ left: `${pct}%` }}
              />
            ))}
          </div>
          {/* Tick labels */}
          <div className="flex justify-between mt-0.5 px-0.5">
            {['0s', '15s', '30s', '45s', '60s'].map((label, i) => (
              <span key={i} className="text-[7px] text-gray-600 font-mono">{label}</span>
            ))}
          </div>
        </div>

        {/* Sync Status Bar */}
        <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-white/[0.02] border border-white/5 rounded-xl">
          <div className="flex items-center gap-1.5">
            {isSynced ? (
              <Wifi className={`w-3 h-3 ${syncQualityColor}`} />
            ) : (
              <WifiOff className="w-3 h-3 text-red-400" />
            )}
            <span className={`text-[9px] font-bold ${syncQualityColor}`}>
              {isSynced ? `SYNCED` : 'NOT SYNCED'}
            </span>
          </div>
          <div className="w-px h-3 bg-white/10" />
          <span className="text-[9px] text-gray-500 font-mono">
            {latencyMs > 0 ? `${latencyMs}ms` : '—'}
          </span>
          <div className="w-px h-3 bg-white/10" />
          <span className="text-[9px] text-gray-500 font-mono">
            Offset: {serverOffset > 0 ? '+' : ''}{Math.round(serverOffset)}ms
          </span>
          <div className="ml-auto flex items-center gap-1">
            <Radio className={`w-2.5 h-2.5 ${isSynced ? 'text-cyan-400' : 'text-gray-600'} ${isSyncing ? 'animate-pulse' : ''}`} />
            <span className="text-[8px] text-gray-500">{syncCount}x</span>
          </div>
        </div>
      </div>

      {/* Expanded Details */}
      {showDetails && (
        <div className="px-5 pb-5 pt-0 space-y-3">
          <div className="border-t border-white/5 pt-3">
            <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-2">Sync Details</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-lg">
                <div className="text-[8px] text-gray-500 uppercase mb-1">Network Latency</div>
                <div className={`text-sm font-black font-mono ${
                  latencyMs < 100 ? 'text-emerald-400' :
                  latencyMs < 250 ? 'text-cyan-400' :
                  latencyMs < 500 ? 'text-amber-400' : 'text-red-400'
                }`}>{latencyMs}ms</div>
              </div>
              <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-lg">
                <div className="text-[8px] text-gray-500 uppercase mb-1">Clock Offset</div>
                <div className="text-sm font-black font-mono text-white">
                  {serverOffset > 0 ? '+' : ''}{Math.round(serverOffset)}ms
                </div>
              </div>
              <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-lg">
                <div className="text-[8px] text-gray-500 uppercase mb-1">Sync Count</div>
                <div className="text-sm font-black font-mono text-cyan-400">{syncCount}</div>
              </div>
              <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-lg">
                <div className="text-[8px] text-gray-500 uppercase mb-1">Last Sync</div>
                <div className="text-[10px] font-bold font-mono text-gray-300">
                  {lastSyncTime ? new Date(lastSyncTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}
                </div>
              </div>
            </div>
          </div>

          {/* Why this matters */}
          <div className="p-3 bg-cyan-500/5 border border-cyan-500/15 rounded-xl">
            <div className="text-[9px] text-cyan-400 font-bold uppercase mb-1.5 flex items-center gap-1.5">
              <Zap className="w-3 h-3" />
              Why Server Sync Matters
            </div>
            <div className="text-[10px] text-gray-400 leading-relaxed space-y-1">
              <p>Your device clock may be offset from the market server by seconds or even minutes. This widget syncs with the server to ensure:</p>
              <ul className="space-y-0.5 ml-3">
                <li className="flex items-start gap-1.5">
                  <div className="w-1 h-1 rounded-full bg-cyan-400 mt-1.5 flex-shrink-0" />
                  <span>Screenshot analysis timestamps align with actual market time</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <div className="w-1 h-1 rounded-full bg-cyan-400 mt-1.5 flex-shrink-0" />
                  <span>Entry predictions are perfectly timed to candle opens</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <div className="w-1 h-1 rounded-full bg-cyan-400 mt-1.5 flex-shrink-0" />
                  <span>30-second pre-alerts fire at exactly the right moment</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <div className="w-1 h-1 rounded-full bg-cyan-400 mt-1.5 flex-shrink-0" />
                  <span>All countdown timers across the app use the same time source</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Device vs Server comparison */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 bg-red-500/5 border border-red-500/10 rounded-lg text-center">
              <div className="text-[8px] text-red-400/60 uppercase mb-1">Device Clock</div>
              <div className="text-[11px] font-bold text-red-400/80 font-mono">
                {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
              </div>
              <div className="text-[7px] text-red-400/40 mt-0.5">May be inaccurate</div>
            </div>
            <div className="p-2.5 bg-emerald-500/5 border border-emerald-500/10 rounded-lg text-center">
              <div className="text-[8px] text-emerald-400/60 uppercase mb-1">Server Clock</div>
              <div className="text-[11px] font-bold text-emerald-400 font-mono">{timeStr}</div>
              <div className="text-[7px] text-emerald-400/40 mt-0.5">Source of truth</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MarketClockDashboard;

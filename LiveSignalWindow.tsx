import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { MIN_ROI_THRESHOLD, MIN_CONFIDENCE_THRESHOLD } from '@/data/constants';
import {
  Radio, TrendingUp, TrendingDown, Clock, RefreshCw,
  AlertCircle, Loader2, Wifi, WifiOff, Zap, Shield,
  ArrowUpCircle, ArrowDownCircle, Timer, Target, Hourglass
} from 'lucide-react';

interface LiveSignal {
  id: string;
  pair: string;
  direction: 'BUY' | 'SELL';
  confidence: number;
  timeframe: '1M' | '3M';
  expiry: string;
  entryCandle: string;
  roi: number;
  isOTC: boolean;
  strength: number;
  appearedAt: number; // timestamp when signal appeared
}

// ─── Per-Signal 60s Countdown Ring ─────────────────────────────────────────
const SignalCountdownRing: React.FC<{
  appearedAt: number;
  durationSeconds: number;
  direction: 'BUY' | 'SELL';
  onExpired: () => void;
}> = ({ appearedAt, durationSeconds, direction, onExpired }) => {
  const [remaining, setRemaining] = useState(() => {
    const elapsed = Math.floor((Date.now() - appearedAt) / 1000);
    return Math.max(0, durationSeconds - elapsed);
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - appearedAt) / 1000);
      const r = Math.max(0, durationSeconds - elapsed);
      setRemaining(r);
      if (r <= 0) {
        clearInterval(interval);
        onExpired();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [appearedAt, durationSeconds, onExpired]);

  const progress = remaining / durationSeconds; // 1 → 0
  const circumference = 2 * Math.PI * 18;
  const strokeDashoffset = circumference * (1 - progress);
  const isUrgent = remaining <= 10;
  const isCritical = remaining <= 5;
  const isBuy = direction === 'BUY';

  const strokeColor = isCritical
    ? '#ef4444'
    : isUrgent
    ? '#f59e0b'
    : isBuy
    ? '#34d399'
    : '#f87171';

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative w-12 h-12">
        <svg className="w-12 h-12 -rotate-90" viewBox="0 0 40 40">
          <circle
            cx="20" cy="20" r="18"
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="2.5"
          />
          <circle
            cx="20" cy="20" r="18"
            fill="none"
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`text-[11px] font-black font-mono ${
            isCritical ? 'text-red-400 animate-pulse' :
            isUrgent ? 'text-amber-400 animate-pulse' :
            isBuy ? 'text-emerald-400' : 'text-red-400'
          }`}>
            {remaining <= 0 ? '0' : remaining}
          </span>
        </div>
      </div>
      <span className={`text-[8px] font-bold uppercase tracking-wider ${
        isCritical ? 'text-red-400' :
        isUrgent ? 'text-amber-400' : 'text-gray-500'
      }`}>
        {remaining <= 0 ? 'EXPIRED' : isUrgent ? 'EXPIRING' : 'DISPLAY'}
      </span>
    </div>
  );
};

// ─── Signal Display Progress Bar (horizontal) ──────────────────────────────
const SignalProgressBar: React.FC<{
  appearedAt: number;
  durationSeconds: number;
  direction: 'BUY' | 'SELL';
}> = ({ appearedAt, durationSeconds, direction }) => {
  const [remaining, setRemaining] = useState(() => {
    const elapsed = Math.floor((Date.now() - appearedAt) / 1000);
    return Math.max(0, durationSeconds - elapsed);
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - appearedAt) / 1000);
      setRemaining(Math.max(0, durationSeconds - elapsed));
    }, 1000);
    return () => clearInterval(interval);
  }, [appearedAt, durationSeconds]);

  const progress = (remaining / durationSeconds) * 100;
  const isUrgent = remaining <= 15;
  const isCritical = remaining <= 5;
  const isBuy = direction === 'BUY';

  const barColor = isCritical
    ? 'from-red-500 to-red-400'
    : isUrgent
    ? 'from-amber-500 to-yellow-400'
    : isBuy
    ? 'from-emerald-500 to-emerald-400'
    : 'from-red-500 to-red-400';

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-1.5">
          <Hourglass className={`w-3 h-3 ${
            isCritical ? 'text-red-400 animate-pulse' :
            isUrgent ? 'text-amber-400 animate-pulse' :
            isBuy ? 'text-emerald-400/60' : 'text-red-400/60'
          }`} />
          <span className={`text-[9px] font-bold ${
            isCritical ? 'text-red-400' :
            isUrgent ? 'text-amber-400' : 'text-gray-500'
          }`}>
            {remaining <= 0 ? 'Signal expired — refreshing...' :
             isCritical ? `Expiring in ${remaining}s!` :
             isUrgent ? `${remaining}s remaining` :
             `Display: ${remaining}s`}
          </span>
        </div>
        <span className={`text-[9px] font-mono font-bold ${
          isCritical ? 'text-red-400' :
          isUrgent ? 'text-amber-400' : 'text-gray-500'
        }`}>
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
        </span>
      </div>
      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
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

const LiveSignalWindow: React.FC = () => {
  const { canUseSignal, isAdmin } = useAppContext();
  const [liveSignals, setLiveSignals] = useState<LiveSignal[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState(60);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'scanning'>('disconnected');
  const [expiredSignals, setExpiredSignals] = useState<Set<string>>(new Set());
  const SIGNAL_DISPLAY_DURATION = 60; // 60 seconds per signal

  const fetchLiveSignals = useCallback(async () => {
    if (!canUseSignal && !isAdmin) return;
    
    setIsLoading(true);
    setConnectionStatus('scanning');
    setExpiredSignals(new Set()); // Reset expired set on new fetch
    
    try {
      const { data, error } = await supabase.functions.invoke('generate-signal', {
        body: { mode: 'live_window' },
      });
      
      if (error) {
        const msg = typeof error === 'object' && error.message ? error.message : String(error);
        if (msg.includes('non-2xx') || msg.includes('404') || msg.includes('not found') || msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
          console.warn('Live signal function unavailable:', msg);
          setLiveSignals([]);
          setConnectionStatus('disconnected');
          setLastRefresh(new Date());
          setCountdown(60);
          return;
        }
        throw error;
      }
      
      const responseData = data?.data || data;
      const now = Date.now();
      
      if (responseData?.success && responseData?.allSignals?.length > 0) {
        const qualifying = responseData.allSignals
          .filter((s: any) => {
            const confidence = s.winProbability || s.confidence || s.strength || 0;
            const roi = s.pairROI || 0;
            return confidence >= MIN_CONFIDENCE_THRESHOLD && roi >= MIN_ROI_THRESHOLD;
          })
          .slice(0, 2)
          .map((s: any, i: number) => ({
            id: s.id || `live-${now}-${i}`,
            pair: s.pair,
            direction: s.direction,
            confidence: s.winProbability || s.confidence || s.strength || 0,
            timeframe: s.timeframe || '1M',
            expiry: s.timing?.nextCandleOpen || new Date(now + 60000).toISOString(),
            entryCandle: 'Next candle open',
            roi: s.pairROI || 0,
            isOTC: s.pair?.includes('OTC') || s.assetType === 'otc',
            strength: s.strength || 0,
            appearedAt: now, // Track when signal appeared
          }));
        
        setLiveSignals(qualifying);
        setConnectionStatus('connected');
      } else {
        setLiveSignals([]);
        setConnectionStatus('connected');
      }
      
      setLastRefresh(new Date());
      setCountdown(60);
    } catch (err: any) {
      console.warn('Live signal fetch error:', err?.message || err);
      setLiveSignals([]);
      setConnectionStatus('disconnected');
      setLastRefresh(new Date());
      setCountdown(60);
    } finally {
      setIsLoading(false);
    }
  }, [canUseSignal, isAdmin]);

  // Handle signal expiry — when a signal's 60s countdown hits 0
  const handleSignalExpired = useCallback((signalId: string) => {
    setExpiredSignals(prev => {
      const next = new Set(prev);
      next.add(signalId);
      return next;
    });
    // Auto-refresh when all signals have expired
    setTimeout(() => {
      setLiveSignals(prev => {
        const remaining = prev.filter(s => s.id !== signalId);
        if (remaining.length === 0) {
          // All signals expired — trigger refresh
          fetchLiveSignals();
        }
        return remaining;
      });
    }, 1500); // Brief delay to show "expired" state
  }, [fetchLiveSignals]);

  // Auto-refresh every 60 seconds
  useEffect(() => {
    fetchLiveSignals();
    const refreshInterval = setInterval(fetchLiveSignals, 60000);
    return () => clearInterval(refreshInterval);
  }, [fetchLiveSignals]);

  // Countdown timer for next refresh
  useEffect(() => {
    const countdownInterval = setInterval(() => {
      setCountdown(prev => (prev <= 1 ? 60 : prev - 1));
    }, 1000);
    return () => clearInterval(countdownInterval);
  }, []);

  return (
    <div className="bg-gradient-to-br from-[#111827] to-[#0d1321] border border-amber-500/20 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/5 bg-gradient-to-r from-amber-500/5 to-transparent">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-yellow-500/20 border border-amber-500/30 flex items-center justify-center">
                <Radio className="w-5 h-5 text-amber-400" />
              </div>
              {connectionStatus === 'connected' && (
                <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#111827] animate-pulse" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                Live Signal Window
                <span className="px-1.5 py-0.5 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30 rounded text-[8px] text-amber-400 font-bold uppercase">V3</span>
              </h3>
              <p className="text-[10px] text-gray-500">Top 2 signals | {SIGNAL_DISPLAY_DURATION}s display each | ROI &ge; {MIN_ROI_THRESHOLD}%</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            {/* Connection Status */}
            <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[10px] font-bold ${
              connectionStatus === 'connected'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : connectionStatus === 'scanning'
                  ? 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                  : 'bg-red-500/10 border-red-500/20 text-red-400'
            }`}>
              {connectionStatus === 'connected' ? (
                <Wifi className="w-3 h-3" />
              ) : connectionStatus === 'scanning' ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )}
              {connectionStatus === 'connected' ? 'LIVE' : connectionStatus === 'scanning' ? 'SCAN' : 'OFF'}
            </div>
            
            {/* Global Refresh Countdown */}
            <div className="flex items-center gap-1 px-2 py-1.5 bg-white/[0.03] border border-white/5 rounded-lg">
              <Timer className="w-3 h-3 text-gray-500" />
              <span className="text-[10px] text-gray-400 font-mono">{countdown}s</span>
            </div>
            
            {/* Manual Refresh */}
            <button
              onClick={fetchLiveSignals}
              disabled={isLoading}
              className="p-2 bg-white/[0.03] border border-white/5 rounded-lg hover:bg-white/[0.06] hover:border-white/10 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-gray-400 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Signal Cards */}
      <div className="p-4">
        {isLoading && liveSignals.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8">
            <Loader2 className="w-8 h-8 text-amber-400 animate-spin mb-3" />
            <p className="text-sm text-gray-400">Scanning all currency pairs...</p>
            <p className="text-[10px] text-gray-600 mt-1">Proprietary AI signal analysis</p>
          </div>

        ) : liveSignals.length > 0 ? (
          <div className="space-y-3">
            {liveSignals.map((signal, index) => {
              const isExpired = expiredSignals.has(signal.id);
              
              return (
                <div
                  key={signal.id}
                  className={`relative rounded-xl border-2 p-4 transition-all ${
                    isExpired
                      ? 'border-gray-500/20 bg-gray-500/5 opacity-50'
                      : signal.direction === 'BUY'
                        ? 'border-emerald-500/30 bg-gradient-to-r from-emerald-500/5 to-transparent'
                        : 'border-red-500/30 bg-gradient-to-r from-red-500/5 to-transparent'
                  }`}
                >
                  {/* Rank Badge */}
                  <div className={`absolute -top-2 -left-2 w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
                    index === 0
                      ? 'bg-gradient-to-br from-amber-400 to-yellow-500 text-black'
                      : 'bg-gradient-to-br from-gray-500 to-gray-600 text-white'
                  }`}>
                    {index + 1}
                  </div>

                  {/* Expired overlay badge */}
                  {isExpired && (
                    <div className="absolute top-2 right-2 px-2 py-1 bg-red-500/20 border border-red-500/30 rounded-lg">
                      <span className="text-[9px] font-bold text-red-400 uppercase">Expired</span>
                    </div>
                  )}

                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                        signal.direction === 'BUY'
                          ? 'bg-emerald-500/20 border border-emerald-500/30'
                          : 'bg-red-500/20 border border-red-500/30'
                      }`}>
                        {signal.direction === 'BUY' ? (
                          <ArrowUpCircle className="w-6 h-6 text-emerald-400" />
                        ) : (
                          <ArrowDownCircle className="w-6 h-6 text-red-400" />
                        )}
                      </div>
                      <div>
                        <div className="text-base font-bold text-white">{signal.pair}</div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className={`text-xs font-black ${
                            signal.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'
                          }`}>
                            {signal.direction}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                            signal.isOTC
                              ? 'bg-purple-500/20 border border-purple-500/30 text-purple-400'
                              : 'bg-blue-500/20 border border-blue-500/30 text-blue-400'
                          }`}>
                            {signal.isOTC ? 'OTC' : 'NON-OTC'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Right side: Confidence + Countdown Ring */}
                    <div className="flex items-start gap-3">
                      <div className="text-right">
                        <div className={`text-2xl font-black font-mono ${
                          signal.confidence >= 90 ? 'text-emerald-400' : signal.confidence >= 85 ? 'text-amber-400' : 'text-white'
                        }`}>
                          {Math.round(signal.confidence)}%
                        </div>
                        <div className="text-[9px] text-gray-500 uppercase">Confidence</div>
                      </div>

                      {/* 60-Second Countdown Ring per signal */}
                      {!isExpired && (
                        <SignalCountdownRing
                          appearedAt={signal.appearedAt}
                          durationSeconds={SIGNAL_DISPLAY_DURATION}
                          direction={signal.direction}
                          onExpired={() => handleSignalExpired(signal.id)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Signal Details Grid */}
                  <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-white/5">
                    <div>
                      <div className="text-[9px] text-gray-500 uppercase">Entry</div>
                      <div className="text-xs text-white font-medium">Next candle</div>
                    </div>
                    <div>
                      <div className="text-[9px] text-gray-500 uppercase">Expiry</div>
                      <div className="text-xs text-white font-medium">{signal.timeframe}</div>
                    </div>
                    <div>
                      <div className="text-[9px] text-gray-500 uppercase">ROI</div>
                      <div className="text-xs text-amber-400 font-bold font-mono">{signal.roi}%</div>
                    </div>
                    <div>
                      <div className="text-[9px] text-gray-500 uppercase">Strength</div>
                      <div className="text-xs text-white font-mono">{signal.strength}%</div>
                    </div>
                  </div>

                  {/* Per-Signal Display Countdown Progress Bar */}
                  {!isExpired && (
                    <div className="mt-3 pt-3 border-t border-white/5">
                      <SignalProgressBar
                        appearedAt={signal.appearedAt}
                        durationSeconds={SIGNAL_DISPLAY_DURATION}
                        direction={signal.direction}
                      />
                    </div>
                  )}
                </div>
              );
            })}

            {/* Replacement info */}
            <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/5 border border-amber-500/10 rounded-lg">
              <Hourglass className="w-3.5 h-3.5 text-amber-400/60" />
              <span className="text-[10px] text-gray-500">
                Each signal displays for <span className="text-amber-400 font-bold">{SIGNAL_DISPLAY_DURATION}s</span> before expiring. 
                Expired signals are auto-replaced on next scan cycle.
              </span>
            </div>
          </div>
        ) : (
          /* No Signal Message */
          <div className="flex flex-col items-center justify-center py-8 px-4">
            <div className="w-14 h-14 rounded-2xl bg-white/[0.03] border border-white/5 flex items-center justify-center mb-4">
              <Target className="w-7 h-7 text-gray-600" />
            </div>
            <p className="text-sm font-medium text-gray-400 text-center">
              No high probability signals available
            </p>
            <p className="text-[11px] text-gray-600 text-center mt-2 max-w-xs">
              The AI is continuously scanning all currency pairs. Signals appear when confidence &ge; {MIN_CONFIDENCE_THRESHOLD}% and ROI &ge; {MIN_ROI_THRESHOLD}%.
            </p>
            <div className="flex items-center gap-2 mt-4 px-3 py-2 bg-blue-500/5 border border-blue-500/15 rounded-xl">
              <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
              <span className="text-[10px] text-blue-400">Next scan in {countdown} seconds</span>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      {lastRefresh && (
        <div className="px-4 py-2.5 border-t border-white/5 bg-white/[0.01] flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-gray-600" />
            <span className="text-[10px] text-gray-600">
              Last refresh: {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="w-3 h-3 text-gray-600" />
            <span className="text-[10px] text-gray-600">Proprietary AI Engine</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveSignalWindow;

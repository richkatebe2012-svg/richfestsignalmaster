import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface MarketClockState {
  /** Current synchronized server time (ms since epoch) */
  serverTime: number;
  /** ISO string of current server time */
  serverTimeISO: string;
  /** Offset between device clock and server clock (ms). serverTime = Date.now() + offset */
  serverOffset: number;
  /** Progress through current 1-minute candle (0-100) */
  candleProgress: number;
  /** Seconds elapsed in current candle (0-59) */
  secondsElapsed: number;
  /** Seconds remaining in current candle (0-60) */
  secondsRemaining: number;
  /** Timestamp when current candle opened (ms) */
  currentCandleOpen: number;
  /** Timestamp when next candle opens (ms) */
  nextCandleOpen: number;
  /** Whether the clock is synced with the server */
  isSynced: boolean;
  /** Whether a sync is in progress */
  isSyncing: boolean;
  /** Last successful sync timestamp */
  lastSyncTime: number | null;
  /** Number of successful syncs performed */
  syncCount: number;
  /** Network latency to server (ms) */
  latencyMs: number;
  /** Sync quality: 'excellent' | 'good' | 'fair' | 'poor' */
  syncQuality: 'excellent' | 'good' | 'fair' | 'poor';
}

export interface MarketClockContextType extends MarketClockState {
  /** Get the current synchronized time (ms) */
  getSyncedTime: () => number;
  /** Get synchronized seconds until a target timestamp (ms) */
  getSecondsUntil: (targetMs: number) => number;
  /** Get synchronized seconds until a target ISO string */
  getSecondsUntilISO: (isoString: string) => number;
  /** Force a re-sync with the server */
  forceSync: () => Promise<void>;
  /** Format a timestamp using synced time reference */
  formatSyncedTime: (format?: 'full' | 'time' | 'seconds') => string;
  /** Get the candle-aligned entry time (next candle open) as ISO string */
  getNextCandleOpenISO: () => string;
  /** Check if a given timestamp has passed according to synced time */
  hasTimePassed: (targetMs: number) => boolean;
}

const CANDLE_DURATION_MS = 60000; // 1 minute
const SYNC_INTERVAL_MS = 30000; // Re-sync every 30 seconds
const TICK_INTERVAL_MS = 100; // Update display every 100ms for smooth progress

const defaultState: MarketClockState = {
  serverTime: Date.now(),
  serverTimeISO: new Date().toISOString(),
  serverOffset: 0,
  candleProgress: 0,
  secondsElapsed: 0,
  secondsRemaining: 60,
  currentCandleOpen: 0,
  nextCandleOpen: 0,
  isSynced: false,
  isSyncing: false,
  lastSyncTime: null,
  syncCount: 0,
  latencyMs: 0,
  syncQuality: 'poor',
};

const MarketClockContext = createContext<MarketClockContextType>({
  ...defaultState,
  getSyncedTime: () => Date.now(),
  getSecondsUntil: () => 0,
  getSecondsUntilISO: () => 0,
  forceSync: async () => {},
  formatSyncedTime: () => '',
  getNextCandleOpenISO: () => '',
  hasTimePassed: () => false,
});

export const useMarketClock = () => useContext(MarketClockContext);

// ─── Provider ────────────────────────────────────────────────────────────────

export const MarketClockProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<MarketClockState>(defaultState);
  const offsetRef = useRef(0);
  const syncCountRef = useRef(0);
  const latencyRef = useRef(0);
  const isMountedRef = useRef(true);

  // ─── Sync with server ──────────────────────────────────────────────────────

  const syncWithServer = useCallback(async () => {
    if (!isMountedRef.current) return;

    setState(prev => ({ ...prev, isSyncing: true }));

    try {
      const requestStart = Date.now();

      const { data, error } = await supabase.functions.invoke('get-server-time', {
        body: {},
      });

      const requestEnd = Date.now();
      const roundTripMs = requestEnd - requestStart;
      const oneWayLatency = Math.round(roundTripMs / 2);

      if (error || !data) {
        console.warn('Market clock sync failed:', error);
        setState(prev => ({ ...prev, isSyncing: false }));
        return;
      }

      const responseData = data?.data || data;

      if (!responseData?.success || !responseData?.serverTimestamp) {
        console.warn('Invalid server time response');
        setState(prev => ({ ...prev, isSyncing: false }));
        return;
      }

      // Calculate offset: serverTime = localTime + offset
      // Account for one-way latency: the server timestamp was generated ~oneWayLatency ms ago
      const serverTimestamp = responseData.serverTimestamp as number;
      const estimatedServerNow = serverTimestamp + oneWayLatency;
      const localNow = Date.now();
      const offset = estimatedServerNow - localNow;

      offsetRef.current = offset;
      latencyRef.current = oneWayLatency;
      syncCountRef.current += 1;

      // Determine sync quality based on latency
      let syncQuality: 'excellent' | 'good' | 'fair' | 'poor' = 'poor';
      if (oneWayLatency < 100) syncQuality = 'excellent';
      else if (oneWayLatency < 250) syncQuality = 'good';
      else if (oneWayLatency < 500) syncQuality = 'fair';

      if (isMountedRef.current) {
        setState(prev => ({
          ...prev,
          serverOffset: offset,
          isSynced: true,
          isSyncing: false,
          lastSyncTime: Date.now(),
          syncCount: syncCountRef.current,
          latencyMs: oneWayLatency,
          syncQuality,
        }));
      }
    } catch (err) {
      console.warn('Market clock sync error:', err);
      if (isMountedRef.current) {
        setState(prev => ({ ...prev, isSyncing: false }));
      }
    }
  }, []);

  // ─── Get synced time ───────────────────────────────────────────────────────

  const getSyncedTime = useCallback(() => {
    return Date.now() + offsetRef.current;
  }, []);

  const getSecondsUntil = useCallback((targetMs: number) => {
    const now = Date.now() + offsetRef.current;
    return Math.max(0, Math.floor((targetMs - now) / 1000));
  }, []);

  const getSecondsUntilISO = useCallback((isoString: string) => {
    const targetMs = new Date(isoString).getTime();
    return getSecondsUntil(targetMs);
  }, [getSecondsUntil]);

  const formatSyncedTime = useCallback((format: 'full' | 'time' | 'seconds' = 'time') => {
    const now = new Date(Date.now() + offsetRef.current);
    if (format === 'full') return now.toLocaleString();
    if (format === 'seconds') return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, []);

  const getNextCandleOpenISO = useCallback(() => {
    const now = Date.now() + offsetRef.current;
    const candleEnd = Math.ceil(now / CANDLE_DURATION_MS) * CANDLE_DURATION_MS;
    return new Date(candleEnd).toISOString();
  }, []);

  const hasTimePassed = useCallback((targetMs: number) => {
    const now = Date.now() + offsetRef.current;
    return now >= targetMs;
  }, []);

  const forceSync = useCallback(async () => {
    await syncWithServer();
  }, [syncWithServer]);

  // ─── Tick: Update candle progress every 100ms ──────────────────────────────

  useEffect(() => {
    const tick = () => {
      if (!isMountedRef.current) return;

      const now = Date.now() + offsetRef.current;
      const candleStart = Math.floor(now / CANDLE_DURATION_MS) * CANDLE_DURATION_MS;
      const candleEnd = candleStart + CANDLE_DURATION_MS;
      const elapsed = now - candleStart;
      const remaining = candleEnd - now;
      const progress = (elapsed / CANDLE_DURATION_MS) * 100;

      setState(prev => ({
        ...prev,
        serverTime: now,
        serverTimeISO: new Date(now).toISOString(),
        candleProgress: Math.min(100, Math.max(0, progress)),
        secondsElapsed: Math.floor(elapsed / 1000),
        secondsRemaining: Math.max(0, Math.ceil(remaining / 1000)),
        currentCandleOpen: candleStart,
        nextCandleOpen: candleEnd,
      }));
    };

    tick(); // Initial tick
    const tickInterval = setInterval(tick, TICK_INTERVAL_MS);

    return () => clearInterval(tickInterval);
  }, []);

  // ─── Periodic sync ─────────────────────────────────────────────────────────

  useEffect(() => {
    isMountedRef.current = true;

    // Initial sync
    syncWithServer();

    // Periodic re-sync
    const syncInterval = setInterval(syncWithServer, SYNC_INTERVAL_MS);

    return () => {
      isMountedRef.current = false;
      clearInterval(syncInterval);
    };
  }, [syncWithServer]);

  // ─── Context value ─────────────────────────────────────────────────────────

  const value: MarketClockContextType = {
    ...state,
    getSyncedTime,
    getSecondsUntil,
    getSecondsUntilISO,
    forceSync,
    formatSyncedTime,
    getNextCandleOpenISO,
    hasTimePassed,
  };

  return (
    <MarketClockContext.Provider value={value}>
      {children}
    </MarketClockContext.Provider>
  );
};

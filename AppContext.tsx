import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { ADMIN_EMAILS, SIGNAL_LIMITS, SCREENSHOT_LIMITS, OTC_PAIRS, generateReferralCode, getTradeSize, isOwnerAccount } from '@/data/constants';
import { registerDevice, generateDeviceFingerprint, storeDeviceFingerprint, recordLoginTime } from '@/lib/deviceSecurity';
import { checkAndResetDailyLimits, incrementSignalUsage, scheduleAutoReset } from '@/lib/dailyLimitService';

import { createTrade, fetchTradeHistory, fetchTradeStats, updateTradeResult, TradeRecord, TradeStats, TradeFilters } from '@/lib/tradeHistoryService';


export type Screen = 'welcome' | 'register' | 'login' | 'dashboard' | 'chart' | 'history' | 'performance' | 'payment' | 'subscription' | 'referral' | 'admin' | 'notifications' | 'sound_settings' | 'support' | 'screenshot' | 'multi_pair' | 'trade_journal' | 'active_pairs' | 'v2_test' | 'capital_manager';








export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  referral_code: string;
  subscription_type: string;
  subscription_end: string;
  signals_used_today: number;
  bonus_signals: number;
  total_referrals: number;
  is_admin: boolean;
}

export interface SmartMoneyData {
  detected: boolean;
  type: string;
  description: string;
  confidence: number;
  indicators: string[];
}

export interface FalseSignalData {
  detected: boolean;
  type: string;
  description: string;
  risk: 'low' | 'medium' | 'high';
  reasons: string[];
}
export interface SessionContextData {
  activeSessions: string[];
  activeOverlaps: string[];
  liquidityLevel: string;
  confidenceAdjustment: number;
  isWeekend: boolean;
  isLateFriday: boolean;
  sessionDescription?: string;
  minStrengthThreshold?: number;
}

export interface ConditionDetail {
  met: boolean;
  label: string;
  detail: string;
}

export interface SignalTiming {
  currentCandleEnd: string;
  nextCandleOpen: string;
  prepareAlertTime: string;
  secondsToExpiry: number;
  secondsToPrepare: number;
  candleTimeframeSeconds: number;
}
export interface CrossoverData {
  triggerType: string;
  crossoverQuality?: 'perfect' | 'strong' | 'standard';
  bothCrossedAbove: boolean;
  bothCrossedBelow: boolean;
  candleCloseCrossedAboveTma: boolean;
  candleCloseCrossedBelowTma: boolean;
  ema9CrossedAboveTma: boolean;
  ema9CrossedBelowTma: boolean;
  prevCandleCloseVsTma: 'above' | 'below';
  triggerCandleCloseVsTma: 'above' | 'below';
  prevEma9VsTma: 'above' | 'below';
  currentEma9VsTma: 'above' | 'below';
  previousEma9AboveTma7: boolean;
  currentEma9AboveTma7: boolean;
  previousDemarker: number;
  currentDemarker: number;
  candleDirection: 'bullish' | 'bearish';
  candleCloseVsTma: 'above' | 'below';
}

export interface EntryOpportunity {
  type: string;
  direction: string; // BUY or SELL
  winChance: number;
  crossoverQuality: 'perfect' | 'strong' | 'standard';
  expiryTime: string;
  entryPrice: string;
  roi: number;
  isHighProbability: boolean;
  conditions: {
    candleCrossedTMA: boolean;
    emaCrossedTMA: boolean;
    demarkerFavorable: boolean;
    freshCrossover: boolean;
    allConfirmed: boolean;
    // v2 strict conditions
    priceAboveBothIndicators?: boolean;
    candleBodyMatchesDirection?: boolean;
    exhaustionClear?: boolean;
  };
  summary: string;
}


// ============================================================
// EARLY DETECTION TYPES
// ============================================================
export type DetectionPhase = 
  | 'IDLE'           // No detection in progress
  | 'SCANNING'       // Actively scanning all pairs
  | 'DETECTED'       // Pair detected with developing crossover
  | 'MONITORING'     // Tracking detected pair as candle develops
  | 'VALIDATING'     // Candle closed, validating conditions
  | 'CONFIRMED'      // All conditions met, signal confirmed
  | 'COUNTDOWN'      // 15-second countdown before execution
  | 'EXECUTE'        // Execute trade now (bell rings)
  | 'NO_TRADE'       // Conditions not met, abandoned
  | 'ABANDONED';     // User or system abandoned

export interface EarlyDetectionData {
  pair: string;
  direction: 'BUY' | 'SELL';
  phase: 'DETECTED' | 'MONITORING';
  detectionType: string;
  currentPrice: number;
  tma7Value: number;
  ema9Value: number;
  demarkerValue: number;
  prevDemarker: number;
  priceVsTma: 'above' | 'below' | 'crossing';
  emaVsTma: 'above' | 'below' | 'crossing';
  proximityScore: number;
  roi: number;
  dataSource: 'live' | 'simulated';
  candleProgress: number;
  statusMessage: string;
  conditions: {
    priceCrossingTma: boolean;
    emaNearTma: boolean;
    demarkerFavorable: boolean;
    candleDirectionAligned: boolean;
    roiInRange: boolean;
  };
  indicators: {
    tma7: string;
    ema9: string;
    demarker: string;
    currentPrice: string;
    prevClose: string;
    prevEma9: string;
    prevTma7: string;
  };
}

export interface ValidationData {
  pair: string;
  direction: 'BUY' | 'SELL';
  validated: boolean;
  phase: 'CONFIRMED' | 'NO_TRADE';
  winProbability: number;
  crossoverQuality: 'perfect' | 'strong' | 'standard';
  strength: number;
  roi: number;
  failureReasons: string[];
  conditions: {
    candleClosedCorrectSide: boolean;
    emaCrossedTma: boolean;
    demarkerConfirmed: boolean;
    freshCrossover: boolean;
    strengthAboveThreshold: boolean;
    // v2 strict conditions
    priceAboveBothIndicators?: boolean;
    candleBodyMatchesDirection?: boolean;
    exhaustionClear?: boolean;
  };
  indicators: {
    tma7: string;
    ema9: string;
    demarker: string;
    closePrice: string;
    prevClose: string;
    prevEma9: string;
    prevTma7: string;
    prevDemarker: string;
  };
  timing: {
    nextCandleOpen: string;
    secondsToNextCandle: number;
    countdownStart: number;
  };
  statusMessage: string;
}



export interface ManipulationData {
  score: number;
  blocked: boolean;
  flags: string[];
  details?: { spikeCandle: number; fakeCrossover: number; choppyCandles: number; suddenSpike: number; weakMomentum: number; trapZone: number };
}

export interface VolatilityTimingData {
  score: number;
  isHighProbWindow: boolean;
  flags: string[];
  details?: { expandingCandles: number; compressionBreakout: number; momentumAlignment: number; cleanStructure: number };
  delayEntry?: boolean;
}

// ============================================================
// v5 AI LEARNING TYPES — Balanced Intelligence
// ============================================================
export interface AILearningData {
  patternClassification: string;
  goldenRuleActive: boolean;
  isInMomentumPhase: boolean;
  isInLossCluster: boolean;
  dominantDirection: string | null;
  directionAligned?: boolean;
  currentWinStreak: number;
  currentLossStreak: number;
  recentWinRate: number;
  recommendation: string;
  riskLevel: string;
}

export interface AILearningInsight {
  recentWinRate: number;
  recentTrades: number;
  currentLossStreak: number;
  currentWinStreak: number;
  isInLossCluster: boolean;
  isInMomentumPhase: boolean;
  dominantDirection: string | null;
  multiPairAlignment: boolean;
  patternClassification: string;
  recommendation: string;
  goldenRuleActive: boolean;
  riskLevel: string;
  directionConsensus: { buy: number; sell: number; total?: number };
  recentPatterns?: { noisePhases: number; momentumBreakouts: number; isolatedWins: number };
}



export interface AITradeLogEntry {
  id: string;
  pair: string;
  direction: string;
  result: string;
  payout: number;
  session: string;
  asset_type: string;
  entry_time: string;
  pattern_classification: string;
  notes: string;
  created_at: string;
  // v6 Arrow Interpretation fields
  arrow_color?: 'red' | 'green' | 'none';
  arrow_detected_direction?: 'BUY' | 'SELL' | 'NONE';
  source?: 'screenshot' | 'manual' | 'auto';
  screenshot_confidence?: number;
  trade_record?: string; // "Successful BUY", "Failed SELL", etc.
}

export interface AILearningPhase {
  phase: string;
  startTime: string;
  endTime: string;
  trades: number;
  winRate: number;
}

// ============================================================
// v6 ARROW INTERPRETATION TYPES
// ============================================================
export interface ArrowInterpretation {
  arrowColor: 'red' | 'green' | 'none';
  detectedDirection: 'BUY' | 'SELL' | 'NONE';
  tradeResult: 'WIN' | 'LOSS' | 'PENDING';
  tradeRecord: string; // "Successful BUY", "Failed SELL", etc.
  pair: string;
  confidence: number;
  timestamp: string;
}

export interface DirectionPerformance {
  direction: 'BUY' | 'SELL';
  totalTrades: number;
  wins: number;
  losses: number;
  winRate: number;
  bestPair: string;
  worstPair: string;
  avgConfidence: number;
  recentTrend: 'improving' | 'declining' | 'stable';
}

export interface ArrowAnalytics {
  buyPerformance: DirectionPerformance;
  sellPerformance: DirectionPerformance;
  overallWinRate: number;
  totalScreenshotTrades: number;
  bestDirection: 'BUY' | 'SELL' | 'EQUAL';
  directionAdvantage: number; // percentage difference
  recentArrowAccuracy: number;
  pairDirectionMap: Record<string, { buyWinRate: number; sellWinRate: number; buyCount: number; sellCount: number }>;
}



export interface Signal {
  id: string;
  pair: string;
  assetType?: 'forex' | 'otc' | 'commodity' | 'crypto' | 'synthetic';
  assetCategory?: string;
  direction: 'BUY' | 'SELL';
  pocketOptionDirection?: string;
  strength: number;
  winProbability?: number;
  crossoverQuality?: 'perfect' | 'strong' | 'standard';
  pairROI?: number;
  priorityScore?: number;
  confidence?: number;
  dataSource?: 'live' | 'simulated';
  manipulation?: ManipulationData;
  volatilityTiming?: VolatilityTimingData;
  aiLearning?: AILearningData;
  filters: { trend: boolean; momentum: boolean; candleStrength: boolean; volatility: boolean; positionValidation?: boolean; candleBodyDirection?: boolean; exhaustionClear?: boolean; roiFilter?: boolean; manipulationClear?: boolean; volatilityReady?: boolean; aiLearningClear?: boolean; directionAligned?: boolean };
  indicators: {
    tma7: string;
    ema9: string;
    demarker: string;
    closePrice: string;
    prevEma9?: string;
    prevTma7?: string;
    prevDemarker?: string;
  };
  entryTime: string;
  entryDescription?: string;
  triggerDescription?: string;
  entryOpportunity?: EntryOpportunity;
  result: 'WIN' | 'LOSS' | 'PENDING';
  smartMoney?: SmartMoneyData;
  falseSignal?: FalseSignalData;
  sessionContext?: {
    activeSessions: string[];
    activeOverlaps: string[];
    liquidityLevel: string;
    confidenceAdjustment: number;
    isWeekend: boolean;
    isLateFriday: boolean;
  };
  signalPhase?: 'PREDICTED' | 'PREPARE' | 'CONFIRMED' | 'EXECUTE';
  conditionsMet?: Record<string, ConditionDetail>;
  allConditionsConfirmed?: boolean;
  timing?: SignalTiming;
  crossoverData?: CrossoverData;
}




// ============================================================
// SESSION STATISTICS TYPES
// ============================================================
export interface SessionStats {
  totalScansRun: number;
  signalsConfirmed: number;
  signalsRejected: number;
  scanDurations: number[];        // ms per scan cycle
  longestDetectionStreak: number;
  currentDetectionStreak: number;
  autoDetectedWins: number;
  autoDetectedLosses: number;
  sessionStartTime: number;       // Date.now() timestamp
  lastScanStartTime: number | null;
  lastScanEndTime: number | null;
}

const DEFAULT_SESSION_STATS: SessionStats = {
  totalScansRun: 0,
  signalsConfirmed: 0,
  signalsRejected: 0,
  scanDurations: [],
  longestDetectionStreak: 0,
  currentDetectionStreak: 0,
  autoDetectedWins: 0,
  autoDetectedLosses: 0,
  sessionStartTime: Date.now(),
  lastScanStartTime: null,
  lastScanEndTime: null,
};


interface AppContextType {
  screen: Screen;
  setScreen: (s: Screen) => void;
  user: User | null;
  setUser: (u: User | null) => void;
  isLoggedIn: boolean;
  isAdmin: boolean;
  signals: Signal[];
  currentSignal: Signal | null;
  signalHistory: Signal[];
  isScanning: boolean;
  scanForSignals: () => Promise<void>;
  signalsUsedToday: number;
  signalLimit: number;
  canUseSignal: boolean;
  useSignal: () => void;
  performance: { wins: number; losses: number; total: number; winRate: number };
  login: (email: string, password: string) => Promise<boolean>;
  register: (name: string, email: string, phone: string, password: string) => Promise<boolean>;
  logout: () => void;
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  equity: number;
  setEquity: (e: number) => void;
  error: string;
  setError: (e: string) => void;
  marketSession: SessionContextData | null;
  liveDataStatus: { dataSource: string; liveDataPairs: number; simulatedDataPairs: number; scannedPairs: number } | null;
  noSignalReason: string | null;
  tradeHistory: TradeRecord[];
  tradeHistoryLoading: boolean;
  tradeStats: TradeStats | null;
  loadTradeHistory: (filters?: TradeFilters) => Promise<void>;
  loadTradeStats: (dateFrom?: string, dateTo?: string) => Promise<void>;
  updateResult: (tradeId: string, result: 'WIN' | 'LOSS') => Promise<boolean>;
  tradeHistoryTotal: number;
  tradeHistoryFilters: TradeFilters;
  setTradeHistoryFilters: (f: TradeFilters) => void;
  // Early Detection System
  detectionPhase: DetectionPhase;
  earlyDetection: EarlyDetectionData | null;
  validationResult: ValidationData | null;
  allDetections: EarlyDetectionData[];
  isDetecting: boolean;
  isValidating: boolean;
  candleProgress: number;
  secondsToClose: number;
  secondsToNextCandle: number;
  executionCountdown: number;
  startEarlyDetection: () => Promise<void>;
  validateDetection: () => Promise<void>;
  abandonDetection: () => void;
  resetDetection: () => void;
  // Continuous Auto-Detection
  autoDetectionEnabled: boolean;
  toggleAutoDetection: () => void;
  scanCycleCount: number;
  autoRestartCountdown: number;
  resetScanCycleCount: () => void;
  // Session Statistics
  sessionStats: SessionStats;
  resetSessionStats: () => void;
  exportSessionReport: () => void;
}



const AppContext = createContext<AppContextType>({} as AppContextType);


export const useAppContext = () => useContext(AppContext);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<Screen>('welcome');
  const [user, setUser] = useState<User | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [currentSignal, setCurrentSignal] = useState<Signal | null>(null);
  const [signalHistory, setSignalHistory] = useState<Signal[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [signalsUsedToday, setSignalsUsedToday] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [equity, setEquity] = useState(100);
  const [error, setError] = useState('');
  const historyRef = useRef<Signal[]>([]);

  const [marketSession, setMarketSession] = useState<SessionContextData | null>(null);
  const [liveDataStatus, setLiveDataStatus] = useState<{ dataSource: string; liveDataPairs: number; simulatedDataPairs: number; scannedPairs: number } | null>(null);
  const [noSignalReason, setNoSignalReason] = useState<string | null>(null);

  // DB trade history state
  const [tradeHistory, setTradeHistory] = useState<TradeRecord[]>([]);
  const [tradeHistoryLoading, setTradeHistoryLoading] = useState(false);
  const [tradeStats, setTradeStats] = useState<TradeStats | null>(null);
  const [tradeHistoryTotal, setTradeHistoryTotal] = useState(0);
  const [tradeHistoryFilters, setTradeHistoryFilters] = useState<TradeFilters>({});

  // ============================================================
  // EARLY DETECTION STATE
  // ============================================================
  const [detectionPhase, setDetectionPhase] = useState<DetectionPhase>('IDLE');
  const [earlyDetection, setEarlyDetection] = useState<EarlyDetectionData | null>(null);
  const [validationResult, setValidationResult] = useState<ValidationData | null>(null);
  const [allDetections, setAllDetections] = useState<EarlyDetectionData[]>([]);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [candleProgress, setCandleProgress] = useState(0);
  const [secondsToClose, setSecondsToClose] = useState(0);
  const [secondsToNextCandle, setSecondsToNextCandle] = useState(0);
  const [executionCountdown, setExecutionCountdown] = useState(0);
  const monitoringIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const detectionPhaseRef = useRef<DetectionPhase>('IDLE');


  // ============================================================
  // CONTINUOUS AUTO-DETECTION STATE
  // ============================================================
  const [autoDetectionEnabled, setAutoDetectionEnabled] = useState(false);
  const [scanCycleCount, setScanCycleCount] = useState(0);
  const [autoRestartCountdown, setAutoRestartCountdown] = useState(0);
  const autoDetectionRef = useRef(false);
  const autoRestartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoRestartIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ============================================================
  // SESSION STATISTICS STATE
  // ============================================================
  const [sessionStats, setSessionStats] = useState<SessionStats>({ ...DEFAULT_SESSION_STATS, sessionStartTime: Date.now() });
  const scanStartTimeRef = useRef<number | null>(null);
  const prevDetectionPhaseRef = useRef<DetectionPhase>('IDLE');

  // Keep refs in sync
  useEffect(() => { autoDetectionRef.current = autoDetectionEnabled; }, [autoDetectionEnabled]);




  // Keep ref in sync
  useEffect(() => { detectionPhaseRef.current = detectionPhase; }, [detectionPhase]);

  const isLoggedIn = !!user;
  const isAdmin = user ? (ADMIN_EMAILS.includes(user.email) || user.is_admin) : false;

  const signalLimit = user ? (isAdmin ? 999999 : (SIGNAL_LIMITS[user.subscription_type] || 10)) : 10;
  const canUseSignal = isAdmin || signalsUsedToday < signalLimit;

  const performance = React.useMemo(() => {
    const allTrades = tradeHistory.length > 0 ? tradeHistory : [];
    const localSignals = historyRef.current;

    if (allTrades.length > 0) {
      const wins = allTrades.filter(t => t.result === 'WIN').length;
      const losses = allTrades.filter(t => t.result === 'LOSS').length;
      const total = wins + losses;
      const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
      return { wins, losses, total, winRate };
    }

    const wins = localSignals.filter(s => s.result === 'WIN').length;
    const losses = localSignals.filter(s => s.result === 'LOSS').length;
    const total = wins + losses;
    const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
    return { wins, losses, total, winRate };
  }, [tradeHistory, signalHistory]);

  const loadTradeHistory = useCallback(async (filters: TradeFilters = {}) => {
    if (!user?.id) return;
    setTradeHistoryLoading(true);
    try {
      const result = await fetchTradeHistory(user.id, filters);
      if (result.success) {
        setTradeHistory(result.trades);
        setTradeHistoryTotal(result.total);
      }
    } catch (err) {
      console.warn('Failed to load trade history:', err);
    } finally {
      setTradeHistoryLoading(false);
    }
  }, [user?.id]);

  const loadTradeStats = useCallback(async (dateFrom?: string, dateTo?: string) => {
    if (!user?.id) return;
    try {
      const result = await fetchTradeStats(user.id, dateFrom, dateTo);
      if (result.success && result.stats) {
        setTradeStats(result.stats);
      }
    } catch (err) {
      console.warn('Failed to load trade stats:', err);
    }
  }, [user?.id]);

  const updateResult = useCallback(async (tradeId: string, result: 'WIN' | 'LOSS'): Promise<boolean> => {
    if (!user?.id) return false;
    try {
      const res = await updateTradeResult({ trade_id: tradeId, user_id: user.id, result });
      if (res.success) {
        setTradeHistory(prev => prev.map(t =>
          t.id === tradeId ? { ...t, result } : t
        ));
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [user?.id]);

  const triggerEmailNotification = useCallback(async (signal: Signal) => {
    if (!user?.id) return;
    try {
      await supabase.functions.invoke('send-signal-notification', {
        body: { signal, userId: user.id },
      });
    } catch (err) {
      console.log('Notification dispatch attempted:', err);
    }
  }, [user?.id]);

  // ============================================================
  // EARLY DETECTION: Phase 1 — Scan for developing crossovers
  // ============================================================
  const startEarlyDetection = useCallback(async () => {
    if (!canUseSignal && !isAdmin) {
      setError('Daily Signal Limit Reached');
      return;
    }

    setIsDetecting(true);
    setDetectionPhase('SCANNING');
    setError('');
    setNoSignalReason(null);
    setValidationResult(null);

    try {
      const { data, error: fnError } = await supabase.functions.invoke('early-detect-signal', {
        body: { mode: 'detect' },
      });
      if (fnError) throw fnError;

      const responseData = data?.data || data;

      if (responseData?.success) {
        setCandleProgress(responseData.candleProgress || 0);
        setSecondsToClose(responseData.secondsToClose || 0);
        setSecondsToNextCandle(responseData.secondsToNextCandle || 0);

        if (responseData.bestDetection) {
          const detection = responseData.bestDetection as EarlyDetectionData;
          setEarlyDetection(detection);
          setAllDetections((responseData.allDetections || []) as EarlyDetectionData[]);
          setDetectionPhase(detection.phase === 'MONITORING' ? 'MONITORING' : 'DETECTED');
        } else {
          setEarlyDetection(null);
          setAllDetections([]);
          setDetectionPhase('IDLE');
          setNoSignalReason('No developing crossover detected on any OTC pair. The AI will continue scanning.');
        }
      }
    } catch (err: any) {
      console.warn('Early detection error:', err);
      setError(err.message || 'Early detection scan failed.');
      setDetectionPhase('IDLE');
    } finally {
      setIsDetecting(false);
    }
  }, [canUseSignal, isAdmin]);

  // ============================================================
  // EARLY DETECTION: Phase 2 — Validate at candle close
  // ============================================================
  const validateDetection = useCallback(async () => {
    if (!earlyDetection) return;

    setIsValidating(true);
    setDetectionPhase('VALIDATING');

    try {
      const { data, error: fnError } = await supabase.functions.invoke('early-detect-signal', {
        body: { mode: 'validate', targetPair: earlyDetection.pair },
      });
      if (fnError) throw fnError;

      const responseData = data?.data || data;

      if (responseData?.success && responseData.validation) {
        const validation = responseData.validation as ValidationData;
        setValidationResult(validation);

        if (validation.validated) {
          // CONFIRMED — Start 15-second countdown
          setDetectionPhase('CONFIRMED');
          setSecondsToNextCandle(validation.timing.secondsToNextCandle);

          // Also set as current signal for the main system
          const confirmedSignal: Signal = {
            id: crypto.randomUUID ? crypto.randomUUID() : `sig-${Date.now()}`,
            pair: validation.pair,
            direction: validation.direction,
            strength: validation.strength,
            winProbability: validation.winProbability,
            crossoverQuality: validation.crossoverQuality,
            pairROI: validation.roi,
            dataSource: responseData.dataSource || 'live',
            filters: { trend: true, momentum: true, candleStrength: true, volatility: true },
            indicators: {
              tma7: validation.indicators.tma7,
              ema9: validation.indicators.ema9,
              demarker: validation.indicators.demarker,
              closePrice: validation.indicators.closePrice,
              prevEma9: validation.indicators.prevEma9,
              prevTma7: validation.indicators.prevTma7,
              prevDemarker: validation.indicators.prevDemarker,
            },
            entryTime: validation.timing.nextCandleOpen,
            entryDescription: `Enter ${validation.direction} at the open of the next 1-minute candle`,
            result: 'PENDING',
            signalPhase: 'CONFIRMED',
            allConditionsConfirmed: true,
              conditionsMet: {
                candleCloseCrossTma: {
                  met: validation.conditions.candleClosedCorrectSide,
                  label: validation.direction === 'BUY'
                    ? 'Price confirmed above signal line'
                    : 'Price confirmed below signal line',
                  detail: `Close: ${validation.indicators.closePrice}`,
                },
                ema9CrossTma: {
                  met: validation.conditions.emaCrossedTma,
                  label: validation.direction === 'BUY'
                    ? 'Trend line confirmed bullish'
                    : 'Trend line confirmed bearish',
                  detail: `Alignment confirmed`,
                },
                priceAboveBothIndicators: {
                  met: validation.conditions.priceAboveBothIndicators ?? true,
                  label: validation.direction === 'BUY'
                    ? 'Price above BOTH trend and signal lines'
                    : 'Price below BOTH trend and signal lines',
                  detail: `Close: ${validation.indicators.closePrice} | Trend: ${validation.indicators.ema9} | Signal: ${validation.indicators.tma7}`,
                },
                candleBodyDirection: {
                  met: validation.conditions.candleBodyMatchesDirection ?? true,
                  label: validation.direction === 'BUY'
                    ? 'Trigger candle is bullish (close > open)'
                    : 'Trigger candle is bearish (close < open)',
                  detail: `Candle body direction confirmed`,
                },
                demarkerConfirm: {
                  met: validation.conditions.demarkerConfirmed,
                  label: validation.direction === 'BUY'
                    ? 'Oscillator confirming upward momentum'
                    : 'Oscillator confirming downward momentum',
                  detail: `Oscillator zone confirmed`,
                },
                freshCrossover: {
                  met: validation.conditions.freshCrossover,
                  label: 'Fresh signal confirmed (not continuation)',
                  detail: `${validation.crossoverQuality} quality signal`,
                },
              },

            timing: {
              currentCandleEnd: new Date().toISOString(),
              nextCandleOpen: validation.timing.nextCandleOpen,
              prepareAlertTime: new Date().toISOString(),
              secondsToExpiry: 0,
              secondsToPrepare: 0,
              candleTimeframeSeconds: 60,
            },
            entryOpportunity: {
              type: 'crossover_entry',
              direction: validation.direction,
              winChance: validation.winProbability,
              crossoverQuality: validation.crossoverQuality,
              expiryTime: '1 minute',
              entryPrice: validation.indicators.closePrice,
              roi: validation.roi,
              isHighProbability: validation.winProbability >= 85,
              conditions: {
                candleCrossedTMA: validation.conditions.candleClosedCorrectSide,
                emaCrossedTMA: validation.conditions.emaCrossedTma,
                demarkerFavorable: validation.conditions.demarkerConfirmed,
                freshCrossover: validation.conditions.freshCrossover,
                allConfirmed: true,
              },
              summary: `${validation.crossoverQuality === 'perfect' ? 'Perfect' : validation.crossoverQuality === 'strong' ? 'Strong' : 'Standard'} crossover confirmed — ${validation.winProbability}% win probability — ${validation.direction} entry ready`,
            },
          };

          setCurrentSignal(confirmedSignal);
          setSignals([confirmedSignal]);

          // Start 15-second countdown
          const countdownDuration = Math.min(validation.timing.secondsToNextCandle, 15);
          setExecutionCountdown(countdownDuration > 0 ? countdownDuration : 15);
          setDetectionPhase('COUNTDOWN');

        } else {
          // NO TRADE — conditions not met
          setDetectionPhase('NO_TRADE');
        }
      }
    } catch (err: any) {
      console.warn('Validation error:', err);
      setError(err.message || 'Validation failed.');
      setDetectionPhase('NO_TRADE');
    } finally {
      setIsValidating(false);
    }
  }, [earlyDetection]);

  // ============================================================
  // ABANDON / RESET Detection
  // ============================================================
  const abandonDetection = useCallback(() => {
    setDetectionPhase('ABANDONED');
    setEarlyDetection(null);
    setValidationResult(null);
    setAllDetections([]);
    setExecutionCountdown(0);
    if (monitoringIntervalRef.current) {
      clearInterval(monitoringIntervalRef.current);
      monitoringIntervalRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    // After brief display, reset to IDLE
    setTimeout(() => setDetectionPhase('IDLE'), 2000);
  }, []);

  const resetDetection = useCallback(() => {
    setDetectionPhase('IDLE');
    setEarlyDetection(null);
    setValidationResult(null);
    setAllDetections([]);
    setExecutionCountdown(0);
    if (monitoringIntervalRef.current) {
      clearInterval(monitoringIntervalRef.current);
      monitoringIntervalRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  // ============================================================
  // AUTO-MONITORING: Re-scan while in DETECTED/MONITORING phase
  // ============================================================
  useEffect(() => {
    if (detectionPhase === 'DETECTED' || detectionPhase === 'MONITORING') {
      // Update candle progress every second
      const updateTimer = setInterval(() => {
        const now = Date.now();
        const candleMs = 60000;
        const candleStart = Math.floor(now / candleMs) * candleMs;
        const candleEnd = candleStart + candleMs;
        const progress = ((now - candleStart) / candleMs) * 100;
        const secsToClose = Math.floor((candleEnd - now) / 1000);

        setCandleProgress(progress);
        setSecondsToClose(secsToClose);
        setSecondsToNextCandle(secsToClose);

        // Auto-validate when candle is about to close (within 3 seconds)
        if (secsToClose <= 3 && detectionPhaseRef.current === 'MONITORING') {
          validateDetection();
        }
      }, 1000);

      // Re-scan every 10 seconds to update detection
      monitoringIntervalRef.current = setInterval(async () => {
        if (detectionPhaseRef.current !== 'DETECTED' && detectionPhaseRef.current !== 'MONITORING') return;
        try {
          const { data } = await supabase.functions.invoke('early-detect-signal', {
            body: { mode: 'detect' },
          });
          const responseData = data?.data || data;
          if (responseData?.success && responseData.bestDetection) {
            const detection = responseData.bestDetection as EarlyDetectionData;
            setEarlyDetection(detection);
            setAllDetections((responseData.allDetections || []) as EarlyDetectionData[]);
            if (detection.phase === 'MONITORING' && detectionPhaseRef.current === 'DETECTED') {
              setDetectionPhase('MONITORING');
            }
          }
        } catch {
          // Silent fail on monitoring re-scan
        }
      }, 10000);

      return () => {
        clearInterval(updateTimer);
        if (monitoringIntervalRef.current) {
          clearInterval(monitoringIntervalRef.current);
          monitoringIntervalRef.current = null;
        }
      };
    }
  }, [detectionPhase, validateDetection]);

  // ============================================================
  // COUNTDOWN TIMER: 15-second countdown to execution
  // ============================================================
  useEffect(() => {
    if (detectionPhase === 'COUNTDOWN' && executionCountdown > 0) {
      countdownIntervalRef.current = setInterval(() => {
        setExecutionCountdown(prev => {
          if (prev <= 1) {
            setDetectionPhase('EXECUTE');
            if (countdownIntervalRef.current) {
              clearInterval(countdownIntervalRef.current);
              countdownIntervalRef.current = null;
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => {
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      };
    }
  }, [detectionPhase, executionCountdown]);

  // ============================================================
  // CONTINUOUS AUTO-DETECTION: Toggle & Auto-Restart Logic
  // ============================================================
  const toggleAutoDetection = useCallback(() => {
    setAutoDetectionEnabled(prev => {
      const newVal = !prev;
      if (!newVal) {
        // Turning off — clear any pending auto-restart timers
        if (autoRestartTimerRef.current) {
          clearTimeout(autoRestartTimerRef.current);
          autoRestartTimerRef.current = null;
        }
        if (autoRestartIntervalRef.current) {
          clearInterval(autoRestartIntervalRef.current);
          autoRestartIntervalRef.current = null;
        }
        setAutoRestartCountdown(0);
      }
      return newVal;
    });
  }, []);

  const resetScanCycleCount = useCallback(() => {
    setScanCycleCount(0);
  }, []);


  // Auto-restart after EXECUTE or NO_TRADE phases
  useEffect(() => {
    if (!autoDetectionRef.current) return;
    if (detectionPhase !== 'EXECUTE' && detectionPhase !== 'NO_TRADE') {
      // Clear any pending auto-restart if phase changed away
      if (autoRestartTimerRef.current) {
        clearTimeout(autoRestartTimerRef.current);
        autoRestartTimerRef.current = null;
      }
      if (autoRestartIntervalRef.current) {
        clearInterval(autoRestartIntervalRef.current);
        autoRestartIntervalRef.current = null;
      }
      setAutoRestartCountdown(0);
      return;
    }

    // Phase is EXECUTE or NO_TRADE — start 3-second countdown then restart
    setScanCycleCount(prev => prev + 1);
    setAutoRestartCountdown(3);

    // Visual countdown: 3, 2, 1, 0
    autoRestartIntervalRef.current = setInterval(() => {
      setAutoRestartCountdown(prev => {
        if (prev <= 1) {
          if (autoRestartIntervalRef.current) {
            clearInterval(autoRestartIntervalRef.current);
            autoRestartIntervalRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // After 3 seconds, reset and restart detection
    autoRestartTimerRef.current = setTimeout(() => {
      if (!autoDetectionRef.current) return;
      // Reset detection state
      setDetectionPhase('IDLE');
      setEarlyDetection(null);
      setValidationResult(null);
      setAllDetections([]);
      setExecutionCountdown(0);
      setAutoRestartCountdown(0);
      if (monitoringIntervalRef.current) {
        clearInterval(monitoringIntervalRef.current);
        monitoringIntervalRef.current = null;
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }
      // Small delay before starting next scan to avoid race conditions
      setTimeout(() => {
        if (autoDetectionRef.current) {
          startEarlyDetection();
        }
      }, 500);
    }, 3000);

    return () => {
      if (autoRestartTimerRef.current) {
        clearTimeout(autoRestartTimerRef.current);
        autoRestartTimerRef.current = null;
      }
      if (autoRestartIntervalRef.current) {
        clearInterval(autoRestartIntervalRef.current);
        autoRestartIntervalRef.current = null;
      }
    };
  }, [detectionPhase, startEarlyDetection]);

  // Auto-retry when scan returns IDLE with no detection (auto-detection enabled)
  useEffect(() => {
    if (!autoDetectionRef.current) return;
    if (detectionPhase !== 'IDLE') return;
    // Only auto-retry if there's a noSignalReason (meaning we just scanned and found nothing)
    if (!noSignalReason) return;

    const retryTimer = setTimeout(() => {
      if (autoDetectionRef.current && detectionPhaseRef.current === 'IDLE') {
        startEarlyDetection();
      }
    }, 5000); // Retry after 5 seconds if no detection found

    return () => clearTimeout(retryTimer);
  }, [detectionPhase, noSignalReason, startEarlyDetection]);

  // ============================================================
  // SESSION STATISTICS: Track phase transitions
  // ============================================================
  useEffect(() => {
    const prev = prevDetectionPhaseRef.current;
    const curr = detectionPhase;
    prevDetectionPhaseRef.current = curr;

    // When entering SCANNING phase, record scan start time and increment total scans
    if (curr === 'SCANNING' && prev !== 'SCANNING') {
      scanStartTimeRef.current = Date.now();
      setSessionStats(s => ({
        ...s,
        totalScansRun: s.totalScansRun + 1,
        lastScanStartTime: Date.now(),
      }));
    }

    // When signal is CONFIRMED (validated successfully), increment confirmed count and streak
    if (curr === 'CONFIRMED' && prev === 'VALIDATING') {
      const now = Date.now();
      const duration = scanStartTimeRef.current ? now - scanStartTimeRef.current : 0;
      setSessionStats(s => {
        const newStreak = s.currentDetectionStreak + 1;
        return {
          ...s,
          signalsConfirmed: s.signalsConfirmed + 1,
          currentDetectionStreak: newStreak,
          longestDetectionStreak: Math.max(s.longestDetectionStreak, newStreak),
          scanDurations: duration > 0 ? [...s.scanDurations, duration] : s.scanDurations,
          lastScanEndTime: now,
        };
      });
      scanStartTimeRef.current = null;
    }

    // When NO_TRADE (rejected), increment rejected count and reset streak
    if (curr === 'NO_TRADE' && prev !== 'NO_TRADE') {
      const now = Date.now();
      const duration = scanStartTimeRef.current ? now - scanStartTimeRef.current : 0;
      setSessionStats(s => ({
        ...s,
        signalsRejected: s.signalsRejected + 1,
        currentDetectionStreak: 0,
        scanDurations: duration > 0 ? [...s.scanDurations, duration] : s.scanDurations,
        lastScanEndTime: now,
      }));
      scanStartTimeRef.current = null;
    }

    // When EXECUTE phase reached, track as auto-detected win (pending result)
    if (curr === 'EXECUTE' && prev === 'COUNTDOWN') {
      setSessionStats(s => ({
        ...s,
        autoDetectedWins: s.autoDetectedWins + 1,
      }));
    }
  }, [detectionPhase]);

  // Allow manual marking of auto-detected losses (called when user marks result)
  const markAutoDetectedLoss = useCallback(() => {
    setSessionStats(s => ({
      ...s,
      autoDetectedWins: Math.max(0, s.autoDetectedWins - 1),
      autoDetectedLosses: s.autoDetectedLosses + 1,
    }));
  }, []);

  const resetSessionStats = useCallback(() => {
    setSessionStats({ ...DEFAULT_SESSION_STATS, sessionStartTime: Date.now() });
    scanStartTimeRef.current = null;
  }, []);

  const exportSessionReport = useCallback(() => {
    const s = sessionStats;
    const now = new Date();
    const sessionDurationMs = now.getTime() - s.sessionStartTime;
    const sessionDurationMin = Math.floor(sessionDurationMs / 60000);
    const sessionDurationHr = Math.floor(sessionDurationMin / 60);
    const remainingMin = sessionDurationMin % 60;

    const avgScanTime = s.scanDurations.length > 0
      ? Math.round(s.scanDurations.reduce((a, b) => a + b, 0) / s.scanDurations.length / 1000)
      : 0;

    const totalAutoSignals = s.autoDetectedWins + s.autoDetectedLosses;
    const autoWinRate = totalAutoSignals > 0
      ? Math.round((s.autoDetectedWins / totalAutoSignals) * 100)
      : 0;

    const report = [
      '═══════════════════════════════════════════',
      '       POCKET OPTION AI — SESSION REPORT',
      '═══════════════════════════════════════════',
      '',
      `Report Generated: ${now.toLocaleString()}`,
      `Session Started:  ${new Date(s.sessionStartTime).toLocaleString()}`,
      `Session Duration: ${sessionDurationHr}h ${remainingMin}m`,
      '',
      '─── SCAN STATISTICS ───────────────────────',
      `Total Scans Run:        ${s.totalScansRun}`,
      `Signals Confirmed:      ${s.signalsConfirmed}`,
      `Signals Rejected:       ${s.signalsRejected}`,
      `Confirmation Rate:      ${s.totalScansRun > 0 ? Math.round((s.signalsConfirmed / s.totalScansRun) * 100) : 0}%`,
      `Average Scan Duration:  ${avgScanTime}s`,
      '',
      '─── DETECTION STREAKS ────────────────────',
      `Current Streak:         ${s.currentDetectionStreak}`,
      `Longest Streak:         ${s.longestDetectionStreak}`,
      '',
      '─── AUTO-DETECTED SIGNAL RESULTS ─────────',
      `Wins:                   ${s.autoDetectedWins}`,
      `Losses:                 ${s.autoDetectedLosses}`,
      `Total:                  ${totalAutoSignals}`,
      `Win Rate:               ${autoWinRate}%`,
      '',
      '─── SCAN CYCLE DURATIONS (seconds) ───────',
      s.scanDurations.length > 0
        ? s.scanDurations.map((d, i) => `  Cycle ${i + 1}: ${Math.round(d / 1000)}s`).join('\n')
        : '  No completed scan cycles yet.',
      '',
      '═══════════════════════════════════════════',
      '  End of Report',
      '═══════════════════════════════════════════',
    ].join('\n');

    // Create and download the file
    const blob = new Blob([report], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `session-report-${now.toISOString().slice(0, 10)}-${now.getHours()}${String(now.getMinutes()).padStart(2, '0')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [sessionStats]);



  // ============================================================
  // ORIGINAL SCAN (kept for backward compatibility)
  // ============================================================
  const scanForSignals = useCallback(async () => {
    if (!canUseSignal && !isAdmin) {
      setError('Daily Signal Limit Reached');
      return;
    }
    setIsScanning(true);
    setError('');
    setNoSignalReason(null);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('generate-signal', { body: {} });
      if (fnError) throw fnError;

      const responseData = data?.data || data;

      if (responseData?.marketSession) {
        setMarketSession(responseData.marketSession);
      }

      if (responseData?.dataSource !== undefined) {
        setLiveDataStatus({
          dataSource: responseData.dataSource,
          liveDataPairs: responseData.liveDataPairs || 0,
          simulatedDataPairs: responseData.simulatedDataPairs || 0,
          scannedPairs: responseData.scannedPairs || 0,
        });
      }

      if (responseData?.success && responseData.bestSignal) {
        setCurrentSignal(responseData.bestSignal);
        setSignals(responseData.allSignals || []);
        setNoSignalReason(null);

        if (responseData.bestSignal.strength >= 90) {
          triggerEmailNotification(responseData.bestSignal);
        }
      } else if (responseData?.success && !responseData.bestSignal) {
        setCurrentSignal(null);
        setNoSignalReason(
          responseData.noSignalReason ||
          'No qualifying entry detected on any OTC pair at this time. The AI will continue scanning after the next candle closes.'
        );
      }
    } catch (err: any) {
      console.warn('Scan error:', err);
      setError(err.message || 'Signal scan failed. Retrying...');
    } finally {
      setIsScanning(false);
    }
  }, [canUseSignal, isAdmin, triggerEmailNotification]);


  const useSignal = useCallback(async () => {
    if (currentSignal) {
      const newHistory = [currentSignal, ...historyRef.current].slice(0, 100);
      historyRef.current = newHistory;
      setSignalHistory(newHistory);
      setSignalsUsedToday(prev => prev + 1);

      if (user?.id) {
        try {
          const tradeAmount = getTradeSize(equity);
          const res = await createTrade({
            user_id: user.id,
            pair: currentSignal.pair,
            direction: currentSignal.direction,
            strength: currentSignal.strength,
            entry_time: currentSignal.entryTime,
            market_condition: currentSignal.sessionContext?.liquidityLevel || 'Trending',
            confidence_mode: currentSignal.allConditionsConfirmed ? 'CONFIRMED' : 'SAFE',
            filters: currentSignal.filters,
            indicators: currentSignal.indicators,
            crossover_quality: currentSignal.crossoverQuality || currentSignal.entryOpportunity?.crossoverQuality || 'standard',
            win_probability: currentSignal.winProbability || currentSignal.entryOpportunity?.winChance || 0,
            trade_amount: tradeAmount,
            source: 'auto',
          });
          if (res.success && res.trade) {
            setTradeHistory(prev => [res.trade!, ...prev]);
            setTradeHistoryTotal(prev => prev + 1);

            if (currentSignal.result !== 'PENDING') {
              setTimeout(async () => {
                try {
                  await updateTradeResult({
                    trade_id: res.trade!.id,
                    user_id: user.id,
                    result: currentSignal.result as 'WIN' | 'LOSS',
                  });
                  setTradeHistory(prev => prev.map(t =>
                    t.id === res.trade!.id ? { ...t, result: currentSignal.result } : t
                  ));
                } catch {}
              }, 15000);
            }
          }
        } catch (err) {
          console.warn('Failed to persist trade:', err);
        }
      }
    }
  }, [currentSignal, user?.id, equity]);


  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    try {
      const isOwner = isOwnerAccount(email);

      // ─── OWNER PREVIEW MODE: No password required ───
      if (isOwner) {
        // Try to find owner in DB by email only (no password check)
        const { data: ownerData, error: ownerErr } = await supabase
          .from('users')
          .select('*')
          .eq('email', email)
          .single();

        if (ownerErr || !ownerData) {
          // Owner not in DB yet — auto-create account
          const refCode = generateReferralCode();
          const { data: newOwner, error: createErr } = await supabase
            .from('users')
            .insert({
              name: 'Richard Katebe',
              email,
              phone: '',
              password_hash: password || 'owner_preview',
              referral_code: refCode,
              is_admin: true,
              device_id: navigator.userAgent.slice(0, 50),
              ip_address: 'web-client',
            })
            .select()
            .single();

          if (createErr || !newOwner) {
            setError('Owner account setup failed. Try again.');
            return false;
          }

          setUser({
            id: newOwner.id, name: newOwner.name, email: newOwner.email,
            phone: '', referral_code: newOwner.referral_code || '',
            subscription_type: 'admin', subscription_end: '2099-12-31',
            signals_used_today: 0, bonus_signals: 0, total_referrals: 0,
            is_admin: true,
          });
          setSignalsUsedToday(0);
          setScreen('dashboard');
          return true;
        }

        // Owner found in DB — grant full access regardless of password
        setUser({
          id: ownerData.id, name: ownerData.name, email: ownerData.email,
          phone: ownerData.phone || '', referral_code: ownerData.referral_code || '',
          subscription_type: 'admin', subscription_end: '2099-12-31',
          signals_used_today: 0, bonus_signals: 0,
          total_referrals: ownerData.total_referrals || 0,
          is_admin: true,
        });
        setSignalsUsedToday(0);

        try {
          const fp = generateDeviceFingerprint();
          storeDeviceFingerprint(fp);
          recordLoginTime();
        } catch (devErr) {
          console.warn('Device registration skipped:', devErr);
        }

        setScreen('dashboard');
        return true;
      }

      // ─── NORMAL USER: Requires password ───
      const { data, error: dbError } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .eq('password_hash', password)
        .single();

      if (dbError || !data) {
        setError('Invalid email or password');
        return false;
      }

      const userIsAdmin = data.is_admin || ADMIN_EMAILS.includes(email);

      setUser({
        id: data.id, name: data.name, email: data.email,
        phone: data.phone || '', referral_code: data.referral_code || '',
        subscription_type: data.subscription_type || 'free_trial',
        subscription_end: data.subscription_end || '',
        signals_used_today: data.signals_used_today || 0,
        bonus_signals: data.bonus_signals || 0,
        total_referrals: data.total_referrals || 0,
        is_admin: userIsAdmin,
      });
      setSignalsUsedToday(data.signals_used_today || 0);

      try {
        const fp = generateDeviceFingerprint();
        storeDeviceFingerprint(fp);
        recordLoginTime();
        await registerDevice(data.id);
      } catch (devErr) {
        console.warn('Device registration skipped:', devErr);
      }

      setScreen('dashboard');
      return true;
    } catch (err: any) {
      setError(err.message || 'Login failed');
      return false;
    }
  }, []);



  const register = useCallback(async (name: string, email: string, phone: string, password: string): Promise<boolean> => {
    try {
      const isOwner = isOwnerAccount(email);
      const refCode = generateReferralCode();
      const isAdminUser = ADMIN_EMAILS.includes(email) || isOwner;

      // Owner can register without password restriction
      const passwordHash = isOwner ? (password || 'owner_preview') : password;

      const { data, error: dbError } = await supabase
        .from('users')
        .insert({
          name, email, phone,
          password_hash: passwordHash,
          referral_code: refCode,
          is_admin: isAdminUser,
          device_id: navigator.userAgent.slice(0, 50),
          ip_address: 'web-client',
        })
        .select()
        .single();

      if (dbError) {
        // If owner already exists, just log them in instead
        if (isOwner && dbError.message?.includes('duplicate')) {
          return login(email, password);
        }
        setError(dbError.message || 'Registration failed');
        return false;
      }

      await supabase.from('notification_preferences').insert({
        user_id: data.id,
        email_alerts_enabled: true,
        min_strength_threshold: 90,
        selected_pairs: ['EUR/GBP OTC', 'GBP/USD OTC', 'GBP/JPY OTC', 'NZD/USD OTC', 'USD/CAD OTC', 'CHF/JPY OTC', 'AUD/CHF OTC', 'EUR/NZD OTC'],
      });

      setUser({
        id: data.id, name: data.name, email: data.email,
        phone: data.phone || '', referral_code: data.referral_code || '',
        subscription_type: isOwner ? 'admin' : 'free_trial',
        subscription_end: isOwner ? '2099-12-31' : (data.subscription_end || ''),
        signals_used_today: 0, bonus_signals: 0, total_referrals: 0,
        is_admin: isAdminUser,
      });
      setScreen('dashboard');
      return true;
    } catch (err: any) {
      setError(err.message || 'Registration failed');
      return false;
    }
  }, []);


  const logout = useCallback(() => {
    setUser(null);
    setScreen('welcome');
    setSignals([]);
    setCurrentSignal(null);
    setSignalHistory([]);
    historyRef.current = [];
    setSignalsUsedToday(0);
    setTradeHistory([]);
    setTradeStats(null);
    setTradeHistoryTotal(0);
    setTradeHistoryFilters({});
    setLiveDataStatus(null);
    resetDetection();
    // Reset auto-detection state
    setAutoDetectionEnabled(false);
    setScanCycleCount(0);
    setAutoRestartCountdown(0);
    // Reset session stats
    setSessionStats({ ...DEFAULT_SESSION_STATS, sessionStartTime: Date.now() });
    scanStartTimeRef.current = null;
    if (autoRestartTimerRef.current) {
      clearTimeout(autoRestartTimerRef.current);
      autoRestartTimerRef.current = null;
    }
    if (autoRestartIntervalRef.current) {
      clearInterval(autoRestartIntervalRef.current);
      autoRestartIntervalRef.current = null;
    }
  }, [resetDetection]);



  const toggleSidebar = useCallback(() => setSidebarOpen(prev => !prev), []);

  useEffect(() => {
    if (isLoggedIn && user?.id) {
      loadTradeHistory({ limit: 100 });
      loadTradeStats();

      if (historyRef.current.length === 0) {
        const shuffled = [...OTC_PAIRS].sort(() => Math.random() - 0.5);
        const demoPairs = shuffled.slice(0, 8);
        const demoHistory: Signal[] = demoPairs.map((pair, i) => ({
          id: `demo-${i}`,
          pair,
          direction: i % 2 === 0 ? 'BUY' as const : 'SELL' as const,
          strength: 78 + Math.floor(Math.random() * 18),
          filters: { trend: true, momentum: true, candleStrength: true, volatility: true },
          indicators: { tma7: '1.08500', ema9: '1.08600', demarker: '45.00', closePrice: '1.08650' },
          entryTime: new Date(Date.now() - i * 300000).toISOString(),
          result: (Math.random() > 0.28 ? 'WIN' : 'LOSS') as 'WIN' | 'LOSS',
        }));
        historyRef.current = demoHistory;
        setSignalHistory(demoHistory);
      }
    }
  }, [isLoggedIn, user?.id]);

  return (
    <AppContext.Provider value={{
      screen, setScreen, user, setUser, isLoggedIn, isAdmin,
      signals, currentSignal, signalHistory, isScanning, scanForSignals,
      signalsUsedToday, signalLimit, canUseSignal, useSignal,
      performance, login, register, logout,
      sidebarOpen, toggleSidebar, equity, setEquity, error, setError,
      marketSession, liveDataStatus, noSignalReason,
      tradeHistory, tradeHistoryLoading, tradeStats,
      loadTradeHistory, loadTradeStats, updateResult,
      tradeHistoryTotal, tradeHistoryFilters, setTradeHistoryFilters,
      // Early Detection
      detectionPhase, earlyDetection, validationResult, allDetections,
      isDetecting, isValidating, candleProgress, secondsToClose,
      secondsToNextCandle, executionCountdown,
      startEarlyDetection, validateDetection, abandonDetection, resetDetection,
      // Continuous Auto-Detection
      autoDetectionEnabled, toggleAutoDetection, scanCycleCount, autoRestartCountdown, resetScanCycleCount,
      // Session Statistics
      sessionStats, resetSessionStats, exportSessionReport,

    }}>
      {children}
    </AppContext.Provider>
  );
};

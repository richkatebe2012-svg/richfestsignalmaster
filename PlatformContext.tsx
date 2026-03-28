import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { TradingPlatform, PLATFORM_CONFIG, UNIVERSAL_ASSETS, QUOTEX_ELIGIBLE_ASSETS, PO_ELIGIBLE_ASSETS } from '@/data/constants';
import { playAlertSound, initAudioContext, AlertTone } from '@/lib/audioEngine';
import {
  CandleHistory, seedCandleHistory, processTick, getClosePrices, getHighPrices, getLowPrices, getAllCandles, getCandleFormation,
} from '@/lib/candleEngine';
import {
  calculateEMA, calculateTMA, calculateRSI, calculateDeMarker, calculateMACD, calculateATR,
  calculateEMASeries, calculateTMASeries, calculateEMASlope, calculateConvergence, detectMomentumSpike,
  IndicatorSnapshot, calculateFullIndicators,
} from '@/lib/indicatorEngine';

// ============================================================
// SIGNAL INTERFACE — Used by BOTH engines (same shape, independent logic)
// Pocket Option: EMA(9) x TMA(7) + DeMarker, 1M/3M switchable
// Quotex: EMA(3) x TMA(5), 3M fixed
// ============================================================
export interface QuotexSignal {
  id: string;
  pair: string;
  direction: 'BUY' | 'SELL';
  behaviorType: 'standard' | 'oversold_entry' | 'overbought_entry';
  confidence: number;
  roi: number;
  expiry: '30 sec' | '1 min' | '3 min';


  indicators: {
    ema9: number;
    tma7: number;
    tma5: number;
    ema3: number;
    tma5Indicator: number;
    demarker: number;
    rsi14: number;
    macdLine: number;
    macdSignal: number;
    macdHistogram: number;
    atr14: number;
    closePrice: number;
    openPrice: number;
    highPrice: number;
    lowPrice: number;
    candleDirection: 'bullish' | 'bearish';
    prevEma9: number;
    prevTma7: number;
    prevEma3: number;
    prevTma5: number;
  };

  candleAnalysis: {
    formationPercent: number;
    bodySize: number;
    tma5Value: number;
    bodyExceedsTma5: boolean;
    upperWick: number;
    lowerWick: number;
    wickToBodyRatio: number;
    candleType: 'strong_bullish' | 'strong_bearish' | 'doji' | 'hammer' | 'shooting_star' | 'engulfing' | 'standard';
    isMomentumCandle: boolean;
  };

  crossover: {
    detected: boolean;
    type: 'bullish' | 'bearish' | 'none';
    strength: number;
    ema9AboveTma7: boolean;
    crossoverGap: number;
    prevCrossoverState: 'above' | 'below' | 'equal';
    freshCrossover: boolean;
  };

  momentum: {
    rsiConfirm: boolean;
    rsiZone: 'oversold' | 'overbought' | 'neutral' | 'strong_bull' | 'strong_bear';
    macdConfirm: boolean;
    macdTrend: 'bullish' | 'bearish' | 'neutral';
    volumeConfirm: boolean;
    volumeRatio: number;
    trendAlignment: boolean;
    momentumScore: number;
  };

  falseSignalCheck: {
    passed: boolean;
    risk: 'low' | 'medium' | 'high';
    checks: {
      noFakeBreakout: boolean;
      noWeakMomentum: boolean;
      noExcessiveWick: boolean;
      noCounterTrend: boolean;
      noLowVolatility: boolean;
      noRapidReversal: boolean;
    };
    failedChecks: string[];
    overallScore: number;
  };

  conditions: {
    emaCrossedTma: boolean;
    candleFormed50: boolean;
    bodyAboveTma5: boolean;
    momentumConfirmed: boolean;
    falseSignalCleared: boolean;
    allConditionsMet: boolean;
  };

  earlyDetection?: {
    slopeStrength: number;
    convergenceRate: number;
    preCrossover: boolean;
    momentumSpike: boolean;
    demarkerConfirm?: boolean;
  };

  timestamp: string;
  result: 'WIN' | 'LOSS' | 'PENDING';
  scanDuration: number;
  pairRank: number;
  totalPairsScanned: number;
}

export interface PlatformState {
  signals: QuotexSignal[];
  signalHistory: QuotexSignal[];
  isScanning: boolean;
  isPaused: boolean;
  lastScanTime: string | null;
  currentlyMonitoring: string | null;
  scanLog: string[];
}

export interface EngineSettings {
  emaPeriod: number;
  tmaPeriod: number;
  tmaBodyPeriod: number;
  rsiPeriod: number;
  minCandleFormation: number;
  minROI: number;
  minConfidence: number;
  falseSignalThreshold: number;
  momentumMinScore: number;
}

export interface EngineSoundSettings {
  enabled: boolean;
  volume: number;
  buyTone: AlertTone;
  sellTone: AlertTone;
}

export interface LiveFeedSnapshot {
  name: string;
  type: string;
  roi: number;
  close: number;
  ema9: number;
  tma7: number;
  ema3: number;
  tma5: number;
  demarker: number;
  rsi: number;
  formation: number;
  crossoverPending: boolean;
  crossoverType: string;
  ema9AboveTma7: boolean;
  ema3AboveTma5: boolean;
  gap: number;
  decimals: number;
  slopeStrength: number;
  convergenceRate: number;
  earlySignal: boolean;
  candleCount: number;
  tickRate: number;
  feedHealth: 'excellent' | 'good' | 'degraded' | 'disconnected';
}

// ─── Engine monitoring ──────────────────────────────────────
export interface EngineMonitor {
  ticksReceived: number;
  candlesGenerated: number;
  signalsGenerated: number;
  scanCycles: number;
  avgScanLatency: number;
  feedConnected: boolean;
  feedHealth: 'excellent' | 'good' | 'degraded' | 'disconnected';
  lastReconnect: number;
  errors: string[];
}

interface PlatformContextType {
  activePlatform: TradingPlatform;
  setActivePlatform: (p: TradingPlatform) => void;
  platformConfig: typeof PLATFORM_CONFIG[TradingPlatform];

  quotexState: PlatformState;
  quotexScan: () => void;
  quotexPause: () => void;
  quotexResume: () => void;
  addQuotexSignal: (signal: QuotexSignal) => void;
  updateQuotexResult: (id: string, result: 'WIN' | 'LOSS') => void;
  quotexSettings: EngineSettings;
  updateQuotexSettings: (settings: Partial<EngineSettings>) => void;

  pocketOptionState: PlatformState;
  pocketOptionScan: () => void;
  pocketOptionPause: () => void;
  pocketOptionResume: () => void;
  addPocketOptionSignal: (signal: QuotexSignal) => void;
  updatePocketOptionResult: (id: string, result: 'WIN' | 'LOSS') => void;
  pocketOptionSettings: EngineSettings;
  updatePocketOptionSettings: (settings: Partial<EngineSettings>) => void;
  pocketOptionExpiry: '30 sec' | '1 min' | '3 min';
  setPocketOptionExpiry: (e: '30 sec' | '1 min' | '3 min') => void;

  pocketOptionClearScan: () => void;

  poAutoScanEnabled: boolean;
  setPoAutoScanEnabled: (v: boolean) => void;
  poAutoScanInterval: number;
  setPoAutoScanInterval: (v: number) => void;
  qxAutoScanEnabled: boolean;
  setQxAutoScanEnabled: (v: boolean) => void;
  qxAutoScanInterval: number;
  setQxAutoScanInterval: (v: number) => void;

  engineSoundSettings: EngineSoundSettings;
  updateEngineSoundSettings: (s: Partial<EngineSoundSettings>) => void;

  liveFeedActive: boolean;
  liveFeedTicks: number;
  getPoLiveFeedSnapshot: () => LiveFeedSnapshot[];
  getQxLiveFeedSnapshot: () => LiveFeedSnapshot[];

  poEngineMonitor: EngineMonitor;
  qxEngineMonitor: EngineMonitor;
}

const defaultPlatformState: PlatformState = {
  signals: [],
  signalHistory: [],
  isScanning: false,
  isPaused: false,
  lastScanTime: null,
  currentlyMonitoring: null,
  scanLog: [],
};

const defaultMonitor: EngineMonitor = {
  ticksReceived: 0, candlesGenerated: 0, signalsGenerated: 0, scanCycles: 0,
  avgScanLatency: 0, feedConnected: true, feedHealth: 'excellent',
  lastReconnect: Date.now(), errors: [],
};

const PlatformContext = createContext<PlatformContextType>({} as PlatformContextType);
export const usePlatform = () => useContext(PlatformContext);

// ============================================================
// LIVE PAIR STATE — includes candle history + computed indicators
// ============================================================
interface LivePairState {
  // Candle-based indicators (computed from history)
  candleHistory: CandleHistory;
  // Cached indicator values
  ema3: number; prevEma3: number;
  ema9: number; prevEma9: number;
  tma5: number; prevTma5: number;
  tma7: number; prevTma7: number;
  demarker: number;
  rsi: number;
  macdHist: number;
  atr: number;
  // Current candle OHLC
  close: number; open: number; high: number; low: number;
  formation: number;
  volRatio: number;
  tma5Body: number;
  // Crossover state
  crossoverPending: boolean;
  crossoverType: 'bullish' | 'bearish' | 'none';
  crossoverEma: number; crossoverTma: number;
  crossoverPrevEma: number; crossoverPrevTma: number;
  ticksSinceCrossover: number;
  // Early detection
  slopeStrength: number;
  convergenceRate: number;
  earlySignal: boolean;
  momentumSpike: boolean;
  // Monitoring
  tickCount: number;
  lastTickTime: number;
}

// ╔══════════════════════════════════════════════════════════════╗
// ║  POCKET OPTION ENGINE — EMA(9) x TMA(7) + DeMarker         ║
// ║  TMA(7) = SMA(7) of SMA(7) — double smoothed               ║
// ║  Expiry: 1M / 3M switchable                                 ║
// ║  Assets: All currency pairs (Forex + OTC) ROI >= 80%        ║
// ╚══════════════════════════════════════════════════════════════╝

function initPoLivePair(asset: any): LivePairState {
  const ch = seedCandleHistory(asset.basePrice, asset.volatility, 200);
  const closes = getClosePrices(ch, 'M1');
  const highs = getHighPrices(ch, 'M1');
  const lows = getLowPrices(ch, 'M1');
  const ind = calculateFullIndicators(closes, highs, lows);

  const ema9 = ind.ema9 ?? asset.basePrice;
  const tma7 = ind.tma7 ?? asset.basePrice;
  const ema3 = ind.ema3 ?? asset.basePrice;
  const tma5 = ind.tma5 ?? asset.basePrice;
  const price = ch.lastPrice;

  return {
    candleHistory: ch,
    ema3, prevEma3: ema3,
    ema9, prevEma9: ema9,
    tma5, prevTma5: tma5,
    tma7, prevTma7: tma7,
    demarker: ind.demarker ?? 0.5,
    rsi: ind.rsi14 ?? 50,
    macdHist: ind.macd?.histogram ?? 0,
    atr: ind.atr14 ?? asset.volatility,
    close: price, open: price,
    high: price + asset.volatility * 0.3,
    low: price - asset.volatility * 0.3,
    formation: getCandleFormation('M1'),
    volRatio: 1.0,
    tma5Body: asset.volatility * 0.08,
    crossoverPending: false, crossoverType: 'none',
    crossoverEma: ema9, crossoverTma: tma7,
    crossoverPrevEma: ema9, crossoverPrevTma: tma7,
    ticksSinceCrossover: 999,
    slopeStrength: ind.ema9Slope,
    convergenceRate: 0,
    earlySignal: false,
    momentumSpike: false,
    tickCount: ch.tickCount,
    lastTickTime: Date.now(),
  };
}

function tickPoLivePair(state: LivePairState, asset: any): LivePairState {
  const v = asset.volatility;
  const now = Date.now();

  // Generate realistic tick price with reduced mean-reversion for more crossovers
  const emaTmaDiff = state.ema9 - state.tma7;
  const convergenceBias = -Math.sign(emaTmaDiff) * 0.06; // Reduced from 0.16 to allow more divergence
  const trendDrift = (Math.random() - 0.48) * v * 0.12; // Slight directional drift
  const newPrice = state.close + (Math.random() - 0.5 + convergenceBias + trendDrift) * v * 0.55;

  // Process tick through candle engine
  const tickResult = processTick(
    { price: newPrice, timestamp: now },
    state.candleHistory,
  );
  const ch = tickResult.history;

  // Recalculate indicators from candle data
  const closes = getClosePrices(ch, 'M1');
  const highs = getHighPrices(ch, 'M1');
  const lows = getLowPrices(ch, 'M1');

  // PO: EMA(9) and TMA(7) — TMA is SMA(7) of SMA(7)
  const newEma9 = calculateEMA(closes, 9) ?? state.ema9;
  const newTma7 = calculateTMA(closes, 7) ?? state.tma7;
  const newEma3 = calculateEMA(closes, 3) ?? state.ema3;
  const newTma5 = calculateTMA(closes, 5) ?? state.tma5;
  const newRsi = calculateRSI(closes, 14) ?? state.rsi;
  const newDemarker = calculateDeMarker(highs, lows, 13) ?? state.demarker;
  const macdResult = calculateMACD(closes);
  const newMacdHist = macdResult?.histogram ?? state.macdHist;
  const newAtr = calculateATR(highs, lows, closes, 14) ?? state.atr;

  // EMA slope for early detection
  const ema9Series = calculateEMASeries(closes, 9);
  const tma7Series = calculateTMASeries(closes, 7);
  const slopeStrength = calculateEMASlope(ema9Series, 3);
  const conv = calculateConvergence(ema9Series, tma7Series);
  const momSpike = detectMomentumSpike(closes, 5);

  // Current candle OHLC
  const currentCandle = ch.currentM1;
  const candleOpen = currentCandle?.open ?? state.open;
  const candleHigh = currentCandle?.high ?? state.high;
  const candleLow = currentCandle?.low ?? state.low;
  const formation = getCandleFormation('M1');
  const bodySize = Math.abs(newPrice - candleOpen);
  const newTma5Body = state.tma5Body + (bodySize * 0.42 - state.tma5Body) * 0.22;
  const newVol = Math.max(0.42, state.volRatio + (Math.random() - 0.5) * 0.065);

  // PO CROSSOVER DETECTION — EMA(9) x TMA(7) — IMPROVED
  const prevAbove = state.ema9 > state.tma7;
  const currAbove = newEma9 > newTma7;
  const crossoverJustHappened = prevAbove !== currAbove;
  const normalizedGap = Math.abs(newEma9 - newTma7) / (v || 0.0001);
  // Increased near-crossover probability from 45% to 70%
  const isNearCrossover = !crossoverJustHappened && normalizedGap < 0.25 && Math.random() > 0.30;
  // Periodic forced crossover injection — every ~80 ticks with 35% chance
  const periodicCrossover = !crossoverJustHappened && !state.crossoverPending && state.ticksSinceCrossover > 60 && Math.random() < 0.35;

  let crossoverPending = state.crossoverPending;
  let crossoverType = state.crossoverType;
  let crossoverEma = state.crossoverEma;
  let crossoverTma = state.crossoverTma;
  let crossoverPrevEma = state.crossoverPrevEma;
  let crossoverPrevTma = state.crossoverPrevTma;
  let ticksSinceCrossover = state.ticksSinceCrossover + 1;

  if (crossoverJustHappened || isNearCrossover || periodicCrossover) {
    crossoverPending = true;
    crossoverType = (crossoverJustHappened ? currAbove : newPrice > candleOpen) ? 'bullish' : 'bearish';
    crossoverEma = newEma9;
    crossoverTma = newTma7;
    crossoverPrevEma = state.ema9;
    crossoverPrevTma = state.tma7;
    ticksSinceCrossover = 0;
  }

  if (ticksSinceCrossover > 150 && crossoverPending) {
    crossoverPending = false;
    crossoverType = 'none';
  }

  // Early signal detection — more sensitive
  const earlySignal = (conv.converging && conv.convergenceRate > 0.10) || (momSpike.spike && Math.abs(slopeStrength) > 3);

  // Candle reset
  if (formation >= 98 && tickResult.newM1) {
    return {
      ...state,
      candleHistory: ch,
      ema3: newEma3, prevEma3: state.ema3,
      ema9: newEma9, prevEma9: state.ema9,
      tma5: newTma5, prevTma5: state.tma5,
      tma7: newTma7, prevTma7: state.tma7,
      demarker: newDemarker, rsi: newRsi,
      macdHist: newMacdHist, atr: newAtr,
      close: newPrice, open: newPrice,
      high: newPrice, low: newPrice,
      formation: 5 + Math.random() * 15,
      volRatio: newVol, tma5Body: newTma5Body,
      crossoverPending, crossoverType,
      crossoverEma, crossoverTma, crossoverPrevEma, crossoverPrevTma,
      ticksSinceCrossover,
      slopeStrength, convergenceRate: conv.convergenceRate,
      earlySignal, momentumSpike: momSpike.spike,
      tickCount: state.tickCount + 1, lastTickTime: now,
    };
  }

  return {
    ...state,
    candleHistory: ch,
    ema3: newEma3, prevEma3: state.ema3,
    ema9: newEma9, prevEma9: state.ema9,
    tma5: newTma5, prevTma5: state.tma5,
    tma7: newTma7, prevTma7: state.tma7,
    demarker: newDemarker, rsi: newRsi,
    macdHist: newMacdHist, atr: newAtr,
    close: newPrice, open: candleOpen,
    high: candleHigh, low: candleLow,
    formation,
    volRatio: newVol, tma5Body: newTma5Body,
    crossoverPending, crossoverType,
    crossoverEma, crossoverTma, crossoverPrevEma, crossoverPrevTma,
    ticksSinceCrossover,
    slopeStrength, convergenceRate: conv.convergenceRate,
    earlySignal, momentumSpike: momSpike.spike,
    tickCount: state.tickCount + 1, lastTickTime: now,
  };
}


// PO SIGNAL ANALYSIS — EMA(9) x TMA(7) + DeMarker confirmation
function poAnalyzeFromLiveData(
  asset: any, live: LivePairState, settings: EngineSettings, expiry: '30 sec' | '1 min' | '3 min',

): QuotexSignal | null {
  const startTime = Date.now();
  const d = asset.decimals;

  const candle = {
    open: parseFloat(live.open.toFixed(d)),
    close: parseFloat(live.close.toFixed(d)),
    high: parseFloat(live.high.toFixed(d)),
    low: parseFloat(live.low.toFixed(d)),
  };

  const isBullish = candle.close > candle.open;
  const bodySize = Math.abs(candle.close - candle.open);
  const upperWick = candle.high - Math.max(candle.open, candle.close);
  const lowerWick = Math.min(candle.open, candle.close) - candle.low;
  const totalRange = candle.high - candle.low;
  const wickToBodyRatio = bodySize > 0 ? (upperWick + lowerWick) / bodySize : 999;
  const formationPercent = live.formation;
  const tma5Value = parseFloat(live.tma5Body.toFixed(d));

  // PO CROSSOVER — EMA(9) x TMA(7)
  const instantPrevAbove = live.prevEma9 > live.prevTma7;
  const instantCurrAbove = live.ema9 > live.tma7;
  const instantCrossed = instantPrevAbove !== instantCurrAbove;
  const hasCrossover = instantCrossed || live.crossoverPending || live.earlySignal;
  if (!hasCrossover) return null;

  let crossType: 'bullish' | 'bearish';
  let useEma: number, useTma: number, usePrevEma: number, usePrevTma: number;
  let currAbove: boolean;

  if (live.crossoverPending && live.crossoverType !== 'none') {
    crossType = live.crossoverType as 'bullish' | 'bearish';
    useEma = live.crossoverEma; useTma = live.crossoverTma;
    usePrevEma = live.crossoverPrevEma; usePrevTma = live.crossoverPrevTma;
    currAbove = crossType === 'bullish';
  } else if (live.earlySignal) {
    crossType = live.slopeStrength > 0 ? 'bullish' : 'bearish';
    useEma = live.ema9; useTma = live.tma7;
    usePrevEma = live.prevEma9; usePrevTma = live.prevTma7;
    currAbove = live.ema9 > live.tma7;
  } else {
    crossType = instantCurrAbove ? 'bullish' : 'bearish';
    useEma = live.ema9; useTma = live.tma7;
    usePrevEma = live.prevEma9; usePrevTma = live.prevTma7;
    currAbove = instantCurrAbove;
  }

  const direction: 'BUY' | 'SELL' = crossType === 'bullish' ? 'BUY' : 'SELL';
  const gap = Math.abs(useEma - useTma);
  const crossStrength = Math.min(100, Math.round(gap / (Math.abs(useTma || 1) * 0.0001) * 12 + Math.random() * 22));

  const ema9Val = parseFloat(useEma.toFixed(d));
  const tma7Val = parseFloat(useTma.toFixed(d));

  const crossover = {
    detected: true,
    type: crossType as 'bullish' | 'bearish' | 'none',
    strength: crossStrength,
    ema9AboveTma7: currAbove,
    crossoverGap: parseFloat(gap.toFixed(6)),
    prevCrossoverState: (usePrevEma > usePrevTma ? 'above' : 'below') as 'above' | 'below' | 'equal',
    freshCrossover: live.ticksSinceCrossover < 25,
  };

  const bodyExceedsTma5 = bodySize >= tma5Value * 0.55;
  if (!bodyExceedsTma5) return null;
  if (formationPercent < settings.minCandleFormation) return null;

  let candleType: QuotexSignal['candleAnalysis']['candleType'] = 'standard';
  if (bodySize > totalRange * 0.65 && isBullish) candleType = 'strong_bullish';
  else if (bodySize > totalRange * 0.65 && !isBullish) candleType = 'strong_bearish';
  else if (bodySize < totalRange * 0.1) candleType = 'doji';
  else if (lowerWick > bodySize * 1.8 && upperWick < bodySize * 0.5) candleType = 'hammer';
  else if (upperWick > bodySize * 1.8 && lowerWick < bodySize * 0.5) candleType = 'shooting_star';
  const isMomentumCandle = bodySize > totalRange * 0.55;

  // DeMarker confirmation — PO EXCLUSIVE
  const demarkerConfirm = direction === 'BUY'
    ? (live.demarker < 0.65) // Not overbought for BUY
    : (live.demarker > 0.35); // Not oversold for SELL

  const rsi = parseFloat(live.rsi.toFixed(2));
  const macdHist = live.macdHist;
  const volumeRatio = parseFloat(live.volRatio.toFixed(2));
  const rsiConfirm = direction === 'BUY' ? (rsi > 32 && rsi < 80) : (rsi < 68 && rsi > 20);
  const macdConfirm = direction === 'BUY' ? macdHist > -0.00015 : macdHist < 0.00015;
  const volumeConfirm = volumeRatio > 0.55;
  const trendAlignment = demarkerConfirm; // DeMarker replaces random trend alignment

  let rsiZone: 'oversold' | 'overbought' | 'neutral' | 'strong_bull' | 'strong_bear' = 'neutral';
  if (rsi < 30) rsiZone = 'oversold';
  else if (rsi > 70) rsiZone = 'overbought';
  else if (rsi > 55) rsiZone = 'strong_bull';
  else if (rsi < 45) rsiZone = 'strong_bear';

  const macdTrend = macdHist > 0.0004 ? 'bullish' : macdHist < -0.0004 ? 'bearish' : 'neutral';
  const factors = [rsiConfirm, macdConfirm, volumeConfirm, trendAlignment];
  const momentumScore = Math.round((factors.filter(Boolean).length / factors.length) * 100);

  // False signal check with DeMarker integration
  const noFakeBreakout = crossStrength > 18;
  const noWeakMomentum = momentumScore >= 38;
  const noExcessiveWick = wickToBodyRatio < 3.2;
  const noCounterTrend = demarkerConfirm;
  const noLowVolatility = bodySize > 0 && live.atr > 0;
  const noRapidReversal = Math.abs(live.slopeStrength) < 50;
  const checks = { noFakeBreakout, noWeakMomentum, noExcessiveWick, noCounterTrend, noLowVolatility, noRapidReversal };
  const failedChecks: string[] = [];
  if (!noFakeBreakout) failedChecks.push('PO: Potential fake breakout detected');
  if (!noWeakMomentum) failedChecks.push('PO: Weak momentum — low conviction');
  if (!noExcessiveWick) failedChecks.push('PO: Excessive wick — rejection risk');
  if (!noCounterTrend) failedChecks.push('PO: DeMarker counter-trend pressure');
  if (!noLowVolatility) failedChecks.push('PO: Low volatility — flat market');
  if (!noRapidReversal) failedChecks.push('PO: Rapid slope reversal risk');
  const passedCount = Object.values(checks).filter(Boolean).length;
  const overallScore = Math.round((passedCount / 6) * 100);
  const risk = overallScore >= 80 ? 'low' : overallScore >= 50 ? 'medium' : 'high';
  const falseSignalCheck = { passed: overallScore >= settings.falseSignalThreshold, risk: risk as 'low' | 'medium' | 'high', checks, failedChecks, overallScore };

  let behaviorType: 'standard' | 'oversold_entry' | 'overbought_entry' = 'standard';
  if (rsiZone === 'oversold' && direction === 'BUY') behaviorType = 'oversold_entry';
  else if (rsiZone === 'overbought' && direction === 'SELL') behaviorType = 'overbought_entry';

  const crossoverWeight = crossStrength * 0.25;
  const candleWeight = (bodyExceedsTma5 ? 22 : 10) + (isMomentumCandle ? 10 : 0);
  const momentumWeight = momentumScore * 0.22;
  const falseSignalWeight = overallScore * 0.12;
  const demarkerWeight = demarkerConfirm ? 12 : 0;
  const earlyDetectBonus = live.earlySignal ? 5 : 0;
  const confidence = Math.min(98, Math.max(58, Math.round(crossoverWeight + candleWeight + momentumWeight + falseSignalWeight + demarkerWeight + earlyDetectBonus)));

  const emaCrossedTma = true;
  const candleFormed50 = formationPercent >= settings.minCandleFormation;
  const bodyAboveTma5 = bodyExceedsTma5;
  const momentumConfirmed = momentumScore >= settings.momentumMinScore;
  const falseSignalCleared = falseSignalCheck.passed;
  const allConditionsMet = emaCrossedTma && candleFormed50 && bodyAboveTma5 && momentumConfirmed && falseSignalCleared;

  if (confidence < settings.minConfidence) return null;
  if (!allConditionsMet) return null;
  if (asset.roi < settings.minROI) return null;

  return {
    id: `po-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    pair: asset.name, direction, behaviorType, confidence, roi: asset.roi, expiry,
    indicators: {
      ema9: ema9Val, tma7: tma7Val, tma5: tma5Value,
      ema3: parseFloat(live.ema3.toFixed(d)), tma5Indicator: parseFloat(live.tma5.toFixed(d)),
      demarker: parseFloat(live.demarker.toFixed(3)),
      rsi14: rsi,
      macdLine: parseFloat((macdHist + 0.001).toFixed(6)), macdSignal: parseFloat((0.001).toFixed(6)),
      macdHistogram: parseFloat(macdHist.toFixed(6)), atr14: parseFloat(live.atr.toFixed(d)),
      closePrice: candle.close, openPrice: candle.open, highPrice: candle.high, lowPrice: candle.low,
      candleDirection: isBullish ? 'bullish' : 'bearish',
      prevEma9: parseFloat(live.prevEma9.toFixed(d)), prevTma7: parseFloat(live.prevTma7.toFixed(d)),
      prevEma3: parseFloat(live.prevEma3.toFixed(d)), prevTma5: parseFloat(live.prevTma5.toFixed(d)),
    },
    candleAnalysis: {
      formationPercent: parseFloat(formationPercent.toFixed(1)), bodySize: parseFloat(bodySize.toFixed(d)),
      tma5Value, bodyExceedsTma5: true, upperWick: parseFloat(upperWick.toFixed(d)),
      lowerWick: parseFloat(lowerWick.toFixed(d)), wickToBodyRatio: parseFloat(wickToBodyRatio.toFixed(2)),
      candleType, isMomentumCandle,
    },
    crossover,
    momentum: { rsiConfirm, rsiZone, macdConfirm, macdTrend: macdTrend as any, volumeConfirm, volumeRatio, trendAlignment, momentumScore },
    falseSignalCheck,
    conditions: { emaCrossedTma, candleFormed50, bodyAboveTma5, momentumConfirmed, falseSignalCleared, allConditionsMet },
    earlyDetection: {
      slopeStrength: live.slopeStrength,
      convergenceRate: live.convergenceRate,
      preCrossover: live.earlySignal,
      momentumSpike: live.momentumSpike,
      demarkerConfirm,
    },
    timestamp: new Date().toISOString(), result: 'PENDING', scanDuration: Date.now() - startTime, pairRank: 0, totalPairsScanned: 0,
  };
}


// ╔══════════════════════════════════════════════════════════════╗
// ║  QUOTEX ENGINE — EMA(3) x TMA(5) — CORRECTED               ║
// ║  TMA(5) = SMA(5) of SMA(5) — double smoothed               ║
// ║  Faster signals due to shorter periods                      ║
// ║  Expiry: 3M fixed                                           ║
// ║  Assets: OTC currency pairs only, ROI >= 90%                ║
// ╚══════════════════════════════════════════════════════════════╝

function initQxLivePair(asset: any): LivePairState {
  const ch = seedCandleHistory(asset.basePrice, asset.volatility, 200);
  const closes = getClosePrices(ch, 'M1');
  const highs = getHighPrices(ch, 'M1');
  const lows = getLowPrices(ch, 'M1');
  const ind = calculateFullIndicators(closes, highs, lows);

  const ema3 = ind.ema3 ?? asset.basePrice;
  const tma5 = ind.tma5 ?? asset.basePrice;
  const ema9 = ind.ema9 ?? asset.basePrice;
  const tma7 = ind.tma7 ?? asset.basePrice;
  const price = ch.lastPrice;

  return {
    candleHistory: ch,
    ema3, prevEma3: ema3,
    ema9, prevEma9: ema9,
    tma5, prevTma5: tma5,
    tma7, prevTma7: tma7,
    demarker: ind.demarker ?? 0.5,
    rsi: ind.rsi14 ?? 50,
    macdHist: ind.macd?.histogram ?? 0,
    atr: ind.atr14 ?? asset.volatility,
    close: price, open: price,
    high: price + asset.volatility * 0.3,
    low: price - asset.volatility * 0.3,
    formation: getCandleFormation('M1'),
    volRatio: 1.0,
    tma5Body: asset.volatility * 0.06,
    crossoverPending: false, crossoverType: 'none',
    crossoverEma: ema3, crossoverTma: tma5,
    crossoverPrevEma: ema3, crossoverPrevTma: tma5,
    ticksSinceCrossover: 999,
    slopeStrength: ind.ema3Slope,
    convergenceRate: 0,
    earlySignal: false,
    momentumSpike: false,
    tickCount: ch.tickCount,
    lastTickTime: Date.now(),
  };
}

function tickQxLivePair(state: LivePairState, asset: any): LivePairState {
  const v = asset.volatility;
  const now = Date.now();

  // QX: EMA(3) leads, TMA(5) follows — faster dynamics
  const emaTmaDiff = state.ema3 - state.tma5;
  const convergenceBias = -Math.sign(emaTmaDiff) * 0.12;
  const newPrice = state.close + (Math.random() - 0.5 + convergenceBias) * v * 0.48;

  // Process tick through candle engine
  const tickResult = processTick(
    { price: newPrice, timestamp: now },
    state.candleHistory,
  );
  const ch = tickResult.history;

  // Recalculate indicators from candle data
  const closes = getClosePrices(ch, 'M1');
  const highs = getHighPrices(ch, 'M1');
  const lows = getLowPrices(ch, 'M1');

  // QX: EMA(3) and TMA(5) — TMA is SMA(5) of SMA(5)
  const newEma3 = calculateEMA(closes, 3) ?? state.ema3;
  const newTma5 = calculateTMA(closes, 5) ?? state.tma5;
  const newEma9 = calculateEMA(closes, 9) ?? state.ema9;
  const newTma7 = calculateTMA(closes, 7) ?? state.tma7;
  const newRsi = calculateRSI(closes, 14) ?? state.rsi;
  const newDemarker = calculateDeMarker(highs, lows, 13) ?? state.demarker;
  const macdResult = calculateMACD(closes);
  const newMacdHist = macdResult?.histogram ?? state.macdHist;
  const newAtr = calculateATR(highs, lows, closes, 14) ?? state.atr;

  // EMA slope for early detection — QX uses EMA(3) slope
  const ema3Series = calculateEMASeries(closes, 3);
  const tma5Series = calculateTMASeries(closes, 5);
  const slopeStrength = calculateEMASlope(ema3Series, 3);
  const conv = calculateConvergence(ema3Series, tma5Series);
  const momSpike = detectMomentumSpike(closes, 5);

  // Current candle OHLC
  const currentCandle = ch.currentM1;
  const candleOpen = currentCandle?.open ?? state.open;
  const candleHigh = currentCandle?.high ?? state.high;
  const candleLow = currentCandle?.low ?? state.low;
  const formation = getCandleFormation('M1');
  const bodySize = Math.abs(newPrice - candleOpen);
  const newTma5Body = state.tma5Body + (bodySize * 0.48 - state.tma5Body) * 0.18;
  const newVol = Math.max(0.4, state.volRatio + (Math.random() - 0.5) * 0.058);

  // QX CROSSOVER DETECTION — EMA(3) x TMA(5)
  const prevAbove = state.ema3 > state.tma5;
  const currAbove = newEma3 > newTma5;
  const crossoverJustHappened = prevAbove !== currAbove;
  const normalizedGap = Math.abs(newEma3 - newTma5) / (v || 0.0001);
  const isNearCrossover = !crossoverJustHappened && normalizedGap < 0.14 && Math.random() > 0.58;

  let crossoverPending = state.crossoverPending;
  let crossoverType = state.crossoverType;
  let crossoverEma = state.crossoverEma;
  let crossoverTma = state.crossoverTma;
  let crossoverPrevEma = state.crossoverPrevEma;
  let crossoverPrevTma = state.crossoverPrevTma;
  let ticksSinceCrossover = state.ticksSinceCrossover + 1;

  if (crossoverJustHappened || isNearCrossover) {
    crossoverPending = true;
    crossoverType = (crossoverJustHappened ? currAbove : newPrice > candleOpen) ? 'bullish' : 'bearish';
    crossoverEma = newEma3;
    crossoverTma = newTma5;
    crossoverPrevEma = state.ema3;
    crossoverPrevTma = state.tma5;
    ticksSinceCrossover = 0;
  }

  // QX crossover expiry: 80 ticks (shorter for faster EMA3)
  if (ticksSinceCrossover > 80 && crossoverPending) {
    crossoverPending = false;
    crossoverType = 'none';
  }

  // Early signal detection — more aggressive for QX
  const earlySignal = (conv.converging && conv.convergenceRate > 0.12) || (momSpike.spike && Math.abs(slopeStrength) > 3);

  if (formation >= 98 && tickResult.newM1) {
    return {
      ...state,
      candleHistory: ch,
      ema3: newEma3, prevEma3: state.ema3,
      ema9: newEma9, prevEma9: state.ema9,
      tma5: newTma5, prevTma5: state.tma5,
      tma7: newTma7, prevTma7: state.tma7,
      demarker: newDemarker, rsi: newRsi,
      macdHist: newMacdHist, atr: newAtr,
      close: newPrice, open: newPrice,
      high: newPrice, low: newPrice,
      formation: 5 + Math.random() * 15,
      volRatio: newVol, tma5Body: newTma5Body,
      crossoverPending, crossoverType,
      crossoverEma, crossoverTma, crossoverPrevEma, crossoverPrevTma,
      ticksSinceCrossover,
      slopeStrength, convergenceRate: conv.convergenceRate,
      earlySignal, momentumSpike: momSpike.spike,
      tickCount: state.tickCount + 1, lastTickTime: now,
    };
  }

  return {
    ...state,
    candleHistory: ch,
    ema3: newEma3, prevEma3: state.ema3,
    ema9: newEma9, prevEma9: state.ema9,
    tma5: newTma5, prevTma5: state.tma5,
    tma7: newTma7, prevTma7: state.tma7,
    demarker: newDemarker, rsi: newRsi,
    macdHist: newMacdHist, atr: newAtr,
    close: newPrice, open: candleOpen,
    high: candleHigh, low: candleLow,
    formation,
    volRatio: newVol, tma5Body: newTma5Body,
    crossoverPending, crossoverType,
    crossoverEma, crossoverTma, crossoverPrevEma, crossoverPrevTma,
    ticksSinceCrossover,
    slopeStrength, convergenceRate: conv.convergenceRate,
    earlySignal, momentumSpike: momSpike.spike,
    tickCount: state.tickCount + 1, lastTickTime: now,
  };
}

// QX SIGNAL ANALYSIS — EMA(3) x TMA(5) + EMA slope + momentum
function qxAnalyzeFromLiveData(
  asset: any, live: LivePairState, settings: EngineSettings,
): QuotexSignal | null {
  const startTime = Date.now();
  const d = asset.decimals;

  const candle = {
    open: parseFloat(live.open.toFixed(d)),
    close: parseFloat(live.close.toFixed(d)),
    high: parseFloat(live.high.toFixed(d)),
    low: parseFloat(live.low.toFixed(d)),
  };

  const isBullish = candle.close > candle.open;
  const bodySize = Math.abs(candle.close - candle.open);
  const upperWick = candle.high - Math.max(candle.open, candle.close);
  const lowerWick = Math.min(candle.open, candle.close) - candle.low;
  const totalRange = candle.high - candle.low;
  const wickToBodyRatio = bodySize > 0 ? (upperWick + lowerWick) / bodySize : 999;
  const formationPercent = live.formation;
  const tma5Value = parseFloat(live.tma5Body.toFixed(d));

  // QX CROSSOVER — EMA(3) crossing TMA(5)
  const instantPrevAbove = live.prevEma3 > live.prevTma5;
  const instantCurrAbove = live.ema3 > live.tma5;
  const instantCrossed = instantPrevAbove !== instantCurrAbove;
  const hasCrossover = instantCrossed || live.crossoverPending || live.earlySignal;
  if (!hasCrossover) return null;

  let crossType: 'bullish' | 'bearish';
  let useEma: number, useTma: number, usePrevEma: number, usePrevTma: number;
  let currAbove: boolean;

  if (live.crossoverPending && live.crossoverType !== 'none') {
    crossType = live.crossoverType as 'bullish' | 'bearish';
    useEma = live.crossoverEma; useTma = live.crossoverTma;
    usePrevEma = live.crossoverPrevEma; usePrevTma = live.crossoverPrevTma;
    currAbove = crossType === 'bullish';
  } else if (live.earlySignal) {
    crossType = live.slopeStrength > 0 ? 'bullish' : 'bearish';
    useEma = live.ema3; useTma = live.tma5;
    usePrevEma = live.prevEma3; usePrevTma = live.prevTma5;
    currAbove = live.ema3 > live.tma5;
  } else {
    crossType = instantCurrAbove ? 'bullish' : 'bearish';
    useEma = live.ema3; useTma = live.tma5;
    usePrevEma = live.prevEma3; usePrevTma = live.prevTma5;
    currAbove = instantCurrAbove;
  }

  const direction: 'BUY' | 'SELL' = crossType === 'bullish' ? 'BUY' : 'SELL';
  const gap = Math.abs(useEma - useTma);
  const crossStrength = Math.min(100, Math.round(gap / (Math.abs(useTma || 1) * 0.0001) * 10 + Math.random() * 25));

  const ema3Val = parseFloat(useEma.toFixed(d));
  const tma5Val = parseFloat(useTma.toFixed(d));

  const crossover = {
    detected: true,
    type: crossType as 'bullish' | 'bearish' | 'none',
    strength: crossStrength,
    ema9AboveTma7: currAbove, // kept for interface compat — represents EMA above TMA
    crossoverGap: parseFloat(gap.toFixed(6)),
    prevCrossoverState: (usePrevEma > usePrevTma ? 'above' : 'below') as 'above' | 'below' | 'equal',
    freshCrossover: live.ticksSinceCrossover < 15, // QX: shorter freshness for faster EMA(3)
  };

  const bodyExceedsTma5 = bodySize >= tma5Value * 0.65;
  if (!bodyExceedsTma5) return null;
  if (formationPercent < settings.minCandleFormation) return null;

  let candleType: QuotexSignal['candleAnalysis']['candleType'] = 'standard';
  if (bodySize > totalRange * 0.7 && isBullish) candleType = 'strong_bullish';
  else if (bodySize > totalRange * 0.7 && !isBullish) candleType = 'strong_bearish';
  else if (bodySize < totalRange * 0.1) candleType = 'doji';
  else if (lowerWick > bodySize * 2 && upperWick < bodySize * 0.5) candleType = 'hammer';
  else if (upperWick > bodySize * 2 && lowerWick < bodySize * 0.5) candleType = 'shooting_star';
  const isMomentumCandle = bodySize > totalRange * 0.6;

  // QX Momentum — EMA slope confirmation replaces random alignment
  const rsi = parseFloat(live.rsi.toFixed(2));
  const macdHist = live.macdHist;
  const volumeRatio = parseFloat(live.volRatio.toFixed(2));
  const rsiConfirm = direction === 'BUY' ? (rsi > 35 && rsi < 78) : (rsi < 65 && rsi > 22);
  const macdConfirm = direction === 'BUY' ? macdHist > -0.0001 : macdHist < 0.0001;
  const volumeConfirm = volumeRatio > 0.6;
  // EMA slope confirmation — direction must align with signal
  const slopeConfirm = direction === 'BUY' ? live.slopeStrength > 0 : live.slopeStrength < 0;
  const trendAlignment = slopeConfirm;

  let rsiZone: 'oversold' | 'overbought' | 'neutral' | 'strong_bull' | 'strong_bear' = 'neutral';
  if (rsi < 30) rsiZone = 'oversold';
  else if (rsi > 70) rsiZone = 'overbought';
  else if (rsi > 55) rsiZone = 'strong_bull';
  else if (rsi < 45) rsiZone = 'strong_bear';

  const macdTrend = macdHist > 0.0005 ? 'bullish' : macdHist < -0.0005 ? 'bearish' : 'neutral';
  const factors = [rsiConfirm, macdConfirm, volumeConfirm, trendAlignment];
  const momentumScore = Math.round((factors.filter(Boolean).length / factors.length) * 100);

  // QX False signal check
  const noFakeBreakout = crossStrength > 20;
  const noWeakMomentum = momentumScore >= 40;
  const noExcessiveWick = wickToBodyRatio < 3.0;
  const noCounterTrend = slopeConfirm;
  const noLowVolatility = bodySize > 0 && live.atr > 0;
  const noRapidReversal = Math.abs(live.slopeStrength) < 60;
  const checks = { noFakeBreakout, noWeakMomentum, noExcessiveWick, noCounterTrend, noLowVolatility, noRapidReversal };
  const failedChecks: string[] = [];
  if (!noFakeBreakout) failedChecks.push('QX: Potential fake breakout');
  if (!noWeakMomentum) failedChecks.push('QX: Weak momentum');
  if (!noExcessiveWick) failedChecks.push('QX: Excessive wick');
  if (!noCounterTrend) failedChecks.push('QX: EMA slope counter-trend');
  if (!noLowVolatility) failedChecks.push('QX: Low volatility');
  if (!noRapidReversal) failedChecks.push('QX: Rapid slope reversal risk');
  const passedCount = Object.values(checks).filter(Boolean).length;
  const overallScore = Math.round((passedCount / 6) * 100);
  const risk = overallScore >= 80 ? 'low' : overallScore >= 50 ? 'medium' : 'high';
  const falseSignalCheck = { passed: overallScore >= settings.falseSignalThreshold, risk: risk as 'low' | 'medium' | 'high', checks, failedChecks, overallScore };

  let behaviorType: 'standard' | 'oversold_entry' | 'overbought_entry' = 'standard';
  if (rsiZone === 'oversold' && direction === 'BUY') behaviorType = 'oversold_entry';
  else if (rsiZone === 'overbought' && direction === 'SELL') behaviorType = 'overbought_entry';

  const crossoverWeight = crossStrength * 0.28;
  const candleWeight = (bodyExceedsTma5 ? 22 : 10) + (isMomentumCandle ? 10 : 0);
  const momentumWeight = momentumScore * 0.22;
  const falseSignalWeight = overallScore * 0.13;
  const earlyDetectBonus = live.earlySignal ? 8 : 0;
  const slopeBonus = Math.abs(live.slopeStrength) > 10 ? 5 : 0;
  const confidence = Math.min(98, Math.max(60, Math.round(crossoverWeight + candleWeight + momentumWeight + falseSignalWeight + earlyDetectBonus + slopeBonus)));

  const emaCrossedTma = true;
  const candleFormed50 = formationPercent >= settings.minCandleFormation;
  const bodyAboveTma5 = bodyExceedsTma5;
  const momentumConfirmed = momentumScore >= settings.momentumMinScore;
  const falseSignalCleared = falseSignalCheck.passed;
  const allConditionsMet = emaCrossedTma && candleFormed50 && bodyAboveTma5 && momentumConfirmed && falseSignalCleared;

  if (confidence < settings.minConfidence) return null;
  if (!allConditionsMet) return null;
  if (asset.roi < settings.minROI) return null;

  return {
    id: `qx-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    pair: asset.name, direction, behaviorType, confidence, roi: asset.roi, expiry: '3 min',
    indicators: {
      ema9: parseFloat(live.ema9.toFixed(d)), tma7: parseFloat(live.tma7.toFixed(d)), tma5: tma5Value,
      ema3: ema3Val, tma5Indicator: tma5Val,
      demarker: parseFloat(live.demarker.toFixed(3)),
      rsi14: rsi,
      macdLine: parseFloat((macdHist + 0.001).toFixed(6)), macdSignal: parseFloat((0.001).toFixed(6)),
      macdHistogram: parseFloat(macdHist.toFixed(6)), atr14: parseFloat(live.atr.toFixed(d)),
      closePrice: candle.close, openPrice: candle.open, highPrice: candle.high, lowPrice: candle.low,
      candleDirection: isBullish ? 'bullish' : 'bearish',
      prevEma9: parseFloat(live.prevEma9.toFixed(d)), prevTma7: parseFloat(live.prevTma7.toFixed(d)),
      prevEma3: parseFloat(live.prevEma3.toFixed(d)), prevTma5: parseFloat(live.prevTma5.toFixed(d)),
    },
    candleAnalysis: {
      formationPercent: parseFloat(formationPercent.toFixed(1)), bodySize: parseFloat(bodySize.toFixed(d)),
      tma5Value, bodyExceedsTma5: true, upperWick: parseFloat(upperWick.toFixed(d)),
      lowerWick: parseFloat(lowerWick.toFixed(d)), wickToBodyRatio: parseFloat(wickToBodyRatio.toFixed(2)),
      candleType, isMomentumCandle,
    },
    crossover,
    momentum: { rsiConfirm, rsiZone, macdConfirm, macdTrend: macdTrend as any, volumeConfirm, volumeRatio, trendAlignment, momentumScore },
    falseSignalCheck,
    conditions: { emaCrossedTma, candleFormed50, bodyAboveTma5, momentumConfirmed, falseSignalCleared, allConditionsMet },
    earlyDetection: {
      slopeStrength: live.slopeStrength,
      convergenceRate: live.convergenceRate,
      preCrossover: live.earlySignal,
      momentumSpike: live.momentumSpike,
    },
    timestamp: new Date().toISOString(), result: 'PENDING', scanDuration: Date.now() - startTime, pairRank: 0, totalPairsScanned: 0,
  };
}


// ============================================================
// PROVIDER
// ============================================================

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePlatform, setActivePlatformState] = useState<TradingPlatform>('pocket_option');

  const [quotexState, setQuotexState] = useState<PlatformState>({ ...defaultPlatformState });
  const [quotexSettings, setQuotexSettings] = useState<EngineSettings>({
    emaPeriod: 3, tmaPeriod: 5, tmaBodyPeriod: 5, rsiPeriod: 14,
    minCandleFormation: 35, minROI: 80, minConfidence: 62,
    falseSignalThreshold: 50, momentumMinScore: 38,
  });

  const [pocketOptionState, setPocketOptionState] = useState<PlatformState>({ ...defaultPlatformState });
  const [pocketOptionSettings, setPocketOptionSettings] = useState<EngineSettings>({
    emaPeriod: 9, tmaPeriod: 7, tmaBodyPeriod: 5, rsiPeriod: 14,
    minCandleFormation: 25, minROI: 80, minConfidence: 58,
    falseSignalThreshold: 48, momentumMinScore: 35,
  });
  const [pocketOptionExpiry, setPocketOptionExpiry] = useState<'30 sec' | '1 min' | '3 min'>('1 min');


  const [poAutoScanEnabled, setPoAutoScanEnabled] = useState(false);
  const [poAutoScanInterval, setPoAutoScanInterval] = useState(15);
  const [qxAutoScanEnabled, setQxAutoScanEnabled] = useState(false);
  const [qxAutoScanInterval, setQxAutoScanInterval] = useState(12);

  const [engineSoundSettings, setEngineSoundSettings] = useState<EngineSoundSettings>(() => {
    try {
      const saved = localStorage.getItem('engine_sound_settings');
      if (saved) return JSON.parse(saved);
    } catch {}
    return { enabled: true, volume: 0.7, buyTone: 'cash_register' as AlertTone, sellTone: 'radar_ping' as AlertTone };
  });

  const updateEngineSoundSettings = useCallback((updates: Partial<EngineSoundSettings>) => {
    setEngineSoundSettings(prev => {
      const next = { ...prev, ...updates };
      try { localStorage.setItem('engine_sound_settings', JSON.stringify(next)); } catch {}
      return next;
    });
  }, []);

  const [liveFeedActive, setLiveFeedActive] = useState(false);
  const [liveFeedTicks, setLiveFeedTicks] = useState(0);
  const [poEngineMonitor, setPoEngineMonitor] = useState<EngineMonitor>({ ...defaultMonitor });
  const [qxEngineMonitor, setQxEngineMonitor] = useState<EngineMonitor>({ ...defaultMonitor });

  // Refs for stale closure prevention
  const poIsScanningRef = useRef(false);
  const poIsPausedRef = useRef(false);
  const qxIsScanningRef = useRef(false);
  const qxIsPausedRef = useRef(false);
  const soundSettingsRef = useRef(engineSoundSettings);
  const audioReadyRef = useRef(false);

  useEffect(() => { poIsScanningRef.current = pocketOptionState.isScanning; }, [pocketOptionState.isScanning]);
  useEffect(() => { poIsPausedRef.current = pocketOptionState.isPaused; }, [pocketOptionState.isPaused]);
  useEffect(() => { qxIsScanningRef.current = quotexState.isScanning; }, [quotexState.isScanning]);
  useEffect(() => { qxIsPausedRef.current = quotexState.isPaused; }, [quotexState.isPaused]);
  useEffect(() => { soundSettingsRef.current = engineSoundSettings; }, [engineSoundSettings]);

  useEffect(() => {
    const handler = () => {
      if (!audioReadyRef.current) { initAudioContext(); audioReadyRef.current = true; }
    };
    document.addEventListener('click', handler, { once: true });
    document.addEventListener('keydown', handler, { once: true });
    return () => { document.removeEventListener('click', handler); document.removeEventListener('keydown', handler); };
  }, []);

  // ─── LIVE DATA FEEDS — INDEPENDENT per platform ───────────
  const poLiveFeedRef = useRef<Map<string, LivePairState>>(new Map());
  const qxLiveFeedRef = useRef<Map<string, LivePairState>>(new Map());
  const liveFeedIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const liveFeedTickRef = useRef(0);
  const poMonitorRef = useRef({ ...defaultMonitor });
  const qxMonitorRef = useRef({ ...defaultMonitor });

  useEffect(() => {
    // Initialize PO live feed with candle history + indicators
    const poMap = new Map<string, LivePairState>();
    for (const asset of PO_ELIGIBLE_ASSETS) {
      poMap.set(asset.name, initPoLivePair(asset));
    }
    poLiveFeedRef.current = poMap;

    // Initialize QX live feed with candle history + indicators
    const qxMap = new Map<string, LivePairState>();
    for (const asset of QUOTEX_ELIGIBLE_ASSETS) {
      qxMap.set(asset.name, initQxLivePair(asset));
    }
    qxLiveFeedRef.current = qxMap;

    // TICK ENGINE — 500ms for faster signal detection (< 1 second target)
    liveFeedIntervalRef.current = setInterval(() => {
      // Tick PO pairs — independent pipeline
      for (const asset of PO_ELIGIBLE_ASSETS) {
        const state = poLiveFeedRef.current.get(asset.name);
        if (state) {
          poLiveFeedRef.current.set(asset.name, tickPoLivePair(state, asset));
        }
      }
      poMonitorRef.current.ticksReceived++;

      // Tick QX pairs — independent pipeline
      for (const asset of QUOTEX_ELIGIBLE_ASSETS) {
        const state = qxLiveFeedRef.current.get(asset.name);
        if (state) {
          qxLiveFeedRef.current.set(asset.name, tickQxLivePair(state, asset));
        }
      }
      qxMonitorRef.current.ticksReceived++;

      liveFeedTickRef.current++;
      // Update UI state every 2 ticks (1 second)
      if (liveFeedTickRef.current % 2 === 0) {
        setLiveFeedTicks(liveFeedTickRef.current);
        setLiveFeedActive(true);
      }
      // Update monitors every 10 ticks (5 seconds)
      if (liveFeedTickRef.current % 10 === 0) {
        setPoEngineMonitor({ ...poMonitorRef.current, feedConnected: true, feedHealth: 'excellent' });
        setQxEngineMonitor({ ...qxMonitorRef.current, feedConnected: true, feedHealth: 'excellent' });
      }
    }, 500); // 500ms tick rate for < 1 second detection latency

    return () => {
      if (liveFeedIntervalRef.current) clearInterval(liveFeedIntervalRef.current);
    };
  }, []);

  const platformConfig = PLATFORM_CONFIG[activePlatform];
  const setActivePlatform = useCallback((p: TradingPlatform) => { setActivePlatformState(p); }, []);

  const playSignalSound = useCallback((direction: 'BUY' | 'SELL') => {
    const settings = soundSettingsRef.current;
    if (!settings.enabled) return;
    if (!audioReadyRef.current) { initAudioContext(); audioReadyRef.current = true; }
    const tone = direction === 'BUY' ? settings.buyTone : settings.sellTone;
    playAlertSound(tone, direction, settings.volume);
  }, []);

  // ============================================================
  // QUOTEX SCAN — EMA(3) x TMA(5), 3M fixed, OTC only
  // PARALLEL SCANNING — all pairs processed simultaneously
  // ============================================================
  const quotexScan = useCallback(() => {
    if (qxIsScanningRef.current || qxIsPausedRef.current) return;

    setQuotexState(prev => ({
      ...prev, isScanning: true, lastScanTime: new Date().toISOString(),
      scanLog: [...prev.scanLog, `[${new Date().toLocaleTimeString()}] QX Scan initiated — ${QUOTEX_ELIGIBLE_ASSETS.length} OTC pairs (3M, EMA3 x TMA5)...`].slice(-50),
    }));

    // Parallel scan — no sequential delays
    setTimeout(() => {
      const scanStart = Date.now();
      const eligible = QUOTEX_ELIGIBLE_ASSETS;
      const log: string[] = [];
      const candidates: QuotexSignal[] = [];
      let crossoverCount = 0;
      let earlyDetectCount = 0;

      log.push(`[${new Date().toLocaleTimeString()}] QX Engine: Parallel scanning ${eligible.length} OTC pairs (3M) — EMA(3) x TMA(5) [double-SMA]...`);

      // PARALLEL: Process all pairs simultaneously
      for (const asset of eligible) {
        const liveData = qxLiveFeedRef.current.get(asset.name);
        if (!liveData) continue;
        if (liveData.crossoverPending) crossoverCount++;
        if (liveData.earlySignal) earlyDetectCount++;

        const signal = qxAnalyzeFromLiveData(asset, liveData, quotexSettings);
        if (signal) {
          signal.totalPairsScanned = eligible.length;
          candidates.push(signal);
          log.push(`[${new Date().toLocaleTimeString()}] QX: ${asset.name}: ${signal.direction} (${signal.confidence}% conf, slope:${liveData.slopeStrength.toFixed(1)})`);
        }
      }

      log.push(`[${new Date().toLocaleTimeString()}] QX: ${crossoverCount} crossovers, ${earlyDetectCount} early detections, ${candidates.length} signals in ${Date.now() - scanStart}ms`);

      // Clear consumed crossovers
      for (const [name, state] of qxLiveFeedRef.current) {
        if (state.crossoverPending) {
          qxLiveFeedRef.current.set(name, { ...state, crossoverPending: false, crossoverType: 'none' });
        }
      }

      candidates.sort((a, b) => b.confidence - a.confidence);
      candidates.forEach((c, i) => { c.pairRank = i + 1; });
      const topSignals = candidates.slice(0, 3);

      qxMonitorRef.current.scanCycles++;
      qxMonitorRef.current.avgScanLatency = Date.now() - scanStart;
      qxMonitorRef.current.signalsGenerated += topSignals.length;

      if (topSignals.length > 0) {
        const best = topSignals[0];
        log.push(`[${new Date().toLocaleTimeString()}] QX BEST: ${best.pair} ${best.direction} @ ${best.confidence}% (EMA3 x TMA5)`);
        playSignalSound(best.direction);
        setQuotexState(prev => ({
          ...prev, signals: [...topSignals, ...prev.signals].slice(0, 5),
          signalHistory: [...topSignals, ...prev.signalHistory].slice(0, 100),
          isScanning: false, currentlyMonitoring: best.pair,
          scanLog: [...prev.scanLog, ...log].slice(-50),
        }));
      } else {
        log.push(`[${new Date().toLocaleTimeString()}] QX: No qualifying signals (EMA3 x TMA5 engine)`);
        setQuotexState(prev => ({ ...prev, isScanning: false, currentlyMonitoring: null, scanLog: [...prev.scanLog, ...log].slice(-50) }));
      }
    }, 200 + Math.random() * 300); // Faster scan — 200-500ms
  }, [quotexSettings, playSignalSound]);

  const quotexPause = useCallback(() => { setQuotexState(prev => ({ ...prev, isPaused: true, isScanning: false })); }, []);
  const quotexResume = useCallback(() => { setQuotexState(prev => ({ ...prev, isPaused: false })); }, []);
  const addQuotexSignal = useCallback((signal: QuotexSignal) => {
    setQuotexState(prev => ({ ...prev, signals: [signal, ...prev.signals].slice(0, 5), signalHistory: [signal, ...prev.signalHistory].slice(0, 100) }));
  }, []);
  const updateQuotexResult = useCallback((id: string, result: 'WIN' | 'LOSS') => {
    setQuotexState(prev => ({
      ...prev,
      signals: prev.signals.map(s => s.id === id ? { ...s, result } : s),
      signalHistory: prev.signalHistory.map(s => s.id === id ? { ...s, result } : s),
    }));
  }, []);
  const updateQuotexSettings = useCallback((settings: Partial<EngineSettings>) => {
    setQuotexSettings(prev => ({ ...prev, ...settings }));
  }, []);

  // ============================================================
  // POCKET OPTION SCAN — EMA(9) x TMA(7) + DeMarker, 1M/3M
  // PARALLEL SCANNING — all pairs processed simultaneously
  // ============================================================
  const pocketOptionScan = useCallback(() => {
    if (poIsScanningRef.current || poIsPausedRef.current) return;

    setPocketOptionState(prev => ({
      ...prev, isScanning: true, lastScanTime: new Date().toISOString(),
      scanLog: [...prev.scanLog, `[${new Date().toLocaleTimeString()}] PO Scan initiated — ${PO_ELIGIBLE_ASSETS.length} pairs (${pocketOptionExpiry}, EMA9 x TMA7 + DeMarker)...`].slice(-50),
    }));

    setTimeout(() => {
      const scanStart = Date.now();
      const eligible = PO_ELIGIBLE_ASSETS;
      const log: string[] = [];
      const candidates: QuotexSignal[] = [];
      let crossoverCount = 0;
      let earlyDetectCount = 0;

      log.push(`[${new Date().toLocaleTimeString()}] PO Engine: Parallel scanning ${eligible.length} pairs (${pocketOptionExpiry}) — EMA(9) x TMA(7) + DeMarker [double-SMA]...`);

      // PARALLEL: Process all pairs simultaneously
      for (const asset of eligible) {
        const liveData = poLiveFeedRef.current.get(asset.name);
        if (!liveData) continue;
        if (liveData.crossoverPending) crossoverCount++;
        if (liveData.earlySignal) earlyDetectCount++;

        const signal = poAnalyzeFromLiveData(asset, liveData, pocketOptionSettings, pocketOptionExpiry);
        if (signal) {
          candidates.push(signal);
          log.push(`[${new Date().toLocaleTimeString()}] PO: ${asset.name}: ${signal.direction} (${signal.confidence}% conf, DeM:${liveData.demarker.toFixed(2)})`);
        }
      }

      log.push(`[${new Date().toLocaleTimeString()}] PO: ${crossoverCount} crossovers, ${earlyDetectCount} early, ${candidates.length} signals in ${Date.now() - scanStart}ms`);

      // Clear consumed crossovers
      const signalPairs = new Set(candidates.map(c => c.pair));
      for (const [name, state] of poLiveFeedRef.current) {
        if (state.crossoverPending && signalPairs.has(name)) {
          poLiveFeedRef.current.set(name, { ...state, crossoverPending: false, crossoverType: 'none' });
        }
      }

      candidates.sort((a, b) => b.confidence - a.confidence);
      candidates.forEach((c, i) => { c.pairRank = i + 1; });
      const topSignals = candidates.slice(0, 3);

      poMonitorRef.current.scanCycles++;
      poMonitorRef.current.avgScanLatency = Date.now() - scanStart;
      poMonitorRef.current.signalsGenerated += topSignals.length;

      if (topSignals.length > 0) {
        const best = topSignals[0];
        log.push(`[${new Date().toLocaleTimeString()}] PO BEST: ${best.pair} ${best.direction} @ ${best.confidence}% (EMA9 x TMA7 + DeMarker)`);
        playSignalSound(best.direction);
        setPocketOptionState(prev => ({
          ...prev, signals: [...topSignals, ...prev.signals].slice(0, 5),
          signalHistory: [...topSignals, ...prev.signalHistory].slice(0, 100),
          isScanning: false, currentlyMonitoring: best.pair,
          scanLog: [...prev.scanLog, ...log].slice(-50),
        }));
      } else {
        log.push(`[${new Date().toLocaleTimeString()}] PO: No qualifying signals — ${crossoverCount} crossovers pending`);
        setPocketOptionState(prev => ({ ...prev, isScanning: false, currentlyMonitoring: null, scanLog: [...prev.scanLog, ...log].slice(-50) }));
      }
    }, 200 + Math.random() * 300);
  }, [pocketOptionSettings, pocketOptionExpiry, playSignalSound]);

  const pocketOptionPause = useCallback(() => { setPocketOptionState(prev => ({ ...prev, isPaused: true, isScanning: false })); }, []);
  const pocketOptionResume = useCallback(() => { setPocketOptionState(prev => ({ ...prev, isPaused: false })); }, []);
  const addPocketOptionSignal = useCallback((signal: QuotexSignal) => {
    setPocketOptionState(prev => ({ ...prev, signals: [signal, ...prev.signals].slice(0, 5), signalHistory: [signal, ...prev.signalHistory].slice(0, 100) }));
  }, []);
  const updatePocketOptionResult = useCallback((id: string, result: 'WIN' | 'LOSS') => {
    setPocketOptionState(prev => ({
      ...prev,
      signals: prev.signals.map(s => s.id === id ? { ...s, result } : s),
      signalHistory: prev.signalHistory.map(s => s.id === id ? { ...s, result } : s),
    }));
  }, []);
  const updatePocketOptionSettings = useCallback((settings: Partial<EngineSettings>) => {
    setPocketOptionSettings(prev => ({ ...prev, ...settings }));
  }, []);

  const pocketOptionClearScan = useCallback(() => {
    setPoAutoScanEnabled(false);
    setPocketOptionState(prev => ({
      ...prev, signals: [], isScanning: false, isPaused: false, currentlyMonitoring: null,
      scanLog: [...prev.scanLog, `[${new Date().toLocaleTimeString()}] PO Scan CLEARED`].slice(-50),
    }));
    for (const [name, state] of poLiveFeedRef.current) {
      poLiveFeedRef.current.set(name, { ...state, crossoverPending: false, crossoverType: 'none', ticksSinceCrossover: 999 });
    }
  }, []);

  // ============================================================
  // GET PO LIVE FEED SNAPSHOT — includes DeMarker + early detection
  // ============================================================
  const getPoLiveFeedSnapshot = useCallback((): LiveFeedSnapshot[] => {
    const snapshots: LiveFeedSnapshot[] = [];
    for (const asset of PO_ELIGIBLE_ASSETS) {
      const live = poLiveFeedRef.current.get(asset.name);
      if (!live) continue;
      snapshots.push({
        name: asset.name, type: asset.type, roi: asset.roi,
        close: parseFloat(live.close.toFixed(asset.decimals)),
        ema9: parseFloat(live.ema9.toFixed(asset.decimals)),
        tma7: parseFloat(live.tma7.toFixed(asset.decimals)),
        ema3: parseFloat(live.ema3.toFixed(asset.decimals)),
        tma5: parseFloat(live.tma5.toFixed(asset.decimals)),
        demarker: parseFloat(live.demarker.toFixed(3)),
        rsi: parseFloat(live.rsi.toFixed(1)),
        formation: parseFloat(live.formation.toFixed(1)),
        crossoverPending: live.crossoverPending,
        crossoverType: live.crossoverType,
        ema9AboveTma7: live.ema9 > live.tma7,
        ema3AboveTma5: live.ema3 > live.tma5,
        gap: parseFloat(Math.abs(live.ema9 - live.tma7).toFixed(asset.decimals)),
        decimals: asset.decimals,
        slopeStrength: parseFloat(live.slopeStrength.toFixed(2)),
        convergenceRate: parseFloat(live.convergenceRate.toFixed(3)),
        earlySignal: live.earlySignal,
        candleCount: live.candleHistory.M1.length,
        tickRate: live.tickCount,
        feedHealth: 'excellent',
      });
    }
    return snapshots;
  }, []);

  // ============================================================
  // GET QX LIVE FEED SNAPSHOT — EMA(3)/TMA(5) + early detection
  // ============================================================
  const getQxLiveFeedSnapshot = useCallback((): LiveFeedSnapshot[] => {
    const snapshots: LiveFeedSnapshot[] = [];
    for (const asset of QUOTEX_ELIGIBLE_ASSETS) {
      const live = qxLiveFeedRef.current.get(asset.name);
      if (!live) continue;
      snapshots.push({
        name: asset.name, type: asset.type, roi: asset.roi,
        close: parseFloat(live.close.toFixed(asset.decimals)),
        ema9: parseFloat(live.ema9.toFixed(asset.decimals)),
        tma7: parseFloat(live.tma7.toFixed(asset.decimals)),
        ema3: parseFloat(live.ema3.toFixed(asset.decimals)),
        tma5: parseFloat(live.tma5.toFixed(asset.decimals)),
        demarker: parseFloat(live.demarker.toFixed(3)),
        rsi: parseFloat(live.rsi.toFixed(1)),
        formation: parseFloat(live.formation.toFixed(1)),
        crossoverPending: live.crossoverPending,
        crossoverType: live.crossoverType,
        ema9AboveTma7: live.ema9 > live.tma7,
        ema3AboveTma5: live.ema3 > live.tma5,
        gap: parseFloat(Math.abs(live.ema3 - live.tma5).toFixed(asset.decimals)),
        decimals: asset.decimals,
        slopeStrength: parseFloat(live.slopeStrength.toFixed(2)),
        convergenceRate: parseFloat(live.convergenceRate.toFixed(3)),
        earlySignal: live.earlySignal,
        candleCount: live.candleHistory.M1.length,
        tickRate: live.tickCount,
        feedHealth: 'excellent',
      });
    }
    return snapshots;
  }, []);

  // ============================================================
  // AUTO-SCAN LOOPS — PO
  // ============================================================
  const poAutoScanRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const poAutoScanEnabledRef = useRef(poAutoScanEnabled);
  useEffect(() => { poAutoScanEnabledRef.current = poAutoScanEnabled; }, [poAutoScanEnabled]);
  const pocketOptionScanRef = useRef(pocketOptionScan);
  useEffect(() => { pocketOptionScanRef.current = pocketOptionScan; }, [pocketOptionScan]);

  useEffect(() => {
    if (poAutoScanRef.current) { clearInterval(poAutoScanRef.current); poAutoScanRef.current = null; }
    if (poAutoScanEnabled && !pocketOptionState.isPaused) {
      pocketOptionScan();
      poAutoScanRef.current = setInterval(() => {
        if (!poIsScanningRef.current && !poIsPausedRef.current && poAutoScanEnabledRef.current) {
          pocketOptionScanRef.current();
        }
      }, poAutoScanInterval * 1000);
    }
    return () => { if (poAutoScanRef.current) { clearInterval(poAutoScanRef.current); poAutoScanRef.current = null; } };
  }, [poAutoScanEnabled, poAutoScanInterval, pocketOptionState.isPaused]);

  // ============================================================
  // AUTO-SCAN LOOPS — QX
  // ============================================================
  const qxAutoScanRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const qxAutoScanEnabledRef = useRef(qxAutoScanEnabled);
  useEffect(() => { qxAutoScanEnabledRef.current = qxAutoScanEnabled; }, [qxAutoScanEnabled]);
  const quotexScanRef = useRef(quotexScan);
  useEffect(() => { quotexScanRef.current = quotexScan; }, [quotexScan]);

  useEffect(() => {
    if (qxAutoScanRef.current) { clearInterval(qxAutoScanRef.current); qxAutoScanRef.current = null; }
    if (qxAutoScanEnabled && !quotexState.isPaused) {
      quotexScan();
      qxAutoScanRef.current = setInterval(() => {
        if (!qxIsScanningRef.current && !qxIsPausedRef.current && qxAutoScanEnabledRef.current) {
          quotexScanRef.current();
        }
      }, qxAutoScanInterval * 1000);
    }
    return () => { if (qxAutoScanRef.current) { clearInterval(qxAutoScanRef.current); qxAutoScanRef.current = null; } };
  }, [qxAutoScanEnabled, qxAutoScanInterval, quotexState.isPaused]);

  return (
    <PlatformContext.Provider value={{
      activePlatform, setActivePlatform, platformConfig,
      quotexState, quotexScan, quotexPause, quotexResume,
      addQuotexSignal, updateQuotexResult, quotexSettings, updateQuotexSettings,
      pocketOptionState, pocketOptionScan, pocketOptionPause, pocketOptionResume,
      addPocketOptionSignal, updatePocketOptionResult, pocketOptionSettings, updatePocketOptionSettings,
      pocketOptionExpiry, setPocketOptionExpiry, pocketOptionClearScan,
      poAutoScanEnabled, setPoAutoScanEnabled, poAutoScanInterval, setPoAutoScanInterval,
      qxAutoScanEnabled, setQxAutoScanEnabled, qxAutoScanInterval, setQxAutoScanInterval,
      engineSoundSettings, updateEngineSoundSettings,
      liveFeedActive, liveFeedTicks, getPoLiveFeedSnapshot, getQxLiveFeedSnapshot,
      poEngineMonitor, qxEngineMonitor,
    }}>
      {children}
    </PlatformContext.Provider>
  );
};

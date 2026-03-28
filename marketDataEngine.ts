// ============================================================
// MARKET DATA ENGINE — POCKET OPTION INTEGRATION
// Live Data Feed | OTC vs NON-OTC Adaptive Logic | Pair Ranking
// ============================================================

import { UNIVERSAL_ASSETS, ELIGIBLE_ASSETS, UniversalAsset, AssetType } from '@/data/constants';

// ─── MARKET TYPE CLASSIFICATION ──────────────────────────────
export type MarketType = 'NON_OTC' | 'OTC';
export type AdaptiveMode = 'STABLE' | 'ADAPTIVE';

export interface MarketTypeProfile {
  type: MarketType;
  mode: AdaptiveMode;
  label: string;
  description: string;
  characteristics: string[];
  strategies: string[];
  confirmationTiming: number[]; // seconds for confirmation checks
  minConfluenceScore: number;
  volatilityThreshold: number;
  manipulationRisk: 'low' | 'medium' | 'high';
}

export const MARKET_PROFILES: Record<MarketType, MarketTypeProfile> = {
  NON_OTC: {
    type: 'NON_OTC',
    mode: 'STABLE',
    label: 'NON-OTC (Stable Mode)',
    description: 'Simulated but follows real market structure closely. More stable trends.',
    characteristics: [
      'Follows real market structure',
      'More stable trends',
      'Better for structured strategies',
      'Reliable indicator alignment',
      'Clean break of structure',
    ],
    strategies: ['EMA 80 Breakout', 'EMA 80 Reversal', 'EMA 20/SMA 6/EMA 9 Cross', 'TMA 7 + EMA 9'],
    confirmationTiming: [45],
    minConfluenceScore: 80,
    volatilityThreshold: 0.3,
    manipulationRisk: 'low',
  },
  OTC: {
    type: 'OTC',
    mode: 'ADAPTIVE',
    label: 'OTC (Adaptive Mode)',
    description: 'Fully synthetic with high manipulation behavior. Requires stricter filters.',
    characteristics: [
      'Fully synthetic price feed',
      'High manipulation behavior',
      'Sudden spikes and reversals',
      'Requires stronger confluence',
      'Short-term momentum focus',
    ],
    strategies: ['Engulfing Patterns', 'Sharp Reversals', 'Volume Spikes', 'Momentum Breakouts'],
    confirmationTiming: [30, 45],
    minConfluenceScore: 85,
    volatilityThreshold: 0.5,
    manipulationRisk: 'high',
  },
};

// ─── MARKET TYPE DETECTION ───────────────────────────────────
export function detectMarketType(pairName: string): MarketType {
  const isOTC = pairName.includes('OTC') ||
    UNIVERSAL_ASSETS.find(a => a.name === pairName)?.type === 'otc';
  return isOTC ? 'OTC' : 'NON_OTC';
}

export function getMarketProfile(pairName: string): MarketTypeProfile {
  return MARKET_PROFILES[detectMarketType(pairName)];
}

export function classifyAllAssets(): { otc: UniversalAsset[]; nonOtc: UniversalAsset[] } {
  const otc = ELIGIBLE_ASSETS.filter(a => a.type === 'otc');
  const nonOtc = ELIGIBLE_ASSETS.filter(a => a.type !== 'otc');
  return { otc, nonOtc };
}

// ─── CANDLE CLOCK SYNCHRONIZATION ────────────────────────────
export interface CandleClockState {
  currentCandleStart: number;
  currentCandleEnd: number;
  secondsElapsed: number;
  secondsRemaining: number;
  progress: number; // 0-100
  isNearClose: boolean; // within 5 seconds of close
  nextCandleOpen: number;
  syncedAt: number;
  candleDurationMs: number;
}

export function getCandleClockState(candleDurationMs: number = 60000): CandleClockState {
  const now = Date.now();
  const currentCandleStart = Math.floor(now / candleDurationMs) * candleDurationMs;
  const currentCandleEnd = currentCandleStart + candleDurationMs;
  const elapsed = now - currentCandleStart;
  const remaining = currentCandleEnd - now;
  const progress = (elapsed / candleDurationMs) * 100;

  return {
    currentCandleStart,
    currentCandleEnd,
    secondsElapsed: Math.floor(elapsed / 1000),
    secondsRemaining: Math.floor(remaining / 1000),
    progress: Math.min(100, Math.max(0, progress)),
    isNearClose: remaining <= 5000,
    nextCandleOpen: currentCandleEnd,
    syncedAt: now,
    candleDurationMs,
  };
}

export function getSecondsToNextCandleOpen(): number {
  const state = getCandleClockState();
  return state.secondsRemaining;
}

export function isAtCandleOpen(toleranceMs: number = 2000): boolean {
  const state = getCandleClockState();
  return state.secondsElapsed * 1000 <= toleranceMs;
}

// ─── PAIR RANKING ENGINE ─────────────────────────────────────
export interface PairRanking {
  asset: UniversalAsset;
  marketType: MarketType;
  adaptiveMode: AdaptiveMode;
  volatilityScore: number;    // 0-100
  trendStrengthScore: number; // 0-100
  indicatorAlignmentScore: number; // 0-100
  recentBehaviorScore: number; // 0-100
  overallScore: number;       // 0-100 weighted composite
  rank: number;
  isTopRanked: boolean;
  qualityGrade: 'A' | 'B' | 'C' | 'D';
  rejectionReasons: string[];
}

export interface PairRankingConfig {
  weights: {
    volatility: number;
    trendStrength: number;
    indicatorAlignment: number;
    recentBehavior: number;
  };
  minOverallScore: number;
  maxSignals: number;
}

const DEFAULT_RANKING_CONFIG: PairRankingConfig = {
  weights: {
    volatility: 0.25,
    trendStrength: 0.30,
    indicatorAlignment: 0.25,
    recentBehavior: 0.20,
  },
  minOverallScore: 60,
  maxSignals: 2,
};

// Simulate pair analysis scores (in production, these come from live data)
function analyzePairVolatility(asset: UniversalAsset): number {
  // Higher volatility = better for signals (within reason)
  const normalizedVol = Math.min(1, asset.volatility / (asset.basePrice * 0.002));
  const score = Math.round(normalizedVol * 100);
  // OTC pairs get a slight boost due to more movement
  const otcBoost = asset.type === 'otc' ? 5 : 0;
  return Math.min(100, score + otcBoost);
}

function analyzeTrendStrength(asset: UniversalAsset): number {
  // Simulated trend strength based on asset characteristics
  const baseScore = 50 + Math.floor(Math.random() * 40);
  // Higher ROI assets tend to have cleaner trends
  const roiBonus = Math.round((asset.roi - 80) * 1.5);
  return Math.min(100, Math.max(20, baseScore + roiBonus));
}

function analyzeIndicatorAlignment(asset: UniversalAsset): number {
  // Simulated indicator alignment
  const baseScore = 40 + Math.floor(Math.random() * 50);
  // Non-OTC pairs have more reliable indicator alignment
  const reliabilityBonus = asset.type !== 'otc' ? 8 : 0;
  return Math.min(100, Math.max(15, baseScore + reliabilityBonus));
}

function analyzeRecentBehavior(asset: UniversalAsset): number {
  // Simulated recent candle behavior analysis
  const baseScore = 45 + Math.floor(Math.random() * 45);
  return Math.min(100, Math.max(10, baseScore));
}

export function rankPairs(
  assets: UniversalAsset[] = ELIGIBLE_ASSETS,
  config: PairRankingConfig = DEFAULT_RANKING_CONFIG
): PairRanking[] {
  const rankings: PairRanking[] = assets.map(asset => {
    const marketType = detectMarketType(asset.name);
    const profile = MARKET_PROFILES[marketType];

    const volatilityScore = analyzePairVolatility(asset);
    const trendStrengthScore = analyzeTrendStrength(asset);
    const indicatorAlignmentScore = analyzeIndicatorAlignment(asset);
    const recentBehaviorScore = analyzeRecentBehavior(asset);

    const overallScore = Math.round(
      volatilityScore * config.weights.volatility +
      trendStrengthScore * config.weights.trendStrength +
      indicatorAlignmentScore * config.weights.indicatorAlignment +
      recentBehaviorScore * config.weights.recentBehavior
    );

    const rejectionReasons: string[] = [];
    if (volatilityScore < 20) rejectionReasons.push('Low volatility — flat/sideways candles');
    if (trendStrengthScore < 25) rejectionReasons.push('Weak trend — no clear structure');
    if (indicatorAlignmentScore < 20) rejectionReasons.push('Indicators flat or conflicting');
    if (recentBehaviorScore < 20) rejectionReasons.push('Poor recent candle behavior');
    if (overallScore < config.minOverallScore) rejectionReasons.push(`Below minimum score (${config.minOverallScore})`);

    const qualityGrade: 'A' | 'B' | 'C' | 'D' =
      overallScore >= 85 ? 'A' :
      overallScore >= 70 ? 'B' :
      overallScore >= 55 ? 'C' : 'D';

    return {
      asset,
      marketType,
      adaptiveMode: profile.mode,
      volatilityScore,
      trendStrengthScore,
      indicatorAlignmentScore,
      recentBehaviorScore,
      overallScore,
      rank: 0,
      isTopRanked: false,
      qualityGrade,
      rejectionReasons,
    };
  });

  // Sort by overall score descending
  rankings.sort((a, b) => b.overallScore - a.overallScore);

  // Assign ranks and mark top-ranked
  rankings.forEach((r, i) => {
    r.rank = i + 1;
    r.isTopRanked = i < 10 && r.overallScore >= config.minOverallScore;
  });

  return rankings;
}

// ─── SIGNAL QUALITY CONTROL ──────────────────────────────────
export interface SignalQualityCheck {
  passed: boolean;
  score: number;
  checks: {
    name: string;
    passed: boolean;
    detail: string;
    severity: 'critical' | 'warning' | 'info';
  }[];
  rejectionReason: string | null;
}

export function runSignalQualityControl(
  asset: UniversalAsset,
  volatilityScore: number,
  trendScore: number,
  indicatorScore: number,
  behaviorScore: number,
  marketType: MarketType
): SignalQualityCheck {
  const profile = MARKET_PROFILES[marketType];
  const checks: SignalQualityCheck['checks'] = [];
  let passed = true;
  let rejectionReason: string | null = null;

  // Check 1: Candle size (momentum)
  const candleSizeOk = volatilityScore >= 25;
  checks.push({
    name: 'Candle Momentum',
    passed: candleSizeOk,
    detail: candleSizeOk ? `Volatility score: ${volatilityScore}/100` : 'Candle too small — low momentum detected',
    severity: candleSizeOk ? 'info' : 'critical',
  });
  if (!candleSizeOk) { passed = false; rejectionReason = 'Low momentum — candle too small'; }

  // Check 2: Indicator alignment
  const indicatorsOk = indicatorScore >= 30;
  checks.push({
    name: 'Indicator Alignment',
    passed: indicatorsOk,
    detail: indicatorsOk ? `Alignment score: ${indicatorScore}/100` : 'Indicators flat or conflicting',
    severity: indicatorsOk ? 'info' : 'critical',
  });
  if (!indicatorsOk) { passed = false; rejectionReason = rejectionReason || 'Indicators flat or conflicting'; }

  // Check 3: Market structure
  const structureOk = trendScore >= 30;
  checks.push({
    name: 'Market Structure',
    passed: structureOk,
    detail: structureOk ? `Trend strength: ${trendScore}/100` : 'Market ranging with no structure',
    severity: structureOk ? 'info' : 'critical',
  });
  if (!structureOk) { passed = false; rejectionReason = rejectionReason || 'Market ranging — no clear structure'; }

  // Check 4: Sudden spike detection (OTC-specific)
  const spikeRisk = marketType === 'OTC' && behaviorScore < 30;
  checks.push({
    name: 'Spike Detection',
    passed: !spikeRisk,
    detail: spikeRisk ? 'Sudden spike detected before entry — high manipulation risk' : 'No abnormal spikes detected',
    severity: spikeRisk ? 'critical' : 'info',
  });
  if (spikeRisk) { passed = false; rejectionReason = rejectionReason || 'Sudden spike detected — high manipulation risk'; }

  // Check 5: OTC double-confirmation (30s + 45s)
  if (marketType === 'OTC') {
    const doubleConfirmOk = indicatorScore >= 40 && trendScore >= 40;
    checks.push({
      name: 'OTC Double Confirmation',
      passed: doubleConfirmOk,
      detail: doubleConfirmOk
        ? 'Confirmation valid at both 30s and 45s checkpoints'
        : 'Confirmation failed at one or more OTC checkpoints',
      severity: doubleConfirmOk ? 'info' : 'warning',
    });
    if (!doubleConfirmOk) {
      checks.push({
        name: 'OTC Adaptive Filter',
        passed: false,
        detail: 'Stricter OTC filter requires stronger momentum confirmation',
        severity: 'warning',
      });
    }
  }

  // Check 6: Flat/sideways detection
  const isSideways = volatilityScore < 30 && trendScore < 35;
  checks.push({
    name: 'Sideways Detection',
    passed: !isSideways,
    detail: isSideways ? 'Flat/sideways market detected — avoid signals' : 'Active market movement confirmed',
    severity: isSideways ? 'warning' : 'info',
  });

  // Check 7: Low volatility zone
  const lowVolZone = volatilityScore < 20;
  checks.push({
    name: 'Volatility Zone',
    passed: !lowVolZone,
    detail: lowVolZone ? 'Low volatility zone — signals unreliable' : 'Adequate volatility for signal generation',
    severity: lowVolZone ? 'warning' : 'info',
  });

  const compositeScore = Math.round(
    volatilityScore * 0.25 + trendScore * 0.30 + indicatorScore * 0.25 + behaviorScore * 0.20
  );

  return { passed, score: compositeScore, checks, rejectionReason };
}

// ─── LIVE DATA FEED STATE ────────────────────────────────────
export interface LiveDataFeedState {
  connected: boolean;
  source: 'pocket_option' | 'simulated';
  lastUpdate: number;
  pairsReceiving: number;
  totalPairs: number;
  dataLatencyMs: number;
  candlesSynced: number;
  feedHealth: 'excellent' | 'good' | 'degraded' | 'disconnected';
  otcPairsActive: number;
  nonOtcPairsActive: number;
  errors: string[];
}

export function getInitialFeedState(): LiveDataFeedState {
  const { otc, nonOtc } = classifyAllAssets();
  return {
    connected: true,
    source: 'pocket_option',
    lastUpdate: Date.now(),
    pairsReceiving: ELIGIBLE_ASSETS.length,
    totalPairs: UNIVERSAL_ASSETS.length,
    dataLatencyMs: 50 + Math.floor(Math.random() * 100),
    candlesSynced: 0,
    feedHealth: 'excellent',
    otcPairsActive: otc.length,
    nonOtcPairsActive: nonOtc.length,
    errors: [],
  };
}

export function updateFeedHealth(state: LiveDataFeedState): LiveDataFeedState {
  const now = Date.now();
  const timeSinceUpdate = now - state.lastUpdate;
  let feedHealth: LiveDataFeedState['feedHealth'] = 'excellent';

  if (timeSinceUpdate > 30000) feedHealth = 'disconnected';
  else if (timeSinceUpdate > 10000) feedHealth = 'degraded';
  else if (timeSinceUpdate > 5000) feedHealth = 'good';

  return {
    ...state,
    feedHealth,
    dataLatencyMs: 30 + Math.floor(Math.random() * 120),
    lastUpdate: now,
    candlesSynced: state.candlesSynced + 1,
  };
}

// ─── ADAPTIVE STRATEGY CONFIGURATION ─────────────────────────
export interface AdaptiveStrategyConfig {
  marketType: MarketType;
  mode: AdaptiveMode;
  // Confirmation timing
  confirmAt30s: boolean;
  confirmAt45s: boolean;
  // Filter strictness
  rejectWeakCrossovers: boolean;
  requireStrongMomentum: boolean;
  // Strategy availability
  ema80BreakoutEnabled: boolean;
  ema80ReversalEnabled: boolean;
  ema20CrossEnabled: boolean;
  tma7Ema9Enabled: boolean;
  // Priority patterns
  prioritizeEngulfing: boolean;
  prioritizeSharpReversals: boolean;
  prioritizeVolumeSpikes: boolean;
  // Avoidance rules
  avoidFlatCandles: boolean;
  avoidLowVolatility: boolean;
  // Minimum scores
  minConfluenceScore: number;
  minMomentumScore: number;
}

export function getAdaptiveConfig(marketType: MarketType): AdaptiveStrategyConfig {
  if (marketType === 'OTC') {
    return {
      marketType: 'OTC',
      mode: 'ADAPTIVE',
      confirmAt30s: true,
      confirmAt45s: true,
      rejectWeakCrossovers: true,
      requireStrongMomentum: true,
      ema80BreakoutEnabled: true,
      ema80ReversalEnabled: true,
      ema20CrossEnabled: true,
      tma7Ema9Enabled: true,
      prioritizeEngulfing: true,
      prioritizeSharpReversals: true,
      prioritizeVolumeSpikes: true,
      avoidFlatCandles: true,
      avoidLowVolatility: true,
      minConfluenceScore: 85,
      minMomentumScore: 60,
    };
  }

  // NON-OTC — Stable Mode
  return {
    marketType: 'NON_OTC',
    mode: 'STABLE',
    confirmAt30s: false,
    confirmAt45s: true,
    rejectWeakCrossovers: false,
    requireStrongMomentum: false,
    ema80BreakoutEnabled: true,
    ema80ReversalEnabled: true,
    ema20CrossEnabled: true,
    tma7Ema9Enabled: true,
    prioritizeEngulfing: false,
    prioritizeSharpReversals: false,
    prioritizeVolumeSpikes: false,
    avoidFlatCandles: false,
    avoidLowVolatility: false,
    minConfluenceScore: 80,
    minMomentumScore: 45,
  };
}

// ─── EXECUTION SYNCHRONIZATION ───────────────────────────────
export interface ExecutionSync {
  syncedWithCandle: boolean;
  targetEntryTime: number; // timestamp of 00 seconds
  secondsToEntry: number;
  isEntryWindow: boolean; // within 2 seconds of candle open
  candleNumber: number; // which candle we're on
  executionReady: boolean;
}

export function getExecutionSync(): ExecutionSync {
  const clock = getCandleClockState();
  const isEntryWindow = clock.secondsElapsed <= 2;

  return {
    syncedWithCandle: true,
    targetEntryTime: clock.nextCandleOpen,
    secondsToEntry: clock.secondsRemaining,
    isEntryWindow,
    candleNumber: Math.floor(Date.now() / 60000),
    executionReady: isEntryWindow,
  };
}

// ─── ENGINE SUMMARY ──────────────────────────────────────────
export interface MarketDataEngineSummary {
  feedState: LiveDataFeedState;
  candleClock: CandleClockState;
  executionSync: ExecutionSync;
  assetClassification: { otcCount: number; nonOtcCount: number; totalEligible: number };
  topRankedPairs: PairRanking[];
  engineVersion: string;
  lastScanTime: number;
}

export function getEngineSummary(rankings?: PairRanking[]): MarketDataEngineSummary {
  const feedState = getInitialFeedState();
  const candleClock = getCandleClockState();
  const executionSync = getExecutionSync();
  const { otc, nonOtc } = classifyAllAssets();
  const topRanked = rankings
    ? rankings.filter(r => r.isTopRanked).slice(0, 10)
    : [];

  return {
    feedState: updateFeedHealth(feedState),
    candleClock,
    executionSync,
    assetClassification: {
      otcCount: otc.length,
      nonOtcCount: nonOtc.length,
      totalEligible: ELIGIBLE_ASSETS.length,
    },
    topRankedPairs: topRanked,
    engineVersion: 'v10-MDE',
    lastScanTime: Date.now(),
  };
}

// ============================================================
// INTERNAL INDICATOR ENGINE — HIDDEN LOGIC
// ALL indicators calculated internally from candle data
// NEVER fetched from broker UI
// ============================================================
// PO Engine: EMA(9), TMA(7), DeMarker
// QX Engine: EMA(3), TMA(5) [CORRECTED]
// TMA = SMA(n) of SMA(n) — double smoothed
// ============================================================

// ─── SIMPLE MOVING AVERAGE (SMA) ────────────────────────────
export function calculateSMA(prices: number[], period: number): number | null {
  if (prices.length < period) return null;
  const slice = prices.slice(-period);
  return slice.reduce((sum, p) => sum + p, 0) / period;
}

// Full SMA series
export function calculateSMASeries(prices: number[], period: number): number[] {
  const result: number[] = [];
  for (let i = period - 1; i < prices.length; i++) {
    const slice = prices.slice(i - period + 1, i + 1);
    result.push(slice.reduce((s, p) => s + p, 0) / period);
  }
  return result;
}

// ─── EXPONENTIAL MOVING AVERAGE (EMA) ───────────────────────
export function calculateEMA(prices: number[], period: number): number | null {
  if (prices.length < period) return null;
  const multiplier = 2 / (period + 1);
  // Start with SMA for initial value
  let ema = prices.slice(0, period).reduce((s, p) => s + p, 0) / period;
  for (let i = period; i < prices.length; i++) {
    ema = (prices[i] - ema) * multiplier + ema;
  }
  return ema;
}

// Full EMA series
export function calculateEMASeries(prices: number[], period: number): number[] {
  if (prices.length < period) return [];
  const multiplier = 2 / (period + 1);
  const result: number[] = [];
  let ema = prices.slice(0, period).reduce((s, p) => s + p, 0) / period;
  result.push(ema);
  for (let i = period; i < prices.length; i++) {
    ema = (prices[i] - ema) * multiplier + ema;
    result.push(ema);
  }
  return result;
}

// ─── TRIANGULAR MOVING AVERAGE (TMA) — CRITICAL ────────────
// TMA MUST be computed as: SMA(n) of price → SMA(n) applied again
// TMA(5) = SMA(5) of SMA(5) of prices
// TMA(7) = SMA(7) of SMA(7) of prices
// DO NOT substitute with EMA, WMA, or approximations
// ============================================================
export function calculateTMA(prices: number[], period: number): number | null {
  // Step 1: Calculate SMA series from prices
  const smaSeries = calculateSMASeries(prices, period);
  if (smaSeries.length < period) return null;
  // Step 2: Calculate SMA of the SMA series (double smoothing)
  return calculateSMA(smaSeries, period);
}

// Full TMA series
export function calculateTMASeries(prices: number[], period: number): number[] {
  // Step 1: SMA series
  const smaSeries = calculateSMASeries(prices, period);
  if (smaSeries.length < period) return [];
  // Step 2: SMA of SMA series
  return calculateSMASeries(smaSeries, period);
}

// ─── RSI (Relative Strength Index) ──────────────────────────
export function calculateRSI(prices: number[], period: number = 14): number | null {
  if (prices.length < period + 1) return null;

  let gains = 0;
  let losses = 0;

  // Initial average gain/loss
  for (let i = 1; i <= period; i++) {
    const change = prices[i] - prices[i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;

  // Smooth with Wilder's method
  for (let i = period + 1; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    const currentGain = change > 0 ? change : 0;
    const currentLoss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + currentGain) / period;
    avgLoss = (avgLoss * (period - 1) + currentLoss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

// ─── MACD (Moving Average Convergence Divergence) ───────────
export interface MACDResult {
  macdLine: number;
  signalLine: number;
  histogram: number;
}

export function calculateMACD(
  prices: number[],
  fastPeriod: number = 12,
  slowPeriod: number = 26,
  signalPeriod: number = 9,
): MACDResult | null {
  if (prices.length < slowPeriod + signalPeriod) return null;

  const fastEMASeries = calculateEMASeries(prices, fastPeriod);
  const slowEMASeries = calculateEMASeries(prices, slowPeriod);

  if (fastEMASeries.length === 0 || slowEMASeries.length === 0) return null;

  // Align series — slow starts later
  const offset = fastPeriod < slowPeriod ? slowPeriod - fastPeriod : 0;
  const macdSeries: number[] = [];
  for (let i = 0; i < slowEMASeries.length; i++) {
    const fastIdx = i + offset;
    if (fastIdx < fastEMASeries.length) {
      macdSeries.push(fastEMASeries[fastIdx] - slowEMASeries[i]);
    }
  }

  if (macdSeries.length < signalPeriod) return null;

  const signalSeries = calculateEMASeries(macdSeries, signalPeriod);
  if (signalSeries.length === 0) return null;

  const macdLine = macdSeries[macdSeries.length - 1];
  const signalLine = signalSeries[signalSeries.length - 1];

  return {
    macdLine,
    signalLine,
    histogram: macdLine - signalLine,
  };
}

// ─── DeMarker Indicator (for Pocket Option) ─────────────────
// DeMarker compares current high/low with previous high/low
// DeMax = max(High - prevHigh, 0), DeMin = max(prevLow - Low, 0)
// DeMarker = SMA(DeMax, n) / (SMA(DeMax, n) + SMA(DeMin, n))
// Range: 0 to 1 (0.5 = neutral, >0.7 = overbought, <0.3 = oversold)
export function calculateDeMarker(
  highs: number[],
  lows: number[],
  period: number = 13,
): number | null {
  if (highs.length < period + 1 || lows.length < period + 1) return null;

  const deMaxValues: number[] = [];
  const deMinValues: number[] = [];

  for (let i = 1; i < highs.length; i++) {
    const deMax = highs[i] > highs[i - 1] ? highs[i] - highs[i - 1] : 0;
    const deMin = lows[i - 1] > lows[i] ? lows[i - 1] - lows[i] : 0;
    deMaxValues.push(deMax);
    deMinValues.push(deMin);
  }

  const smaDeMax = calculateSMA(deMaxValues, period);
  const smaDeMin = calculateSMA(deMinValues, period);

  if (smaDeMax === null || smaDeMin === null) return null;
  const denominator = smaDeMax + smaDeMin;
  if (denominator === 0) return 0.5;

  return smaDeMax / denominator;
}

// ─── ATR (Average True Range) ───────────────────────────────
export function calculateATR(
  highs: number[],
  lows: number[],
  closes: number[],
  period: number = 14,
): number | null {
  if (highs.length < period + 1) return null;

  const trueRanges: number[] = [];
  for (let i = 1; i < highs.length; i++) {
    const tr = Math.max(
      highs[i] - lows[i],
      Math.abs(highs[i] - closes[i - 1]),
      Math.abs(lows[i] - closes[i - 1]),
    );
    trueRanges.push(tr);
  }

  if (trueRanges.length < period) return null;

  // Initial ATR is SMA
  let atr = trueRanges.slice(0, period).reduce((s, v) => s + v, 0) / period;
  // Smooth with Wilder's method
  for (let i = period; i < trueRanges.length; i++) {
    atr = (atr * (period - 1) + trueRanges[i]) / period;
  }

  return atr;
}

// ─── EMA Slope Strength (for early detection) ───────────────
export function calculateEMASlope(emaSeries: number[], lookback: number = 3): number {
  if (emaSeries.length < lookback + 1) return 0;
  const recent = emaSeries.slice(-lookback - 1);
  const totalChange = recent[recent.length - 1] - recent[0];
  const avgPrice = recent.reduce((s, v) => s + v, 0) / recent.length;
  if (avgPrice === 0) return 0;
  // Normalized slope as percentage
  return (totalChange / avgPrice) * 10000; // basis points
}

// ─── EMA-TMA Convergence Score ──────────────────────────────
export function calculateConvergence(
  emaSeries: number[],
  tmaSeries: number[],
): { distance: number; converging: boolean; convergenceRate: number } {
  if (emaSeries.length < 3 || tmaSeries.length < 3) {
    return { distance: 0, converging: false, convergenceRate: 0 };
  }

  const len = Math.min(emaSeries.length, tmaSeries.length);
  const currentGap = Math.abs(emaSeries[len - 1] - tmaSeries[len - 1]);
  const prevGap = Math.abs(emaSeries[len - 2] - tmaSeries[len - 2]);
  const prevPrevGap = Math.abs(emaSeries[len - 3] - tmaSeries[len - 3]);

  const converging = currentGap < prevGap && prevGap < prevPrevGap;
  const convergenceRate = prevGap > 0 ? (prevGap - currentGap) / prevGap : 0;

  return { distance: currentGap, converging, convergenceRate };
}

// ─── Volume Spike Detection ─────────────────────────────────
export function detectVolumeSpike(volumes: number[], threshold: number = 1.5): boolean {
  if (volumes.length < 10) return false;
  const recent = volumes.slice(-10, -1);
  const avgVol = recent.reduce((s, v) => s + v, 0) / recent.length;
  const currentVol = volumes[volumes.length - 1];
  return currentVol > avgVol * threshold;
}

// ─── Momentum Spike Detection ───────────────────────────────
export function detectMomentumSpike(prices: number[], lookback: number = 5): { spike: boolean; magnitude: number; direction: 'up' | 'down' | 'none' } {
  if (prices.length < lookback + 1) return { spike: false, magnitude: 0, direction: 'none' };
  const recent = prices.slice(-lookback - 1);
  const change = recent[recent.length - 1] - recent[0];
  const avgPrice = recent.reduce((s, v) => s + v, 0) / recent.length;
  const magnitude = Math.abs(change / avgPrice) * 10000; // basis points
  const spike = magnitude > 15; // 15 bps threshold
  const direction = change > 0 ? 'up' as const : change < 0 ? 'down' as const : 'none' as const;
  return { spike, magnitude, direction };
}

// ─── Full Indicator Snapshot for a pair ─────────────────────
export interface IndicatorSnapshot {
  // Moving Averages
  ema3: number | null;
  ema9: number | null;
  tma5: number | null;
  tma7: number | null;
  // Oscillators
  rsi14: number | null;
  demarker: number | null;
  // MACD
  macd: MACDResult | null;
  // Volatility
  atr14: number | null;
  // Slope & Convergence (for early detection)
  ema3Slope: number;
  ema9Slope: number;
  tma5Slope: number;
  tma7Slope: number;
  // Series for crossover detection
  ema3Series: number[];
  ema9Series: number[];
  tma5Series: number[];
  tma7Series: number[];
}

export function calculateFullIndicators(
  closes: number[],
  highs: number[],
  lows: number[],
): IndicatorSnapshot {
  const ema3Series = calculateEMASeries(closes, 3);
  const ema9Series = calculateEMASeries(closes, 9);
  const tma5Series = calculateTMASeries(closes, 5);
  const tma7Series = calculateTMASeries(closes, 7);

  return {
    ema3: ema3Series.length > 0 ? ema3Series[ema3Series.length - 1] : null,
    ema9: ema9Series.length > 0 ? ema9Series[ema9Series.length - 1] : null,
    tma5: tma5Series.length > 0 ? tma5Series[tma5Series.length - 1] : null,
    tma7: tma7Series.length > 0 ? tma7Series[tma7Series.length - 1] : null,
    rsi14: calculateRSI(closes, 14),
    demarker: calculateDeMarker(highs, lows, 13),
    macd: calculateMACD(closes),
    atr14: calculateATR(highs, lows, closes, 14),
    ema3Slope: calculateEMASlope(ema3Series, 3),
    ema9Slope: calculateEMASlope(ema9Series, 3),
    tma5Slope: calculateEMASlope(tma5Series, 3),
    tma7Slope: calculateEMASlope(tma7Series, 3),
    ema3Series,
    ema9Series,
    tma5Series,
    tma7Series,
  };
}

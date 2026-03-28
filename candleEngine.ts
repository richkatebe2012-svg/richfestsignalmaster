// ============================================================
// CANDLE CONSTRUCTION ENGINE — MANDATORY CORE SYSTEM
// Converts raw tick data into OHLC candles
// Supports: M1, M5, M15 timeframes
// Maintains: 200 historical candles per asset per timeframe
// ============================================================

export interface Tick {
  price: number;
  timestamp: number;
  bid?: number;
  ask?: number;
}

export interface OHLCCandle {
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  timestamp: number;
  timeframeMs: number;
  complete: boolean;
}

export type Timeframe = 'M1' | 'M5' | 'M15';

const TIMEFRAME_MS: Record<Timeframe, number> = {
  M1: 60_000,
  M5: 300_000,
  M15: 900_000,
};

const MAX_CANDLE_HISTORY = 200;

export interface CandleHistory {
  M1: OHLCCandle[];
  M5: OHLCCandle[];
  M15: OHLCCandle[];
  currentM1: OHLCCandle | null;
  currentM5: OHLCCandle | null;
  currentM15: OHLCCandle | null;
  tickCount: number;
  lastTickTime: number;
  lastPrice: number;
}

export function createCandleHistory(): CandleHistory {
  return {
    M1: [],
    M5: [],
    M15: [],
    currentM1: null,
    currentM5: null,
    currentM15: null,
    tickCount: 0,
    lastTickTime: 0,
    lastPrice: 0,
  };
}

function getCandleStart(timestamp: number, timeframeMs: number): number {
  return Math.floor(timestamp / timeframeMs) * timeframeMs;
}

function processTickForTimeframe(
  tick: Tick,
  current: OHLCCandle | null,
  history: OHLCCandle[],
  timeframeMs: number,
): { current: OHLCCandle; history: OHLCCandle[]; newCandle: boolean } {
  const candleStart = getCandleStart(tick.timestamp, timeframeMs);
  let newCandle = false;

  if (!current || current.timestamp !== candleStart) {
    // Close previous candle and start new one
    if (current) {
      current.complete = true;
      history = [...history, current].slice(-MAX_CANDLE_HISTORY);
      newCandle = true;
    }
    current = {
      open: tick.price,
      high: tick.price,
      low: tick.price,
      close: tick.price,
      volume: 1,
      timestamp: candleStart,
      timeframeMs,
      complete: false,
    };
  } else {
    // Update current candle
    current = {
      ...current,
      high: Math.max(current.high, tick.price),
      low: Math.min(current.low, tick.price),
      close: tick.price,
      volume: current.volume + 1,
    };
  }

  return { current, history, newCandle };
}

export function processTick(
  tick: Tick,
  candleHistory: CandleHistory,
): { history: CandleHistory; newM1: boolean; newM5: boolean; newM15: boolean } {
  let newM1 = false, newM5 = false, newM15 = false;

  const m1Result = processTickForTimeframe(tick, candleHistory.currentM1, candleHistory.M1, TIMEFRAME_MS.M1);
  newM1 = m1Result.newCandle;

  const m5Result = processTickForTimeframe(tick, candleHistory.currentM5, candleHistory.M5, TIMEFRAME_MS.M5);
  newM5 = m5Result.newCandle;

  const m15Result = processTickForTimeframe(tick, candleHistory.currentM15, candleHistory.M15, TIMEFRAME_MS.M15);
  newM15 = m15Result.newCandle;

  return {
    history: {
      M1: m1Result.history,
      M5: m5Result.history,
      M15: m15Result.history,
      currentM1: m1Result.current,
      currentM5: m5Result.current,
      currentM15: m15Result.current,
      tickCount: candleHistory.tickCount + 1,
      lastTickTime: tick.timestamp,
      lastPrice: tick.price,
    },
    newM1,
    newM5,
    newM15,
  };
}

// Get all candles including current incomplete one for indicator calculation
export function getAllCandles(history: CandleHistory, timeframe: Timeframe): OHLCCandle[] {
  const completed = history[timeframe];
  const currentKey = `current${timeframe}` as keyof CandleHistory;
  const current = history[currentKey] as OHLCCandle | null;
  if (current) {
    return [...completed, current];
  }
  return completed;
}

// Get close prices array for indicator calculation
export function getClosePrices(history: CandleHistory, timeframe: Timeframe, count?: number): number[] {
  const candles = getAllCandles(history, timeframe);
  const prices = candles.map(c => c.close);
  if (count) return prices.slice(-count);
  return prices;
}

// Get high prices
export function getHighPrices(history: CandleHistory, timeframe: Timeframe, count?: number): number[] {
  const candles = getAllCandles(history, timeframe);
  const prices = candles.map(c => c.high);
  if (count) return prices.slice(-count);
  return prices;
}

// Get low prices
export function getLowPrices(history: CandleHistory, timeframe: Timeframe, count?: number): number[] {
  const candles = getAllCandles(history, timeframe);
  const prices = candles.map(c => c.low);
  if (count) return prices.slice(-count);
  return prices;
}

// Seed candle history with simulated historical data for immediate indicator availability
export function seedCandleHistory(basePrice: number, volatility: number, candleCount: number = 200): CandleHistory {
  const now = Date.now();
  const history = createCandleHistory();
  let price = basePrice;

  // Generate M1 candles going back in time
  for (let i = candleCount; i > 0; i--) {
    const timestamp = getCandleStart(now - i * TIMEFRAME_MS.M1, TIMEFRAME_MS.M1);
    const drift = (Math.random() - 0.5) * volatility * 2;
    const open = price;
    price = price + drift;
    const close = price;
    const high = Math.max(open, close) + Math.random() * volatility * 0.5;
    const low = Math.min(open, close) - Math.random() * volatility * 0.5;

    history.M1.push({
      open, high, low, close,
      volume: 30 + Math.floor(Math.random() * 60),
      timestamp,
      timeframeMs: TIMEFRAME_MS.M1,
      complete: true,
    });
  }

  // Build M5 from M1
  for (let i = 0; i < history.M1.length; i += 5) {
    const batch = history.M1.slice(i, i + 5);
    if (batch.length === 5) {
      history.M5.push({
        open: batch[0].open,
        high: Math.max(...batch.map(c => c.high)),
        low: Math.min(...batch.map(c => c.low)),
        close: batch[batch.length - 1].close,
        volume: batch.reduce((s, c) => s + c.volume, 0),
        timestamp: batch[0].timestamp,
        timeframeMs: TIMEFRAME_MS.M5,
        complete: true,
      });
    }
  }

  // Build M15 from M1
  for (let i = 0; i < history.M1.length; i += 15) {
    const batch = history.M1.slice(i, i + 15);
    if (batch.length === 15) {
      history.M15.push({
        open: batch[0].open,
        high: Math.max(...batch.map(c => c.high)),
        low: Math.min(...batch.map(c => c.low)),
        close: batch[batch.length - 1].close,
        volume: batch.reduce((s, c) => s + c.volume, 0),
        timestamp: batch[0].timestamp,
        timeframeMs: TIMEFRAME_MS.M15,
        complete: true,
      });
    }
  }

  // Trim to max
  history.M1 = history.M1.slice(-MAX_CANDLE_HISTORY);
  history.M5 = history.M5.slice(-MAX_CANDLE_HISTORY);
  history.M15 = history.M15.slice(-MAX_CANDLE_HISTORY);
  history.lastPrice = price;
  history.lastTickTime = now;
  history.tickCount = candleCount * 60; // approximate

  return history;
}

// Candle formation percentage (how far through the current candle period)
export function getCandleFormation(timeframe: Timeframe): number {
  const now = Date.now();
  const tfMs = TIMEFRAME_MS[timeframe];
  const candleStart = getCandleStart(now, tfMs);
  const elapsed = now - candleStart;
  return Math.min(99, (elapsed / tfMs) * 100);
}

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { supabase } from '@/lib/supabase';
import { ArrowInterpretation, AITradeLogEntry } from '@/contexts/AppContext';
import {
  ArrowUpCircle, ArrowDownCircle, CheckCircle2, XCircle, Brain, Target,
  TrendingUp, TrendingDown, AlertTriangle, Shield, Zap, BarChart3,
  ChevronDown, ChevronUp, Loader2, BookOpen, Eye, Crosshair,
  RefreshCw, Info, Palette, ArrowRight, Layers
} from 'lucide-react';

// ─── Arrow Interpretation Rules ──────────────────────────────────────────────

/** Rule 1: Arrow only indicates entry direction, NOT outcome */
/** Rule 2: Red arrow = SELL, Green arrow = BUY */
/** Rule 3: Outcome must be taken separately */
/** Rule 4: Combine direction + result for strategy learning */

export function interpretArrow(
  arrowColor: 'red' | 'green' | 'none',
  tradeResult: 'WIN' | 'LOSS'
): { direction: 'BUY' | 'SELL' | 'NONE'; record: string } {
  const direction = arrowColor === 'green' ? 'BUY' : arrowColor === 'red' ? 'SELL' : 'NONE';

  if (direction === 'SELL' && tradeResult === 'WIN') return { direction, record: 'Successful SELL' };
  if (direction === 'SELL' && tradeResult === 'LOSS') return { direction, record: 'Failed SELL' };
  if (direction === 'BUY' && tradeResult === 'WIN') return { direction, record: 'Successful BUY' };
  if (direction === 'BUY' && tradeResult === 'LOSS') return { direction, record: 'Failed BUY' };
  return { direction: 'NONE', record: 'Unknown' };
}

// ─── Direction Performance Calculator ────────────────────────────────────────

interface DirectionStats {
  buyWins: number;
  buyLosses: number;
  buyTotal: number;
  buyWinRate: number;
  sellWins: number;
  sellLosses: number;
  sellTotal: number;
  sellWinRate: number;
  bestDirection: 'BUY' | 'SELL' | 'EQUAL';
  advantage: number;
  pairBreakdown: Record<string, { buyWR: number; sellWR: number; buyCount: number; sellCount: number }>;
}

function calculateDirectionStats(trades: AITradeLogEntry[]): DirectionStats {
  const buyTrades = trades.filter(t => t.direction === 'BUY');
  const sellTrades = trades.filter(t => t.direction === 'SELL');

  const buyWins = buyTrades.filter(t => t.result === 'WIN').length;
  const buyLosses = buyTrades.filter(t => t.result === 'LOSS').length;
  const buyTotal = buyWins + buyLosses;
  const buyWinRate = buyTotal > 0 ? Math.round((buyWins / buyTotal) * 100) : 0;

  const sellWins = sellTrades.filter(t => t.result === 'WIN').length;
  const sellLosses = sellTrades.filter(t => t.result === 'LOSS').length;
  const sellTotal = sellWins + sellLosses;
  const sellWinRate = sellTotal > 0 ? Math.round((sellWins / sellTotal) * 100) : 0;

  const advantage = Math.abs(buyWinRate - sellWinRate);
  const bestDirection = buyWinRate > sellWinRate ? 'BUY' : sellWinRate > buyWinRate ? 'SELL' : 'EQUAL';

  // Per-pair breakdown
  const pairBreakdown: Record<string, { buyWR: number; sellWR: number; buyCount: number; sellCount: number }> = {};
  const pairs = [...new Set(trades.map(t => t.pair))];
  for (const pair of pairs) {
    const pairTrades = trades.filter(t => t.pair === pair);
    const pBuy = pairTrades.filter(t => t.direction === 'BUY');
    const pSell = pairTrades.filter(t => t.direction === 'SELL');
    const pBuyWins = pBuy.filter(t => t.result === 'WIN').length;
    const pSellWins = pSell.filter(t => t.result === 'WIN').length;
    pairBreakdown[pair] = {
      buyWR: pBuy.length > 0 ? Math.round((pBuyWins / pBuy.length) * 100) : 0,
      sellWR: pSell.length > 0 ? Math.round((pSellWins / pSell.length) * 100) : 0,
      buyCount: pBuy.length,
      sellCount: pSell.length,
    };
  }

  return { buyWins, buyLosses, buyTotal, buyWinRate, sellWins, sellLosses, sellTotal, sellWinRate, bestDirection, advantage, pairBreakdown };
}

// ─── Component Props ─────────────────────────────────────────────────────────

interface ArrowInterpretationEngineProps {
  /** Auto-populate from screenshot analysis */
  detectedSignal?: 'BUY' | 'SELL' | 'NO_SIGNAL';
  detectedPair?: string;
  detectedConfidence?: number;
  /** Callback when trade is logged */
  onTradeLogged?: () => void;
}

// ─── Main Component ──────────────────────────────────────────────────────────

const ArrowInterpretationEngine: React.FC<ArrowInterpretationEngineProps> = ({
  detectedSignal,
  detectedPair,
  detectedConfidence,
  onTradeLogged,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showPairBreakdown, setShowPairBreakdown] = useState(false);

  // Trade logging state
  const [arrowColor, setArrowColor] = useState<'red' | 'green' | 'none'>(
    detectedSignal === 'BUY' ? 'green' : detectedSignal === 'SELL' ? 'red' : 'none'
  );
  const [tradeResult, setTradeResult] = useState<'WIN' | 'LOSS'>('WIN');
  const [logPair, setLogPair] = useState(detectedPair || '');
  const [isLogging, setIsLogging] = useState(false);
  const [logMessage, setLogMessage] = useState('');

  // Analytics state
  const [recentTrades, setRecentTrades] = useState<AITradeLogEntry[]>([]);
  const [loading, setLoading] = useState(false);

  // Update from props
  useEffect(() => {
    if (detectedSignal === 'BUY') setArrowColor('green');
    else if (detectedSignal === 'SELL') setArrowColor('red');
    if (detectedPair) setLogPair(detectedPair);
  }, [detectedSignal, detectedPair]);

  // Fetch recent trades for analytics
  const fetchTrades = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('log-trade-result', {
        body: { mode: 'analyze' },
      });
      if (error) throw error;
      const d = data?.data || data;
      if (d?.success && d.recentTrades) {
        setRecentTrades(d.recentTrades);
      }
    } catch (err) {
      console.warn('Failed to fetch trades for arrow analytics:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (expanded) fetchTrades();
  }, [expanded, fetchTrades]);

  // Compute interpretation
  const interpretation = useMemo(() => interpretArrow(arrowColor, tradeResult), [arrowColor, tradeResult]);

  // Compute direction stats
  const dirStats = useMemo(() => calculateDirectionStats(recentTrades), [recentTrades]);

  // Log trade with arrow interpretation
  const handleLogTrade = async () => {
    if (!logPair.trim()) return;
    setIsLogging(true);
    setLogMessage('');
    try {
      const { direction, record } = interpretArrow(arrowColor, tradeResult);
      const { data, error } = await supabase.functions.invoke('log-trade-result', {
        body: {
          mode: 'log',
          pair: logPair.trim(),
          direction: direction === 'NONE' ? (tradeResult === 'WIN' ? 'BUY' : 'SELL') : direction,
          result: tradeResult,
          entry_time: new Date().toISOString(),
          notes: `Arrow: ${arrowColor} | Record: ${record} | Confidence: ${detectedConfidence || 'N/A'}% | Source: screenshot`,
        },
      });
      if (error) throw error;
      const d = data?.data || data;
      if (d?.success) {
        setLogMessage(`Logged: ${record} on ${logPair} (${d.patternClassification})`);
        fetchTrades();
        onTradeLogged?.();
      }
    } catch (err: any) {
      setLogMessage(`Error: ${err.message || 'Failed to log'}`);
    } finally {
      setIsLogging(false);
    }
  };

  return (
    <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500/20 to-pink-500/20 border border-orange-500/30 flex items-center justify-center">
            <Crosshair className="w-4.5 h-4.5 text-orange-400" />
          </div>
          <div className="text-left">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              Arrow Interpretation Engine
              <span className="px-1.5 py-0.5 bg-orange-500/20 border border-orange-500/30 rounded text-[8px] text-orange-400 font-bold uppercase">v6</span>
            </div>
            <div className="text-[10px] text-gray-500">
              Arrow = Direction only | Outcome logged separately
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {detectedSignal && detectedSignal !== 'NO_SIGNAL' && (
            <div className={`px-2 py-0.5 rounded-full border text-[9px] font-bold ${
              detectedSignal === 'BUY'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : 'bg-red-500/10 border-red-500/20 text-red-400'
            }`}>
              {detectedSignal === 'BUY' ? 'GREEN' : 'RED'} Arrow
            </div>
          )}
          {expanded ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </div>
      </button>

      {/* Quick Status (always visible when collapsed) */}
      {!expanded && detectedSignal && detectedSignal !== 'NO_SIGNAL' && (
        <div className="px-5 pb-3 flex items-center gap-2 flex-wrap">
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border ${
            detectedSignal === 'BUY'
              ? 'bg-emerald-500/10 border-emerald-500/20'
              : 'bg-red-500/10 border-red-500/20'
          }`}>
            {detectedSignal === 'BUY' ? (
              <ArrowUpCircle className="w-3 h-3 text-emerald-400" />
            ) : (
              <ArrowDownCircle className="w-3 h-3 text-red-400" />
            )}
            <span className={`text-[9px] font-bold ${detectedSignal === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
              {detectedSignal} detected
            </span>
          </div>
          <div className="text-[9px] text-gray-500">
            Log WIN/LOSS after trade expires
          </div>
        </div>
      )}

      {/* Expanded Content */}
      {expanded && (
        <div className="px-5 pb-5 space-y-4">

          {/* ─── Arrow Interpretation Rules ─────────────────────────────── */}
          <div>
            <button
              onClick={() => setShowRules(!showRules)}
              className="flex items-center gap-2 text-[10px] text-orange-400 hover:text-orange-300 transition-colors mb-2 font-bold uppercase tracking-wider"
            >
              <Layers className="w-3 h-3" />
              {showRules ? 'Hide' : 'Show'} Interpretation Rules
              {showRules ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {showRules && (
              <div className="space-y-2.5">
                {/* Rule 1 */}
                <div className="p-3 bg-orange-500/5 border border-orange-500/15 rounded-xl">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-5 h-5 rounded bg-orange-500/20 flex items-center justify-center">
                      <span className="text-[9px] font-black text-orange-400">1</span>
                    </div>
                    <span className="text-[10px] font-bold text-orange-400">Arrow Purpose</span>
                  </div>
                  <p className="text-[10px] text-gray-400 leading-relaxed pl-7">
                    The arrow on the screenshot only indicates the <span className="text-white font-bold">trade entry direction</span>.
                    It does <span className="text-red-400 font-bold">NOT</span> indicate the outcome (win/loss).
                  </p>
                </div>

                {/* Rule 2 */}
                <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-5 h-5 rounded bg-orange-500/20 flex items-center justify-center">
                      <span className="text-[9px] font-black text-orange-400">2</span>
                    </div>
                    <span className="text-[10px] font-bold text-orange-400">Arrow Color Mapping</span>
                  </div>
                  <div className="pl-7 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-red-500 flex items-center justify-center">
                        <ArrowDownCircle className="w-2.5 h-2.5 text-white" />
                      </div>
                      <span className="text-[10px] text-gray-300">Red Arrow</span>
                      <ArrowRight className="w-3 h-3 text-gray-600" />
                      <span className="text-[10px] text-red-400 font-bold">SELL</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded-full bg-emerald-500 flex items-center justify-center">
                        <ArrowUpCircle className="w-2.5 h-2.5 text-white" />
                      </div>
                      <span className="text-[10px] text-gray-300">Green Arrow</span>
                      <ArrowRight className="w-3 h-3 text-gray-600" />
                      <span className="text-[10px] text-emerald-400 font-bold">BUY</span>
                    </div>
                  </div>
                </div>

                {/* Rule 3 */}
                <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-5 h-5 rounded bg-orange-500/20 flex items-center justify-center">
                      <span className="text-[9px] font-black text-orange-400">3</span>
                    </div>
                    <span className="text-[10px] font-bold text-orange-400">Outcome Handling</span>
                  </div>
                  <div className="pl-7 space-y-1">
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="text-red-400">SELL</span>
                      <span className="text-gray-600">+</span>
                      <span className="text-emerald-400">WIN</span>
                      <ArrowRight className="w-3 h-3 text-gray-600" />
                      <span className="text-emerald-400 font-bold">Successful SELL</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="text-red-400">SELL</span>
                      <span className="text-gray-600">+</span>
                      <span className="text-red-400">LOSS</span>
                      <ArrowRight className="w-3 h-3 text-gray-600" />
                      <span className="text-red-400 font-bold">Failed SELL</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="text-emerald-400">BUY</span>
                      <span className="text-gray-600">+</span>
                      <span className="text-emerald-400">WIN</span>
                      <ArrowRight className="w-3 h-3 text-gray-600" />
                      <span className="text-emerald-400 font-bold">Successful BUY</span>
                    </div>
                    <div className="flex items-center gap-2 text-[10px]">
                      <span className="text-emerald-400">BUY</span>
                      <span className="text-gray-600">+</span>
                      <span className="text-red-400">LOSS</span>
                      <ArrowRight className="w-3 h-3 text-gray-600" />
                      <span className="text-red-400 font-bold">Failed BUY</span>
                    </div>
                  </div>
                </div>

                {/* Rule 4 */}
                <div className="p-3 bg-violet-500/5 border border-violet-500/15 rounded-xl">
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-5 h-5 rounded bg-violet-500/20 flex items-center justify-center">
                      <span className="text-[9px] font-black text-violet-400">4</span>
                    </div>
                    <span className="text-[10px] font-bold text-violet-400">Learning & Analysis</span>
                  </div>
                  <p className="text-[10px] text-gray-400 leading-relaxed pl-7">
                    AI uses <span className="text-white font-bold">direction + result</span> together for strategy learning.
                    It analyzes which entries (BUY or SELL) perform best under various conditions.
                    <span className="text-amber-400 font-bold"> DO NOT</span> assume arrow color equals outcome.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* ─── Screenshot Trade Result Logger ────────────────────────── */}
          <div className="p-4 bg-gradient-to-br from-orange-500/5 to-pink-500/5 border border-orange-500/15 rounded-xl">
            <div className="flex items-center gap-2 mb-3">
              <Eye className="w-4 h-4 text-orange-400" />
              <span className="text-[10px] text-orange-400 uppercase tracking-wider font-bold">Log Screenshot Trade Result</span>
              <span className="px-1.5 py-0.5 bg-orange-500/20 rounded text-[8px] font-bold text-orange-400">v6</span>
            </div>

            {/* Arrow Color Selection */}
            <div className="mb-3">
              <label className="text-[9px] text-gray-500 uppercase tracking-wider mb-1.5 block font-bold">Arrow Color (Direction)</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setArrowColor('green')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    arrowColor === 'green'
                      ? 'bg-emerald-500/20 border-2 border-emerald-500/50 text-emerald-400'
                      : 'bg-white/[0.02] border border-white/10 text-gray-500 hover:text-gray-300'
                  }`}
                >
                  <ArrowUpCircle className="w-4 h-4" />
                  GREEN = BUY
                </button>
                <button
                  onClick={() => setArrowColor('red')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    arrowColor === 'red'
                      ? 'bg-red-500/20 border-2 border-red-500/50 text-red-400'
                      : 'bg-white/[0.02] border border-white/10 text-gray-500 hover:text-gray-300'
                  }`}
                >
                  <ArrowDownCircle className="w-4 h-4" />
                  RED = SELL
                </button>
              </div>
            </div>

            {/* Trade Result */}
            <div className="mb-3">
              <label className="text-[9px] text-gray-500 uppercase tracking-wider mb-1.5 block font-bold">Trade Outcome</label>
              <div className="flex gap-2">
                <button
                  onClick={() => setTradeResult('WIN')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    tradeResult === 'WIN'
                      ? 'bg-emerald-500/20 border-2 border-emerald-500/50 text-emerald-400'
                      : 'bg-white/[0.02] border border-white/10 text-gray-500 hover:text-gray-300'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  WIN
                </button>
                <button
                  onClick={() => setTradeResult('LOSS')}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all ${
                    tradeResult === 'LOSS'
                      ? 'bg-red-500/20 border-2 border-red-500/50 text-red-400'
                      : 'bg-white/[0.02] border border-white/10 text-gray-500 hover:text-gray-300'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  LOSS
                </button>
              </div>
            </div>

            {/* Interpretation Preview */}
            <div className={`mb-3 p-3 rounded-xl border ${
              interpretation.record.startsWith('Successful')
                ? 'bg-emerald-500/10 border-emerald-500/20'
                : interpretation.record.startsWith('Failed')
                  ? 'bg-red-500/10 border-red-500/20'
                  : 'bg-white/[0.02] border-white/5'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Crosshair className={`w-3.5 h-3.5 ${
                    interpretation.record.startsWith('Successful') ? 'text-emerald-400' : 'text-red-400'
                  }`} />
                  <span className="text-[10px] text-gray-500 uppercase">Interpretation</span>
                </div>
                <span className={`text-xs font-bold ${
                  interpretation.record.startsWith('Successful') ? 'text-emerald-400' : 'text-red-400'
                }`}>
                  {interpretation.record}
                </span>
              </div>
              <div className="mt-1.5 text-[9px] text-gray-500">
                {arrowColor === 'green' ? 'Green' : arrowColor === 'red' ? 'Red' : 'No'} arrow = {interpretation.direction} direction | Result: {tradeResult}
              </div>
            </div>

            {/* Pair + Submit */}
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={logPair}
                onChange={e => setLogPair(e.target.value)}
                placeholder="Pair (e.g. EUR/USD OTC)"
                className="flex-1 px-3 py-2 bg-[#0a0e17] border border-white/10 rounded-lg text-[11px] text-white placeholder-gray-600 focus:outline-none focus:border-orange-500/50"
              />
              <button
                onClick={handleLogTrade}
                disabled={isLogging || !logPair.trim() || arrowColor === 'none'}
                className="px-4 py-2 bg-gradient-to-r from-orange-500 to-pink-500 text-white text-[11px] font-bold rounded-lg hover:from-orange-400 hover:to-pink-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {isLogging ? <Loader2 className="w-3 h-3 animate-spin" /> : <BookOpen className="w-3 h-3" />}
                Log Trade
              </button>
            </div>
            {logMessage && (
              <div className={`mt-2 text-[10px] ${logMessage.startsWith('Error') ? 'text-red-400' : 'text-emerald-400'}`}>
                {logMessage}
              </div>
            )}
          </div>

          {/* ─── Direction Performance Analytics ───────────────────────── */}
          <div>
            <button
              onClick={() => setShowAnalytics(!showAnalytics)}
              className="w-full flex items-center justify-between mb-2"
            >
              <div className="flex items-center gap-2">
                <BarChart3 className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">Direction Performance</span>
              </div>
              {showAnalytics ? <ChevronUp className="w-3.5 h-3.5 text-gray-500" /> : <ChevronDown className="w-3.5 h-3.5 text-gray-500" />}
            </button>

            {showAnalytics && (
              <div className="space-y-3">
                {loading ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="w-5 h-5 text-cyan-400 animate-spin" />
                  </div>
                ) : (
                  <>
                    {/* BUY vs SELL Comparison */}
                    <div className="grid grid-cols-2 gap-3">
                      {/* BUY Stats */}
                      <div className="p-3 bg-emerald-500/5 border border-emerald-500/15 rounded-xl">
                        <div className="flex items-center gap-2 mb-2">
                          <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
                          <span className="text-[10px] text-emerald-400 font-bold uppercase">BUY</span>
                          {dirStats.bestDirection === 'BUY' && (
                            <span className="px-1 py-0.5 bg-emerald-500/20 rounded text-[7px] font-bold text-emerald-400">BEST</span>
                          )}
                        </div>
                        <div className="text-2xl font-black text-emerald-400 font-mono">{dirStats.buyWinRate}%</div>
                        <div className="text-[9px] text-gray-500 mt-1">
                          {dirStats.buyWins}W / {dirStats.buyLosses}L ({dirStats.buyTotal} trades)
                        </div>
                        <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${dirStats.buyWinRate}%` }} />
                        </div>
                      </div>

                      {/* SELL Stats */}
                      <div className="p-3 bg-red-500/5 border border-red-500/15 rounded-xl">
                        <div className="flex items-center gap-2 mb-2">
                          <ArrowDownCircle className="w-4 h-4 text-red-400" />
                          <span className="text-[10px] text-red-400 font-bold uppercase">SELL</span>
                          {dirStats.bestDirection === 'SELL' && (
                            <span className="px-1 py-0.5 bg-red-500/20 rounded text-[7px] font-bold text-red-400">BEST</span>
                          )}
                        </div>
                        <div className="text-2xl font-black text-red-400 font-mono">{dirStats.sellWinRate}%</div>
                        <div className="text-[9px] text-gray-500 mt-1">
                          {dirStats.sellWins}W / {dirStats.sellLosses}L ({dirStats.sellTotal} trades)
                        </div>
                        <div className="mt-2 h-1.5 bg-white/5 rounded-full overflow-hidden">
                          <div className="h-full bg-red-400 rounded-full" style={{ width: `${dirStats.sellWinRate}%` }} />
                        </div>
                      </div>
                    </div>

                    {/* Direction Advantage */}
                    {dirStats.advantage > 0 && (dirStats.buyTotal + dirStats.sellTotal) > 2 && (
                      <div className={`p-3 rounded-xl border ${
                        dirStats.bestDirection === 'BUY'
                          ? 'bg-emerald-500/5 border-emerald-500/15'
                          : 'bg-red-500/5 border-red-500/15'
                      }`}>
                        <div className="flex items-center gap-2">
                          <Brain className={`w-4 h-4 ${dirStats.bestDirection === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`} />
                          <div>
                            <div className={`text-[10px] font-bold ${dirStats.bestDirection === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
                              AI Insight: {dirStats.bestDirection} has +{dirStats.advantage}% advantage
                            </div>
                            <div className="text-[9px] text-gray-500">
                              {dirStats.bestDirection} entries perform better under current conditions
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Per-Pair Breakdown */}
                    <div>
                      <button
                        onClick={() => setShowPairBreakdown(!showPairBreakdown)}
                        className="flex items-center gap-2 text-[10px] text-gray-400 hover:text-white transition-colors mb-2"
                      >
                        <Target className="w-3 h-3" />
                        {showPairBreakdown ? 'Hide' : 'Show'} Per-Pair Direction Breakdown
                        {showPairBreakdown ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>
                      {showPairBreakdown && Object.keys(dirStats.pairBreakdown).length > 0 && (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto">
                          {Object.entries(dirStats.pairBreakdown)
                            .sort((a, b) => (b[1].buyCount + b[1].sellCount) - (a[1].buyCount + a[1].sellCount))
                            .map(([pair, stats]) => (
                              <div key={pair} className="flex items-center gap-2 px-3 py-2 bg-white/[0.02] rounded-lg text-[10px]">
                                <span className="text-gray-400 font-mono min-w-[100px] truncate">{pair}</span>
                                <div className="flex-1 flex items-center gap-3">
                                  <div className="flex items-center gap-1">
                                    <ArrowUpCircle className="w-2.5 h-2.5 text-emerald-400" />
                                    <span className={`font-bold ${stats.buyWR >= 60 ? 'text-emerald-400' : stats.buyWR > 0 ? 'text-amber-400' : 'text-gray-600'}`}>
                                      {stats.buyWR}%
                                    </span>
                                    <span className="text-gray-600">({stats.buyCount})</span>
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <ArrowDownCircle className="w-2.5 h-2.5 text-red-400" />
                                    <span className={`font-bold ${stats.sellWR >= 60 ? 'text-emerald-400' : stats.sellWR > 0 ? 'text-amber-400' : 'text-gray-600'}`}>
                                      {stats.sellWR}%
                                    </span>
                                    <span className="text-gray-600">({stats.sellCount})</span>
                                  </div>
                                </div>
                                {(stats.buyCount > 0 && stats.sellCount > 0) && (
                                  <span className={`text-[8px] font-bold px-1 py-0.5 rounded ${
                                    stats.buyWR > stats.sellWR
                                      ? 'bg-emerald-500/20 text-emerald-400'
                                      : stats.sellWR > stats.buyWR
                                        ? 'bg-red-500/20 text-red-400'
                                        : 'bg-gray-500/20 text-gray-400'
                                  }`}>
                                    {stats.buyWR > stats.sellWR ? 'BUY' : stats.sellWR > stats.buyWR ? 'SELL' : 'EQUAL'}
                                  </span>
                                )}
                              </div>
                            ))}
                        </div>
                      )}
                    </div>

                    {/* Refresh */}
                    <button
                      onClick={fetchTrades}
                      disabled={loading}
                      className="w-full flex items-center justify-center gap-2 py-2 bg-white/[0.03] border border-white/5 rounded-xl text-[10px] text-gray-400 hover:text-white hover:bg-white/[0.05] transition-all"
                    >
                      <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                      Refresh Analytics
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* ─── AI Learning Note ──────────────────────────────────────── */}
          <div className="p-3 bg-violet-500/5 border border-violet-500/15 rounded-xl">
            <div className="flex items-start gap-2">
              <Brain className="w-4 h-4 text-violet-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="text-[10px] font-bold text-violet-400 mb-0.5">How AI Uses This Data</div>
                <p className="text-[9px] text-gray-400 leading-relaxed">
                  Every logged trade teaches the AI which <span className="text-white font-bold">direction</span> (BUY/SELL) works best for each pair.
                  The system learns to <span className="text-emerald-400 font-bold">favor the winning direction</span> and
                  <span className="text-red-400 font-bold"> avoid the losing direction</span> under similar market conditions.
                  This is fully automatable — screenshot → arrow detection → direction → pair with result → AI learning.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ArrowInterpretationEngine;

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createChart, ColorType, CrosshairMode, LineStyle } from 'lightweight-charts';
import type { IChartApi, UTCTimestamp } from 'lightweight-charts';
import { supabase } from '@/lib/supabase';
import { useAppContext } from '@/contexts/AppContext';
import { OTC_PAIRS, OTC_PAIR_CATEGORIES, OTC_PAIR_ROI } from '@/data/constants';

import { SmartMoneyBadge, FalseSignalBadge } from './SmartMoneyBadge';
import {
  ChevronDown, RefreshCw, Loader2, Clock, TrendingUp, TrendingDown,
  Activity, Zap, BarChart3, Eye, EyeOff, Maximize2, Minimize2,
  Radio, AlertCircle, ArrowUpCircle, ArrowDownCircle, Settings2,
  Shield, AlertTriangle
} from 'lucide-react';

interface CandleData { time: number; open: number; high: number; low: number; close: number; volume: number; }
interface IndicatorPoint { time: number; value: number; }
interface ChartSignal {
  time: number; direction: 'BUY' | 'SELL'; price: number; strength: number; demarker: number;
  smartMoney?: { detected: boolean; type: string; description: string; confidence: number; indicators: string[] };
  falseSignal?: { detected: boolean; type: string; description: string; risk: 'low' | 'medium' | 'high'; reasons: string[] };
}
interface ChartData {
  success: boolean; pair: string; timeframe: string; candles: CandleData[];
  ema9: IndicatorPoint[]; tma7: IndicatorPoint[]; demarker: IndicatorPoint[];
  signals: ChartSignal[]; currentPrice: number;
}

const TIMEFRAMES = [
  { label: '1m', value: '1m' },
  { label: '5m', value: '5m' },
  { label: '15m', value: '15m' },
];

const PAIR_CATEGORIES = OTC_PAIR_CATEGORIES;



const ChartScreen: React.FC = () => {
  const { currentSignal } = useAppContext();
  const [selectedPair, setSelectedPair] = useState(OTC_PAIRS[0]);

  const [selectedTimeframe, setSelectedTimeframe] = useState('1m');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState(30);
  const [isLoading, setIsLoading] = useState(false);
  const [chartData, setChartData] = useState<ChartData | null>(null);
  const [error, setError] = useState('');
  const [showPairDropdown, setShowPairDropdown] = useState(false);
  const [showEMA, setShowEMA] = useState(true);
  const [showTMA, setShowTMA] = useState(true);
  const [showSignals, setShowSignals] = useState(true);
  const [showDemarker, setShowDemarker] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [crosshairData, setCrosshairData] = useState<any>(null);
  const [pairSearch, setPairSearch] = useState('');
  const [selectedChartSignal, setSelectedChartSignal] = useState<ChartSignal | null>(null);

  const mainChartContainerRef = useRef<HTMLDivElement>(null);
  const demarkerChartContainerRef = useRef<HTMLDivElement>(null);
  const mainChartRef = useRef<IChartApi | null>(null);
  const demarkerChartRef = useRef<IChartApi | null>(null);
  const ema9SeriesRef = useRef<any>(null);
  const tma7SeriesRef = useRef<any>(null);
  const autoRefreshTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchChartData = useCallback(async (showLoader = true) => {
    if (showLoader) setIsLoading(true);
    setError('');
    try {
      const { data, error: fnError } = await supabase.functions.invoke('get-otc-chart-data', {
        body: { pair: selectedPair, timeframe: selectedTimeframe, count: 200 },
      });
      if (fnError) throw fnError;
      const responseData = data?.data || data;
      if (responseData?.success) {
        setChartData(responseData);
        setLastRefresh(new Date());
      } else {
        setError(responseData?.error || 'Failed to load chart data');
      }
    } catch (err: any) {
      console.warn('Chart data fetch error:', err);
      setError('Failed to load chart data. Retrying...');
    } finally {
      setIsLoading(false);
    }
  }, [selectedPair, selectedTimeframe]);

  // Main chart
  useEffect(() => {
    if (!mainChartContainerRef.current || !chartData) return;
    if (mainChartRef.current) { mainChartRef.current.remove(); mainChartRef.current = null; }
    const container = mainChartContainerRef.current;
    const chart = createChart(container, {
      layout: { background: { type: ColorType.Solid, color: '#0d1117' }, textColor: '#6b7280', fontSize: 11 },
      grid: { vertLines: { color: 'rgba(255,255,255,0.03)' }, horzLines: { color: 'rgba(255,255,255,0.03)' } },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: 'rgba(245,158,11,0.3)', width: 1, style: LineStyle.Dashed, labelBackgroundColor: '#f59e0b' },
        horzLine: { color: 'rgba(245,158,11,0.3)', width: 1, style: LineStyle.Dashed, labelBackgroundColor: '#f59e0b' },
      },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.05)', scaleMargins: { top: 0.05, bottom: 0.05 } },
      timeScale: { borderColor: 'rgba(255,255,255,0.05)', timeVisible: true, secondsVisible: false, rightOffset: 5, barSpacing: 8 },
      width: container.clientWidth,
      height: isFullscreen ? window.innerHeight - 280 : 480,
    });
    mainChartRef.current = chart;

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#10b981', downColor: '#ef4444',
      borderUpColor: '#10b981', borderDownColor: '#ef4444',
      wickUpColor: '#10b981', wickDownColor: '#ef4444',
    });
    candleSeries.setData(chartData.candles.map(c => ({ time: c.time as UTCTimestamp, open: c.open, high: c.high, low: c.low, close: c.close })));

    if (showEMA) {
      const s = chart.addLineSeries({ color: '#f59e0b', lineWidth: 2, lineStyle: LineStyle.Solid, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      s.setData(chartData.ema9.map(p => ({ time: p.time as UTCTimestamp, value: p.value })));
      ema9SeriesRef.current = s;
    }
    if (showTMA) {
      const s = chart.addLineSeries({ color: '#3b82f6', lineWidth: 2, lineStyle: LineStyle.Solid, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
      s.setData(chartData.tma7.map(p => ({ time: p.time as UTCTimestamp, value: p.value })));
      tma7SeriesRef.current = s;
    }

    // Signal markers with smart money / false signal coloring
    if (showSignals && chartData.signals.length > 0) {
      const markers: any[] = chartData.signals.map(sig => {
        let color = sig.direction === 'BUY' ? '#10b981' : '#ef4444';
        let text = `${sig.direction} (${sig.strength}%)`;

        if (sig.smartMoney?.detected) {
          color = '#06b6d4';
          text = `SM ${sig.direction} (${sig.strength}%)`;
        }
        if (sig.falseSignal?.detected) {
          if (sig.falseSignal.risk === 'high') {
            color = '#f97316';
            text = `FS! ${sig.direction} (${sig.strength}%)`;
          } else if (sig.falseSignal.risk === 'medium') {
            color = '#eab308';
            text = `FS ${sig.direction} (${sig.strength}%)`;
          }
        }

        return {
          time: sig.time as UTCTimestamp,
          position: sig.direction === 'BUY' ? 'belowBar' : 'aboveBar',
          color,
          shape: sig.smartMoney?.detected ? 'circle' : sig.direction === 'BUY' ? 'arrowUp' : 'arrowDown',
          text,
        };
      });

      if (currentSignal && currentSignal.pair === selectedPair) {
        const entryTime = Math.floor(new Date(currentSignal.entryTime).getTime() / 1000);
        markers.push({
          time: entryTime as UTCTimestamp,
          position: currentSignal.direction === 'BUY' ? 'belowBar' : 'aboveBar',
          color: '#f59e0b', shape: 'circle',
          text: `ACTIVE ${currentSignal.direction} ENTRY`,
        });
      }
      markers.sort((a, b) => (a.time as number) - (b.time as number));
      candleSeries.setMarkers(markers);
    }

    chart.subscribeCrosshairMove((param: any) => {
      if (!param.time || !param.seriesData) { setCrosshairData(null); return; }
      const cv = param.seriesData.get(candleSeries) as any;
      const ev = ema9SeriesRef.current ? param.seriesData.get(ema9SeriesRef.current) as any : null;
      const tv = tma7SeriesRef.current ? param.seriesData.get(tma7SeriesRef.current) as any : null;
      const timeNum = param.time as number;
      const dm = chartData.demarker.find(d => d.time === timeNum);
      if (cv) {
        const date = new Date(timeNum * 1000);
        setCrosshairData({
          time: date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
          open: cv.open, high: cv.high, low: cv.low, close: cv.close,
          ind1: ev?.value || 0, ind2: tv?.value || 0, osc: dm?.value || 0,
        });
      }
    });
    chart.timeScale().fitContent();
    const handleResize = () => { if (mainChartContainerRef.current && mainChartRef.current) mainChartRef.current.applyOptions({ width: mainChartContainerRef.current.clientWidth }); };
    window.addEventListener('resize', handleResize);
    return () => { window.removeEventListener('resize', handleResize); if (mainChartRef.current) { mainChartRef.current.remove(); mainChartRef.current = null; } };
  }, [chartData, showEMA, showTMA, showSignals, isFullscreen, currentSignal, selectedPair]);

  // Oscillator chart
  useEffect(() => {
    if (!demarkerChartContainerRef.current || !chartData || !showDemarker) return;
    if (demarkerChartRef.current) { demarkerChartRef.current.remove(); demarkerChartRef.current = null; }
    const container = demarkerChartContainerRef.current;
    const chart = createChart(container, {
      layout: { background: { type: ColorType.Solid, color: '#0d1117' }, textColor: '#6b7280', fontSize: 10 },
      grid: { vertLines: { color: 'rgba(255,255,255,0.02)' }, horzLines: { color: 'rgba(255,255,255,0.02)' } },
      crosshair: { mode: CrosshairMode.Normal, vertLine: { color: 'rgba(245,158,11,0.2)', width: 1, style: LineStyle.Dashed, labelVisible: false }, horzLine: { color: 'rgba(245,158,11,0.2)', width: 1, style: LineStyle.Dashed, labelBackgroundColor: '#a855f7' } },
      rightPriceScale: { borderColor: 'rgba(255,255,255,0.05)', scaleMargins: { top: 0.1, bottom: 0.1 } },
      timeScale: { borderColor: 'rgba(255,255,255,0.05)', timeVisible: true, secondsVisible: false, visible: false },
      width: container.clientWidth, height: 120,
    });
    demarkerChartRef.current = chart;
    const ds = chart.addLineSeries({ color: '#a855f7', lineWidth: 2, priceLineVisible: false, lastValueVisible: true });
    ds.setData(chartData.demarker.map(p => ({ time: p.time as UTCTimestamp, value: p.value })));
    const ob = chart.addLineSeries({ color: 'rgba(239,68,68,0.4)', lineWidth: 1, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    ob.setData(chartData.demarker.map(p => ({ time: p.time as UTCTimestamp, value: 70 })));
    const os = chart.addLineSeries({ color: 'rgba(16,185,129,0.4)', lineWidth: 1, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    os.setData(chartData.demarker.map(p => ({ time: p.time as UTCTimestamp, value: 30 })));
    chart.timeScale().fitContent();
    if (mainChartRef.current) {
      mainChartRef.current.timeScale().subscribeVisibleLogicalRangeChange((range: any) => { if (range && demarkerChartRef.current) demarkerChartRef.current.timeScale().setVisibleLogicalRange(range); });
      chart.timeScale().subscribeVisibleLogicalRangeChange((range: any) => { if (range && mainChartRef.current) mainChartRef.current.timeScale().setVisibleLogicalRange(range); });
    }
    const handleResize = () => { if (demarkerChartContainerRef.current && demarkerChartRef.current) demarkerChartRef.current.applyOptions({ width: demarkerChartContainerRef.current.clientWidth }); };
    window.addEventListener('resize', handleResize);
    return () => { window.removeEventListener('resize', handleResize); if (demarkerChartRef.current) { demarkerChartRef.current.remove(); demarkerChartRef.current = null; } };
  }, [chartData, showDemarker]);

  useEffect(() => { fetchChartData(); }, [fetchChartData]);

  useEffect(() => {
    if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current);
    if (autoRefresh) autoRefreshTimerRef.current = setInterval(() => fetchChartData(false), refreshInterval * 1000);
    return () => { if (autoRefreshTimerRef.current) clearInterval(autoRefreshTimerRef.current); };
  }, [autoRefresh, refreshInterval, fetchChartData]);

  useEffect(() => {
    const h = (e: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowPairDropdown(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const formatPrice = (price: number) => {
    if (!price) return '—';
    if (selectedPair.includes('JPY')) return price.toFixed(3);
    if (selectedPair.includes('BTC') || selectedPair.includes('ETH')) return price.toFixed(2);
    return price.toFixed(5);
  };

  const lastCandle = chartData?.candles[chartData.candles.length - 1];
  const prevCandle = chartData?.candles[chartData.candles.length - 2];
  const priceChange = lastCandle && prevCandle ? lastCandle.close - prevCandle.close : 0;
  const priceChangePct = prevCandle ? (priceChange / prevCandle.close) * 100 : 0;
  const isUp = priceChange >= 0;
  const lastEma = chartData?.ema9[chartData.ema9.length - 1];
  const lastTma = chartData?.tma7[chartData.tma7.length - 1];
  const lastDem = chartData?.demarker[chartData.demarker.length - 1];
  const filteredPairs = pairSearch ? OTC_PAIRS.filter(p => p.toLowerCase().includes(pairSearch.toLowerCase())) : OTC_PAIRS;

  const smartMoneySignals = chartData?.signals.filter(s => s.smartMoney?.detected) || [];
  const falseSignalWarnings = chartData?.signals.filter(s => s.falseSignal?.detected) || [];

  return (
    <div className={`space-y-4 ${isFullscreen ? 'fixed inset-0 z-50 bg-[#0a0e17] p-4 overflow-y-auto' : ''}`}>
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center">
            <BarChart3 className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">OTC Chart Viewer</h1>
            <p className="text-xs text-gray-500">Real-time candlestick charts with AI overlays</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {smartMoneySignals.length > 0 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-cyan-500/10 border border-cyan-500/20 rounded-xl">
              <Shield className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-[10px] font-bold text-cyan-400">{smartMoneySignals.length} Smart Money</span>
            </div>
          )}
          {falseSignalWarnings.length > 0 && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-orange-500/10 border border-orange-500/20 rounded-xl">
              <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
              <span className="text-[10px] font-bold text-orange-400">{falseSignalWarnings.length} Warnings</span>
            </div>
          )}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-all ${autoRefresh ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-white/[0.02] border-white/5'}`}>
            <Radio className={`w-3.5 h-3.5 ${autoRefresh ? 'text-emerald-400 animate-pulse' : 'text-gray-600'}`} />
            <span className={`text-xs font-medium ${autoRefresh ? 'text-emerald-400' : 'text-gray-600'}`}>Auto {refreshInterval}s</span>
            <button onClick={() => setAutoRefresh(!autoRefresh)} className="text-[10px] text-gray-400 hover:text-white font-medium">{autoRefresh ? 'Off' : 'On'}</button>
          </div>
          <button onClick={() => setIsFullscreen(!isFullscreen)} className="p-2 bg-white/[0.03] border border-white/5 rounded-xl text-gray-400 hover:text-white transition-all">
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={() => fetchChartData()} disabled={isLoading} className="flex items-center gap-2 px-3 py-2 bg-white/[0.03] border border-white/5 rounded-xl text-sm text-gray-400 hover:text-white transition-all disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-[#111827] border border-white/5 rounded-2xl p-3">
        <div className="relative" ref={dropdownRef}>
          <button onClick={() => setShowPairDropdown(!showPairDropdown)} className="flex items-center gap-2 px-4 py-2.5 bg-[#0a0e17] border border-white/10 rounded-xl text-white font-mono text-sm hover:border-amber-500/30 transition-all min-w-[180px]">
            <Activity className="w-4 h-4 text-amber-400" />
            <span className="font-semibold">{selectedPair}</span>
            <ChevronDown className={`w-4 h-4 text-gray-500 ml-auto transition-transform ${showPairDropdown ? 'rotate-180' : ''}`} />
          </button>
          {showPairDropdown && (
            <div className="absolute top-full left-0 mt-1 w-72 bg-[#1a1f2e] border border-white/10 rounded-xl shadow-2xl shadow-black/50 z-50 max-h-80 overflow-hidden">
              <div className="p-2 border-b border-white/5">
                <input type="text" value={pairSearch} onChange={(e) => setPairSearch(e.target.value)} placeholder="Search pairs..." className="w-full px-3 py-2 bg-[#0a0e17] border border-white/10 rounded-lg text-white text-xs focus:outline-none focus:border-amber-500/50" autoFocus />
              </div>
              <div className="overflow-y-auto max-h-64">
                {Object.entries(PAIR_CATEGORIES).map(([category, pairs]) => {
                  const filtered = pairs.filter(p => filteredPairs.includes(p));
                  if (filtered.length === 0) return null;
                  return (
                    <div key={category}>
                      <div className="px-3 py-1.5 text-[10px] text-gray-500 uppercase tracking-wider font-semibold bg-white/[0.02]">{category}</div>
                      {filtered.map(pair => (
                        <button key={pair} onClick={() => { setSelectedPair(pair); setShowPairDropdown(false); setPairSearch(''); }}
                          className={`w-full text-left px-3 py-2 text-xs font-mono hover:bg-white/5 transition-colors flex items-center justify-between ${pair === selectedPair ? 'bg-amber-500/10 text-amber-400' : 'text-gray-300'}`}>
                          <span>{pair}</span>
                          {pair === selectedPair && <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 bg-[#0a0e17] border border-white/10 rounded-xl p-1">
          {TIMEFRAMES.map(tf => (
            <button key={tf.value} onClick={() => setSelectedTimeframe(tf.value)}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${selectedTimeframe === tf.value ? 'bg-amber-500 text-black' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
              {tf.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 ml-auto flex-wrap">
          <button onClick={() => setShowEMA(!showEMA)} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${showEMA ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30' : 'bg-white/[0.02] text-gray-500 border border-white/5'}`}>
            <div className="w-3 h-0.5 rounded-full bg-amber-400" /> Signal Line A
          </button>
          <button onClick={() => setShowTMA(!showTMA)} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${showTMA ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30' : 'bg-white/[0.02] text-gray-500 border border-white/5'}`}>
            <div className="w-3 h-0.5 rounded-full bg-blue-400" /> Signal Line B
          </button>

          <button onClick={() => setShowSignals(!showSignals)} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${showSignals ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-white/[0.02] text-gray-500 border border-white/5'}`}>
            {showSignals ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />} Signals
          </button>
          <button onClick={() => setShowDemarker(!showDemarker)} className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${showDemarker ? 'bg-purple-500/15 text-purple-400 border border-purple-500/30' : 'bg-white/[0.02] text-gray-500 border border-white/5'}`}>
            <div className="w-3 h-0.5 rounded-full bg-purple-400" /> Oscillator
          </button>
        </div>
      </div>

      {/* Price Info */}
      {chartData && lastCandle && (
        <div className="flex flex-wrap items-center gap-3 bg-[#111827] border border-white/5 rounded-2xl p-3">
          <div className="flex items-center gap-3">
            <div>
              <div className="text-[10px] text-gray-500 uppercase tracking-wider">Price</div>
              <div className={`text-xl font-bold font-mono ${isUp ? 'text-emerald-400' : 'text-red-400'}`}>{formatPrice(lastCandle.close)}</div>
            </div>
            <div className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-bold ${isUp ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
              {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {isUp ? '+' : ''}{formatPrice(priceChange)} ({priceChangePct.toFixed(3)}%)
            </div>
          </div>
          <div className="h-8 w-px bg-white/5 hidden sm:block" />
          <div className="grid grid-cols-4 gap-3">
            <div><div className="text-[9px] text-gray-600 uppercase">Open</div><div className="text-xs font-mono text-gray-300">{formatPrice(lastCandle.open)}</div></div>
            <div><div className="text-[9px] text-gray-600 uppercase">High</div><div className="text-xs font-mono text-emerald-400">{formatPrice(lastCandle.high)}</div></div>
            <div><div className="text-[9px] text-gray-600 uppercase">Low</div><div className="text-xs font-mono text-red-400">{formatPrice(lastCandle.low)}</div></div>
            <div><div className="text-[9px] text-gray-600 uppercase">Close</div><div className="text-xs font-mono text-gray-300">{formatPrice(lastCandle.close)}</div></div>
          </div>
          <div className="h-8 w-px bg-white/5 hidden sm:block" />
          <div className="grid grid-cols-3 gap-3">
            <div><div className="text-[9px] text-amber-400/60 uppercase">Signal A</div><div className="text-xs font-mono text-amber-400">{lastEma ? formatPrice(lastEma.value) : '—'}</div></div>
            <div><div className="text-[9px] text-blue-400/60 uppercase">Signal B</div><div className="text-xs font-mono text-blue-400">{lastTma ? formatPrice(lastTma.value) : '—'}</div></div>
            <div><div className="text-[9px] text-purple-400/60 uppercase">Oscillator</div><div className={`text-xs font-mono ${lastDem ? (lastDem.value > 70 ? 'text-red-400' : lastDem.value < 30 ? 'text-emerald-400' : 'text-purple-400') : 'text-gray-500'}`}>{lastDem ? lastDem.value.toFixed(2) : '—'}</div></div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            {lastRefresh && <div className="flex items-center gap-1 text-[10px] text-gray-600"><Clock className="w-3 h-3" />{lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>}
            {autoRefresh && <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />}
          </div>
        </div>
      )}

      {/* Active Signal Banner */}
      {currentSignal && currentSignal.pair === selectedPair && (
        <div className={`rounded-xl border overflow-hidden ${currentSignal.direction === 'BUY' ? 'border-emerald-500/30' : 'border-red-500/30'}`}>
          <div className={`flex items-center gap-3 px-4 py-3 ${currentSignal.direction === 'BUY' ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
            {currentSignal.direction === 'BUY' ? <ArrowUpCircle className="w-5 h-5 text-emerald-400" /> : <ArrowDownCircle className="w-5 h-5 text-red-400" />}
            <div className="flex-1">
              <div className={`text-sm font-bold ${currentSignal.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>Active {currentSignal.direction} Signal — {currentSignal.pair}</div>
              <div className="text-[10px] text-gray-400">Strength: {currentSignal.strength}% | Entry marked on chart</div>
            </div>
            <div className="flex items-center gap-2">
              <SmartMoneyBadge smartMoney={currentSignal.smartMoney} compact />
              <FalseSignalBadge falseSignal={currentSignal.falseSignal} compact />
              <div className={`px-3 py-1.5 rounded-lg text-xs font-bold ${currentSignal.direction === 'BUY' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>{currentSignal.strength}%</div>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl">
          <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" /><span className="text-sm text-red-400">{error}</span>
          <button onClick={() => fetchChartData()} className="ml-auto text-xs text-red-400 hover:text-red-300 font-medium">Retry</button>
        </div>
      )}

      {/* Crosshair */}
      {crosshairData && (
        <div className="flex flex-wrap items-center gap-4 px-3 py-2 bg-[#0d1117] border border-white/5 rounded-xl text-[10px]">
          <span className="text-gray-500">{crosshairData.time} (UTC+2)</span>
          <span className="text-gray-400">O: <span className="font-mono text-white">{formatPrice(crosshairData.open)}</span></span>
          <span className="text-gray-400">H: <span className="font-mono text-emerald-400">{formatPrice(crosshairData.high)}</span></span>
          <span className="text-gray-400">L: <span className="font-mono text-red-400">{formatPrice(crosshairData.low)}</span></span>
          <span className="text-gray-400">C: <span className="font-mono text-white">{formatPrice(crosshairData.close)}</span></span>
          {crosshairData.ind1 > 0 && <span className="text-amber-400">Fast: <span className="font-mono">{formatPrice(crosshairData.ind1)}</span></span>}
          {crosshairData.ind2 > 0 && <span className="text-blue-400">Slow: <span className="font-mono">{formatPrice(crosshairData.ind2)}</span></span>}
          {crosshairData.osc > 0 && <span className="text-purple-400">Osc: <span className="font-mono">{crosshairData.osc.toFixed(2)}</span></span>}
        </div>
      )}

      {/* Main Chart */}
      <div className="bg-[#0d1117] border border-white/5 rounded-2xl overflow-hidden relative">
        {isLoading && !chartData && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0d1117] z-10">
            <div className="flex flex-col items-center gap-3"><Loader2 className="w-8 h-8 text-amber-400 animate-spin" /><span className="text-sm text-gray-400">Loading chart data...</span></div>
          </div>
        )}
        {isLoading && chartData && (
          <div className="absolute top-3 right-3 z-10 flex items-center gap-2 px-2 py-1 bg-amber-500/20 rounded-lg">
            <Loader2 className="w-3 h-3 text-amber-400 animate-spin" /><span className="text-[10px] text-amber-400">Updating...</span>
          </div>
        )}
        <div ref={mainChartContainerRef} className="w-full" style={{ minHeight: isFullscreen ? 'calc(100vh - 280px)' : '480px' }} />
      </div>

      {/* Oscillator Sub-Chart */}
      {showDemarker && (
        <div className="bg-[#0d1117] border border-white/5 rounded-2xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 border-b border-white/5">
            <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-purple-400" /><span className="text-[10px] text-gray-400 font-medium">Momentum Oscillator</span></div>
            <div className="flex items-center gap-3 text-[10px]"><span className="text-red-400/60">Overbought: 70</span><span className="text-emerald-400/60">Oversold: 30</span></div>
          </div>
          <div ref={demarkerChartContainerRef} className="w-full" style={{ height: '120px' }} />
        </div>
      )}

      {/* Detected Signals */}
      {chartData && chartData.signals.length > 0 && showSignals && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <Zap className="w-4 h-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">Detected Signals</h3>
            <div className="flex items-center gap-2 ml-auto">
              {smartMoneySignals.length > 0 && (
                <span className="text-[10px] text-cyan-400 font-medium">{smartMoneySignals.length} SM</span>
              )}
              {falseSignalWarnings.length > 0 && (
                <span className="text-[10px] text-orange-400 font-medium">{falseSignalWarnings.length} FS</span>
              )}
              <span className="text-[10px] text-gray-500">{chartData.signals.length} signals</span>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {chartData.signals.map((sig, i) => {
              const date = new Date(sig.time * 1000);
              const hasSmartMoney = sig.smartMoney?.detected;
              const hasFalseSignal = sig.falseSignal?.detected;
              const isSelected = selectedChartSignal?.time === sig.time;

              return (
                <div
                  key={i}
                  onClick={() => setSelectedChartSignal(isSelected ? null : sig)}
                  className={`relative p-3 rounded-xl border cursor-pointer transition-all hover:scale-[1.01] ${
                    hasSmartMoney && !hasFalseSignal
                      ? 'bg-cyan-500/5 border-cyan-500/20 hover:border-cyan-500/40'
                      : hasFalseSignal && sig.falseSignal?.risk === 'high'
                      ? 'bg-red-500/5 border-red-500/20 hover:border-red-500/40'
                      : hasFalseSignal
                      ? 'bg-orange-500/5 border-orange-500/20 hover:border-orange-500/40'
                      : sig.direction === 'BUY'
                      ? 'bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40'
                      : 'bg-red-500/5 border-red-500/20 hover:border-red-500/40'
                  }`}
                >
                  {(hasSmartMoney || hasFalseSignal) && (
                    <div className="flex items-center gap-1.5 mb-2">
                      {hasSmartMoney && (
                        <div className="flex items-center gap-1 px-1.5 py-0.5 bg-cyan-500/20 rounded-md">
                          <Shield className="w-2.5 h-2.5 text-cyan-400" />
                          <span className="text-[8px] font-bold text-cyan-400">SMART MONEY</span>
                        </div>
                      )}
                      {hasFalseSignal && (
                        <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-md ${
                          sig.falseSignal?.risk === 'high' ? 'bg-red-500/20' :
                          sig.falseSignal?.risk === 'medium' ? 'bg-orange-500/20' : 'bg-yellow-500/20'
                        }`}>
                          <AlertTriangle className={`w-2.5 h-2.5 ${
                            sig.falseSignal?.risk === 'high' ? 'text-red-400' :
                            sig.falseSignal?.risk === 'medium' ? 'text-orange-400' : 'text-yellow-400'
                          }`} />
                          <span className={`text-[8px] font-bold uppercase ${
                            sig.falseSignal?.risk === 'high' ? 'text-red-400' :
                            sig.falseSignal?.risk === 'medium' ? 'text-orange-400' : 'text-yellow-400'
                          }`}>{sig.falseSignal?.risk} RISK</span>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex items-center gap-3">
                    {sig.direction === 'BUY' ? <ArrowUpCircle className="w-5 h-5 text-emerald-400 flex-shrink-0" /> : <ArrowDownCircle className="w-5 h-5 text-red-400 flex-shrink-0" />}
                    <div className="flex-1 min-w-0">
                      <div className={`text-xs font-bold ${sig.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>{sig.direction}</div>
                      <div className="text-[10px] text-gray-500">{date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} UTC+2</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-bold text-white font-mono">{sig.strength}%</div>
                      <div className="text-[10px] text-gray-500">@ {formatPrice(sig.price)}</div>
                    </div>
                  </div>

                  {isSelected && (
                    <div className="mt-3 pt-3 border-t border-white/5 space-y-2">
                      {hasSmartMoney && sig.smartMoney && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <Shield className="w-3 h-3 text-cyan-400" />
                            <span className="text-[10px] font-bold text-cyan-400">
                              {sig.smartMoney.type.replace(/_/g, ' ')} — {sig.smartMoney.confidence}% confidence
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-400 leading-relaxed">{sig.smartMoney.description}</p>
                        </div>
                      )}
                      {hasFalseSignal && sig.falseSignal && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <AlertTriangle className={`w-3 h-3 ${
                              sig.falseSignal.risk === 'high' ? 'text-red-400' :
                              sig.falseSignal.risk === 'medium' ? 'text-orange-400' : 'text-yellow-400'
                            }`} />
                            <span className={`text-[10px] font-bold ${
                              sig.falseSignal.risk === 'high' ? 'text-red-400' :
                              sig.falseSignal.risk === 'medium' ? 'text-orange-400' : 'text-yellow-400'
                            }`}>
                              {sig.falseSignal.type.replace(/_/g, ' ')} — {sig.falseSignal.risk} risk
                            </span>
                          </div>
                          <p className="text-[10px] text-gray-400 leading-relaxed">{sig.falseSignal.description}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Settings */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3"><Settings2 className="w-4 h-4 text-gray-400" /><h3 className="text-sm font-semibold text-white">Chart Settings</h3></div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-[10px] text-gray-500 uppercase tracking-wider mb-1.5 block">Refresh Interval</label>
            <div className="flex items-center gap-1">
              {[15, 30, 60].map(sec => (
                <button key={sec} onClick={() => setRefreshInterval(sec)} className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${refreshInterval === sec ? 'bg-amber-500 text-black' : 'bg-white/[0.03] text-gray-400 hover:text-white border border-white/5'}`}>{sec}s</button>
              ))}
            </div>
          </div>
          <div><label className="text-[10px] text-gray-500 uppercase tracking-wider mb-1.5 block">Source</label><div className="py-2 px-3 bg-white/[0.03] border border-white/5 rounded-lg text-xs text-gray-300 flex items-center gap-2"><div className={`w-1.5 h-1.5 rounded-full ${chartData?.dataSource === 'live' ? 'bg-emerald-400' : 'bg-amber-400'}`} />{chartData?.dataSource === 'live' ? 'Pocket Option Live' : 'Simulated Data'}</div></div>

        </div>
      </div>

      {/* Chart Legend */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Eye className="w-4 h-4 text-gray-400" />
          <h3 className="text-sm font-semibold text-white">Signal Legend</h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="flex items-center gap-2 px-3 py-2 bg-emerald-500/5 border border-emerald-500/10 rounded-lg">
            <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
            <div>
              <div className="text-[10px] font-bold text-emerald-400">BUY Signal</div>
              <div className="text-[9px] text-gray-500">Bullish entry</div>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 bg-cyan-500/5 border border-cyan-500/10 rounded-lg">
            <Shield className="w-4 h-4 text-cyan-400" />
            <div>
              <div className="text-[10px] font-bold text-cyan-400">Smart Money</div>
              <div className="text-[9px] text-gray-500">Institutional flow</div>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 bg-orange-500/5 border border-orange-500/10 rounded-lg">
            <AlertTriangle className="w-4 h-4 text-orange-400" />
            <div>
              <div className="text-[10px] font-bold text-orange-400">False Signal</div>
              <div className="text-[9px] text-gray-500">Warning detected</div>
            </div>
          </div>
          <div className="flex items-center gap-2 px-3 py-2 bg-amber-500/5 border border-amber-500/10 rounded-lg">
            <div className="w-4 h-4 rounded-full border-2 border-amber-400 flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            </div>
            <div>
              <div className="text-[10px] font-bold text-amber-400">Active Entry</div>
              <div className="text-[9px] text-gray-500">Current signal</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChartScreen;

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { usePlatform, QuotexSignal } from '@/contexts/PlatformContext';
import { supabase } from '@/lib/supabase';
import { APP_NAME, APP_TAGLINE, COPYRIGHT_TEXT, IP_NOTICE, LOGO_IMAGE, PLATFORM_CONFIG, SIGNAL_LIMITS, SCREENSHOT_LIMITS, SUBSCRIPTION_PLANS, PLAN_TOOLTIPS, TradingPlatform, isOwnerAccount, getTradeSize, getTierClassification, getMartingaleEntry } from '@/data/constants';

import WelcomeScreen from './WelcomeScreen';
import { LoginScreen, RegisterScreen } from './AuthScreens';
import PaymentScreen from './PaymentScreen';
import SubscriptionScreen from './SubscriptionScreen';
import AdminDashboard from './AdminDashboard';
import CustomerSupportScreen from './CustomerSupportScreen';
import ShareAppButton from './ShareAppButton';
import WebSocketFeedPanel from './WebSocketFeedPanel';
import TradeResultsTracker from './TradeResultsTracker';
import PushAlertSystem from './PushAlertSystem';
import { DualPairDisplay } from './SignalEntryCountdown';
import { CapitalManagerWidget, SignalEntryBadge } from './CapitalManager';
import CapitalManager from './CapitalManager';
import { Upload, Camera, RefreshCw, Power, Shield, Zap, LogOut, Settings, CreditCard, Headphones, ChevronDown, Timer, Share2, Info, Monitor, AlertTriangle, CheckCircle2, DollarSign, ArrowLeft } from 'lucide-react';


// ─── Entry validity constants ───
const ENTRY_WINDOW_SECONDS = 30; // 30-second entry window

// ─── Check if a signal's entry window is still valid ───
function isSignalEntryValid(signal: { identifiedAt?: number }): boolean {
  if (!signal.identifiedAt) return false;
  const elapsed = Date.now() - signal.identifiedAt;
  return elapsed < ENTRY_WINDOW_SECONDS * 1000; // entry is valid if less than 30s have passed
}

// ─── Get remaining entry seconds for a signal ───
function getEntrySecondsRemaining(signal: { identifiedAt?: number }): number {
  if (!signal.identifiedAt) return 0;
  return Math.max(0, ENTRY_WINDOW_SECONDS - Math.floor((Date.now() - signal.identifiedAt) / 1000));
}




// ─── Signal type from edge function ───
interface EngineSignal {
  id: string;
  pair: string;
  direction: 'BUY' | 'SELL';
  strength: number;
  winProbability: number;
  crossoverQuality: string;
  pairROI: number;
  expiry: string;
  expirySeconds: number;
  confidence: number;
  engine: string;
  entryTime: string;
  timestamp: string;
  identifiedAt?: number; // when signal was first identified
  source?: 'edge' | 'local' | 'screenshot'; // signal source
}

// ─── Signal Timer Data for countdown component ───
interface SignalTimerData {
  id: string;
  pair: string;
  direction: 'BUY' | 'SELL';
  confidence: number;
  roi: number;
  expiry: string;
  engine: string;
  identifiedAt: number;
}

// ─── Convert EngineSignal to SignalTimerData ───
function toTimerData(sig: EngineSignal): SignalTimerData {
  return {
    id: sig.id,
    pair: sig.pair,
    direction: sig.direction,
    confidence: sig.confidence || sig.winProbability || sig.strength || 0,
    roi: sig.pairROI || 0,
    expiry: sig.expiry || '1 min',
    engine: sig.engine || 'pocket_option',
    identifiedAt: sig.identifiedAt || Date.now(),
  };
}

// ─── Convert QuotexSignal (from PO engine) to EngineSignal ───
function poSignalToEngineSignal(sig: QuotexSignal, engine: string): EngineSignal {
  return {
    id: sig.id,
    pair: sig.pair,
    direction: sig.direction,
    strength: sig.crossover.strength,
    winProbability: sig.confidence,
    crossoverQuality: sig.crossover.freshCrossover ? 'fresh' : 'standard',
    expiry: sig.expiry,
    expirySeconds: sig.expiry === '30 sec' ? 30 : sig.expiry === '1 min' ? 60 : 180,

    confidence: sig.confidence,
    engine,
    entryTime: new Date().toLocaleTimeString(),
    timestamp: sig.timestamp,
    identifiedAt: Date.now(),
    source: 'local',
  };
}


// ─── Screenshot Scanner — FIXED: feeds results into PO engine ───
const ScreenshotScanner: React.FC<{ onSignalDetected?: (sig: EngineSignal) => void }> = ({ onSignalDetected }) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<{ signal: string; confidence: number; pair: string } | null>(null);
  const [error, setError] = useState('');
  const [injected, setInjected] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { pocketOptionExpiry, activePlatform } = usePlatform();

  const handleUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const valid = ['image/png', 'image/jpeg', 'image/jpg'];
    if (!valid.includes(file.type)) { setError('Only PNG/JPG/JPEG allowed'); return; }
    setAnalyzing(true); setError(''); setResult(null); setInjected(false);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((res, rej) => {
        reader.onload = () => res(reader.result as string);
        reader.onerror = rej;
        reader.readAsDataURL(file);
      });
      const { data, error: fnErr } = await supabase.functions.invoke('analyze-screenshot', {
        body: { imageBase64: base64, timeframe: '1m', uploadTimestamp: new Date().toISOString() },
      });
      if (fnErr) throw fnErr;
      const responseData = data?.data || data;
      const analysis = responseData?.analysis || responseData;
      if (analysis && analysis.signal) {
        const sig = analysis.signal || 'NO_SIGNAL';
        const conf = analysis.confidence || 0;
        const pair = analysis.pair || 'Unknown';
        setResult({ signal: sig, confidence: conf, pair });

        // ═══ FIX: Feed screenshot result into PO/QX engine ═══
        if ((sig === 'BUY' || sig === 'SELL') && conf >= 50) {
          const now = Date.now();
          const engineSignal: EngineSignal = {
            id: `ss-${now}-${Math.random().toString(36).substr(2, 4)}`,
            pair,
            direction: sig as 'BUY' | 'SELL',
            strength: conf,
            winProbability: conf,
            crossoverQuality: conf >= 80 ? 'strong' : 'standard',
            pairROI: 85,
            expiry: activePlatform === 'pocket_option' ? pocketOptionExpiry : '3 min',
            expirySeconds: activePlatform === 'pocket_option' ? (pocketOptionExpiry === '30 sec' ? 30 : pocketOptionExpiry === '1 min' ? 60 : 180) : 180,

            confidence: conf,
            engine: activePlatform,
            entryTime: new Date().toLocaleTimeString(),
            timestamp: new Date().toISOString(),
            identifiedAt: now,
            source: 'screenshot',
          };
          // Notify parent to add to signal display
          onSignalDetected?.(engineSignal);
          setInjected(true);
        }
      } else {
        setError('Analysis failed. Try again.');
      }
    } catch (err: any) {
      setError(err.message || 'Screenshot analysis failed');
    } finally {
      setAnalyzing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }, [activePlatform, pocketOptionExpiry, onSignalDetected]);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <h3 className="text-sm font-semibold text-gray-300 uppercase tracking-wider mb-4 flex items-center gap-2">
        <Camera className="w-4 h-4" /> Screenshot Scan
        <span className="px-1.5 py-0.5 bg-violet-500/15 border border-violet-500/25 rounded text-[8px] font-bold text-violet-400 uppercase">
          Engine Connected
        </span>
      </h3>
      <label className={`flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all ${analyzing ? 'border-blue-500/50 bg-blue-500/5' : 'border-white/10 hover:border-white/30 hover:bg-white/[0.03]'}`}>
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/jpg" onChange={handleUpload} className="hidden" disabled={analyzing} />
        {analyzing ? (
          <><RefreshCw className="w-8 h-8 text-blue-400 animate-spin" /><span className="text-sm text-blue-400">Analyzing with AI + PO Engine...</span></>
        ) : (
          <><Upload className="w-8 h-8 text-gray-500" /><span className="text-sm text-gray-400">Upload PNG / JPG / JPEG</span></>
        )}
      </label>
      {error && <p className="mt-3 text-xs text-red-400">{error}</p>}
      {result && (
        <div className={`mt-4 p-4 rounded-xl border ${result.signal === 'BUY' ? 'border-emerald-500/30 bg-emerald-500/10' : result.signal === 'SELL' ? 'border-red-500/30 bg-red-500/10' : 'border-gray-500/30 bg-gray-500/10'}`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400">{result.pair}</p>
              <p className={`text-2xl font-black ${result.signal === 'BUY' ? 'text-emerald-400' : result.signal === 'SELL' ? 'text-red-400' : 'text-gray-400'}`}>
                {result.signal}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-gray-400">Confidence</p>
              <p className="text-2xl font-black text-white">{result.confidence}%</p>
            </div>
          </div>
          {injected && (result.signal === 'BUY' || result.signal === 'SELL') && (
            <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-violet-500/10 border border-violet-500/20 rounded-lg">
              <CheckCircle2 className="w-3.5 h-3.5 text-violet-400" />
              <span className="text-[10px] text-violet-400 font-bold">Signal injected into {activePlatform === 'pocket_option' ? 'PO' : 'QX'} engine signal window</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};


// ─── Daily Signal Allocation Widget ───
const DailySignalAllocation: React.FC<{ isAdmin: boolean; planId: string; signalsUsedToday: number }> = ({ isAdmin, planId, signalsUsedToday }) => {
  const [showTooltip, setShowTooltip] = useState(false);
  const currentPlan = SUBSCRIPTION_PLANS.find(p => p.id === planId) || SUBSCRIPTION_PLANS[0];
  const tooltip = PLAN_TOOLTIPS[planId];
  const signalLimit = isAdmin ? 999999 : (SIGNAL_LIMITS[planId] || 12);
  const screenshotLimit = isAdmin ? 999999 : (SCREENSHOT_LIMITS[planId] || 12);
  const signalsRemaining = isAdmin ? 999999 : Math.max(0, signalLimit - signalsUsedToday);
  const signalPct = isAdmin ? 100 : Math.min(100, (signalsUsedToday / signalLimit) * 100);

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Monitor className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">Daily Signal Allocation</h3>
          <span className="px-2 py-0.5 bg-amber-500/15 border border-amber-500/25 rounded-md text-[9px] font-bold text-amber-400 uppercase">
            {isAdmin ? 'OWNER' : currentPlan.planLabel || currentPlan.name}
          </span>
        </div>
        {tooltip && (
          <div className="relative">
            <button
              onClick={() => setShowTooltip(!showTooltip)}
              className="p-1.5 rounded-lg hover:bg-white/5 text-gray-500 hover:text-amber-400 transition-colors"
            >
              <Info className="w-4 h-4" />
            </button>
            {showTooltip && (
              <div className="absolute right-0 top-full mt-1 w-72 p-3 bg-[#1a1f2e] border border-amber-500/20 rounded-xl shadow-2xl z-50">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <p className="text-[11px] text-gray-300 leading-relaxed">{tooltip.text}</p>
                </div>
                <button onClick={() => setShowTooltip(false)} className="mt-2 text-[10px] text-gray-500 hover:text-white">Dismiss</button>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="text-[10px] text-gray-500 mb-4">
        Signals are allocated <span className="text-amber-400 font-bold">independently per platform</span>. Resets daily at 00:00 server time.
      </p>

      {/* Per-Platform Allocation Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
        {/* Pocket Option */}
        <div className="bg-amber-500/5 border border-amber-500/15 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2.5">
            <div className="w-2 h-2 rounded-full bg-amber-400" />
            <span className="text-xs font-bold text-amber-400">Pocket Option</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400 flex items-center gap-1"><Camera className="w-3 h-3" /> Screenshots</span>
              <span className="text-[10px] font-bold text-white font-mono">{isAdmin ? '\u221E' : screenshotLimit}/day</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400 flex items-center gap-1"><Zap className="w-3 h-3" /> Auto Signals</span>
              <span className="text-[10px] font-bold text-white font-mono">{isAdmin ? '\u221E' : signalLimit}/day</span>
            </div>
          </div>
        </div>

        {/* Quotex */}
        <div className="bg-cyan-500/5 border border-cyan-500/15 rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2.5">
            <div className="w-2 h-2 rounded-full bg-cyan-400" />
            <span className="text-xs font-bold text-cyan-400">Quotex</span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400 flex items-center gap-1"><Camera className="w-3 h-3" /> Screenshots</span>
              <span className="text-[10px] font-bold text-white font-mono">{isAdmin ? '\u221E' : screenshotLimit}/day</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400 flex items-center gap-1"><Zap className="w-3 h-3" /> Auto Signals</span>
              <span className="text-[10px] font-bold text-white font-mono">{isAdmin ? '\u221E' : signalLimit}/day</span>
            </div>
          </div>
        </div>
      </div>

      {/* Usage Progress */}
      {!isAdmin && (
        <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] text-gray-500">Signals Used Today</span>
            <span className="text-[10px] font-bold text-white font-mono">{signalsUsedToday} / {signalLimit}</span>
          </div>
          <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${signalPct >= 90 ? 'bg-red-500' : signalPct >= 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
              style={{ width: `${signalPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[9px] text-gray-600">{signalsRemaining} remaining</span>
            <span className="text-[9px] text-gray-600">Resets at 00:00 UTC</span>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Main AppLayout ───
const AppLayout: React.FC = () => {
  const { screen, setScreen, isLoggedIn, user, isAdmin, logout, signalsUsedToday } = useAppContext();
  const {
    activePlatform, setActivePlatform,
    pocketOptionScan, pocketOptionState,
    quotexScan, quotexState,
    pocketOptionExpiry,
  } = usePlatform();
  const [signals, setSignals] = useState<EngineSignal[]>([]);
  const [scanning, setScanning] = useState(false);
  const [autoScan, setAutoScan] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [entryExpiredIds, setEntryExpiredIds] = useState<Set<string>>(new Set());
  const [displayExpiredIds, setDisplayExpiredIds] = useState<Set<string>>(new Set());
  // Pocket Option timeframe state: '30 sec', '1 min' or '3 min'
  const [poTimeframe, setPoTimeframe] = useState<'30 sec' | '1 min' | '3 min'>('1 min');
  const autoScanRef = useRef(false);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runScanRef = useRef<() => Promise<void>>();
  const lastLocalSignalIdsRef = useRef<Set<string>>(new Set());

  // ═══════════════════════════════════════════════════════════════
  // 60-SECOND DISPLAY LOCK — prevents early removal or replacement
  // ═══════════════════════════════════════════════════════════════
  const displayLockedUntilRef = useRef<number>(0); // timestamp when lock expires
  const queuedSignalsRef = useRef<EngineSignal[]>([]); // signals waiting for lock to expire

  // Check if display window is currently locked
  const isDisplayLocked = useCallback((): boolean => {
    return Date.now() < displayLockedUntilRef.current;
  }, []);

  // Set new signals with 60-second lock + entry validity check
  const setSignalsWithLock = useCallback((newSignals: EngineSignal[]) => {
    if (newSignals.length === 0) return;

    if (isDisplayLocked()) {
      // ═══ LOCKED: Queue only signals with valid entry time ═══
      const validQueued = newSignals.filter(s => isSignalEntryValid(s));
      if (validQueued.length > 0) {
        queuedSignalsRef.current = validQueued;
        const remainingSecs = getEntrySecondsRemaining(validQueued[0]);
        setScanStatus(
          `Signal queued (${validQueued[0].pair} ${validQueued[0].direction}, entry: ${remainingSecs}s left) — display locked for ${Math.ceil((displayLockedUntilRef.current - Date.now()) / 1000)}s`
        );
      } else {
        // All incoming signals have expired entry — discard them
        setScanStatus(
          `Signal discarded — entry time lapsed. Display locked for ${Math.ceil((displayLockedUntilRef.current - Date.now()) / 1000)}s`
        );
      }
      return;
    }

    // ═══ UNLOCKED: Only accept signals with valid entry time ═══
    const now = Date.now();
    const signalsWithTimestamp = newSignals.map(s => ({
      ...s,
      identifiedAt: s.identifiedAt || now,
    }));
    // Filter for signals that still have a valid entry window
    const validSignals = signalsWithTimestamp.filter(s => isSignalEntryValid(s));
    if (validSignals.length === 0) {
      // All signals have expired entry — discard and scan for fresh ones
      setScanStatus('Signal entry time lapsed — discarded. Scanning for fresh signal...');
      if (autoScanRef.current) {
        runScanRef.current?.();
      }
      return;
    }
    setSignals(validSignals);
    setEntryExpiredIds(new Set());
    setDisplayExpiredIds(new Set());
    displayLockedUntilRef.current = now + 60000; // Lock for exactly 60 seconds
    queuedSignalsRef.current = []; // Clear queue since we just accepted signals
  }, [isDisplayLocked]);


  useEffect(() => { autoScanRef.current = autoScan; }, [autoScan]);

  const engineKey = activePlatform === 'pocket_option' ? 'pocket_option' : 'quotex';
  const config = PLATFORM_CONFIG[engineKey];

  // Get current expiry display based on engine
  const currentExpiry = activePlatform === 'pocket_option' ? poTimeframe : '3 min';
  const currentExpirySeconds = activePlatform === 'pocket_option'
    ? (poTimeframe === '30 sec' ? 30 : poTimeframe === '1 min' ? 60 : 180)
    : 180; // Quotex fixed 3 min = 180 seconds


  // ─── Timer Data for DualPairDisplay ───
  // IMPORTANT: Do NOT filter out display-expired signals here.
  // The DualPairDisplay component manages the full 60s display lifecycle internally.
  // Signals stay in the list until the lock expires and handleAllExpired clears them.
  const timerSignals: SignalTimerData[] = signals.map(s => toTimerData(s));


  // ─── Entry expired handler (30s) ───
  const handleEntryExpired = useCallback((signalId: string) => {
    setEntryExpiredIds(prev => new Set(prev).add(signalId));
  }, []);

  // ─── Display expired handler (60s) — does NOT remove signal early ───
  const handleDisplayExpired = useCallback((signalId: string) => {
    setDisplayExpiredIds(prev => new Set(prev).add(signalId));
    // Do NOT remove signal from display — it stays until the full 60s window ends
  }, []);

  // ═══ FIX: Bridge PO/QX engine signals to main display ═══
  // Watch for new signals from the local engine and inject them into the signal window
  const currentEngineState = activePlatform === 'pocket_option' ? pocketOptionState : quotexState;
  useEffect(() => {
    if (!autoScan) return;
    const engineSignals = currentEngineState.signals;
    if (engineSignals.length === 0) return;

    // Check for new signals we haven't seen
    const newSignals = engineSignals.filter(s => !lastLocalSignalIdsRef.current.has(s.id));
    if (newSignals.length === 0) return;

    // Track these signal IDs
    newSignals.forEach(s => lastLocalSignalIdsRef.current.add(s.id));

    // Convert to EngineSignal format
    const now = Date.now();
    const converted = newSignals.slice(0, 2).map(s => poSignalToEngineSignal(s, engineKey));

    // ═══ USE LOCK-AWARE SETTER — will queue if display is locked ═══
    setSignalsWithLock(converted);

    if (!isDisplayLocked()) {
      setScanStatus(`Local engine detected ${newSignals.length} signal(s) — ${newSignals[0].pair} ${newSignals[0].direction}`);
    }
  }, [currentEngineState.signals, autoScan, engineKey, setSignalsWithLock, isDisplayLocked]);

  // ─── Screenshot signal injection handler ───
  const handleScreenshotSignal = useCallback((sig: EngineSignal) => {
    // ═══ USE LOCK-AWARE SETTER — will queue if display is locked ═══
    setSignalsWithLock([sig]);

    if (!isDisplayLocked()) {
      setScanStatus(`Screenshot signal: ${sig.pair} ${sig.direction} (${sig.confidence}%)`);
    } else {
      setScanStatus(`Screenshot signal queued — display locked for ${Math.ceil((displayLockedUntilRef.current - Date.now()) / 1000)}s`);
    }
  }, [setSignalsWithLock, isDisplayLocked]);

  // ─── Scan for signals — tries edge function first, falls back to local engine ───
  const runScan = useCallback(async () => {
    setScanning(true);

    // ═══ If display is locked, don't clear signals — just scan in background ═══
    if (!isDisplayLocked()) {
      setScanStatus('Scanning...');
    } else {
      setScanStatus(`Scanning (display locked — ${Math.ceil((displayLockedUntilRef.current - Date.now()) / 1000)}s remaining)...`);
    }

    let foundFromEdge = false;
    try {
      const { data, error } = await supabase.functions.invoke('generate-signal', {
        body: {
          engine: engineKey,
          timeframe: currentExpiry,
          expirySeconds: currentExpirySeconds,
        },
      });
      if (error) throw error;
      const resp = data;
      const now = Date.now();
      if (resp?.success && resp.signals?.length > 0) {
        const mappedSignals = resp.signals.slice(0, 2).map((sig: EngineSignal) => ({
          ...sig,
          expiry: currentExpiry,
          expirySeconds: currentExpirySeconds,
          identifiedAt: now,
          engine: engineKey,
          source: 'edge' as const,
        }));
        // ═══ USE LOCK-AWARE SETTER — will queue if display is locked ═══
        setSignalsWithLock(mappedSignals);
        if (!isDisplayLocked()) {
          setScanStatus(`Found ${resp.signals.length} signal(s) from ${resp.totalScanned} pairs`);
        }
        foundFromEdge = true;
      }
    } catch (err: any) {
      console.warn('Edge function scan failed, falling back to local engine:', err.message);
    }

    // ═══ FIX: Fallback to local PO/QX engine scan if edge function fails ═══
    if (!foundFromEdge) {
      if (!isDisplayLocked()) {
        setScanStatus('Using local engine scan...');
      }
      try {
        if (activePlatform === 'pocket_option') {
          pocketOptionScan();
        } else {
          quotexScan();
        }
        // Local engine signals will be picked up by the useEffect bridge above
        if (!isDisplayLocked()) {
          setScanStatus('Local engine scanning — waiting for crossover signals...');
        }
      } catch (localErr: any) {
        setScanStatus('Scan in progress — monitoring for signals...');
      }
    }

    setScanning(false);
  }, [engineKey, currentExpiry, currentExpirySeconds, activePlatform, pocketOptionScan, quotexScan, setSignalsWithLock, isDisplayLocked]);

  // Keep ref updated
  useEffect(() => { runScanRef.current = runScan; }, [runScan]);

  // ═══════════════════════════════════════════════════════════════
  // HANDLE ALL EXPIRED — 60s window complete
  // RULE: Only display a queued signal if its entry time is still valid.
  //       Discard any queued signal whose 30s entry window has lapsed.
  //       If no valid queued signals remain, scan for a fresh signal.
  // ═══════════════════════════════════════════════════════════════
  const handleAllExpired = useCallback(() => {
    // ═══ UNLOCK the display window ═══
    displayLockedUntilRef.current = 0;

    // Check if there are queued signals waiting
    if (queuedSignalsRef.current.length > 0) {
      const queued = queuedSignalsRef.current;
      queuedSignalsRef.current = [];

      // ═══ ENTRY VALIDITY CHECK: Only keep signals with valid entry time ═══
      const validSignals = queued.filter(s => isSignalEntryValid(s));
      const discardedCount = queued.length - validSignals.length;

      if (validSignals.length > 0) {
        // Display valid queued signals (keep original identifiedAt for accurate countdown)
        setSignalsWithLock(validSignals);
        const remainingSecs = getEntrySecondsRemaining(validSignals[0]);
        setScanStatus(
          `Queued signal displayed: ${validSignals[0].pair} ${validSignals[0].direction} (entry: ${remainingSecs}s left)` +
          (discardedCount > 0 ? ` — ${discardedCount} stale signal(s) discarded` : '')
        );
        return;
      }

      // ═══ ALL QUEUED SIGNALS EXPIRED — discard and scan for fresh ones ═══
      setScanStatus(
        `${discardedCount} queued signal(s) discarded — entry time lapsed. Scanning for fresh signal...`
      );
      // Fall through to rescan below
    }

    // No valid queued signals — rescan or clear
    setSignals([]);
    setEntryExpiredIds(new Set());
    setDisplayExpiredIds(new Set());

    if (autoScanRef.current) {
      setScanStatus(prev => prev || '60s window complete — rescanning...');
      runScanRef.current?.();
    } else {
      setScanStatus('60s window complete. Press START to scan again.');
    }
  }, [setSignalsWithLock]);

  // ═══════════════════════════════════════════════════════════════
  // PERIODIC QUEUE PRUNING — removes expired-entry signals from queue
  // Runs every 5 seconds while display is locked and auto scan is active
  // ═══════════════════════════════════════════════════════════════
  useEffect(() => {
    if (!autoScan) return;
    const pruneInterval = setInterval(() => {
      if (queuedSignalsRef.current.length === 0) return;
      const before = queuedSignalsRef.current.length;
      queuedSignalsRef.current = queuedSignalsRef.current.filter(s => isSignalEntryValid(s));
      const pruned = before - queuedSignalsRef.current.length;
      if (pruned > 0) {
        console.log(`[Queue Pruner] Discarded ${pruned} queued signal(s) — entry time lapsed`);
        if (queuedSignalsRef.current.length === 0 && isDisplayLocked()) {
          setScanStatus(
            `Queued signals expired — scanning for fresh signal (display: ${Math.ceil((displayLockedUntilRef.current - Date.now()) / 1000)}s remaining)`
          );
        }
      }
    }, 5000); // Prune every 5 seconds
    return () => clearInterval(pruneInterval);
  }, [autoScan, isDisplayLocked]);



  // ─── Auto scan loop — uses both edge function and local engine ───
  useEffect(() => {
    if (!autoScan || !isLoggedIn) return;
    let cancelled = false;

    // Also trigger local engine scan periodically
    const localScanInterval = setInterval(() => {
      if (cancelled || !autoScanRef.current) return;
      if (activePlatform === 'pocket_option') {
        pocketOptionScan();
      } else {
        quotexScan();
      }
    }, 12000); // Local engine scan every 12 seconds

    const loop = async () => {
      if (cancelled || !autoScanRef.current) return;
      await runScan();
      if (!cancelled && autoScanRef.current) {
        scanTimerRef.current = setTimeout(loop, 60000);
      }
    };
    loop();
    return () => {
      cancelled = true;
      clearInterval(localScanInterval);
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
  }, [autoScan, isLoggedIn, runScan, activePlatform, pocketOptionScan, quotexScan]);

  // ─── Engine switch handler — also clears display lock ───
  const switchEngine = useCallback((platform: TradingPlatform) => {
    if (platform === activePlatform) return;
    setAutoScan(false);
    setSignals([]);
    setScanStatus('');
    lastLocalSignalIdsRef.current = new Set();
    displayLockedUntilRef.current = 0; // Clear display lock on engine switch
    queuedSignalsRef.current = [];
    setEntryExpiredIds(new Set());
    setDisplayExpiredIds(new Set());
    setActivePlatform(platform);
  }, [activePlatform, setActivePlatform]);

  const toggleAutoScan = useCallback(() => {
    setAutoScan(prev => !prev);
    if (!autoScan) {
      // Starting scan — clear everything
      setSignals([]);
      setScanStatus('Starting auto scan...');
      lastLocalSignalIdsRef.current = new Set();
      displayLockedUntilRef.current = 0; // Clear display lock when starting fresh
      queuedSignalsRef.current = [];
      setEntryExpiredIds(new Set());
      setDisplayExpiredIds(new Set());
    } else {
      // Stopping scan — clear lock so display can be replaced on next start
      displayLockedUntilRef.current = 0;
      queuedSignalsRef.current = [];
    }
  }, [autoScan]);


  // ─── Unauthenticated ───
  if (!isLoggedIn) {
    let content;
    switch (screen) {
      case 'login': content = <LoginScreen />; break;
      case 'register': content = <RegisterScreen />; break;
      default: content = <WelcomeScreen />; break;
    }
    return (
      <div className="min-h-screen bg-[#0a0e17]">
        {content}
        <div className="px-4 pb-6 text-center space-y-1 bg-[#0a0e17]">
          <p className="text-[10px] text-gray-600">{COPYRIGHT_TEXT}</p>
          <p className="text-[9px] text-gray-700 max-w-xl mx-auto leading-relaxed">{IP_NOTICE}</p>
        </div>
      </div>
    );
  }

  if (screen === 'payment') return <div className="min-h-screen bg-[#0a0e17] text-white p-4"><button onClick={() => setScreen('dashboard')} className="text-sm text-gray-400 mb-4 hover:text-white">&larr; Back</button><PaymentScreen /></div>;
  if (screen === 'subscription') return <div className="min-h-screen bg-[#0a0e17] text-white p-4"><button onClick={() => setScreen('dashboard')} className="text-sm text-gray-400 mb-4 hover:text-white">&larr; Back</button><SubscriptionScreen /></div>;
  if (screen === 'admin' && isAdmin) return <div className="min-h-screen bg-[#0a0e17] text-white p-4"><button onClick={() => setScreen('dashboard')} className="text-sm text-gray-400 mb-4 hover:text-white">&larr; Back</button><AdminDashboard /></div>;
  if (screen === 'support') return <div className="min-h-screen bg-[#0a0e17] text-white p-4"><button onClick={() => setScreen('dashboard')} className="text-sm text-gray-400 mb-4 hover:text-white">&larr; Back</button><CustomerSupportScreen /></div>;
  if (screen === 'capital_manager') return (
    <div className="min-h-screen bg-[#0a0e17] text-white p-4">
      <div className="max-w-3xl mx-auto">
        <button onClick={() => setScreen('dashboard')} className="text-sm text-gray-400 mb-4 hover:text-white flex items-center gap-1.5">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>
        <CapitalManager />
      </div>
    </div>
  );


  const isOwner = user ? isOwnerAccount(user.email) : false;
  const isPocketOption = activePlatform === 'pocket_option';
  const userPlanId = user?.subscription_type || 'free_trial';

  return (
    <div className="min-h-screen bg-[#0a0e17] text-white">
      {/* ─── HEADER ─── */}
      <header className="sticky top-0 z-50 bg-[#0a0e17]/95 backdrop-blur-md border-b border-white/5">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={LOGO_IMAGE} alt="Logo" className="w-8 h-8 rounded-lg" />
            <div>
              <h1 className="text-sm font-bold text-white leading-tight">RICHFEST Signal Master</h1>
              <p className="text-[10px] text-gray-500 italic">{APP_TAGLINE}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Share App Button in Header */}
            <ShareAppButton variant="inline" className="hidden sm:flex !py-2 !px-3 !text-xs" />
            <button
              onClick={() => {
                if (navigator.share) {
                  navigator.share({
                    title: 'Richfest Signal Master',
                    text: 'Join me on Richfest Monster App and start receiving powerful trading signals for Pocket Option and Quotex. Get started now!',
                    url: window.location.origin,
                  }).catch(() => {});
                } else {
                  navigator.clipboard.writeText(`Join me on Richfest Monster App and start receiving powerful trading signals for Pocket Option and Quotex. Get started now! ${window.location.origin}`);
                }
              }}
              className="sm:hidden p-2 rounded-lg bg-amber-500/15 border border-amber-500/25 text-amber-400 hover:bg-amber-500/25 transition-colors"
              title="Share App"
            >
              <Share2 className="w-4 h-4" />
            </button>

            <div className="relative">
              <button onClick={() => setMenuOpen(!menuOpen)} className="flex items-center gap-1 text-xs text-gray-400 hover:text-white transition-colors px-2 py-1.5 rounded-lg hover:bg-white/5">
                <Settings className="w-4 h-4" />
                <ChevronDown className="w-3 h-3" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full mt-1 w-48 bg-[#141822] border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50">
                  <div className="p-3 border-b border-white/5">
                    <p className="text-xs font-medium text-white truncate">{user?.name}</p>
                    <p className="text-[10px] text-gray-500 truncate">{user?.email}</p>
                    {isOwner && <span className="inline-block mt-1 text-[9px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded">OWNER</span>}
                  </div>
                  <button onClick={() => { setScreen('subscription'); setMenuOpen(false); }} className="w-full text-left px-3 py-2.5 text-xs text-gray-300 hover:bg-white/5 flex items-center gap-2"><CreditCard className="w-3.5 h-3.5" /> Subscription</button>
                  <button onClick={() => { setScreen('payment'); setMenuOpen(false); }} className="w-full text-left px-3 py-2.5 text-xs text-gray-300 hover:bg-white/5 flex items-center gap-2"><CreditCard className="w-3.5 h-3.5" /> Payment</button>
                  <button onClick={() => { setScreen('support'); setMenuOpen(false); }} className="w-full text-left px-3 py-2.5 text-xs text-gray-300 hover:bg-white/5 flex items-center gap-2"><Headphones className="w-3.5 h-3.5" /> Support</button>
                  {isAdmin && <button onClick={() => { setScreen('admin'); setMenuOpen(false); }} className="w-full text-left px-3 py-2.5 text-xs text-gray-300 hover:bg-white/5 flex items-center gap-2"><Shield className="w-3.5 h-3.5" /> Admin</button>}
                  <button onClick={logout} className="w-full text-left px-3 py-2.5 text-xs text-red-400 hover:bg-red-500/10 flex items-center gap-2 border-t border-white/5"><LogOut className="w-3.5 h-3.5" /> Logout</button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ─── MAIN CONTENT ─── */}
      <main className="max-w-3xl mx-auto px-4 py-6 space-y-6" onClick={() => menuOpen && setMenuOpen(false)}>

        {/* ─── ENGINE SWITCH ─── */}
        <div className="flex items-center justify-center gap-1 p-1 bg-white/[0.03] rounded-2xl border border-white/5">
          {(['pocket_option', 'quotex'] as TradingPlatform[]).map(p => {
            const c = PLATFORM_CONFIG[p];
            const active = activePlatform === p;
            return (
              <button key={p} onClick={() => switchEngine(p)}
                className={`flex-1 py-3 px-4 rounded-xl text-sm font-semibold transition-all ${active ? `bg-gradient-to-r ${c.gradient} text-black shadow-lg` : 'text-gray-400 hover:text-white hover:bg-white/5'}`}>
                {c.name}
              </button>
            );
          })}
        </div>

        {/* ─── POCKET OPTION TIMEFRAME SWITCH ─── */}
        {isPocketOption && (
          <div className="flex items-center justify-between p-3 rounded-2xl border border-amber-500/15 bg-amber-500/[0.03]">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold text-gray-300">Timeframe</span>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-white/[0.05] rounded-xl">
              {(['30 sec', '1 min', '3 min'] as const).map(tf => {
                const active = poTimeframe === tf;
                return (
                  <button
                    key={tf}
                    onClick={() => {
                      setPoTimeframe(tf);
                      setSignals([]);
                      setScanStatus('');
                      displayLockedUntilRef.current = 0;
                      queuedSignalsRef.current = [];
                      setEntryExpiredIds(new Set());
                      setDisplayExpiredIds(new Set());
                    }}
                    className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      active
                        ? tf === '30 sec'
                          ? 'bg-gradient-to-r from-orange-500 to-amber-400 text-black shadow-md'
                          : 'bg-gradient-to-r from-amber-500 to-yellow-400 text-black shadow-md'
                        : 'text-gray-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tf === '30 sec' ? '30s' : tf}
                  </button>
                );
              })}
          </div>
          </div>
        )}


        {/* ─── QUOTEX FIXED TIMEFRAME BADGE ─── */}
        {!isPocketOption && (
          <div className="flex items-center justify-between p-3 rounded-2xl border border-cyan-500/15 bg-cyan-500/[0.03]">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-semibold text-gray-300">Timeframe</span>
            </div>
            <div className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-400 text-black text-xs font-bold shadow-md">
              3 min (Fixed)

            </div>
          </div>
        )}

        {/* ─── DAILY SIGNAL ALLOCATION ─── */}
        <DailySignalAllocation
          isAdmin={isAdmin}
          planId={userPlanId}
          signalsUsedToday={signalsUsedToday}
        />

        {/* ─── SHARE APP — Dashboard Primary Button ─── */}
        <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-500/[0.06] to-yellow-500/[0.03] p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-500/20 rounded-xl flex items-center justify-center">
                <Share2 className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">Share Richfest Monster App</p>
                <p className="text-[10px] text-gray-400">Invite friends to Pocket Option & Quotex signals</p>
              </div>
            </div>
            <ShareAppButton variant="inline" className="!rounded-xl" />
          </div>
        </div>

        {/* ─── AUTO SCAN CONTROL ─── */}
        <div className="flex items-center justify-between p-4 rounded-2xl border border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${autoScan ? 'bg-emerald-400 animate-pulse' : 'bg-gray-600'}`} />
            <div>
              <p className="text-sm font-semibold text-white">Auto Signal Scanner</p>
              <p className="text-[11px] text-gray-500">
                {config.name} &middot; ROI &ge; 80% &middot; {currentExpiry}
              </p>
            </div>
          </div>
          <button onClick={toggleAutoScan}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${autoScan ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30 border border-red-500/30' : 'bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 border border-emerald-500/30'}`}>
            <Power className="w-4 h-4" />
            {autoScan ? 'STOP' : 'START'}
          </button>
        </div>

        {scanStatus && (
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/[0.03] border border-white/5">
            {scanning && <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />}
            <Zap className="w-3.5 h-3.5 text-yellow-400" />
            <p className="text-xs text-gray-400">{scanStatus}</p>
          </div>
        )}

        {/* ═══ CAPITAL MANAGER WIDGET — Shows recommended entry above signal window ═══ */}
        <CapitalManagerWidget />

        {/* ═══ SIGNAL ENTRY BADGE — Shows recommended entry amount ═══ */}
        {timerSignals.length > 0 && <SignalEntryBadge />}



        {/* ═══ SIGNAL WINDOW — TOP 2 SIGNALS WITH 30s ENTRY + 60s DISPLAY COUNTDOWNS ═══ */}
        {timerSignals.length > 0 ? (
          <DualPairDisplay
            signals={timerSignals}
            onEntryExpired={handleEntryExpired}
            onDisplayExpired={handleDisplayExpired}
            onAllExpired={handleAllExpired}
          />
        ) : (
          <div className="flex flex-col items-center justify-center py-16 rounded-2xl border border-white/5 bg-white/[0.01]">
            <div className="w-16 h-16 rounded-full bg-white/[0.03] flex items-center justify-center mb-4">
              <Zap className="w-8 h-8 text-gray-600" />
            </div>
            <p className="text-sm text-gray-500 mb-1">No active signals</p>
            <p className="text-xs text-gray-600 text-center max-w-xs">
              Press START to begin auto scanning. Signals display for <span className="text-indigo-400 font-bold">60s</span> with a <span className="text-amber-400 font-bold">30s</span> entry window.
            </p>
            {!autoScan && (
              <button onClick={() => { runScan(); }} className="mt-4 px-5 py-2 rounded-xl bg-white/5 text-xs text-gray-300 hover:bg-white/10 border border-white/10 transition-all flex items-center gap-2">
                <RefreshCw className="w-3.5 h-3.5" />
                Manual Scan
              </button>
            )}
          </div>
        )}


        {/* ─── WEBSOCKET FEED PANEL ─── */}
        <WebSocketFeedPanel />

        {/* ─── TRADE RESULTS TRACKER ─── */}
        <TradeResultsTracker />

        {/* ─── PUSH ALERT SYSTEM ─── */}
        <PushAlertSystem />

        {/* ─── SCREENSHOT SCAN ─── */}
        <ScreenshotScanner onSignalDetected={handleScreenshotSignal} />


        {/* ─── OWNERSHIP NOTICE ─── */}
        <div className="mt-10 border-t border-white/5 pt-6 pb-8 text-center space-y-2">
          <p className="text-[11px] font-bold text-gray-500 uppercase tracking-widest">{APP_NAME}</p>
          <p className="text-[10px] text-gray-600 italic">{APP_TAGLINE}</p>
          <p className="text-[10px] text-gray-600">{COPYRIGHT_TEXT}</p>
          <p className="text-[9px] text-gray-700 max-w-md mx-auto leading-relaxed">{IP_NOTICE}</p>
        </div>
      </main>

      {/* ─── FLOATING ACTION BUTTON — Share App ─── */}
      <ShareAppButton variant="floating" />
    </div>
  );
};

export default AppLayout;

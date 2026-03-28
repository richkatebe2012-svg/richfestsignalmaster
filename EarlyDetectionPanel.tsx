import React, { useEffect } from 'react';
import { useAppContext, DetectionPhase } from '@/contexts/AppContext';
import { useSignalAlert } from '@/contexts/SignalAlertContext';
import { playAlertSound, playExecutionBell } from '@/lib/audioEngine';
import {

  Scan, Eye, CheckCircle2, XCircle, Clock, Target,
  ArrowUpCircle, ArrowDownCircle, AlertTriangle, Radio,
  Shield, Zap, Activity, TrendingUp, TrendingDown,
  Loader2, Bell, RotateCcw, Wifi, WifiOff, Award,
  BarChart3, RefreshCw
} from 'lucide-react';


// Phase configuration
const PHASE_CONFIG: Record<DetectionPhase, {
  color: string; bg: string; border: string; label: string; icon: any; pulse?: boolean;
}> = {
  IDLE: { color: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/20', label: 'Ready to Scan', icon: Scan },
  SCANNING: { color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/20', label: 'Scanning All Pairs...', icon: Scan, pulse: true },
  DETECTED: { color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', label: 'Pair Detected', icon: Eye, pulse: true },
  MONITORING: { color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20', label: 'Monitoring Setup', icon: Radio, pulse: true },
  VALIDATING: { color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/20', label: 'Validating Conditions...', icon: Shield, pulse: true },
  CONFIRMED: { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', label: 'Signal Confirmed', icon: CheckCircle2 },
  COUNTDOWN: { color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/20', label: 'Prepare to Enter', icon: Clock, pulse: true },
  EXECUTE: { color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', label: 'ENTER TRADE NOW', icon: Target, pulse: true },
  NO_TRADE: { color: 'text-red-400', bg: 'bg-red-500/10', border: 'border-red-500/20', label: 'No Trade — Conditions Not Met', icon: XCircle },
  ABANDONED: { color: 'text-gray-400', bg: 'bg-gray-500/10', border: 'border-gray-500/20', label: 'Detection Abandoned', icon: RotateCcw },
};

const EarlyDetectionPanel: React.FC = () => {
  const {
    detectionPhase, earlyDetection, validationResult, isDetecting,
    isValidating, candleProgress, secondsToClose, executionCountdown,
    startEarlyDetection, validateDetection, abandonDetection, resetDetection,
    currentSignal, canUseSignal, useSignal,
    autoDetectionEnabled, toggleAutoDetection, scanCycleCount, autoRestartCountdown,
  } = useAppContext();

  const { soundSettings, audioInitialized, initializeAudio } = useSignalAlert();

  // Play bell sound on EXECUTE phase
  useEffect(() => {
    if (detectionPhase === 'EXECUTE' && audioInitialized && soundSettings.enabled) {
      const direction = earlyDetection?.direction || currentSignal?.direction || 'BUY';
      const tone = direction === 'BUY' ? soundSettings.buyTone : soundSettings.sellTone;
      playAlertSound(tone, direction, soundSettings.volume);
      // Play a second bell after 500ms for emphasis
      setTimeout(() => {
        playAlertSound('classic_bell', direction, soundSettings.volume);
      }, 500);
    }
  }, [detectionPhase]);

  const config = PHASE_CONFIG[detectionPhase];
  const PhaseIcon = config.icon;
  const isBuy = earlyDetection?.direction === 'BUY' || currentSignal?.direction === 'BUY';
  const detectedPair = earlyDetection?.pair || currentSignal?.pair || '';
  const detectedDirection = earlyDetection?.direction || currentSignal?.direction || '';

  // Phase flow steps
  const phases: { key: DetectionPhase; label: string; shortLabel: string; icon: any }[] = [
    { key: 'SCANNING', label: 'Scan Pairs', shortLabel: 'Scan', icon: Scan },
    { key: 'DETECTED', label: 'Pair Detected', shortLabel: 'Detect', icon: Eye },
    { key: 'MONITORING', label: 'Monitor Candle', shortLabel: 'Monitor', icon: Radio },
    { key: 'VALIDATING', label: 'Validate Close', shortLabel: 'Validate', icon: Shield },
    { key: 'COUNTDOWN', label: 'Countdown', shortLabel: '15s', icon: Clock },
    { key: 'EXECUTE', label: 'Execute Trade', shortLabel: 'Execute', icon: Target },
  ];

  const phaseOrder: DetectionPhase[] = ['IDLE', 'SCANNING', 'DETECTED', 'MONITORING', 'VALIDATING', 'CONFIRMED', 'COUNTDOWN', 'EXECUTE'];
  const currentPhaseIndex = phaseOrder.indexOf(detectionPhase);

  const getPhaseStatus = (phaseKey: DetectionPhase) => {
    const idx = phaseOrder.indexOf(phaseKey);
    if (idx < currentPhaseIndex) return 'completed';
    if (idx === currentPhaseIndex || (phaseKey === 'COUNTDOWN' && detectionPhase === 'CONFIRMED')) return 'active';
    return 'pending';
  };

  const handleStartDetection = () => {
    if (!audioInitialized) initializeAudio();
    startEarlyDetection();
  };

  const handleExecuteTrade = () => {
    useSignal();
    setTimeout(() => resetDetection(), 3000);
  };

  return (
    <div className="space-y-4">
      <div className={`rounded-2xl border overflow-hidden ${config.border} ${config.bg}`}>
        <div className={`px-4 py-3 border-b ${config.border} flex items-center justify-between`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${config.bg} border ${config.border}`}>
              <PhaseIcon className={`w-5 h-5 ${config.color} ${config.pulse ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <div className={`text-sm font-bold ${config.color} uppercase tracking-wider`}>{config.label}</div>
              <div className="text-[10px] text-gray-500">Early Detection & Pre-Selection System</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {scanCycleCount > 0 && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-purple-500/20 border border-purple-500/30 rounded-full">
                <RefreshCw className="w-3 h-3 text-purple-400" />
                <span className="text-[9px] font-bold text-purple-400">CYCLE {scanCycleCount}</span>
              </div>
            )}
            {autoDetectionEnabled && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-cyan-500/20 border border-cyan-500/30 rounded-full">
                <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span className="text-[9px] font-bold text-cyan-400 uppercase">AUTO</span>
              </div>
            )}
            {(detectionPhase !== 'IDLE' && detectionPhase !== 'NO_TRADE' && detectionPhase !== 'ABANDONED') && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-red-500/20 border border-red-500/30 rounded-full">
                <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                <span className="text-[9px] font-bold text-red-400 uppercase">LIVE</span>
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-3 border-b border-white/5">
          <div className="flex items-center gap-1">
            {phases.map((phase, idx) => {
              const status = getPhaseStatus(phase.key);
              const StepIcon = phase.icon;
              return (
                <React.Fragment key={phase.key}>
                  <div className={`flex flex-col items-center flex-1 transition-all ${status === 'active' ? 'opacity-100 scale-105' : status === 'completed' ? 'opacity-60' : 'opacity-25'}`}>
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all ${status === 'active' ? `${config.bg} ${config.border} shadow-lg` : status === 'completed' ? 'bg-emerald-500/20 border-emerald-500/30' : 'bg-white/5 border-white/10'}`}>
                      {status === 'completed' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <StepIcon className={`w-3.5 h-3.5 ${status === 'active' ? config.color : 'text-gray-600'} ${status === 'active' && config.pulse ? 'animate-pulse' : ''}`} />}
                    </div>
                    <span className={`text-[7px] font-bold uppercase tracking-wider mt-1 ${status === 'active' ? config.color : status === 'completed' ? 'text-emerald-400/60' : 'text-gray-600'}`}>{phase.shortLabel}</span>
                  </div>
                  {idx < phases.length - 1 && <div className={`h-0.5 flex-1 rounded-full mt-[-12px] ${status === 'completed' ? 'bg-emerald-500/40' : 'bg-white/5'}`} />}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        <div className="p-4">
          {detectionPhase === 'IDLE' && (
            <div className="text-center space-y-4">
              <div className="text-sm text-gray-400 leading-relaxed max-w-md mx-auto">AI-powered early detection scans all OTC pairs during candle formation to identify setups before they complete.</div>
              <button onClick={handleStartDetection} disabled={!canUseSignal || isDetecting} className="w-full py-4 bg-gradient-to-r from-blue-500 to-cyan-400 text-white font-bold rounded-xl hover:shadow-xl hover:shadow-blue-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3 text-lg">
                {isDetecting ? (<><Loader2 className="w-5 h-5 animate-spin" /> Scanning...</>) : (<><Eye className="w-5 h-5" /> Start Early Detection</>)}
              </button>
            </div>
          )}

          {detectionPhase === 'SCANNING' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3"><Loader2 className="w-5 h-5 text-blue-400 animate-spin" /><span className="text-sm text-blue-400 font-medium">Scanning all 27 OTC pairs for developing signals...</span></div>

              <div className="h-1.5 bg-white/5 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 rounded-full animate-pulse" style={{ width: '60%' }} /></div>
            </div>
          )}

          {(detectionPhase === 'DETECTED' || detectionPhase === 'MONITORING') && earlyDetection && (
            <div className="space-y-4">
              <div className={`flex items-center gap-4 p-4 rounded-xl border ${isBuy ? 'bg-emerald-500/10 border-emerald-500/25' : 'bg-red-500/10 border-red-500/25'}`}>
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${isBuy ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                  {isBuy ? <ArrowUpCircle className="w-8 h-8 text-emerald-400" /> : <ArrowDownCircle className="w-8 h-8 text-red-400" />}
                </div>
                <div className="flex-1">
                  <div className="text-xl font-black text-white font-mono">{earlyDetection.pair}</div>
                  <div className={`text-sm font-bold ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>{earlyDetection.statusMessage}</div>
                </div>
                <div className="text-right">
                  <div className={`text-2xl font-black ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>{earlyDetection.direction}</div>
                  <div className="text-[10px] text-gray-500">{earlyDetection.roi}% ROI</div>
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-gray-500 uppercase tracking-wider font-bold flex items-center gap-1.5"><Activity className="w-3 h-3" /> Candle Formation Progress</span>
                  <span className="text-xs text-amber-400 font-mono font-bold">{secondsToClose}s to close</span>
                </div>
                <div className="h-2.5 bg-white/5 rounded-full overflow-hidden"><div className={`h-full rounded-full transition-all duration-1000 ${candleProgress > 80 ? 'bg-gradient-to-r from-amber-500 to-red-500' : candleProgress > 50 ? 'bg-gradient-to-r from-blue-500 to-amber-500' : 'bg-gradient-to-r from-blue-500 to-cyan-400'}`} style={{ width: `${Math.min(100, candleProgress)}%` }} /></div>
              </div>
              <div className="flex gap-3">
                <button onClick={() => validateDetection()} disabled={isValidating} className="flex-1 py-3 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-bold rounded-xl hover:shadow-lg transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  {isValidating ? (<><Loader2 className="w-4 h-4 animate-spin" /> Validating...</>) : (<><Shield className="w-4 h-4" /> Validate Now</>)}
                </button>
                <button onClick={abandonDetection} className="px-4 py-3 bg-white/5 border border-white/10 text-gray-400 font-medium rounded-xl hover:bg-white/10 transition-all"><XCircle className="w-4 h-4" /></button>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 bg-blue-500/5 border border-blue-500/15 rounded-xl">
                <RefreshCw className="w-3.5 h-3.5 text-blue-400 animate-spin" />
                <span className="text-[10px] text-blue-400">Auto-validates when candle closes ({secondsToClose}s remaining).</span>
              </div>
            </div>
          )}

          {detectionPhase === 'VALIDATING' && (
            <div className="flex flex-col items-center gap-4 py-6">
              <div className="relative"><Loader2 className="w-12 h-12 text-cyan-400 animate-spin" /><Shield className="w-6 h-6 text-cyan-400 absolute top-3 left-3" /></div>
              <div className="text-center"><div className="text-sm font-bold text-cyan-400">Validating Signal Conditions</div><div className="text-[10px] text-gray-500 mt-1">Checking candle close and AI confirmation filters on {detectedPair}</div></div>

            </div>
          )}

          {(detectionPhase === 'CONFIRMED' || detectionPhase === 'COUNTDOWN') && validationResult && (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border ${isBuy ? 'bg-emerald-500/15 border-emerald-500/30' : 'bg-red-500/15 border-red-500/30'}`}>
                <div className="flex items-center gap-4">
                  <div className={`w-16 h-16 rounded-xl flex items-center justify-center ${isBuy ? 'bg-emerald-500/20' : 'bg-red-500/20'}`}>
                    {isBuy ? <ArrowUpCircle className="w-10 h-10 text-emerald-400" /> : <ArrowDownCircle className="w-10 h-10 text-red-400" />}
                  </div>
                  <div className="flex-1">
                    <div className={`text-lg font-black ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>CONFIRMED {validationResult.direction} SIGNAL</div>
                    <div className="text-[10px] text-gray-400">{validationResult.crossoverQuality} signal — {validationResult.winProbability}% win probability</div>

                  </div>
                  <div className="flex flex-col items-center">
                    <div className={`text-3xl font-black ${validationResult.winProbability >= 85 ? 'text-emerald-400' : 'text-amber-400'}`}>{validationResult.winProbability}%</div>
                    <div className="text-[8px] text-gray-500 uppercase">Win Chance</div>
                  </div>
                </div>
              </div>
              {detectionPhase === 'COUNTDOWN' && (
                <div className="flex flex-col items-center gap-3 py-4">
                  <div className="text-xs text-amber-400 font-bold uppercase tracking-wider animate-pulse">PREPARE TO ENTER TRADE</div>
                  <div className="relative w-28 h-28">
                    <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="4" />
                      <circle cx="50" cy="50" r="42" fill="none" stroke={executionCountdown <= 3 ? '#ef4444' : executionCountdown <= 5 ? '#f59e0b' : '#10b981'} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(executionCountdown / 15) * 264} 264`} className="transition-all duration-1000" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className={`text-4xl font-black font-mono ${executionCountdown <= 3 ? 'text-red-400 animate-pulse' : executionCountdown <= 5 ? 'text-amber-400' : 'text-emerald-400'}`}>{executionCountdown}</span>
                      <span className="text-[8px] text-gray-500 uppercase">seconds</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {detectionPhase === 'EXECUTE' && (
            <div className="space-y-4">
              <div className={`p-6 rounded-xl border text-center animate-pulse ${isBuy ? 'bg-emerald-500/20 border-emerald-500/40' : 'bg-red-500/20 border-red-500/40'}`}>
                <Bell className={`w-10 h-10 mx-auto mb-2 ${isBuy ? 'text-emerald-400' : 'text-red-400'}`} />
                <div className={`text-2xl font-black ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>ENTER {detectedDirection} NOW</div>
                <div className="text-lg font-mono font-bold text-white mt-1">{detectedPair}</div>
              </div>
              <button onClick={handleExecuteTrade} className={`w-full py-4 font-bold rounded-xl text-lg transition-all flex items-center justify-center gap-3 ${isBuy ? 'bg-emerald-500 hover:bg-emerald-400 text-white shadow-lg shadow-emerald-500/30' : 'bg-red-500 hover:bg-red-400 text-white shadow-lg shadow-red-500/30'}`}>
                <Target className="w-5 h-5" /> Confirm {detectedDirection} — {detectedPair}
              </button>
              {autoDetectionEnabled && autoRestartCountdown > 0 && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-cyan-500/10 border border-cyan-500/20 rounded-xl animate-pulse">
                  <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" />
                  <span className="text-xs text-cyan-400 font-medium">Auto-restarting scan in {autoRestartCountdown}s...</span>
                  <span className="ml-auto text-[9px] text-cyan-400/60 font-mono">Cycle {scanCycleCount}</span>
                </div>
              )}
            </div>
          )}

          {detectionPhase === 'NO_TRADE' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 bg-red-500/5 border border-red-500/15 rounded-xl">
                <XCircle className="w-6 h-6 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-red-400">NO TRADE — CONDITIONS NOT MET</div>
                  <div className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                    {validationResult?.failureReasons?.length ? validationResult.failureReasons.map((reason, i) => <div key={i} className="flex items-start gap-1.5 mt-1"><AlertTriangle className="w-3 h-3 text-red-400/60 flex-shrink-0 mt-0.5" /><span>{reason}</span></div>) : 'Signal conditions were not fully met at candle close.'}
                  </div>

                </div>
              </div>
              {!autoDetectionEnabled && (
                <button onClick={() => { resetDetection(); startEarlyDetection(); }} className="w-full py-3 bg-gradient-to-r from-blue-500 to-cyan-400 text-white font-bold rounded-xl hover:shadow-lg transition-all flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4" /> Resume Scanning
                </button>
              )}
              {autoDetectionEnabled && autoRestartCountdown > 0 && (
                <div className="flex items-center gap-2 px-3 py-2.5 bg-cyan-500/10 border border-cyan-500/20 rounded-xl animate-pulse">
                  <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" />
                  <span className="text-xs text-cyan-400 font-medium">Auto-restarting scan in {autoRestartCountdown}s...</span>
                  <span className="ml-auto text-[9px] text-cyan-400/60 font-mono">Cycle {scanCycleCount}</span>
                </div>
              )}
            </div>
          )}

          {detectionPhase === 'ABANDONED' && (
            <div className="text-center py-4"><div className="text-sm text-gray-400">Detection abandoned. Resuming idle state...</div></div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EarlyDetectionPanel;

import React, { useState, useEffect, useCallback } from 'react';
import { Clock, AlertTriangle, Search, ArrowRight, CheckCircle2, Bell, Target, Eye, Zap, Timer } from 'lucide-react';

interface CountdownTimerProps {
  onComplete: () => void;
  isActive: boolean;
  signal?: {
    pair: string;
    direction: string;
    allConditionsConfirmed?: boolean;
    signalPhase?: string;
  };
}

type TimerPhase = 'PREPARE' | 'SEARCH' | 'EXECUTE' | 'DONE';

// ─── Preparation Countdown Meter ─────────────────────────────────────────────
// Visual meter showing time from pair selection → trade execution
const PreparationMeter: React.FC<{
  phase: TimerPhase;
  count: number;
  totalPhaseTime: number;
  totalElapsed: number;
  totalDuration: number;
  signal?: { pair: string; direction: string };
}> = ({ phase, count, totalPhaseTime, totalElapsed, totalDuration, signal }) => {
  const overallProgress = Math.min((totalElapsed / totalDuration) * 100, 100);
  const phaseProgress = totalPhaseTime > 0 ? ((totalPhaseTime - count) / totalPhaseTime) * 100 : 100;
  const isBuy = signal?.direction === 'BUY';

  const getPhaseInfo = () => {
    switch (phase) {
      case 'PREPARE':
        return { label: 'PREPARING', color: 'amber', icon: AlertTriangle, desc: 'System selected pair — preparing entry' };
      case 'SEARCH':
        return { label: 'FIND PAIR', color: 'blue', icon: Search, desc: 'Search & select pair on broker' };
      case 'EXECUTE':
        return { label: 'EXECUTE', color: 'emerald', icon: Zap, desc: 'Enter trade NOW' };
      default:
        return { label: 'DONE', color: 'emerald', icon: CheckCircle2, desc: 'Trade entered' };
    }
  };

  const info = getPhaseInfo();

  return (
    <div className="w-full space-y-3">
      {/* Overall Progress Meter */}
      <div className="relative">
        {/* Background track */}
        <div className="h-3 bg-white/5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-1000 ease-linear ${
              phase === 'EXECUTE'
                ? 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-green-400 animate-pulse'
                : phase === 'SEARCH'
                ? 'bg-gradient-to-r from-blue-500 via-blue-400 to-cyan-400'
                : 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400'
            }`}
            style={{ width: `${overallProgress}%` }}
          />
        </div>
        {/* Phase markers */}
        <div className="absolute top-0 left-0 w-full h-3 flex items-center">
          <div className="absolute left-[33%] w-0.5 h-3 bg-white/20" />
          <div className="absolute left-[67%] w-0.5 h-3 bg-white/20" />
        </div>
      </div>

      {/* Phase labels under the meter */}
      <div className="flex items-center justify-between text-[8px] font-bold uppercase tracking-wider px-1">
        <span className={phase === 'PREPARE' ? 'text-amber-400' : overallProgress > 33 ? 'text-emerald-400/50' : 'text-gray-600'}>
          Prepare
        </span>
        <span className={phase === 'SEARCH' ? 'text-blue-400' : overallProgress > 67 ? 'text-emerald-400/50' : 'text-gray-600'}>
          Find Pair
        </span>
        <span className={phase === 'EXECUTE' || phase === 'DONE' ? 'text-emerald-400' : 'text-gray-600'}>
          Execute
        </span>
      </div>

      {/* Current phase detail bar */}
      <div className={`flex items-center gap-3 px-3 py-2 rounded-xl border ${
        phase === 'PREPARE' ? 'bg-amber-500/10 border-amber-500/20' :
        phase === 'SEARCH' ? 'bg-blue-500/10 border-blue-500/20' :
        phase === 'EXECUTE' ? 'bg-emerald-500/10 border-emerald-500/20 animate-pulse' :
        'bg-emerald-500/10 border-emerald-500/20'
      }`}>
        <info.icon className={`w-4 h-4 flex-shrink-0 ${
          phase === 'PREPARE' ? 'text-amber-400' :
          phase === 'SEARCH' ? 'text-blue-400' :
          'text-emerald-400'
        }`} />
        <div className="flex-1 min-w-0">
          <div className={`text-[10px] font-bold ${
            phase === 'PREPARE' ? 'text-amber-400' :
            phase === 'SEARCH' ? 'text-blue-400' :
            'text-emerald-400'
          }`}>
            {info.label} — {signal?.pair || 'Pair'} {signal?.direction || ''}
          </div>
          <div className="text-[9px] text-gray-500">{info.desc}</div>
        </div>
        <div className={`text-sm font-black font-mono ${
          count <= 3 ? 'text-red-400 animate-pulse' :
          count <= 5 ? 'text-amber-400' :
          phase === 'PREPARE' ? 'text-amber-400' :
          phase === 'SEARCH' ? 'text-blue-400' :
          'text-emerald-400'
        }`}>
          {count}s
        </div>
      </div>

      {/* Phase progress mini bar */}
      <div className="h-1 bg-white/5 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-1000 ease-linear ${
            phase === 'PREPARE' ? 'bg-amber-400' :
            phase === 'SEARCH' ? 'bg-blue-400' :
            'bg-emerald-400'
          }`}
          style={{ width: `${phaseProgress}%` }}
        />
      </div>
    </div>
  );
};

const CountdownTimer: React.FC<CountdownTimerProps> = ({ onComplete, isActive, signal }) => {
  const [phase, setPhase] = useState<TimerPhase>('PREPARE');
  const [count, setCount] = useState(15);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [totalElapsed, setTotalElapsed] = useState(0);
  const TOTAL_DURATION = 33; // 15 + 15 + 3

  const startCountdown = useCallback(() => {
    setCount(15);
    setPhase('PREPARE');
    setRunning(true);
    setCompleted(false);
    setTotalElapsed(0);
  }, []);

  useEffect(() => {
    if (isActive && !running && !completed) {
      startCountdown();
    }
  }, [isActive, running, completed, startCountdown]);

  useEffect(() => {
    if (!running) return;

    if (phase === 'PREPARE' && count <= 0) {
      setPhase('SEARCH');
      setCount(15);
      return;
    }

    if (phase === 'SEARCH' && count <= 0) {
      setPhase('EXECUTE');
      setCount(3);
      return;
    }

    if (phase === 'EXECUTE' && count <= 0) {
      setRunning(false);
      setCompleted(true);
      setPhase('DONE');
      onComplete();
      return;
    }

    const timer = setTimeout(() => {
      setCount(c => c - 1);
      setTotalElapsed(e => e + 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [count, running, phase, onComplete]);

  // Calculate progress based on phase
  const getProgress = () => {
    if (phase === 'PREPARE') return ((15 - count) / 15) * 33;
    if (phase === 'SEARCH') return 33 + ((15 - count) / 15) * 34;
    if (phase === 'EXECUTE') return 67 + ((3 - count) / 3) * 33;
    return 100;
  };

  const progress = getProgress();
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  if (!isActive && !running && !completed) return null;

  const getPhaseColor = () => {
    if (phase === 'PREPARE') return { stroke: '#fbbf24', text: 'text-amber-400', bg: 'bg-amber-500/20', border: 'border-amber-500/30' };
    if (phase === 'SEARCH') return { stroke: '#60a5fa', text: 'text-blue-400', bg: 'bg-blue-500/20', border: 'border-blue-500/30' };
    if (phase === 'EXECUTE') return { stroke: '#34d399', text: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/30' };
    return { stroke: '#34d399', text: 'text-emerald-400', bg: 'bg-emerald-500/20', border: 'border-emerald-500/30' };
  };

  const colors = getPhaseColor();
  const currentPhaseTotal = phase === 'PREPARE' ? 15 : phase === 'SEARCH' ? 15 : 3;

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      {/* Phase Steps */}
      <div className="flex items-center gap-2 w-full max-w-sm">
        {[
          { key: 'PREPARE', label: 'Prepare', icon: AlertTriangle, duration: '15s' },
          { key: 'SEARCH', label: 'Find Pair', icon: Search, duration: '15s' },
          { key: 'EXECUTE', label: 'Enter Trade', icon: Target, duration: '3s' },
        ].map((step, i) => {
          const isCurrentPhase = phase === step.key;
          const isPastPhase = ['PREPARE', 'SEARCH', 'EXECUTE', 'DONE'].indexOf(phase) > ['PREPARE', 'SEARCH', 'EXECUTE', 'DONE'].indexOf(step.key);
          const Icon = step.icon;

          return (
            <React.Fragment key={step.key}>
              <div className={`flex flex-col items-center gap-1 flex-1 transition-all ${
                isCurrentPhase ? 'opacity-100 scale-105' : isPastPhase ? 'opacity-50' : 'opacity-25'
              }`}>
                <div className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all ${
                  isCurrentPhase
                    ? `${colors.bg} ${colors.border} shadow-lg`
                    : isPastPhase
                    ? 'bg-emerald-500/10 border-emerald-500/20'
                    : 'bg-white/5 border-white/10'
                }`}>
                  {isPastPhase ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Icon className={`w-3.5 h-3.5 ${isCurrentPhase ? colors.text : 'text-gray-600'} ${
                      isCurrentPhase ? 'animate-pulse' : ''
                    }`} />
                  )}
                </div>
                <span className={`text-[8px] font-bold uppercase tracking-wider ${
                  isCurrentPhase ? colors.text : isPastPhase ? 'text-emerald-400/50' : 'text-gray-600'
                }`}>
                  {step.label}
                </span>
              </div>
              {i < 2 && (
                <div className={`h-0.5 flex-1 rounded-full mt-[-14px] ${
                  isPastPhase ? 'bg-emerald-500/30' : 'bg-white/5'
                }`} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Circular Timer */}
      <div className="relative w-36 h-36">
        <svg className="w-36 h-36 -rotate-90" viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="3.5" />
          <circle
            cx="50" cy="50" r="45" fill="none"
            stroke={completed ? '#34d399' : count <= 3 && phase !== 'EXECUTE' ? '#ef4444' : colors.stroke}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-1000 ease-linear"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {completed ? (
            <div className="text-center">
              <Bell className="w-8 h-8 text-emerald-400 mx-auto mb-1 animate-bounce" />
              <div className="text-xs text-emerald-400 font-bold">ENTER</div>
              <div className="text-xs text-emerald-400 font-bold">{signal?.direction || 'TRADE'} NOW</div>
            </div>
          ) : (
            <>
              <span className={`text-4xl font-bold font-mono ${
                phase === 'EXECUTE' ? 'text-emerald-400 animate-pulse' :
                count <= 3 ? 'text-red-400 animate-pulse' :
                count <= 5 ? 'text-amber-400' : colors.text
              }`}>
                {count}
              </span>
              <span className={`text-[9px] font-bold uppercase tracking-wider mt-1 ${colors.text}`}>
                {phase === 'PREPARE' ? 'Preparing...' :
                 phase === 'SEARCH' ? 'Find & Select' :
                 phase === 'EXECUTE' ? 'Entering...' : ''}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ═══ PREPARATION COUNTDOWN METER ═══ */}
      {/* Visual meter from pair selection → trade execution */}
      {!completed && (
        <PreparationMeter
          phase={phase}
          count={count}
          totalPhaseTime={currentPhaseTotal}
          totalElapsed={totalElapsed}
          totalDuration={TOTAL_DURATION}
          signal={signal ? { pair: signal.pair, direction: signal.direction } : undefined}
        />
      )}

      {/* Phase Description */}
      {!completed && (
        <div className={`px-4 py-2.5 rounded-xl border text-center max-w-sm ${colors.bg} ${colors.border}`}>
          {phase === 'PREPARE' && (
            <div>
              <div className={`text-xs font-bold ${colors.text} mb-0.5`}>
                PREPARE TO ENTER TRADE
              </div>
              <div className="text-[10px] text-gray-400">
                {signal?.pair ? `${signal.pair} — ${signal.direction}` : 'Signal detected'} — 
                Countdown: {count}s. Get ready to search and select the pair.
              </div>
            </div>
          )}
          {phase === 'SEARCH' && (
            <div>
              <div className={`text-xs font-bold ${colors.text} mb-0.5`}>
                Search & Select {signal?.pair || 'Pair'}
              </div>
              <div className="text-[10px] text-gray-400">
                Open your broker, search for <span className="font-mono font-bold text-white">{signal?.pair || 'the pair'}</span>, 
                and prepare to enter <span className={`font-bold ${signal?.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>{signal?.direction || 'trade'}</span> in {count}s
              </div>
            </div>
          )}
          {phase === 'EXECUTE' && (
            <div className="animate-pulse">
              <div className="text-xs font-bold text-emerald-400 mb-0.5 flex items-center justify-center gap-1.5">
                <Bell className="w-3.5 h-3.5" />
                Execute Now!
              </div>
              <div className="text-[10px] text-gray-400">
                Enter <span className={`font-bold ${signal?.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>{signal?.direction}</span> on <span className="font-mono font-bold text-white">{signal?.pair}</span> at the open of this candle
              </div>
            </div>
          )}
        </div>
      )}

      {/* Completed Banner */}
      {completed && (
        <div className={`px-6 py-3 rounded-xl animate-pulse text-center w-full max-w-sm ${
          signal?.direction === 'BUY'
            ? 'bg-emerald-500/20 border border-emerald-500/30'
            : 'bg-red-500/20 border border-red-500/30'
        }`}>
          <div className="flex items-center justify-center gap-2">
            <Bell className={`w-5 h-5 ${signal?.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'} animate-bounce`} />
            <span className={`font-bold text-sm ${signal?.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
              ENTER {signal?.direction || 'TRADE'} NOW — {signal?.pair || ''}
            </span>
          </div>
          <div className="text-[10px] text-gray-400 mt-1">
            All conditions confirmed at candle close — Execute at candle open
          </div>
        </div>
      )}
    </div>
  );
};

export default CountdownTimer;

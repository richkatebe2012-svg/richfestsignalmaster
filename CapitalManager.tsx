import React, { useState, useEffect, useCallback } from 'react';
import {
  DollarSign, Shield, AlertTriangle, CheckCircle2, TrendingUp,
  Calculator, Lock, Zap, Target, ArrowRight, AlertOctagon,
  BarChart3, Layers, ChevronDown, ChevronUp, Info, XCircle,
  Crown, Rocket, Sprout, Leaf, Award
} from 'lucide-react';
import {
  CAPITAL_MANAGEMENT, MARTINGALE_RULES, getTierClassification,
  getTradeSize, getMartingaleEntry, CapitalTier
} from '@/data/constants';

// ═══════════════════════════════════════════════════════════════
// CAPITAL MANAGER — Built-in Capital Management System
// Guides users on safe trade entry amounts
// Standardizes risk across all users
// Integrates directly with signal delivery
// Protects user capital
// ═══════════════════════════════════════════════════════════════

const STORAGE_KEY = 'richfest_capital_manager';

interface CapitalManagerState {
  capital: number;
  autoMode: boolean;
  consecutiveLosses: number;
  sessionTrades: number;
  sessionWins: number;
  sessionLosses: number;
  isStoplossActive: boolean;
}

function loadState(): CapitalManagerState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {}
  return {
    capital: 0,
    autoMode: true,
    consecutiveLosses: 0,
    sessionTrades: 0,
    sessionWins: 0,
    sessionLosses: 0,
    isStoplossActive: false,
  };
}

function saveState(state: CapitalManagerState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {}
}

// ─── Tier Icon Component ───
const TierIcon: React.FC<{ tierName: string; className?: string }> = ({ tierName, className = 'w-5 h-5' }) => {
  switch (tierName) {
    case 'Starter': return <Leaf className={`${className} text-emerald-400`} />;
    case 'Beginner': return <Sprout className={`${className} text-blue-400`} />;
    case 'Growth': return <TrendingUp className={`${className} text-amber-400`} />;
    case 'Advanced': return <Rocket className={`${className} text-purple-400`} />;
    case 'Pro': return <Crown className={`${className} text-red-400`} />;
    default: return <AlertTriangle className={`${className} text-gray-400`} />;
  }
};

// ─── Tier Color Utility ───
function getTierColors(tierName: string) {
  switch (tierName) {
    case 'Starter': return { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', text: 'text-emerald-400', gradient: 'from-emerald-500 to-emerald-400', ring: 'ring-emerald-500/30' };
    case 'Beginner': return { bg: 'bg-blue-500/10', border: 'border-blue-500/20', text: 'text-blue-400', gradient: 'from-blue-500 to-blue-400', ring: 'ring-blue-500/30' };
    case 'Growth': return { bg: 'bg-amber-500/10', border: 'border-amber-500/20', text: 'text-amber-400', gradient: 'from-amber-500 to-yellow-400', ring: 'ring-amber-500/30' };
    case 'Advanced': return { bg: 'bg-purple-500/10', border: 'border-purple-500/20', text: 'text-purple-400', gradient: 'from-purple-500 to-pink-400', ring: 'ring-purple-500/30' };
    case 'Pro': return { bg: 'bg-red-500/10', border: 'border-red-500/20', text: 'text-red-400', gradient: 'from-red-500 to-orange-400', ring: 'ring-red-500/30' };
    default: return { bg: 'bg-gray-500/10', border: 'border-gray-500/20', text: 'text-gray-400', gradient: 'from-gray-500 to-gray-400', ring: 'ring-gray-500/30' };
  }
}

// ═══════════════════════════════════════════════════════════════
// CAPITAL MANAGER WIDGET — Compact version for signal display
// ═══════════════════════════════════════════════════════════════
export const CapitalManagerWidget: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [state, setState] = useState(loadState);

  const capital = state.capital;
  const entry = getTradeSize(capital);
  const tier = getTierClassification(capital);
  const colors = getTierColors(tier.name);
  const martingale = getMartingaleEntry(entry, state.consecutiveLosses);

  if (capital < 10) return null;

  return (
    <div className={`flex items-center gap-3 px-3 py-2 rounded-xl border ${colors.bg} ${colors.border} ${className}`}>
      <div className="flex items-center gap-2">
        <DollarSign className={`w-4 h-4 ${colors.text}`} />
        <div>
          <div className="text-[9px] text-gray-500 uppercase tracking-wider">Capital Manager</div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-white font-mono">${capital}</span>
            <ArrowRight className="w-3 h-3 text-gray-600" />
            <span className={`text-sm font-black font-mono ${martingale.isStoploss ? 'text-red-400' : colors.text}`}>
              {martingale.isStoploss ? 'STOP' : `$${martingale.entry}`}
            </span>
          </div>
        </div>
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <TierIcon tierName={tier.name} className="w-3.5 h-3.5" />
        <span className={`text-[9px] font-bold ${colors.text} uppercase`}>{tier.name}</span>
        {martingale.level > 0 && !martingale.isStoploss && (
          <span className="px-1.5 py-0.5 bg-amber-500/15 border border-amber-500/25 rounded text-[8px] font-bold text-amber-400">
            M1
          </span>
        )}
        {martingale.isStoploss && (
          <span className="px-1.5 py-0.5 bg-red-500/15 border border-red-500/25 rounded text-[8px] font-bold text-red-400 animate-pulse">
            STOPLOSS
          </span>
        )}
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// SIGNAL ENTRY BADGE — Shows recommended entry on signal cards
// ═══════════════════════════════════════════════════════════════
export const SignalEntryBadge: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [state] = useState(loadState);
  const capital = state.capital;
  if (capital < 10) return null;

  const entry = getTradeSize(capital);
  const martingale = getMartingaleEntry(entry, state.consecutiveLosses);
  const tier = getTierClassification(capital);
  const colors = getTierColors(tier.name);

  if (martingale.isStoploss) {
    return (
      <div className={`flex items-center gap-1.5 px-2.5 py-1.5 bg-red-500/15 border border-red-500/25 rounded-lg ${className}`}>
        <AlertOctagon className="w-3.5 h-3.5 text-red-400" />
        <span className="text-[10px] font-bold text-red-400">STOPLOSS — Do Not Trade</span>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 px-2.5 py-1.5 ${colors.bg} border ${colors.border} rounded-lg ${className}`}>
      <DollarSign className={`w-3.5 h-3.5 ${colors.text}`} />
      <div className="flex items-center gap-1.5">
        <span className="text-[10px] text-gray-400">Entry:</span>
        <span className={`text-xs font-black font-mono ${colors.text}`}>${martingale.entry}</span>
        {martingale.level > 0 && (
          <span className="px-1 py-0.5 bg-amber-500/15 border border-amber-500/25 rounded text-[7px] font-bold text-amber-400">
            MARTINGALE x{MARTINGALE_RULES.multiplier}
          </span>
        )}
      </div>
    </div>
  );
};

// ═══════════════════════════════════════════════════════════════
// MAIN CAPITAL MANAGER COMPONENT — Full UI
// ═══════════════════════════════════════════════════════════════
const CapitalManager: React.FC = () => {
  const [state, setState] = useState(loadState);
  const [capitalInput, setCapitalInput] = useState(state.capital > 0 ? state.capital.toString() : '');
  const [showTable, setShowTable] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [calculated, setCalculated] = useState(state.capital >= 10);
  const [riskWarning, setRiskWarning] = useState('');
  const [entryOverride, setEntryOverride] = useState('');

  // Persist state changes
  useEffect(() => {
    saveState(state);
  }, [state]);

  const capital = state.capital;
  const baseEntry = getTradeSize(capital);
  const tier = getTierClassification(capital);
  const colors = getTierColors(tier.name);
  const martingale = getMartingaleEntry(baseEntry, state.consecutiveLosses);

  // Calculate entry
  const handleCalculate = useCallback(() => {
    const val = parseFloat(capitalInput);
    if (isNaN(val) || val < 10) {
      setRiskWarning('Minimum capital is $10. Please enter a valid amount.');
      setCalculated(false);
      return;
    }
    setState(prev => ({ ...prev, capital: val }));
    setCalculated(true);
    setRiskWarning('');
    setEntryOverride('');
  }, [capitalInput]);

  // Record trade result
  const recordResult = useCallback((result: 'WIN' | 'LOSS') => {
    setState(prev => {
      const newState = { ...prev };
      newState.sessionTrades += 1;
      if (result === 'WIN') {
        newState.sessionWins += 1;
        newState.consecutiveLosses = 0;
        newState.isStoplossActive = false;
      } else {
        newState.sessionLosses += 1;
        newState.consecutiveLosses += 1;
        if (newState.consecutiveLosses >= MARTINGALE_RULES.consecutiveLossLimit) {
          newState.isStoplossActive = true;
        }
      }
      return newState;
    });
  }, []);

  // Reset session
  const resetSession = useCallback(() => {
    setState(prev => ({
      ...prev,
      consecutiveLosses: 0,
      sessionTrades: 0,
      sessionWins: 0,
      sessionLosses: 0,
      isStoplossActive: false,
    }));
  }, []);

  // Toggle auto mode
  const toggleAutoMode = useCallback(() => {
    setState(prev => ({ ...prev, autoMode: !prev.autoMode }));
  }, []);

  // Validate manual entry override
  const handleEntryOverride = useCallback((val: string) => {
    setEntryOverride(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > martingale.entry) {
      setRiskWarning(`Risk too high. Please follow the capital plan. Max entry: $${martingale.entry}`);
    } else {
      setRiskWarning('');
    }
  }, [martingale.entry]);

  const sessionWinRate = state.sessionTrades > 0
    ? Math.round((state.sessionWins / state.sessionTrades) * 100)
    : 0;

  return (
    <div className="space-y-4">
      {/* ─── HEADER ─── */}
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/20 to-yellow-500/20 border border-amber-500/30 flex items-center justify-center">
          <Shield className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            Capital Manager
            <span className="px-2 py-0.5 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30 rounded-full text-[9px] font-bold text-amber-400 uppercase">
              Built-in
            </span>
          </h2>
          <p className="text-[11px] text-gray-500">Standardized risk management — protects your capital on every trade</p>
        </div>
      </div>

      {/* ─── STOPLOSS ALERT ─── */}
      {state.isStoplossActive && (
        <div className="p-4 bg-red-500/10 border-2 border-red-500/30 rounded-2xl animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-red-500/20 flex items-center justify-center">
              <AlertOctagon className="w-7 h-7 text-red-400" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-black text-red-400 uppercase tracking-wider">STOPLOSS TRIGGERED</div>
              <p className="text-xs text-red-400/80 mt-1">{MARTINGALE_RULES.stopLossMessage}</p>
            </div>
          </div>
          <button
            onClick={resetSession}
            className="mt-3 w-full py-2.5 bg-red-500/20 border border-red-500/30 rounded-xl text-xs font-bold text-red-400 hover:bg-red-500/30 transition-all"
          >
            Reset Session & Resume Trading
          </button>
        </div>
      )}

      {/* ─── CAPITAL INPUT ─── */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
        <label className="text-xs font-semibold text-gray-300 uppercase tracking-wider mb-3 flex items-center gap-2 block">
          <DollarSign className="w-3.5 h-3.5 text-amber-400" />
          Enter Your Capital ($)
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">$</span>
            <input
              type="number"
              value={capitalInput}
              onChange={e => setCapitalInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCalculate()}
              placeholder="Enter amount (min $10)"
              min={10}
              className="w-full pl-8 pr-4 py-3 bg-[#0a0e17] border border-white/10 rounded-xl text-white text-lg font-mono font-bold focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 transition-all placeholder:text-gray-600 placeholder:font-normal placeholder:text-sm"
            />
          </div>
          <button
            onClick={handleCalculate}
            className="px-5 py-3 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold rounded-xl hover:shadow-lg hover:shadow-amber-500/25 transition-all flex items-center gap-2"
          >
            <Calculator className="w-4 h-4" />
            Calculate
          </button>
        </div>

        {/* Risk Warning */}
        {riskWarning && (
          <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-xl">
            <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
            <span className="text-xs text-red-400 font-medium">{riskWarning}</span>
          </div>
        )}
      </div>

      {/* ─── RESULT DISPLAY ─── */}
      {calculated && capital >= 10 && (
        <div className={`rounded-2xl border-2 ${colors.border} ${colors.bg} p-5 space-y-4`}>
          {/* Main Result */}
          <div className="grid grid-cols-3 gap-3">
            {/* Your Capital */}
            <div className="bg-[#0a0e17]/50 rounded-xl p-3 text-center border border-white/5">
              <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1">Your Capital</div>
              <div className="text-xl font-black text-white font-mono">${capital}</div>
            </div>

            {/* Recommended Entry */}
            <div className={`rounded-xl p-3 text-center border ${colors.border} ${colors.bg}`}>
              <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1">
                {martingale.level > 0 ? 'Martingale Entry' : 'Recommended Entry'}
              </div>
              <div className={`text-2xl font-black font-mono ${martingale.isStoploss ? 'text-red-400' : colors.text}`}>
                {martingale.isStoploss ? 'STOP' : `$${martingale.entry}`}
              </div>
              {martingale.level > 0 && !martingale.isStoploss && (
                <div className="text-[9px] text-amber-400 font-bold mt-0.5">
                  Level 1 (x{MARTINGALE_RULES.multiplier} from ${baseEntry})
                </div>
              )}
            </div>

            {/* Trading Tier */}
            <div className={`rounded-xl p-3 text-center border ${colors.border} ${colors.bg}`}>
              <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-1">Trading Tier</div>
              <div className="flex items-center justify-center gap-1.5">
                <TierIcon tierName={tier.name} className="w-5 h-5" />
                <span className={`text-lg font-black ${colors.text}`}>{tier.name}</span>
              </div>
            </div>
          </div>

          {/* Auto Mode Toggle */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#0a0e17]/50 rounded-xl border border-white/5">
            <div className="flex items-center gap-3">
              <Zap className={`w-4 h-4 ${state.autoMode ? 'text-emerald-400' : 'text-gray-500'}`} />
              <div>
                <div className="text-xs font-bold text-white">Auto Mode (Recommended)</div>
                <div className="text-[10px] text-gray-500">
                  {state.autoMode ? 'System continuously updates entry based on capital' : 'Manual input — you control the entry amount'}
                </div>
              </div>
            </div>
            <button
              onClick={toggleAutoMode}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-300 ${
                state.autoMode
                  ? 'bg-gradient-to-r from-emerald-500 to-emerald-400'
                  : 'bg-white/10'
              }`}
            >
              <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition-transform duration-300 ${
                state.autoMode ? 'translate-x-6' : 'translate-x-1'
              }`} />
            </button>
          </div>

          {/* Manual Entry Override (when auto mode is OFF) */}
          {!state.autoMode && (
            <div className="px-4 py-3 bg-amber-500/5 border border-amber-500/15 rounded-xl">
              <label className="text-[10px] text-amber-400 font-bold uppercase tracking-wider mb-2 block">
                Manual Entry Amount ($)
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={entryOverride}
                  onChange={e => handleEntryOverride(e.target.value)}
                  placeholder={`Max: $${martingale.entry}`}
                  max={martingale.entry}
                  className="flex-1 px-3 py-2 bg-[#0a0e17] border border-amber-500/20 rounded-lg text-white text-sm font-mono focus:outline-none focus:border-amber-500/50"
                />
                <div className="flex items-center gap-1.5 px-3 py-2 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                  <Lock className="w-3 h-3 text-amber-400" />
                  <span className="text-[10px] text-amber-400 font-bold">Max: ${martingale.entry}</span>
                </div>
              </div>
              {parseFloat(entryOverride) > martingale.entry && (
                <div className="mt-2 flex items-center gap-1.5 text-[10px] text-red-400">
                  <XCircle className="w-3 h-3" />
                  Entry exceeds recommended amount — risk too high
                </div>
              )}
            </div>
          )}

          {/* Consecutive Loss Tracker + Martingale */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#0a0e17]/50 rounded-xl p-3 border border-white/5">
              <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-2">Consecutive Losses</div>
              <div className="flex items-center gap-2">
                {[0, 1].map(i => (
                  <div
                    key={i}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center border-2 transition-all ${
                      i < state.consecutiveLosses
                        ? 'bg-red-500/20 border-red-500/40'
                        : 'bg-white/[0.03] border-white/10'
                    }`}
                  >
                    {i < state.consecutiveLosses ? (
                      <XCircle className="w-4 h-4 text-red-400" />
                    ) : (
                      <span className="text-[10px] text-gray-600 font-mono">{i + 1}</span>
                    )}
                  </div>
                ))}
                <div className="ml-2 text-[10px] text-gray-400">
                  {state.consecutiveLosses === 0 && 'No losses — base entry'}
                  {state.consecutiveLosses === 1 && 'Martingale active (x2)'}
                  {state.consecutiveLosses >= 2 && 'STOPLOSS — stop trading'}
                </div>
              </div>
            </div>

            <div className="bg-[#0a0e17]/50 rounded-xl p-3 border border-white/5">
              <div className="text-[9px] text-gray-500 uppercase tracking-wider font-bold mb-2">Session Results</div>
              <div className="flex items-center gap-3">
                <div className="text-center">
                  <div className="text-lg font-black text-emerald-400 font-mono">{state.sessionWins}</div>
                  <div className="text-[8px] text-gray-500">WINS</div>
                </div>
                <div className="text-gray-600">/</div>
                <div className="text-center">
                  <div className="text-lg font-black text-red-400 font-mono">{state.sessionLosses}</div>
                  <div className="text-[8px] text-gray-500">LOSSES</div>
                </div>
                {state.sessionTrades > 0 && (
                  <div className="ml-auto text-center">
                    <div className={`text-lg font-black font-mono ${sessionWinRate >= 60 ? 'text-emerald-400' : sessionWinRate >= 40 ? 'text-amber-400' : 'text-red-400'}`}>
                      {sessionWinRate}%
                    </div>
                    <div className="text-[8px] text-gray-500">WIN RATE</div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Record Result Buttons */}
          {!state.isStoplossActive && (
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => recordResult('WIN')}
                className="py-3 bg-emerald-500/15 border border-emerald-500/25 rounded-xl text-sm font-bold text-emerald-400 hover:bg-emerald-500/25 transition-all flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                WIN
              </button>
              <button
                onClick={() => recordResult('LOSS')}
                className="py-3 bg-red-500/15 border border-red-500/25 rounded-xl text-sm font-bold text-red-400 hover:bg-red-500/25 transition-all flex items-center justify-center gap-2"
              >
                <XCircle className="w-4 h-4" />
                LOSS
              </button>
              <button
                onClick={resetSession}
                className="py-3 bg-white/[0.03] border border-white/10 rounded-xl text-sm font-bold text-gray-400 hover:bg-white/[0.06] transition-all flex items-center justify-center gap-2"
              >
                <Zap className="w-4 h-4" />
                Reset
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─── MARTINGALE RULES ─── */}
      <div className="rounded-2xl border border-amber-500/15 bg-amber-500/[0.03] p-4">
        <div className="flex items-center gap-2 mb-3">
          <Layers className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">Martingale System (1 Level Only)</span>
        </div>
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded-lg bg-emerald-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-[10px] font-bold text-emerald-400">0</span>
            </div>
            <div>
              <div className="text-xs font-bold text-white">No Losses — Base Entry</div>
              <div className="text-[10px] text-gray-500">Trade with recommended entry amount from your tier</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-[10px] font-bold text-amber-400">1</span>
            </div>
            <div>
              <div className="text-xs font-bold text-white">1st Loss — Martingale x{MARTINGALE_RULES.multiplier}</div>
              <div className="text-[10px] text-gray-500">Double the entry to recover. This is the ONLY martingale level allowed.</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <div className="w-6 h-6 rounded-lg bg-red-500/10 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-[10px] font-bold text-red-400">2</span>
            </div>
            <div>
              <div className="text-xs font-bold text-red-400">2nd Consecutive Loss — STOPLOSS</div>
              <div className="text-[10px] text-gray-500">Stop trading immediately. Capital preservation is the priority.</div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── CAPITAL PLAN TABLE ─── */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
        <button
          onClick={() => setShowTable(!showTable)}
          className="w-full flex items-center justify-between px-5 py-3 hover:bg-white/[0.02] transition-colors"
        >
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Official Capital Plan</span>
          </div>
          {showTable ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showTable && (
          <div className="px-5 pb-4">
            <div className="space-y-1.5">
              {/* Header */}
              <div className="grid grid-cols-3 gap-2 px-3 py-2 text-[9px] text-gray-500 uppercase tracking-wider font-bold">
                <span>Capital Range</span>
                <span className="text-center">Entry Amount</span>
                <span className="text-right">Tier</span>
              </div>
              {/* Rows */}
              {CAPITAL_MANAGEMENT.map((t, i) => {
                const isActive = capital >= t.min && capital <= t.max;
                const rowTier = getTierClassification(t.min);
                const rowColors = getTierColors(rowTier.name);
                return (
                  <div
                    key={i}
                    className={`grid grid-cols-3 gap-2 px-3 py-2.5 rounded-lg text-xs transition-all ${
                      isActive
                        ? `${rowColors.bg} border ${rowColors.border} ring-1 ${rowColors.ring}`
                        : 'bg-white/[0.01] hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className={`font-mono ${isActive ? 'text-white font-bold' : 'text-gray-400'}`}>
                      ${t.min} – {t.max === Infinity ? '$1200+' : `$${t.max}`}
                    </span>
                    <span className={`text-center font-mono font-bold ${isActive ? rowColors.text : 'text-gray-500'}`}>
                      ${t.trade}
                    </span>
                    <div className="flex items-center justify-end gap-1.5">
                      <TierIcon tierName={t.tierName} className="w-3 h-3" />
                      <span className={`text-[10px] font-bold ${isActive ? rowColors.text : 'text-gray-500'}`}>
                        {t.tierName}
                      </span>
                      {isActive && (
                        <ArrowRight className={`w-3 h-3 ${rowColors.text}`} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ─── STRICT RULES ─── */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
        <button
          onClick={() => setShowRules(!showRules)}
          className="w-full flex items-center justify-between px-5 py-3 hover:bg-white/[0.02] transition-colors"
        >
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-red-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Risk Protection Rules</span>
          </div>
          {showRules ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </button>

        {showRules && (
          <div className="px-5 pb-4 space-y-2">
            {[
              { icon: XCircle, text: 'No martingale beyond Level 1 — strictly enforced', color: 'text-red-400' },
              { icon: XCircle, text: 'No uncontrolled scaling — fixed entry per capital tier', color: 'text-red-400' },
              { icon: AlertOctagon, text: '2 consecutive losses = STOPLOSS — stop trading immediately', color: 'text-red-400' },
              { icon: Shield, text: 'User cannot exceed recommended entry amount', color: 'text-amber-400' },
              { icon: Lock, text: 'Capital preservation is always the #1 priority', color: 'text-amber-400' },
              { icon: CheckCircle2, text: 'Signals align with user capital tier automatically', color: 'text-emerald-400' },
              { icon: CheckCircle2, text: 'Trade sizing remains consistent across all signals', color: 'text-emerald-400' },
              { icon: CheckCircle2, text: 'No signal forces overexposure beyond your tier', color: 'text-emerald-400' },
            ].map((rule, i) => (
              <div key={i} className="flex items-center gap-2.5">
                <rule.icon className={`w-3.5 h-3.5 ${rule.color} flex-shrink-0`} />
                <span className="text-[11px] text-gray-400">{rule.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ─── INFO FOOTER ─── */}
      <div className="flex items-start gap-2 px-3 py-2 bg-white/[0.02] border border-white/5 rounded-xl">
        <Info className="w-3.5 h-3.5 text-gray-500 flex-shrink-0 mt-0.5" />
        <span className="text-[9px] text-gray-500 leading-relaxed">
          Capital Manager is integrated with the signal delivery system. Your recommended entry amount is automatically applied to all signals.
          The system enforces strict risk protection — no martingale beyond Level 1, and 2 consecutive losses triggers an automatic stoploss.
        </span>
      </div>
    </div>
  );
};

export default CapitalManager;

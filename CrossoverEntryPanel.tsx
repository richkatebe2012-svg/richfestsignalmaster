import React from 'react';
import { Signal } from '@/contexts/AppContext';
import { OTC_PAIR_ROI } from '@/data/constants';
import {
  ArrowUpCircle, ArrowDownCircle, CheckCircle2, XCircle,
  Target, Clock, Zap, TrendingUp, TrendingDown, Shield,
  Award, BarChart3, Activity, Eye, Bell
} from 'lucide-react';

interface CrossoverEntryPanelProps {
  signal: Signal;
}

const CrossoverEntryPanel: React.FC<CrossoverEntryPanelProps> = ({ signal }) => {
  const entry = signal.entryOpportunity;
  const isBuy = signal.direction === 'BUY';
  const displayDirection = signal.direction;

  const winChance = signal.winProbability || entry?.winChance || 0;
  const quality = signal.crossoverQuality || entry?.crossoverQuality || 'standard';
  const roi = signal.pairROI || OTC_PAIR_ROI[signal.pair] || 90;
  const isHighProb = winChance >= 85;

  const qualityColors = {
    perfect: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', border: 'border-emerald-500/30', label: 'PERFECT' },
    strong: { bg: 'bg-blue-500/20', text: 'text-blue-400', border: 'border-blue-500/30', label: 'STRONG' },
    standard: { bg: 'bg-amber-500/20', text: 'text-amber-400', border: 'border-amber-500/30', label: 'STANDARD' },
  };
  const qStyle = qualityColors[quality];

  return (
    <div className={`rounded-2xl border overflow-hidden ${
      isHighProb
        ? isBuy
          ? 'border-emerald-500/40 bg-gradient-to-br from-emerald-500/10 via-emerald-500/5 to-transparent'
          : 'border-red-500/40 bg-gradient-to-br from-red-500/10 via-red-500/5 to-transparent'
        : 'border-amber-500/30 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent'
    }`}>
      {/* Header: Entry Opportunity After Crossover */}
      <div className={`px-4 py-3 border-b ${isBuy ? 'border-emerald-500/20' : 'border-red-500/20'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
              isBuy ? 'bg-emerald-500/20' : 'bg-red-500/20'
            }`}>
              <Target className={`w-4 h-4 ${isBuy ? 'text-emerald-400' : 'text-red-400'}`} />
            </div>
            <div>
              <div className="text-xs font-bold text-white uppercase tracking-wider">
                Entry Opportunity — Signal Confirmed

              </div>
              <div className="text-[10px] text-gray-500">
                Pocket Option OTC — {signal.pair}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isHighProb && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30 rounded-lg">
                <Award className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[10px] font-bold text-amber-400">HIGH PROBABILITY</span>
              </div>
            )}
            {signal.allConditionsConfirmed && (
              <div className="flex items-center gap-1 px-2 py-1 bg-emerald-500/20 border border-emerald-500/30 rounded-lg">
                <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                <span className="text-[8px] font-bold text-emerald-400">VALIDATED</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="p-4 space-y-4">
        {/* Direction + Win Probability */}
        <div className="flex items-center gap-4">
          {/* BUY/SELL Badge */}
          <div className={`flex-1 flex items-center gap-3 p-3 rounded-xl border ${
            isBuy
              ? 'bg-emerald-500/10 border-emerald-500/20'
              : 'bg-red-500/10 border-red-500/20'
          }`}>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
              isBuy ? 'bg-emerald-500/20' : 'bg-red-500/20'
            }`}>
              {isBuy ? (
                <ArrowUpCircle className="w-7 h-7 text-emerald-400" />
              ) : (
                <ArrowDownCircle className="w-7 h-7 text-red-400" />
              )}
            </div>
            <div>
              <div className={`text-2xl font-black tracking-wider ${
                isBuy ? 'text-emerald-400' : 'text-red-400'
              }`}>
                {displayDirection}
              </div>
              <div className="text-[10px] text-gray-500 uppercase tracking-wider">
                {isBuy ? 'Bullish Entry' : 'Bearish Entry'} — 1 min expiry
              </div>
            </div>
          </div>


          {/* Win Probability Circle */}
          <div className="flex flex-col items-center">
            <div className={`relative w-20 h-20 rounded-full flex items-center justify-center border-4 ${
              winChance >= 85
                ? 'border-emerald-500 shadow-lg shadow-emerald-500/30'
                : winChance >= 75
                ? 'border-amber-500 shadow-lg shadow-amber-500/30'
                : 'border-gray-500'
            }`}>
              <div className="text-center">
                <div className={`text-xl font-black ${
                  winChance >= 85 ? 'text-emerald-400' : winChance >= 75 ? 'text-amber-400' : 'text-gray-400'
                }`}>
                  {winChance}%
                </div>
              </div>
              {/* Circular progress effect */}
              <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 80 80">
                <circle cx="40" cy="40" r="36" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="3" />
                <circle
                  cx="40" cy="40" r="36" fill="none"
                  stroke={winChance >= 85 ? '#10b981' : winChance >= 75 ? '#f59e0b' : '#6b7280'}
                  strokeWidth="3"
                  strokeDasharray={`${(winChance / 100) * 226} 226`}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
            </div>
            <div className="text-[9px] text-gray-500 mt-1 uppercase tracking-wider font-bold">Win Chance</div>
          </div>
        </div>

        {/* Crossover Quality + ROI */}
        <div className="grid grid-cols-3 gap-2">
          <div className={`p-2.5 rounded-xl border text-center ${qStyle.bg} ${qStyle.border}`}>
            <div className="text-[8px] text-gray-500 uppercase tracking-wider mb-1">Signal Quality</div>
            <div className={`text-xs font-bold ${qStyle.text}`}>{qStyle.label}</div>

          </div>
          <div className="p-2.5 rounded-xl border bg-purple-500/10 border-purple-500/20 text-center">
            <div className="text-[8px] text-gray-500 uppercase tracking-wider mb-1">ROI</div>
            <div className="text-xs font-bold text-purple-400">{roi}%</div>
          </div>
          <div className="p-2.5 rounded-xl border bg-blue-500/10 border-blue-500/20 text-center">
            <div className="text-[8px] text-gray-500 uppercase tracking-wider mb-1">Strength</div>
            <div className="text-xs font-bold text-blue-400">{signal.strength}%</div>
          </div>
        </div>

        {entry?.conditions && (
          <div className="space-y-2">
            <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold flex items-center gap-1.5">
              <BarChart3 className="w-3 h-3" />
              Signal Entry Conditions (v2 Strict)
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {[
                { label: 'Price crossed signal line', met: entry.conditions.candleCrossedTMA, icon: Activity },
                { label: 'Trend line alignment confirmed', met: entry.conditions.emaCrossedTMA, icon: TrendingUp },
                { label: 'Price above/below BOTH lines', met: entry.conditions.priceAboveBothIndicators ?? true, icon: Shield },
                { label: 'Candle body matches direction', met: entry.conditions.candleBodyMatchesDirection ?? true, icon: BarChart3 },
                { label: 'Oscillator in favorable zone', met: entry.conditions.demarkerFavorable, icon: Zap },
                { label: 'Fresh signal (not continuation)', met: entry.conditions.freshCrossover, icon: Target },
              ].map((cond, i) => (
                <div key={i} className={`flex items-center gap-2 px-3 py-2 rounded-lg border ${
                  cond.met
                    ? 'bg-emerald-500/5 border-emerald-500/15'
                    : 'bg-red-500/5 border-red-500/10'
                }`}>
                  {cond.met ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 text-red-400/50 flex-shrink-0" />
                  )}
                  <cond.icon className={`w-3 h-3 ${cond.met ? 'text-emerald-400/60' : 'text-red-400/30'} flex-shrink-0`} />
                  <span className={`text-[11px] ${cond.met ? 'text-gray-300' : 'text-gray-500'}`}>
                    {cond.label}
                  </span>
                  <span className={`ml-auto text-[9px] font-bold ${cond.met ? 'text-emerald-400' : 'text-red-400/50'}`}>
                    {cond.met ? 'CONFIRMED' : 'FAILED'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}



        {/* Entry Summary */}
        {entry?.summary && (
          <div className={`px-3 py-2.5 rounded-xl border ${
            isHighProb
              ? isBuy ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-red-500/5 border-red-500/15'
              : 'bg-amber-500/5 border-amber-500/15'
          }`}>
            <div className="flex items-start gap-2">
              <Shield className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                isHighProb
                  ? isBuy ? 'text-emerald-400' : 'text-red-400'
                  : 'text-amber-400'
              }`} />
              <p className="text-[11px] text-gray-300 leading-relaxed">{entry.summary}</p>
            </div>
          </div>
        )}

        {/* Entry Timing */}
        {signal.timing && (
          <div className="flex items-center gap-2 px-3 py-2 bg-blue-500/5 border border-blue-500/15 rounded-xl">
            <Bell className="w-3.5 h-3.5 text-blue-400" />
            <span className="text-[11px] text-blue-400 font-medium">
              Enter {displayDirection} at next candle open: {new Date(signal.timing.nextCandleOpen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

export default CrossoverEntryPanel;

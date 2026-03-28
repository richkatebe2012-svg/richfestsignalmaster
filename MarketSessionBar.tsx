import React, { useState, useEffect, useMemo } from 'react';
import {
  Globe, Clock, TrendingUp, AlertTriangle, ChevronDown, ChevronUp,
  Droplets, Zap, Moon, Sun, Sunrise, Sunset
} from 'lucide-react';

export interface MarketSessionData {
  activeSessions: string[];
  activeOverlaps: string[];
  liquidityLevel: string;
  confidenceAdjustment: number;
  isWeekend: boolean;
  isLateFriday: boolean;
  sessionDescription?: string;
  minStrengthThreshold?: number;
}

interface SessionDef {
  name: string;
  displayName: string;
  openHour: number;
  closeHour: number;
  color: string;
  bgColor: string;
  borderColor: string;
  icon: React.ReactNode;
}

const SESSIONS: SessionDef[] = [
  { name: 'sydney', displayName: 'Sydney', openHour: 22, closeHour: 7, color: 'text-cyan-400', bgColor: 'bg-cyan-500', borderColor: 'border-cyan-500/30', icon: <Moon className="w-3 h-3" /> },
  { name: 'tokyo', displayName: 'Tokyo', openHour: 0, closeHour: 9, color: 'text-orange-400', bgColor: 'bg-orange-500', borderColor: 'border-orange-500/30', icon: <Sunrise className="w-3 h-3" /> },
  { name: 'london', displayName: 'London', openHour: 7, closeHour: 16, color: 'text-blue-400', bgColor: 'bg-blue-500', borderColor: 'border-blue-500/30', icon: <Sun className="w-3 h-3" /> },
  { name: 'new_york', displayName: 'New York', openHour: 12, closeHour: 21, color: 'text-emerald-400', bgColor: 'bg-emerald-500', borderColor: 'border-emerald-500/30', icon: <Sunset className="w-3 h-3" /> },
];

const OVERLAPS = [
  { name: 'Sydney/Tokyo', startHour: 0, endHour: 7, color: 'bg-gradient-to-r from-cyan-500/40 to-orange-500/40' },
  { name: 'Tokyo/London', startHour: 7, endHour: 9, color: 'bg-gradient-to-r from-orange-500/40 to-blue-500/40' },
  { name: 'London/New York', startHour: 12, endHour: 16, color: 'bg-gradient-to-r from-blue-500/40 to-emerald-500/40' },
];

function isHourInSession(hour: number, openHour: number, closeHour: number): boolean {
  if (openHour < closeHour) return hour >= openHour && hour < closeHour;
  return hour >= openHour || hour < closeHour;
}

function getSessionBarPosition(openHour: number, closeHour: number): { left: string; width: string } {
  const totalHours = 24;
  if (openHour < closeHour) {
    const left = (openHour / totalHours) * 100;
    const width = ((closeHour - openHour) / totalHours) * 100;
    return { left: `${left}%`, width: `${width}%` };
  }
  // Wraps midnight - we'll render as one bar from openHour to 24 + 0 to closeHour
  // For visual simplicity, show the full span
  const left = (openHour / totalHours) * 100;
  const width = ((24 - openHour + closeHour) / totalHours) * 100;
  return { left: `${left}%`, width: `${Math.min(width, 100 - left)}%` };
}

const liquidityConfig: Record<string, { label: string; color: string; bgColor: string; barColor: string; pct: number }> = {
  'very_high': { label: 'Very High', color: 'text-emerald-400', bgColor: 'bg-emerald-500/15', barColor: 'bg-emerald-400', pct: 95 },
  'high': { label: 'High', color: 'text-blue-400', bgColor: 'bg-blue-500/15', barColor: 'bg-blue-400', pct: 75 },
  'medium': { label: 'Medium', color: 'text-amber-400', bgColor: 'bg-amber-500/15', barColor: 'bg-amber-400', pct: 50 },
  'low': { label: 'Low', color: 'text-red-400', bgColor: 'bg-red-500/15', barColor: 'bg-red-400', pct: 25 },
};

interface MarketSessionBarProps {
  sessionData?: MarketSessionData | null;
  compact?: boolean;
}

const MarketSessionBar: React.FC<MarketSessionBarProps> = ({ sessionData, compact = false }) => {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const utcHour = currentTime.getUTCHours();
  const utcMinute = currentTime.getUTCMinutes();
  const utcDay = currentTime.getUTCDay();
  const timeProgress = ((utcHour * 60 + utcMinute) / (24 * 60)) * 100;

  const activeSessions = useMemo(() => {
    if (sessionData?.activeSessions) return sessionData.activeSessions;
    return SESSIONS.filter(s => isHourInSession(utcHour, s.openHour, s.closeHour)).map(s => s.name);
  }, [utcHour, sessionData]);

  const activeOverlaps = useMemo(() => {
    if (sessionData?.activeOverlaps) return sessionData.activeOverlaps;
    return OVERLAPS.filter(o => utcHour >= o.startHour && utcHour < o.endHour).map(o => o.name);
  }, [utcHour, sessionData]);

  const isWeekend = sessionData?.isWeekend ?? (utcDay === 0 || utcDay === 6);
  const isLateFriday = sessionData?.isLateFriday ?? (utcDay === 5 && utcHour >= 20);
  const liquidityLevel = sessionData?.liquidityLevel || (activeSessions.length === 0 ? 'low' : activeSessions.length > 1 ? 'high' : 'medium');
  const confidenceAdj = sessionData?.confidenceAdjustment ?? 0;
  const liqConfig = liquidityConfig[liquidityLevel] || liquidityConfig['medium'];

  const sessionDescription = sessionData?.sessionDescription || (() => {
    if (isWeekend) return 'Weekend — Markets closed. Reduced liquidity.';
    if (isLateFriday) return 'Late Friday — Markets winding down.';
    if (activeOverlaps.length > 0) return `${activeOverlaps.join(' & ')} overlap — Peak liquidity.`;
    if (activeSessions.length > 0) {
      const names = activeSessions.map(n => SESSIONS.find(s => s.name === n)?.displayName || n);
      return `${names.join(' & ')} session${names.length > 1 ? 's' : ''} active.`;
    }
    return 'Between sessions — Low liquidity.';
  })();

  if (compact) {
    return (
      <div className="flex items-center gap-2 flex-wrap">
        {/* Active session badges */}
        {activeSessions.map(name => {
          const sess = SESSIONS.find(s => s.name === name);
          if (!sess) return null;
          return (
            <div key={name} className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border ${sess.borderColor} bg-white/[0.03]`}>
              <div className={`w-2 h-2 rounded-full ${sess.bgColor} animate-pulse`} />
              <span className={`text-[10px] font-bold ${sess.color}`}>{sess.displayName}</span>
            </div>
          );
        })}
        {activeOverlaps.length > 0 && (
          <div className="flex items-center gap-1.5 px-2 py-1 bg-amber-500/10 border border-amber-500/20 rounded-lg">
            <Zap className="w-3 h-3 text-amber-400" />
            <span className="text-[10px] font-bold text-amber-400">Overlap</span>
          </div>
        )}
        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-lg ${liqConfig.bgColor}`}>
          <Droplets className={`w-3 h-3 ${liqConfig.color}`} />
          <span className={`text-[10px] font-bold ${liqConfig.color}`}>{liqConfig.label}</span>
        </div>
        {(isWeekend || isLateFriday) && (
          <div className="flex items-center gap-1 px-2 py-1 bg-red-500/10 border border-red-500/20 rounded-lg">
            <AlertTriangle className="w-3 h-3 text-red-400" />
            <span className="text-[10px] font-bold text-red-400">{isWeekend ? 'Weekend' : 'Late Fri'}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-white/[0.02] transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 flex items-center justify-center">
            <Globe className="w-4.5 h-4.5 text-blue-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-white">Market Sessions</h3>
              {(isWeekend || isLateFriday) && (
                <div className="flex items-center gap-1 px-1.5 py-0.5 bg-red-500/15 rounded-md">
                  <AlertTriangle className="w-2.5 h-2.5 text-red-400" />
                  <span className="text-[9px] font-bold text-red-400">{isWeekend ? 'WEEKEND' : 'LATE FRIDAY'}</span>
                </div>
              )}
            </div>
            <p className="text-[10px] text-gray-500 mt-0.5 max-w-md truncate">{sessionDescription}</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Active session pills */}
          <div className="hidden sm:flex items-center gap-1.5">
            {activeSessions.map(name => {
              const sess = SESSIONS.find(s => s.name === name);
              if (!sess) return null;
              return (
                <div key={name} className={`flex items-center gap-1 px-2 py-1 rounded-lg border ${sess.borderColor} bg-white/[0.03]`}>
                  <div className={`w-1.5 h-1.5 rounded-full ${sess.bgColor} animate-pulse`} />
                  <span className={`text-[10px] font-bold ${sess.color}`}>{sess.displayName}</span>
                </div>
              );
            })}
            {activeOverlaps.length > 0 && (
              <div className="flex items-center gap-1 px-2 py-1 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <Zap className="w-3 h-3 text-amber-400" />
                <span className="text-[10px] font-bold text-amber-400">{activeOverlaps[0]}</span>
              </div>
            )}
          </div>

          {/* Liquidity badge */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl ${liqConfig.bgColor}`}>
            <Droplets className={`w-3.5 h-3.5 ${liqConfig.color}`} />
            <span className={`text-xs font-bold ${liqConfig.color}`}>{liqConfig.label}</span>
          </div>

          {/* Confidence adjustment */}
          {confidenceAdj !== 0 && (
            <div className={`flex items-center gap-1 px-2 py-1.5 rounded-xl ${confidenceAdj > 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'}`}>
              <TrendingUp className={`w-3 h-3 ${confidenceAdj > 0 ? 'text-emerald-400' : 'text-red-400'}`} />
              <span className={`text-[10px] font-bold font-mono ${confidenceAdj > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {confidenceAdj > 0 ? '+' : ''}{confidenceAdj}%
              </span>
            </div>
          )}

          {/* UTC Clock */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white/[0.03] border border-white/5 rounded-xl">
            <Clock className="w-3.5 h-3.5 text-gray-400" />
            <span className="text-xs font-mono text-gray-300">
              {String(utcHour).padStart(2, '0')}:{String(utcMinute).padStart(2, '0')} UTC
            </span>
          </div>

          {expanded ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </div>
      </div>

      {/* Visual Timeline */}
      <div className="px-4 pb-3">
        <div className="relative h-12 bg-[#0a0e17] rounded-xl border border-white/5 overflow-hidden">
          {/* Hour markers */}
          {[0, 3, 6, 9, 12, 15, 18, 21].map(h => (
            <div key={h} className="absolute top-0 bottom-0 border-l border-white/[0.04]" style={{ left: `${(h / 24) * 100}%` }}>
              <span className="absolute -top-0.5 left-1 text-[8px] text-gray-600 font-mono">{String(h).padStart(2, '0')}</span>
            </div>
          ))}

          {/* Session bars */}
          {SESSIONS.map(sess => {
            const isActive = activeSessions.includes(sess.name);
            const pos = getSessionBarPosition(sess.openHour, sess.closeHour);
            // Handle wrap-around for Sydney
            if (sess.openHour > sess.closeHour) {
              // Render two segments
              const seg1Left = (sess.openHour / 24) * 100;
              const seg1Width = ((24 - sess.openHour) / 24) * 100;
              const seg2Left = 0;
              const seg2Width = (sess.closeHour / 24) * 100;
              return (
                <React.Fragment key={sess.name}>
                  <div
                    className={`absolute rounded-sm transition-all ${sess.bgColor} ${isActive ? 'opacity-40' : 'opacity-15'}`}
                    style={{ left: `${seg1Left}%`, width: `${seg1Width}%`, top: `${SESSIONS.indexOf(sess) * 10 + 14}px`, height: '8px' }}
                  />
                  <div
                    className={`absolute rounded-sm transition-all ${sess.bgColor} ${isActive ? 'opacity-40' : 'opacity-15'}`}
                    style={{ left: `${seg2Left}%`, width: `${seg2Width}%`, top: `${SESSIONS.indexOf(sess) * 10 + 14}px`, height: '8px' }}
                  />
                </React.Fragment>
              );
            }
            return (
              <div
                key={sess.name}
                className={`absolute rounded-sm transition-all ${sess.bgColor} ${isActive ? 'opacity-40' : 'opacity-15'}`}
                style={{ ...pos, top: `${SESSIONS.indexOf(sess) * 10 + 14}px`, height: '8px' }}
              />
            );
          })}

          {/* Overlap highlights */}
          {OVERLAPS.map(overlap => {
            const isActive = activeOverlaps.includes(overlap.name);
            const left = (overlap.startHour / 24) * 100;
            const width = ((overlap.endHour - overlap.startHour) / 24) * 100;
            return (
              <div
                key={overlap.name}
                className={`absolute top-0 bottom-0 ${overlap.color} ${isActive ? 'opacity-100' : 'opacity-0'} transition-opacity`}
                style={{ left: `${left}%`, width: `${width}%` }}
              >
                {isActive && (
                  <div className="absolute inset-0 flex items-end justify-center pb-0.5">
                    <span className="text-[7px] font-bold text-white/70 whitespace-nowrap">{overlap.name}</span>
                  </div>
                )}
              </div>
            );
          })}

          {/* Current time indicator */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-10 transition-all"
            style={{ left: `${timeProgress}%` }}
          >
            <div className="absolute -top-0.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-400 shadow-lg shadow-amber-400/50" />
            <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-400 shadow-lg shadow-amber-400/50" />
          </div>
        </div>

        {/* Session labels below timeline */}
        <div className="flex items-center justify-between mt-2">
          {SESSIONS.map(sess => {
            const isActive = activeSessions.includes(sess.name);
            return (
              <div key={sess.name} className={`flex items-center gap-1.5 transition-opacity ${isActive ? 'opacity-100' : 'opacity-40'}`}>
                <div className={`w-2 h-2 rounded-full ${sess.bgColor} ${isActive ? 'animate-pulse' : ''}`} />
                <span className={`text-[10px] font-medium ${isActive ? sess.color : 'text-gray-600'}`}>
                  {sess.displayName}
                </span>
                <span className="text-[9px] text-gray-600 font-mono">
                  {String(sess.openHour).padStart(2, '0')}-{String(sess.closeHour).padStart(2, '0')}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expanded Details */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-white/5 pt-4">
          {/* Liquidity Meter */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-gray-400 font-medium">Current Liquidity</span>
              <span className={`text-xs font-bold ${liqConfig.color}`}>{liqConfig.label}</span>
            </div>
            <div className="h-2 bg-white/5 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ${liqConfig.barColor}`}
                style={{ width: `${liqConfig.pct}%` }}
              />
            </div>
          </div>

          {/* Session Details Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {SESSIONS.map(sess => {
              const isActive = activeSessions.includes(sess.name);
              const hoursOpen = sess.openHour < sess.closeHour
                ? sess.closeHour - sess.openHour
                : 24 - sess.openHour + sess.closeHour;

              // Time until session opens/closes
              let timeUntil = '';
              if (isActive) {
                let hoursLeft: number;
                if (sess.openHour < sess.closeHour) {
                  hoursLeft = sess.closeHour - utcHour;
                } else {
                  hoursLeft = utcHour >= sess.openHour ? (24 - utcHour + sess.closeHour) : (sess.closeHour - utcHour);
                }
                timeUntil = `Closes in ~${hoursLeft}h`;
              } else {
                let hoursToOpen: number;
                if (utcHour < sess.openHour) {
                  hoursToOpen = sess.openHour - utcHour;
                } else {
                  hoursToOpen = 24 - utcHour + sess.openHour;
                }
                timeUntil = `Opens in ~${hoursToOpen}h`;
              }

              return (
                <div key={sess.name} className={`p-3 rounded-xl border transition-all ${isActive ? `${sess.borderColor} bg-white/[0.03]` : 'border-white/5 bg-white/[0.01]'}`}>
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-6 h-6 rounded-lg flex items-center justify-center ${isActive ? sess.bgColor + '/20' : 'bg-white/5'}`}>
                      <span className={isActive ? sess.color : 'text-gray-600'}>{sess.icon}</span>
                    </div>
                    <div>
                      <div className={`text-xs font-bold ${isActive ? sess.color : 'text-gray-500'}`}>{sess.displayName}</div>
                      <div className="text-[9px] text-gray-600 font-mono">{String(sess.openHour).padStart(2, '0')}:00 - {String(sess.closeHour).padStart(2, '0')}:00 UTC</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-medium ${isActive ? 'text-emerald-400' : 'text-gray-600'}`}>
                      {isActive ? 'ACTIVE' : 'CLOSED'}
                    </span>
                    <span className="text-[9px] text-gray-600">{timeUntil}</span>
                  </div>
                  <div className="mt-1.5 text-[9px] text-gray-600">{hoursOpen}h duration</div>
                </div>
              );
            })}
          </div>

          {/* Overlap Info */}
          <div>
            <h4 className="text-xs font-semibold text-gray-400 mb-2">Session Overlaps (Highest Liquidity)</h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {OVERLAPS.map(overlap => {
                const isActive = activeOverlaps.includes(overlap.name);
                return (
                  <div key={overlap.name} className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all ${isActive ? 'bg-amber-500/10 border-amber-500/20' : 'bg-white/[0.01] border-white/5'}`}>
                    <Zap className={`w-3.5 h-3.5 flex-shrink-0 ${isActive ? 'text-amber-400' : 'text-gray-600'}`} />
                    <div>
                      <div className={`text-[10px] font-bold ${isActive ? 'text-amber-400' : 'text-gray-500'}`}>{overlap.name}</div>
                      <div className="text-[9px] text-gray-600 font-mono">{String(overlap.startHour).padStart(2, '0')}:00 - {String(overlap.endHour).padStart(2, '0')}:00 UTC</div>
                    </div>
                    {isActive && <span className="ml-auto text-[9px] font-bold text-amber-400">LIVE</span>}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Confidence Impact */}
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-3.5 h-3.5 text-gray-400" />
              <span className="text-xs font-semibold text-gray-400">Session Impact on Signals</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[10px] text-gray-500 mb-1">Confidence Adjustment</div>
                <div className={`text-lg font-bold font-mono ${confidenceAdj > 0 ? 'text-emerald-400' : confidenceAdj < 0 ? 'text-red-400' : 'text-gray-400'}`}>
                  {confidenceAdj > 0 ? '+' : ''}{confidenceAdj}%
                </div>
              </div>
              <div>
                <div className="text-[10px] text-gray-500 mb-1">Min Strength Threshold</div>
                <div className="text-lg font-bold font-mono text-amber-400">
                  {sessionData?.minStrengthThreshold || 75}%
                </div>
              </div>
            </div>
            {(isWeekend || isLateFriday) && (
              <div className="mt-2 flex items-start gap-2 px-3 py-2 bg-red-500/10 border border-red-500/20 rounded-lg">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />
                <div>
                  <div className="text-[10px] font-bold text-red-400">
                    {isWeekend ? 'Weekend Trading Warning' : 'Late Friday Warning'}
                  </div>
                  <div className="text-[9px] text-gray-400 mt-0.5">
                    {isWeekend
                      ? 'Markets are closed. OTC pairs have minimal liquidity, wider spreads, and unpredictable price action. Signal confidence is significantly reduced.'
                      : 'Markets are winding down for the weekend. Reduced liquidity and increased spread risk. Consider reducing position sizes.'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MarketSessionBar;

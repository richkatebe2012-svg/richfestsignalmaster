import React, { useState, useMemo, useCallback } from 'react';
import {
  AlertTriangle, Shield, Clock, Zap, ChevronDown, ChevronUp,
  ArrowUpCircle, ArrowDownCircle, ArrowRight, SkipForward, Timer,
  Target, Flame, XCircle, CheckCircle2, Shuffle, GitBranch,
  ArrowRightCircle, Ban, FastForward, Gauge, Eye, Volume2
} from 'lucide-react';
import { playAlertSound } from '@/lib/audioEngine';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ConflictSlotInfo {
  slotId: number;
  pair: string;
  signal: 'BUY' | 'SELL';
  confidence: number;
  riskLevel: string;
  entrySeconds: number;          // seconds remaining from countdown start
  absoluteEntryMs: number;       // absolute timestamp of entry
  countdownStart: number;        // timestamp when countdown started
  originalEntryTime: string;     // display string e.g. "11:13:00"
}

export interface ConflictResolution {
  slotId: number;
  pair: string;
  signal: 'BUY' | 'SELL';
  confidence: number;
  riskLevel: string;
  priorityScore: number;
  action: 'EXECUTE' | 'DELAY' | 'SKIP';
  reason: string;
  delaySeconds: number;          // 0 for EXECUTE, buffer for DELAY, 0 for SKIP
  adjustedEntrySeconds: number;  // new countdown seconds after adjustment
  originalEntryTime: string;
  adjustedEntryTime: string;     // new display time after adjustment
  switchBufferApplied: number;   // seconds of buffer added for pair switching
}

export interface ConflictGroup {
  id: string;
  slots: ConflictSlotInfo[];
  resolutions: ConflictResolution[];
  severity: 'warning' | 'critical';  // critical = 3+ pairs or <15s gap
  overlapWindowSeconds: number;       // how tight the overlap is
  primaryTradeSlotId: number;         // recommended first trade
}

// ─── Constants ───────────────────────────────────────────────────────────────

const CONFLICT_WINDOW_SECONDS = 30;
const PAIR_SWITCH_BUFFER_SECONDS = 8;  // time to switch pairs on Pocket Option
const NEXT_CANDLE_DELAY_SECONDS = 60;  // delay to next 1m candle

// ─── Risk multiplier for priority scoring ────────────────────────────────────

function getRiskMultiplier(riskLevel: string): number {
  switch (riskLevel.toLowerCase()) {
    case 'low': return 1.25;
    case 'medium': return 1.0;
    case 'high': return 0.75;
    case 'very_high': return 0.5;
    default: return 1.0;
  }
}

function computePriorityScore(confidence: number, riskLevel: string): number {
  return Math.round(confidence * getRiskMultiplier(riskLevel) * 10) / 10;
}

function formatTimeOffset(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function addSecondsToTimeString(timeStr: string, addSec: number): string {
  // Parse HH:MM:SS or MM:SS
  const parts = timeStr.split(':').map(Number);
  let totalSeconds: number;
  if (parts.length === 3) {
    totalSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
  } else if (parts.length === 2) {
    totalSeconds = parts[0] * 60 + parts[1];
  } else {
    return timeStr;
  }
  totalSeconds += addSec;
  const h = Math.floor(totalSeconds / 3600) % 24;
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ─── Core Detection Logic ────────────────────────────────────────────────────

export function detectConflicts(slotInfos: ConflictSlotInfo[]): ConflictGroup[] {
  if (slotInfos.length < 2) return [];

  // Sort by absolute entry time
  const sorted = [...slotInfos].sort((a, b) => a.absoluteEntryMs - b.absoluteEntryMs);

  const groups: ConflictGroup[] = [];
  const visited = new Set<number>();

  for (let i = 0; i < sorted.length; i++) {
    if (visited.has(i)) continue;

    const group: ConflictSlotInfo[] = [sorted[i]];
    visited.add(i);

    for (let j = i + 1; j < sorted.length; j++) {
      if (visited.has(j)) continue;

      // Check if this slot conflicts with any slot already in the group
      const conflictsWithGroup = group.some(g =>
        Math.abs(g.absoluteEntryMs - sorted[j].absoluteEntryMs) <= CONFLICT_WINDOW_SECONDS * 1000
      );

      if (conflictsWithGroup) {
        group.push(sorted[j]);
        visited.add(j);
      }
    }

    // Only create a conflict group if 2+ signals overlap
    if (group.length >= 2) {
      groups.push(buildConflictGroup(group));
    }
  }

  return groups;
}

function buildConflictGroup(slots: ConflictSlotInfo[]): ConflictGroup {
  // Sort by priority score (highest first)
  const scored = slots.map(s => ({
    ...s,
    priorityScore: computePriorityScore(s.confidence, s.riskLevel),
  })).sort((a, b) => b.priorityScore - a.priorityScore);

  // Calculate overlap window
  const times = slots.map(s => s.absoluteEntryMs);
  const minTime = Math.min(...times);
  const maxTime = Math.max(...times);
  const overlapWindowSeconds = Math.round((maxTime - minTime) / 1000);

  // Severity: critical if 3+ pairs or very tight overlap (<15s)
  const severity: 'warning' | 'critical' =
    slots.length >= 3 || overlapWindowSeconds < 15 ? 'critical' : 'warning';

  // Build resolutions
  const resolutions: ConflictResolution[] = scored.map((s, index) => {
    let action: 'EXECUTE' | 'DELAY' | 'SKIP';
    let reason: string;
    let delaySeconds = 0;
    let switchBuffer = 0;

    if (index === 0) {
      // Highest priority: EXECUTE immediately
      action = 'EXECUTE';
      reason = `Highest priority (score: ${s.priorityScore}) — Execute first`;
      switchBuffer = 0;
    } else if (index === 1 && slots.length <= 3) {
      // Second priority: DELAY with pair switch buffer
      action = 'DELAY';
      switchBuffer = PAIR_SWITCH_BUFFER_SECONDS * index;
      delaySeconds = switchBuffer;
      reason = `Delayed +${switchBuffer}s for pair switch buffer — Execute after ${scored[0].pair}`;
    } else if (index === 1 && slots.length > 3) {
      // If many conflicts, still delay the 2nd
      action = 'DELAY';
      switchBuffer = PAIR_SWITCH_BUFFER_SECONDS * index;
      delaySeconds = switchBuffer;
      reason = `Delayed +${switchBuffer}s — High conflict density, execute after primary`;
    } else if (s.confidence >= 80) {
      // High confidence but low priority: delay to next candle
      action = 'DELAY';
      delaySeconds = NEXT_CANDLE_DELAY_SECONDS;
      switchBuffer = NEXT_CANDLE_DELAY_SECONDS;
      reason = `Strong signal (${s.confidence}%) — Delayed to next candle (+${NEXT_CANDLE_DELAY_SECONDS}s)`;
    } else {
      // Low priority: SKIP
      action = 'SKIP';
      reason = `Lower priority (score: ${s.priorityScore}) — Skip to avoid simultaneous execution`;
    }

    const adjustedEntrySeconds = s.entrySeconds + delaySeconds;
    const adjustedEntryTime = delaySeconds > 0
      ? addSecondsToTimeString(s.originalEntryTime, delaySeconds)
      : s.originalEntryTime;

    return {
      slotId: s.slotId,
      pair: s.pair,
      signal: s.signal,
      confidence: s.confidence,
      riskLevel: s.riskLevel,
      priorityScore: s.priorityScore,
      action,
      reason,
      delaySeconds,
      adjustedEntrySeconds,
      originalEntryTime: s.originalEntryTime,
      adjustedEntryTime,
      switchBufferApplied: switchBuffer,
    };
  });

  return {
    id: `conflict-${slots.map(s => s.slotId).join('-')}`,
    slots,
    resolutions,
    severity,
    overlapWindowSeconds,
    primaryTradeSlotId: scored[0].slotId,
  };
}

// ─── Conflict Warning Banner ─────────────────────────────────────────────────

export const ConflictWarningBanner: React.FC<{
  conflicts: ConflictGroup[];
  onViewDetails: () => void;
  onAutoResolve: () => void;
}> = ({ conflicts, onViewDetails, onAutoResolve }) => {
  if (conflicts.length === 0) return null;

  const totalConflicting = new Set(conflicts.flatMap(g => g.slots.map(s => s.slotId))).size;
  const hasCritical = conflicts.some(g => g.severity === 'critical');
  const skippedCount = conflicts.reduce(
    (sum, g) => sum + g.resolutions.filter(r => r.action === 'SKIP').length, 0
  );
  const delayedCount = conflicts.reduce(
    (sum, g) => sum + g.resolutions.filter(r => r.action === 'DELAY').length, 0
  );

  return (
    <div className={`relative overflow-hidden rounded-2xl border ${
      hasCritical
        ? 'bg-gradient-to-r from-red-500/10 via-orange-500/10 to-red-500/10 border-red-500/30'
        : 'bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border-amber-500/30'
    }`}>
      {/* Animated scanning line */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className={`absolute top-0 left-0 w-full h-0.5 ${
          hasCritical ? 'bg-red-500/60' : 'bg-amber-500/60'
        } animate-pulse`} />
        <div className={`absolute h-full w-24 ${
          hasCritical ? 'bg-gradient-to-r from-transparent via-red-500/5 to-transparent' : 'bg-gradient-to-r from-transparent via-amber-500/5 to-transparent'
        }`} style={{ animation: 'conflictScan 3s ease-in-out infinite' }} />
      </div>

      <div className="relative px-5 py-4">
        <div className="flex items-start gap-4">
          {/* Icon */}
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
            hasCritical ? 'bg-red-500/20 border border-red-500/30' : 'bg-amber-500/20 border border-amber-500/30'
          }`}>
            <AlertTriangle className={`w-6 h-6 ${hasCritical ? 'text-red-400' : 'text-amber-400'} animate-pulse`} />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className={`text-sm font-black uppercase ${hasCritical ? 'text-red-400' : 'text-amber-400'}`}>
                {hasCritical ? 'CRITICAL' : ''} PAIR CONFLICT DETECTED
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase ${
                hasCritical ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}>
                {totalConflicting} PAIRS OVERLAP
              </span>
              {conflicts.length > 1 && (
                <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-orange-500/20 text-orange-400 border border-orange-500/30">
                  {conflicts.length} CONFLICT GROUPS
                </span>
              )}
            </div>

            <p className="text-[11px] text-gray-400 leading-relaxed mb-3">
              {totalConflicting} signals have entry times within {CONFLICT_WINDOW_SECONDS}s of each other.
              Executing simultaneously risks missed entries and execution errors.
              {' '}
              <span className={`font-bold ${hasCritical ? 'text-red-400' : 'text-amber-400'}`}>
                Smart resolution recommended.
              </span>
            </p>

            {/* Quick stats */}
            <div className="flex items-center gap-3 flex-wrap mb-3">
              {conflicts.map((group, gi) => (
                <div key={gi} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold ${
                  group.severity === 'critical' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}>
                  <GitBranch className="w-3 h-3" />
                  {group.slots.map(s => s.pair.replace(' OTC', '')).join(' vs ')}
                  <span className="text-gray-500 ml-1">({group.overlapWindowSeconds}s gap)</span>
                </div>
              ))}
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={onAutoResolve}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  hasCritical
                    ? 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/20'
                    : 'bg-amber-500 hover:bg-amber-600 text-black shadow-lg shadow-amber-500/20'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                Auto-Resolve Conflicts
              </button>
              <button
                onClick={onViewDetails}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-white/5 text-gray-300 hover:bg-white/10 hover:text-white transition-all flex items-center gap-1.5 border border-white/10"
              >
                <Eye className="w-3.5 h-3.5" />
                View Details
              </button>
              {delayedCount > 0 && (
                <span className="text-[10px] text-gray-500">
                  {delayedCount} trade{delayedCount > 1 ? 's' : ''} will be delayed
                </span>
              )}
              {skippedCount > 0 && (
                <span className="text-[10px] text-red-400/70">
                  {skippedCount} trade{skippedCount > 1 ? 's' : ''} recommended to skip
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes conflictScan {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(500%); }
        }
      `}</style>
    </div>
  );
};

// ─── Conflict Resolution Detail Panel ────────────────────────────────────────

export const ConflictResolutionPanel: React.FC<{
  conflicts: ConflictGroup[];
  isOpen: boolean;
  onToggle: () => void;
  onApplyResolution: (groupId: string, resolutions: ConflictResolution[]) => void;
  onDismissConflict: (groupId: string) => void;
  appliedGroupIds: Set<string>;
}> = ({ conflicts, isOpen, onToggle, onApplyResolution, onDismissConflict, appliedGroupIds }) => {
  if (conflicts.length === 0) return null;

  return (
    <div className="bg-[#0d1117] border border-amber-500/20 rounded-2xl overflow-hidden">
      {/* Header */}
      <button
        onClick={onToggle}
        className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center">
            <Shield className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-left">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-white">Conflict Resolution Center</span>
              <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-amber-500/20 text-amber-400 border border-amber-500/30">
                {conflicts.length} GROUP{conflicts.length > 1 ? 'S' : ''}
              </span>
              {appliedGroupIds.size > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {appliedGroupIds.size} RESOLVED
                </span>
              )}
            </div>
            <span className="text-[10px] text-gray-500">
              Smart priority ranking with pair-switch buffer adjustments
            </span>
          </div>
        </div>
        {isOpen ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
      </button>

      {/* Content */}
      {isOpen && (
        <div className="border-t border-white/5 p-5 space-y-5">
          {/* Legend */}
          <div className="flex items-center gap-4 flex-wrap px-3 py-2 bg-white/[0.02] rounded-xl border border-white/5">
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-[9px] text-gray-400 font-bold uppercase">Execute</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-[9px] text-gray-400 font-bold uppercase">Delay</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <span className="text-[9px] text-gray-400 font-bold uppercase">Skip</span>
            </div>
            <div className="flex items-center gap-1.5 ml-auto">
              <Timer className="w-3 h-3 text-cyan-400" />
              <span className="text-[9px] text-gray-400 font-bold">Pair Switch Buffer: {PAIR_SWITCH_BUFFER_SECONDS}s</span>
            </div>
          </div>

          {/* Conflict Groups */}
          {conflicts.map((group) => {
            const isApplied = appliedGroupIds.has(group.id);

            return (
              <ConflictGroupCard
                key={group.id}
                group={group}
                isApplied={isApplied}
                onApply={() => onApplyResolution(group.id, group.resolutions)}
                onDismiss={() => onDismissConflict(group.id)}
              />
            );
          })}

          {/* Pair Switch Info */}
          <div className="flex items-start gap-3 px-4 py-3 bg-cyan-500/5 border border-cyan-500/15 rounded-xl">
            <Shuffle className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-[10px] font-bold text-cyan-400 mb-1">Pair Switch Buffer Explained</div>
              <div className="text-[10px] text-gray-400 leading-relaxed">
                On Pocket Option, switching between currency pairs takes approximately <span className="text-white font-bold">{PAIR_SWITCH_BUFFER_SECONDS} seconds</span> (navigate to pair, confirm selection, set trade amount).
                The auto-resolver staggers conflicting entries by this buffer to ensure clean execution of each trade.
                Trades with confidence below 80% in a 3+ pair conflict are recommended to skip entirely.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Single Conflict Group Card ──────────────────────────────────────────────

const ConflictGroupCard: React.FC<{
  group: ConflictGroup;
  isApplied: boolean;
  onApply: () => void;
  onDismiss: () => void;
}> = ({ group, isApplied, onApply, onDismiss }) => {
  const [showTimeline, setShowTimeline] = useState(false);
  const isCritical = group.severity === 'critical';

  return (
    <div className={`rounded-xl border overflow-hidden transition-all ${
      isApplied
        ? 'border-emerald-500/30 bg-emerald-500/5'
        : isCritical
        ? 'border-red-500/20 bg-red-500/5'
        : 'border-amber-500/20 bg-amber-500/5'
    }`}>
      {/* Group Header */}
      <div className="px-4 py-3 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${
            isApplied ? 'bg-emerald-500/20' : isCritical ? 'bg-red-500/20' : 'bg-amber-500/20'
          }`}>
            {isApplied ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertTriangle className={`w-4 h-4 ${isCritical ? 'text-red-400' : 'text-amber-400'}`} />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white">
                {group.slots.map(s => s.pair.replace(' OTC', '')).join(' vs ')}
              </span>
              <span className={`px-1.5 py-0.5 rounded text-[7px] font-black uppercase ${
                isCritical ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
              }`}>
                {group.severity}
              </span>
              {isApplied && (
                <span className="px-1.5 py-0.5 rounded text-[7px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  RESOLVED
                </span>
              )}
            </div>
            <span className="text-[9px] text-gray-500">
              {group.slots.length} pairs within {group.overlapWindowSeconds}s window
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setShowTimeline(!showTimeline)}
            className="px-2.5 py-1.5 rounded-lg text-[9px] font-bold bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
          >
            <Clock className="w-3 h-3" />
            Timeline
          </button>
          {!isApplied && (
            <>
              <button
                onClick={() => {
                  onApply();
                  try { playAlertSound('digital_chime', 'BUY', 0.5); } catch {}
                }}
                className="px-3 py-1.5 rounded-lg text-[9px] font-bold bg-emerald-500 text-white hover:bg-emerald-600 transition-all flex items-center gap-1 shadow-lg shadow-emerald-500/20"
              >
                <Zap className="w-3 h-3" />
                Apply
              </button>
              <button
                onClick={onDismiss}
                className="px-2.5 py-1.5 rounded-lg text-[9px] font-bold bg-white/5 text-gray-500 hover:text-red-400 hover:bg-red-500/10 transition-all"
              >
                Dismiss
              </button>
            </>
          )}
        </div>
      </div>

      {/* Resolution Cards */}
      <div className="p-4 space-y-2.5">
        {group.resolutions.map((res, index) => (
          <ResolutionCard key={res.slotId} resolution={res} index={index} isApplied={isApplied} />
        ))}
      </div>

      {/* Timeline View */}
      {showTimeline && (
        <div className="px-4 pb-4">
          <ConflictTimeline group={group} isApplied={isApplied} />
        </div>
      )}
    </div>
  );
};

// ─── Resolution Card (per signal in a conflict) ─────────────────────────────

const ResolutionCard: React.FC<{
  resolution: ConflictResolution;
  index: number;
  isApplied: boolean;
}> = ({ resolution, index, isApplied }) => {
  const isBuy = resolution.signal === 'BUY';
  const actionColor =
    resolution.action === 'EXECUTE' ? 'emerald' :
    resolution.action === 'DELAY' ? 'amber' : 'red';

  const ActionIcon =
    resolution.action === 'EXECUTE' ? ArrowRightCircle :
    resolution.action === 'DELAY' ? FastForward : Ban;

  return (
    <div className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${
      isApplied && resolution.action === 'EXECUTE'
        ? 'bg-emerald-500/10 border-emerald-500/25'
        : isApplied && resolution.action === 'DELAY'
        ? 'bg-amber-500/5 border-amber-500/15'
        : isApplied && resolution.action === 'SKIP'
        ? 'bg-red-500/5 border-red-500/15 opacity-60'
        : 'bg-white/[0.02] border-white/5'
    }`}>
      {/* Priority rank */}
      <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-black flex-shrink-0 ${
        index === 0
          ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
          : 'bg-white/5 text-gray-500 border border-white/10'
      }`}>
        P{index + 1}
      </div>

      {/* Signal info */}
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
        isBuy ? 'bg-emerald-500/15' : 'bg-red-500/15'
      }`}>
        {isBuy ? (
          <ArrowUpCircle className="w-4 h-4 text-emerald-400" />
        ) : (
          <ArrowDownCircle className="w-4 h-4 text-red-400" />
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className={`text-xs font-black ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>
            {resolution.signal}
          </span>
          <span className="text-xs text-white font-bold">{resolution.pair.replace(' OTC', '')}</span>
          <span className={`text-[10px] font-bold font-mono ${
            resolution.confidence >= 85 ? 'text-emerald-400' : resolution.confidence >= 70 ? 'text-amber-400' : 'text-orange-400'
          }`}>
            {resolution.confidence}%
          </span>
          <span className="text-[9px] text-gray-500 font-mono">
            Score: {resolution.priorityScore}
          </span>
        </div>
        <div className="text-[9px] text-gray-500 mt-0.5">{resolution.reason}</div>
      </div>

      {/* Action badge */}
      <div className="flex flex-col items-end gap-1 flex-shrink-0">
        <div className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[9px] font-black uppercase bg-${actionColor}-500/15 text-${actionColor}-400 border border-${actionColor}-500/25`}
          style={{
            backgroundColor: actionColor === 'emerald' ? 'rgba(16,185,129,0.15)' : actionColor === 'amber' ? 'rgba(245,158,11,0.15)' : 'rgba(239,68,68,0.15)',
            color: actionColor === 'emerald' ? 'rgb(52,211,153)' : actionColor === 'amber' ? 'rgb(251,191,36)' : 'rgb(248,113,113)',
            borderColor: actionColor === 'emerald' ? 'rgba(16,185,129,0.25)' : actionColor === 'amber' ? 'rgba(245,158,11,0.25)' : 'rgba(239,68,68,0.25)',
          }}
        >
          <ActionIcon className="w-3 h-3" />
          {resolution.action}
        </div>

        {/* Time info */}
        <div className="flex items-center gap-1.5 text-[8px] text-gray-500 font-mono">
          {resolution.action === 'DELAY' ? (
            <>
              <span className="line-through">{resolution.originalEntryTime}</span>
              <ArrowRight className="w-2.5 h-2.5 text-amber-400" />
              <span className="text-amber-400 font-bold">{resolution.adjustedEntryTime}</span>
              <span className="text-amber-400/60">(+{resolution.switchBufferApplied}s)</span>
            </>
          ) : resolution.action === 'SKIP' ? (
            <span className="line-through text-red-400/60">{resolution.originalEntryTime}</span>
          ) : (
            <span className="text-emerald-400 font-bold">{resolution.originalEntryTime}</span>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Visual Timeline ─────────────────────────────────────────────────────────

const ConflictTimeline: React.FC<{
  group: ConflictGroup;
  isApplied: boolean;
}> = ({ group, isApplied }) => {
  // Build timeline entries
  const entries = group.resolutions.map(r => ({
    pair: r.pair.replace(' OTC', ''),
    signal: r.signal,
    action: r.action,
    originalTime: r.originalEntryTime,
    adjustedTime: r.adjustedEntryTime,
    confidence: r.confidence,
    delaySeconds: r.delaySeconds,
    switchBuffer: r.switchBufferApplied,
  }));

  return (
    <div className="bg-[#0a0e17] rounded-xl border border-white/5 p-4">
      <div className="flex items-center gap-2 mb-3">
        <Clock className="w-3.5 h-3.5 text-cyan-400" />
        <span className="text-[10px] font-bold text-cyan-400 uppercase">Execution Timeline</span>
        {isApplied && (
          <span className="text-[8px] text-emerald-400 font-bold">(APPLIED)</span>
        )}
      </div>

      {/* Timeline visualization */}
      <div className="relative pl-4">
        {/* Vertical line */}
        <div className="absolute left-[7px] top-2 bottom-2 w-0.5 bg-gradient-to-b from-cyan-500/40 via-amber-500/40 to-emerald-500/40" />

        <div className="space-y-3">
          {entries.map((entry, i) => {
            const isBuy = entry.signal === 'BUY';
            const isSkipped = entry.action === 'SKIP';

            return (
              <div key={i} className={`flex items-center gap-3 relative ${isSkipped ? 'opacity-40' : ''}`}>
                {/* Dot */}
                <div className={`absolute -left-[9.5px] w-3.5 h-3.5 rounded-full border-2 z-10 ${
                  entry.action === 'EXECUTE'
                    ? 'bg-emerald-500 border-emerald-400'
                    : entry.action === 'DELAY'
                    ? 'bg-amber-500 border-amber-400'
                    : 'bg-red-500 border-red-400'
                }`} />

                {/* Content */}
                <div className={`flex-1 flex items-center justify-between p-2.5 rounded-lg border ${
                  entry.action === 'EXECUTE'
                    ? 'bg-emerald-500/5 border-emerald-500/15'
                    : entry.action === 'DELAY'
                    ? 'bg-amber-500/5 border-amber-500/15'
                    : 'bg-red-500/5 border-red-500/15'
                }`}>
                  <div className="flex items-center gap-2">
                    <span className={`text-[10px] font-black ${isBuy ? 'text-emerald-400' : 'text-red-400'}`}>
                      {entry.signal}
                    </span>
                    <span className="text-[10px] text-white font-bold">{entry.pair}</span>
                    <span className="text-[9px] text-gray-500 font-mono">{entry.confidence}%</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {entry.action === 'DELAY' && (
                      <span className="text-[8px] text-amber-400/70 font-mono">+{entry.switchBuffer}s buffer</span>
                    )}
                    <span className={`text-[10px] font-bold font-mono ${
                      entry.action === 'EXECUTE' ? 'text-emerald-400' :
                      entry.action === 'DELAY' ? 'text-amber-400' : 'text-red-400 line-through'
                    }`}>
                      {isApplied && entry.action !== 'SKIP' ? entry.adjustedTime : entry.originalTime}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[7px] font-black uppercase ${
                      entry.action === 'EXECUTE' ? 'bg-emerald-500/20 text-emerald-400' :
                      entry.action === 'DELAY' ? 'bg-amber-500/20 text-amber-400' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      {entry.action}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Buffer explanation */}
      {entries.some(e => e.switchBuffer > 0) && (
        <div className="mt-3 flex items-center gap-2 text-[9px] text-gray-500">
          <Shuffle className="w-3 h-3 text-cyan-400/60" />
          <span>
            Each delayed trade includes a <span className="text-cyan-400">{PAIR_SWITCH_BUFFER_SECONDS}s</span> pair-switch buffer for Pocket Option navigation
          </span>
        </div>
      )}
    </div>
  );
};

// ─── Conflict Indicator Badge (for SignalSummaryCard) ────────────────────────

export const ConflictIndicatorBadge: React.FC<{
  slotId: number;
  conflicts: ConflictGroup[];
  appliedGroupIds: Set<string>;
}> = ({ slotId, conflicts, appliedGroupIds }) => {
  // Find if this slot is in any conflict group
  const conflictGroup = conflicts.find(g => g.slots.some(s => s.slotId === slotId));
  if (!conflictGroup) return null;

  const resolution = conflictGroup.resolutions.find(r => r.slotId === slotId);
  if (!resolution) return null;

  const isApplied = appliedGroupIds.has(conflictGroup.id);

  if (isApplied) {
    // Show resolved state
    if (resolution.action === 'EXECUTE') {
      return (
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
          <span className="text-[8px] font-black text-emerald-400 uppercase">Priority Execute</span>
        </div>
      );
    }
    if (resolution.action === 'DELAY') {
      return (
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
          <FastForward className="w-3 h-3 text-amber-400" />
          <span className="text-[8px] font-black text-amber-400 uppercase">
            Delayed +{resolution.switchBufferApplied}s
          </span>
        </div>
      );
    }
    if (resolution.action === 'SKIP') {
      return (
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-red-500/10 border border-red-500/20">
          <Ban className="w-3 h-3 text-red-400" />
          <span className="text-[8px] font-black text-red-400 uppercase">Skipped</span>
        </div>
      );
    }
  }

  // Unresolved conflict indicator
  return (
    <div className={`flex items-center gap-1 px-2 py-0.5 rounded-lg animate-pulse ${
      conflictGroup.severity === 'critical'
        ? 'bg-red-500/10 border border-red-500/20'
        : 'bg-amber-500/10 border border-amber-500/20'
    }`}>
      <AlertTriangle className={`w-3 h-3 ${
        conflictGroup.severity === 'critical' ? 'text-red-400' : 'text-amber-400'
      }`} />
      <span className={`text-[8px] font-black uppercase ${
        conflictGroup.severity === 'critical' ? 'text-red-400' : 'text-amber-400'
      }`}>
        Time Conflict
      </span>
    </div>
  );
};

// ─── Export Constants ─────────────────────────────────────────────────────────

export { CONFLICT_WINDOW_SECONDS, PAIR_SWITCH_BUFFER_SECONDS, NEXT_CANDLE_DELAY_SECONDS };

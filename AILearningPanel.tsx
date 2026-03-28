
import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { AILearningInsight, AITradeLogEntry, AILearningPhase } from '@/contexts/AppContext';
import {
  Brain, TrendingUp, TrendingDown, AlertTriangle, Shield, Zap, Target,
  CheckCircle2, XCircle, Clock, BarChart3, RefreshCw, ChevronDown, ChevronUp,
  ArrowUpCircle, ArrowDownCircle, Loader2, BookOpen, Flame, AlertOctagon
} from 'lucide-react';

const PATTERN_LABELS: Record<string, { label: string; color: string; icon: typeof Brain; bg: string }> = {
  momentum_breakout_cluster: { label: 'Momentum Breakout', color: 'text-emerald-400', icon: Flame, bg: 'bg-emerald-500/10 border-emerald-500/20' },
  momentum_breakout: { label: 'Momentum Breakout', color: 'text-emerald-400', icon: Flame, bg: 'bg-emerald-500/10 border-emerald-500/20' },
  momentum_building: { label: 'Momentum Building', color: 'text-blue-400', icon: TrendingUp, bg: 'bg-blue-500/10 border-blue-500/20' },
  loss_cluster_active: { label: 'Loss Cluster', color: 'text-red-400', icon: AlertOctagon, bg: 'bg-red-500/10 border-red-500/20' },
  noise_phase: { label: 'Noise Phase', color: 'text-red-400', icon: AlertTriangle, bg: 'bg-red-500/10 border-red-500/20' },
  recovery_phase: { label: 'Recovery Phase', color: 'text-amber-400', icon: RefreshCw, bg: 'bg-amber-500/10 border-amber-500/20' },
  alternating_unstable: { label: 'Unstable', color: 'text-orange-400', icon: AlertTriangle, bg: 'bg-orange-500/10 border-orange-500/20' },
  isolated_win: { label: 'Isolated Win', color: 'text-cyan-400', icon: Target, bg: 'bg-cyan-500/10 border-cyan-500/20' },
  isolated_loss: { label: 'Isolated Loss', color: 'text-gray-400', icon: XCircle, bg: 'bg-gray-500/10 border-gray-500/20' },
  recovery_win: { label: 'Recovery Win', color: 'text-amber-400', icon: CheckCircle2, bg: 'bg-amber-500/10 border-amber-500/20' },
  normal: { label: 'Normal', color: 'text-gray-400', icon: Brain, bg: 'bg-gray-500/10 border-gray-500/20' },
  no_data: { label: 'No Data', color: 'text-gray-500', icon: Brain, bg: 'bg-gray-500/10 border-gray-500/20' },
  unknown: { label: 'Unknown', color: 'text-gray-500', icon: Brain, bg: 'bg-gray-500/10 border-gray-500/20' },
};

const RISK_COLORS: Record<string, string> = {
  low: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20',
  medium: 'text-amber-400 bg-amber-500/10 border-amber-500/20',
  high: 'text-red-400 bg-red-500/10 border-red-500/20',
  extreme: 'text-red-500 bg-red-500/15 border-red-500/30',
};

const AILearningPanel: React.FC = () => {
  const [insight, setInsight] = useState<AILearningInsight | null>(null);
  const [recentTrades, setRecentTrades] = useState<AITradeLogEntry[]>([]);
  const [phases, setPhases] = useState<AILearningPhase[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [showTrades, setShowTrades] = useState(false);

  // Manual trade logging
  const [logPair, setLogPair] = useState('');
  const [logDirection, setLogDirection] = useState<'BUY' | 'SELL'>('BUY');
  const [logResult, setLogResult] = useState<'WIN' | 'LOSS'>('WIN');
  const [isLogging, setIsLogging] = useState(false);
  const [logMessage, setLogMessage] = useState('');

  const fetchAnalysis = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('log-trade-result', {
        body: { mode: 'analyze' },
      });
      if (error) throw error;
      const d = data?.data || data;
      if (d?.success) {
        setInsight(d.learningInsight);
        setRecentTrades(d.recentTrades || []);
        setPhases(d.phases || []);
      }
    } catch (err) {
      console.warn('AI analysis error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnalysis();
  }, [fetchAnalysis]);

  const handleLogTrade = async () => {
    if (!logPair.trim()) return;
    setIsLogging(true);
    setLogMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('log-trade-result', {
        body: {
          mode: 'log',
          pair: logPair.trim(),
          direction: logDirection,
          result: logResult,
          entry_time: new Date().toISOString(),
        },
      });
      if (error) throw error;
      const d = data?.data || data;
      if (d?.success) {
        setLogMessage(`Logged: ${logPair} ${logDirection} → ${logResult} (${d.patternClassification})`);
        setLogPair('');
        fetchAnalysis();
      }
    } catch (err: any) {
      setLogMessage(`Error: ${err.message || 'Failed to log'}`);
    } finally {
      setIsLogging(false);
    }
  };

  const patternInfo = PATTERN_LABELS[insight?.patternClassification || 'unknown'] || PATTERN_LABELS.unknown;
  const PatternIcon = patternInfo.icon;
  const riskClass = RISK_COLORS[insight?.riskLevel || 'low'] || RISK_COLORS.low;

  return (
    <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center">
            <Brain className="w-4.5 h-4.5 text-violet-400" />
          </div>
          <div className="text-left">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              AI Learning Engine
              <span className="px-1.5 py-0.5 bg-violet-500/20 border border-violet-500/30 rounded text-[8px] text-violet-400 font-bold uppercase">v5</span>
            </div>
            <div className="text-[10px] text-gray-500">
              {insight ? `${insight.recentTrades} trades logged | ${insight.recentWinRate}% win rate` : 'Loading...'}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {insight && (
            <div className={`px-2 py-0.5 rounded-full border text-[9px] font-bold ${patternInfo.bg} ${patternInfo.color}`}>
              {patternInfo.label}
            </div>
          )}
          {insight?.goldenRuleActive && (
            <div className="px-2 py-0.5 rounded-full bg-red-500/20 border border-red-500/30 text-[9px] font-bold text-red-400 animate-pulse">
              GOLDEN RULE
            </div>
          )}
          {expanded ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
        </div>
      </button>

      {/* Quick Status Bar (always visible) */}
      {insight && !expanded && (
        <div className="px-5 pb-3 flex items-center gap-2 flex-wrap">
          {insight.isInMomentumPhase && (
            <div className="flex items-center gap-1 px-2 py-1 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
              <Flame className="w-3 h-3 text-emerald-400" />
              <span className="text-[9px] font-bold text-emerald-400">
                {insight.currentWinStreak} Win Streak {insight.dominantDirection ? `(${insight.dominantDirection})` : ''}
              </span>
            </div>
          )}
          {insight.isInLossCluster && (
            <div className="flex items-center gap-1 px-2 py-1 bg-red-500/10 border border-red-500/20 rounded-lg">
              <AlertOctagon className="w-3 h-3 text-red-400" />
              <span className="text-[9px] font-bold text-red-400">{insight.currentLossStreak} Loss Streak</span>
            </div>
          )}
          <div className={`flex items-center gap-1 px-2 py-1 rounded-lg border ${riskClass}`}>
            <Shield className="w-3 h-3" />
            <span className="text-[9px] font-bold uppercase">{insight.riskLevel} Risk</span>
          </div>
        </div>
      )}

      {/* Expanded Content */}
      {expanded && (
        <div className="px-5 pb-5 space-y-4">
          {loading && (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="w-5 h-5 text-violet-400 animate-spin" />
            </div>
          )}

          {insight && (
            <>
              {/* AI Recommendation */}
              <div className={`p-3 rounded-xl border ${
                insight.goldenRuleActive ? 'bg-red-500/5 border-red-500/20' :
                insight.isInMomentumPhase ? 'bg-emerald-500/5 border-emerald-500/20' :
                'bg-white/[0.02] border-white/5'
              }`}>
                <div className="flex items-center gap-2 mb-1.5">
                  {insight.goldenRuleActive ? (
                    <AlertOctagon className="w-4 h-4 text-red-400" />
                  ) : insight.isInMomentumPhase ? (
                    <Flame className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Brain className="w-4 h-4 text-violet-400" />
                  )}
                  <span className={`text-xs font-bold ${
                    insight.goldenRuleActive ? 'text-red-400' :
                    insight.isInMomentumPhase ? 'text-emerald-400' : 'text-violet-400'
                  }`}>AI Recommendation</span>
                </div>
                <p className="text-[11px] text-gray-300 leading-relaxed">{insight.recommendation}</p>
              </div>

              {/* Stats Grid */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                  <div className="text-[9px] text-gray-500 uppercase mb-1">Win Rate</div>
                  <div className={`text-lg font-black font-mono ${insight.recentWinRate >= 60 ? 'text-emerald-400' : insight.recentWinRate >= 40 ? 'text-amber-400' : 'text-red-400'}`}>
                    {insight.recentWinRate}%
                  </div>
                </div>
                <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                  <div className="text-[9px] text-gray-500 uppercase mb-1">Win Streak</div>
                  <div className="text-lg font-black font-mono text-emerald-400">{insight.currentWinStreak}</div>
                </div>
                <div className="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-center">
                  <div className="text-[9px] text-gray-500 uppercase mb-1">Loss Streak</div>
                  <div className="text-lg font-black font-mono text-red-400">{insight.currentLossStreak}</div>
                </div>
              </div>

              {/* Direction Consensus */}
              {insight.directionConsensus && (
                <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className="text-[9px] text-gray-500 uppercase mb-2 font-bold">Direction Consensus (Last 5)</div>
                  <div className="flex items-center gap-2">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1">
                          <ArrowUpCircle className="w-3 h-3 text-emerald-400" />
                          <span className="text-[10px] text-emerald-400 font-bold">BUY</span>
                        </div>
                        <span className="text-[10px] font-mono text-emerald-400">{insight.directionConsensus.buy}</span>
                      </div>
                      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${(insight.directionConsensus.total || 5) > 0 ? (insight.directionConsensus.buy / (insight.directionConsensus.total || 5)) * 100 : 0}%` }} />
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1">
                          <ArrowDownCircle className="w-3 h-3 text-red-400" />
                          <span className="text-[10px] text-red-400 font-bold">SELL</span>
                        </div>
                        <span className="text-[10px] font-mono text-red-400">{insight.directionConsensus.sell}</span>
                      </div>
                      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-red-400 rounded-full" style={{ width: `${(insight.directionConsensus.total || 5) > 0 ? (insight.directionConsensus.sell / (insight.directionConsensus.total || 5)) * 100 : 0}%` }} />
                      </div>
                    </div>
                  </div>
                  {insight.dominantDirection && (
                    <div className="mt-2 text-[10px] text-gray-400">
                      Dominant: <span className={insight.dominantDirection === 'BUY' ? 'text-emerald-400 font-bold' : 'text-red-400 font-bold'}>{insight.dominantDirection}</span>
                      {insight.multiPairAlignment && <span className="text-cyan-400 ml-2">Multi-pair aligned</span>}
                    </div>
                  )}
                </div>
              )}

              {/* Phase Timeline */}
              {phases.length > 0 && (
                <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className="text-[9px] text-gray-500 uppercase mb-2 font-bold">Phase Timeline</div>
                  <div className="space-y-1.5">
                    {phases.map((p, i) => {
                      const pi2 = PATTERN_LABELS[p.phase] || PATTERN_LABELS.unknown;
                      const PI = pi2.icon;
                      return (
                        <div key={i} className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border ${pi2.bg}`}>
                          <PI className={`w-3.5 h-3.5 ${pi2.color} flex-shrink-0`} />
                          <div className="flex-1 min-w-0">
                            <div className={`text-[10px] font-bold ${pi2.color}`}>{pi2.label}</div>
                            <div className="text-[9px] text-gray-500">
                              {p.trades} trade{p.trades !== 1 ? 's' : ''} | {p.winRate}% WR
                            </div>
                          </div>
                          <div className={`text-[10px] font-mono ${p.winRate >= 60 ? 'text-emerald-400' : p.winRate > 0 ? 'text-amber-400' : 'text-red-400'}`}>
                            {p.winRate}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Pattern Insights */}
              {insight.recentPatterns && (
                <div className="p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                  <div className="text-[9px] text-gray-500 uppercase mb-2 font-bold">Pattern Distribution</div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="text-center p-2 bg-red-500/5 rounded-lg">
                      <div className="text-lg font-black text-red-400 font-mono">{insight.recentPatterns.noisePhases}</div>
                      <div className="text-[8px] text-gray-500">Noise</div>
                    </div>
                    <div className="text-center p-2 bg-emerald-500/5 rounded-lg">
                      <div className="text-lg font-black text-emerald-400 font-mono">{insight.recentPatterns.momentumBreakouts}</div>
                      <div className="text-[8px] text-gray-500">Momentum</div>
                    </div>
                    <div className="text-center p-2 bg-cyan-500/5 rounded-lg">
                      <div className="text-lg font-black text-cyan-400 font-mono">{insight.recentPatterns.isolatedWins}</div>
                      <div className="text-[8px] text-gray-500">Isolated</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Trades */}
              <div>
                <button
                  onClick={() => setShowTrades(!showTrades)}
                  className="flex items-center gap-2 text-[10px] text-gray-400 hover:text-white transition-colors mb-2"
                >
                  <BookOpen className="w-3 h-3" />
                  {showTrades ? 'Hide' : 'Show'} Recent AI Trades ({recentTrades.length})
                  {showTrades ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </button>
                {showTrades && (
                  <div className="space-y-1 max-h-48 overflow-y-auto">
                    {recentTrades.map((t, i) => {
                      const tp = PATTERN_LABELS[t.pattern_classification] || PATTERN_LABELS.unknown;
                      return (
                        <div key={i} className="flex items-center gap-2 px-2.5 py-1.5 bg-white/[0.02] rounded-lg text-[10px]">
                          <span className={`font-bold ${t.result === 'WIN' ? 'text-emerald-400' : 'text-red-400'}`}>{t.result}</span>
                          <span className="text-gray-400 font-mono">{t.pair}</span>
                          <span className={t.direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}>{t.direction}</span>
                          <span className={`ml-auto ${tp.color} text-[8px]`}>{tp.label}</span>
                          <span className="text-gray-600 text-[8px]">{new Date(t.entry_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Manual Trade Logger */}
              <div className="p-3 bg-violet-500/5 border border-violet-500/15 rounded-xl">
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-3.5 h-3.5 text-violet-400" />
                  <span className="text-[10px] text-violet-400 uppercase tracking-wider font-bold">Log Trade Result</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={logPair}
                    onChange={e => setLogPair(e.target.value)}
                    placeholder="Pair (e.g. EUR/USD OTC)"
                    className="flex-1 px-2 py-1.5 bg-[#0a0e17] border border-white/10 rounded-lg text-[10px] text-white placeholder-gray-600 focus:outline-none focus:border-violet-500/50"
                  />
                  <select
                    value={logDirection}
                    onChange={e => setLogDirection(e.target.value as 'BUY' | 'SELL')}
                    className="px-2 py-1.5 bg-[#0a0e17] border border-white/10 rounded-lg text-[10px] text-white focus:outline-none"
                  >
                    <option value="BUY">BUY</option>
                    <option value="SELL">SELL</option>
                  </select>
                  <select
                    value={logResult}
                    onChange={e => setLogResult(e.target.value as 'WIN' | 'LOSS')}
                    className="px-2 py-1.5 bg-[#0a0e17] border border-white/10 rounded-lg text-[10px] text-white focus:outline-none"
                  >
                    <option value="WIN">WIN</option>
                    <option value="LOSS">LOSS</option>
                  </select>
                  <button
                    onClick={handleLogTrade}
                    disabled={isLogging || !logPair.trim()}
                    className="px-3 py-1.5 bg-violet-500 text-white text-[10px] font-bold rounded-lg hover:bg-violet-400 transition-all disabled:opacity-50"
                  >
                    {isLogging ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Log'}
                  </button>
                </div>
                {logMessage && (
                  <div className={`mt-2 text-[10px] ${logMessage.startsWith('Error') ? 'text-red-400' : 'text-emerald-400'}`}>
                    {logMessage}
                  </div>
                )}
              </div>

              {/* Refresh */}
              <button
                onClick={fetchAnalysis}
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-2 bg-white/[0.03] border border-white/5 rounded-xl text-[10px] text-gray-400 hover:text-white hover:bg-white/[0.05] transition-all"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                Refresh AI Analysis
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default AILearningPanel;

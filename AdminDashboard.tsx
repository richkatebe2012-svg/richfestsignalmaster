import React, { useState, useEffect, useCallback } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import {
  fetchAggregateStats, AggregateStats,
  fetchMarketHistory, MarketConditionRecord,
  broadcastAlert, fetchActiveAlerts, dismissAlert, MarketAlert,
} from '@/lib/adminMarketService';
import AdminMarketOverride from './AdminMarketOverride';
import AdminWinRateChart from './AdminWinRateChart';
import AdminPairManager from './AdminPairManager';
import {
  Shield, Users, CreditCard, Activity, Check, X, Loader2,
  Search, RefreshCw, TrendingUp, DollarSign, Eye, BarChart3,
  ShieldAlert, Megaphone, Table2, Zap, Target, ArrowUpDown,
  Send, Clock, AlertTriangle, ShieldCheck, Ban, Trash2,
  ChevronDown, ChevronUp, Globe, Radar
} from 'lucide-react';


interface PaymentRecord {
  id: string;
  user_id: string;
  plan: string;
  amount: number;
  payment_method: string;
  transaction_reference: string;
  status: string;
  created_at: string;
}

interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  subscription_type: string;
  subscription_end: string;
  signals_used_today: number;
  total_referrals: number;
  is_admin: boolean;
  created_at: string;
}

type AdminTab = 'overview' | 'payments' | 'users' | 'market' | 'stats' | 'alerts' | 'history' | 'pairs';


const AdminDashboard: React.FC = () => {
  const { isAdmin, setScreen, user } = useAppContext();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Market stats
  const [aggStats, setAggStats] = useState<AggregateStats | null>(null);
  const [aggLoading, setAggLoading] = useState(false);
  const [statsPeriod, setStatsPeriod] = useState(30);

  // Market history
  const [marketHistory, setMarketHistory] = useState<MarketConditionRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historySortField, setHistorySortField] = useState<'date' | 'win_rate' | 'total_signals'>('date');
  const [historySortAsc, setHistorySortAsc] = useState(false);

  // Broadcast alerts
  const [alerts, setAlerts] = useState<MarketAlert[]>([]);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertForm, setAlertForm] = useState({ title: '', message: '', alert_type: 'warning', priority: 'high', expires_hours: 24 });
  const [alertSending, setAlertSending] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isAdmin) { setScreen('dashboard'); return; }
    loadData();
  }, [isAdmin]);

  useEffect(() => {
    if (tab === 'stats') loadAggStats();
    if (tab === 'history') loadMarketHistory();
    if (tab === 'alerts') loadAlerts();
  }, [tab, statsPeriod]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [paymentsRes, usersRes] = await Promise.all([
        supabase.from('payments').select('*').order('created_at', { ascending: false }),
        supabase.from('users').select('*').order('created_at', { ascending: false }),
      ]);
      if (paymentsRes.data) setPayments(paymentsRes.data);
      if (usersRes.data) setUsers(usersRes.data);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const loadAggStats = useCallback(async () => {
    setAggLoading(true);
    try {
      const r = await fetchAggregateStats(statsPeriod);
      if (r.success && r.stats) setAggStats(r.stats);
    } catch {}
    finally { setAggLoading(false); }
  }, [statsPeriod]);

  const loadMarketHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const r = await fetchMarketHistory(30);
      if (r.success && r.conditions) setMarketHistory(r.conditions);
    } catch {}
    finally { setHistoryLoading(false); }
  }, []);

  const loadAlerts = useCallback(async () => {
    setAlertsLoading(true);
    try {
      const r = await fetchActiveAlerts();
      if (r.success && r.alerts) setAlerts(r.alerts);
    } catch {}
    finally { setAlertsLoading(false); }
  }, []);

  const handlePaymentAction = async (paymentId: string, status: 'approved' | 'rejected') => {
    try {
      await supabase.from('payments').update({ status }).eq('id', paymentId);
      if (status === 'approved') {
        const payment = payments.find(p => p.id === paymentId);
        if (payment) {
          const durationDays = payment.plan === 'monthly' ? 30 : payment.plan === '3month' ? 90 : 365;
          const endDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
          await supabase.from('users').update({ subscription_type: payment.plan, subscription_end: endDate }).eq('id', payment.user_id);
        }
      }
      loadData();
    } catch (err) { console.error(err); }
  };

  const handleBroadcastAlert = async () => {
    if (!alertForm.title.trim() || !alertForm.message.trim()) {
      setAlertFeedback({ type: 'error', text: 'Title and message are required.' });
      return;
    }
    setAlertSending(true);
    setAlertFeedback(null);
    try {
      const r = await broadcastAlert({
        admin_id: user?.id || 'admin',
        admin_name: user?.name || 'Admin',
        alert_type: alertForm.alert_type,
        title: alertForm.title,
        message: alertForm.message,
        priority: alertForm.priority,
        expires_hours: alertForm.expires_hours,
      });
      if (r.success) {
        setAlertFeedback({ type: 'success', text: 'Alert broadcast successfully to all users!' });
        setAlertForm({ title: '', message: '', alert_type: 'warning', priority: 'high', expires_hours: 24 });
        loadAlerts();
      } else {
        setAlertFeedback({ type: 'error', text: r.error || 'Failed to broadcast alert' });
      }
    } catch (err: any) {
      setAlertFeedback({ type: 'error', text: err.message || 'Failed' });
    } finally { setAlertSending(false); }
  };

  const handleDismissAlert = async (alertId: string) => {
    try {
      await dismissAlert(alertId);
      setAlerts(prev => prev.filter(a => a.id !== alertId));
    } catch {}
  };

  const pendingPayments = payments.filter(p => p.status === 'pending');
  const totalRevenue = payments.filter(p => p.status === 'approved').reduce((sum, p) => sum + p.amount, 0);
  const activeSubscribers = users.filter(u => u.subscription_type !== 'free_trial').length;
  const filteredUsers = users.filter(u =>
    u.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Sort market history
  const sortedHistory = [...marketHistory].sort((a, b) => {
    let cmp = 0;
    if (historySortField === 'date') cmp = a.date.localeCompare(b.date);
    else if (historySortField === 'win_rate') cmp = (a.win_rate || 0) - (b.win_rate || 0);
    else if (historySortField === 'total_signals') cmp = (a.total_signals || 0) - (b.total_signals || 0);
    return historySortAsc ? cmp : -cmp;
  });

  const toggleHistorySort = (field: typeof historySortField) => {
    if (historySortField === field) setHistorySortAsc(!historySortAsc);
    else { setHistorySortField(field); setHistorySortAsc(false); }
  };

  if (!isAdmin) return null;

  const tabs: { id: AdminTab; label: string; icon: React.ElementType }[] = [
    { id: 'overview', label: 'Overview', icon: Eye },
    { id: 'pairs', label: 'Active Pairs', icon: Radar },
    { id: 'market', label: 'Market Control', icon: ShieldAlert },
    { id: 'stats', label: 'Aggregate Stats', icon: BarChart3 },
    { id: 'history', label: 'History Table', icon: Table2 },
    { id: 'alerts', label: 'Broadcast', icon: Megaphone },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'users', label: 'Users', icon: Users },
  ];


  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Shield className="w-6 h-6 text-purple-400" />
          <div>
            <h1 className="text-xl font-bold text-white">Admin Dashboard</h1>
            <p className="text-xs text-gray-500">System management, market control & analytics</p>
          </div>
        </div>
        <button onClick={loadData} disabled={loading} className="flex items-center gap-2 px-3 py-2 bg-white/5 border border-white/10 rounded-xl text-sm text-gray-300 hover:bg-white/10 transition-all">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-hide">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
              tab === t.id ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' : 'text-gray-400 hover:text-white hover:bg-white/5'
            }`}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* ==================== OVERVIEW TAB ==================== */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
              <Users className="w-5 h-5 text-blue-400 mb-2" />
              <div className="text-2xl font-bold text-white font-mono">{users.length}</div>
              <div className="text-xs text-gray-500">Total Users</div>
            </div>
            <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
              <TrendingUp className="w-5 h-5 text-emerald-400 mb-2" />
              <div className="text-2xl font-bold text-white font-mono">{activeSubscribers}</div>
              <div className="text-xs text-gray-500">Subscribers</div>
            </div>
            <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
              <CreditCard className="w-5 h-5 text-amber-400 mb-2" />
              <div className="text-2xl font-bold text-amber-400 font-mono">{pendingPayments.length}</div>
              <div className="text-xs text-gray-500">Pending Payments</div>
            </div>
            <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
              <DollarSign className="w-5 h-5 text-emerald-400 mb-2" />
              <div className="text-2xl font-bold text-emerald-400 font-mono">${totalRevenue}</div>
              <div className="text-xs text-gray-500">Total Revenue</div>
            </div>
          </div>

          {pendingPayments.length > 0 && (
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-6">
              <h3 className="text-sm font-semibold text-amber-400 mb-4">Pending Payment Verifications ({pendingPayments.length})</h3>
              <div className="space-y-3">
                {pendingPayments.map(p => (
                  <div key={p.id} className="bg-[#0a0e17] rounded-xl p-4 flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-white">{p.payment_method} - ${p.amount}</div>
                      <div className="text-xs text-gray-500 font-mono mt-0.5">Ref: {p.transaction_reference}</div>
                      <div className="text-xs text-gray-600 mt-0.5">Plan: {p.plan} | {new Date(p.created_at).toLocaleDateString()}</div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handlePaymentAction(p.id, 'approved')} className="p-2 bg-emerald-500/20 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/30 transition-colors">
                        <Check className="w-4 h-4 text-emerald-400" />
                      </button>
                      <button onClick={() => handlePaymentAction(p.id, 'rejected')} className="p-2 bg-red-500/20 border border-red-500/30 rounded-lg hover:bg-red-500/30 transition-colors">
                        <X className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick Market Overview */}
          <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="w-5 h-5 text-blue-400" />
              <h3 className="text-sm font-semibold text-white">Quick Actions</h3>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <button onClick={() => setTab('market')} className="flex flex-col items-center gap-2 p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl hover:bg-purple-500/20 transition-all">
                <ShieldAlert className="w-6 h-6 text-purple-400" />
                <span className="text-xs text-purple-400 font-medium">Market Override</span>
              </button>
              <button onClick={() => setTab('stats')} className="flex flex-col items-center gap-2 p-4 bg-blue-500/10 border border-blue-500/20 rounded-xl hover:bg-blue-500/20 transition-all">
                <BarChart3 className="w-6 h-6 text-blue-400" />
                <span className="text-xs text-blue-400 font-medium">View Stats</span>
              </button>
              <button onClick={() => setTab('alerts')} className="flex flex-col items-center gap-2 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl hover:bg-amber-500/20 transition-all">
                <Megaphone className="w-6 h-6 text-amber-400" />
                <span className="text-xs text-amber-400 font-medium">Broadcast Alert</span>
              </button>
              <button onClick={() => setTab('history')} className="flex flex-col items-center gap-2 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl hover:bg-emerald-500/20 transition-all">
                <Table2 className="w-6 h-6 text-emerald-400" />
                <span className="text-xs text-emerald-400 font-medium">History Table</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ACTIVE PAIRS TAB ==================== */}
      {tab === 'pairs' && (
        <AdminPairManager />
      )}

      {/* ==================== MARKET CONTROL TAB ==================== */}
      {tab === 'market' && (
        <div className="space-y-6">
          <AdminMarketOverride />
          <AdminWinRateChart />
        </div>
      )}


      {/* ==================== AGGREGATE STATS TAB ==================== */}
      {tab === 'stats' && (
        <div className="space-y-5">
          {/* Period Selector */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-400" />
              <h3 className="text-sm font-semibold text-white">Aggregated Platform Statistics</h3>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex bg-white/5 rounded-lg border border-white/10 overflow-hidden">
                {[7, 14, 30, 90].map(d => (
                  <button
                    key={d}
                    onClick={() => setStatsPeriod(d)}
                    className={`px-3 py-1.5 text-xs font-medium transition-all ${
                      statsPeriod === d ? 'bg-blue-500/20 text-blue-400' : 'text-gray-500 hover:text-white'
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
              <button onClick={loadAggStats} disabled={aggLoading} className="p-2 rounded-lg hover:bg-white/5 text-gray-400">
                <RefreshCw className={`w-4 h-4 ${aggLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {aggLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
            </div>
          ) : aggStats ? (
            <>
              {/* Key Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
                  <Target className="w-5 h-5 text-blue-400 mb-2" />
                  <div className="text-2xl font-bold text-white font-mono">{aggStats.totalTrades}</div>
                  <div className="text-xs text-gray-500">Total Trades ({statsPeriod}d)</div>
                </div>
                <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
                  <TrendingUp className="w-5 h-5 text-emerald-400 mb-2" />
                  <div className={`text-2xl font-bold font-mono ${aggStats.overallWinRate >= 60 ? 'text-emerald-400' : aggStats.overallWinRate >= 55 ? 'text-amber-400' : 'text-red-400'}`}>
                    {aggStats.overallWinRate}%
                  </div>
                  <div className="text-xs text-gray-500">Overall Win Rate</div>
                </div>
                <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
                  <Users className="w-5 h-5 text-purple-400 mb-2" />
                  <div className="text-2xl font-bold text-white font-mono">{aggStats.uniqueTraders}</div>
                  <div className="text-xs text-gray-500">Active Traders</div>
                </div>
                <div className="bg-[#111827] border border-white/5 rounded-2xl p-4">
                  <Zap className="w-5 h-5 text-amber-400 mb-2" />
                  <div className="text-2xl font-bold text-amber-400 font-mono">{aggStats.avgStrength}%</div>
                  <div className="text-xs text-gray-500">Avg Signal Strength</div>
                </div>
              </div>

              {/* Win/Loss Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Direction Breakdown */}
                <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
                  <h4 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <ArrowUpDown className="w-4 h-4 text-blue-400" />
                    Direction Breakdown
                  </h4>
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-emerald-400 font-medium">BUY Signals</span>
                        <span className="text-xs text-gray-400">
                          {aggStats.directionBreakdown.buy.wins}W / {aggStats.directionBreakdown.buy.total - aggStats.directionBreakdown.buy.wins}L
                        </span>
                      </div>
                      <div className="h-3 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${aggStats.directionBreakdown.buy.winRate}%` }} />
                      </div>
                      <div className="text-right mt-0.5">
                        <span className="text-xs font-bold font-mono text-emerald-400">{aggStats.directionBreakdown.buy.winRate}%</span>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-red-400 font-medium">SELL Signals</span>
                        <span className="text-xs text-gray-400">
                          {aggStats.directionBreakdown.sell.wins}W / {aggStats.directionBreakdown.sell.total - aggStats.directionBreakdown.sell.wins}L
                        </span>
                      </div>
                      <div className="h-3 bg-white/5 rounded-full overflow-hidden">
                        <div className="h-full bg-red-500 rounded-full transition-all" style={{ width: `${aggStats.directionBreakdown.sell.winRate}%` }} />
                      </div>
                      <div className="text-right mt-0.5">
                        <span className="text-xs font-bold font-mono text-red-400">{aggStats.directionBreakdown.sell.winRate}%</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Overall W/L */}
                <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
                  <h4 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-blue-400" />
                    Win/Loss Distribution
                  </h4>
                  <div className="flex items-center gap-4 mb-4">
                    <div className="flex-1 text-center">
                      <div className="text-3xl font-bold font-mono text-emerald-400">{aggStats.wins}</div>
                      <div className="text-xs text-gray-500 mt-1">Wins</div>
                    </div>
                    <div className="text-2xl font-light text-gray-600">/</div>
                    <div className="flex-1 text-center">
                      <div className="text-3xl font-bold font-mono text-red-400">{aggStats.losses}</div>
                      <div className="text-xs text-gray-500 mt-1">Losses</div>
                    </div>
                  </div>
                  <div className="h-4 bg-white/5 rounded-full overflow-hidden flex">
                    <div className="h-full bg-emerald-500 transition-all" style={{ width: `${aggStats.totalTrades > 0 ? (aggStats.wins / aggStats.totalTrades) * 100 : 50}%` }} />
                    <div className="h-full bg-red-500 transition-all" style={{ width: `${aggStats.totalTrades > 0 ? (aggStats.losses / aggStats.totalTrades) * 100 : 50}%` }} />
                  </div>
                  <div className="flex justify-between mt-1.5">
                    <span className="text-[10px] text-emerald-400/60">{aggStats.totalTrades > 0 ? Math.round((aggStats.wins / aggStats.totalTrades) * 100) : 0}%</span>
                    <span className="text-[10px] text-red-400/60">{aggStats.totalTrades > 0 ? Math.round((aggStats.losses / aggStats.totalTrades) * 100) : 0}%</span>
                  </div>
                </div>
              </div>

              {/* Pair Performance Table */}
              <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
                <h4 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                  <Globe className="w-4 h-4 text-blue-400" />
                  Currency Pair Performance (Top Pairs)
                </h4>
                {aggStats.pairBreakdown.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-6">No pair data available</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead>
                        <tr className="border-b border-white/5">
                          <th className="pb-3 text-xs text-gray-500 font-medium">Pair</th>
                          <th className="pb-3 text-xs text-gray-500 font-medium text-center">Trades</th>
                          <th className="pb-3 text-xs text-gray-500 font-medium text-center">Wins</th>
                          <th className="pb-3 text-xs text-gray-500 font-medium text-center">Losses</th>
                          <th className="pb-3 text-xs text-gray-500 font-medium text-right">Win Rate</th>
                          <th className="pb-3 text-xs text-gray-500 font-medium text-right">Performance</th>
                        </tr>
                      </thead>
                      <tbody>
                        {aggStats.pairBreakdown.slice(0, 15).map((pair, i) => (
                          <tr key={pair.pair} className="border-b border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                            <td className="py-3">
                              <div className="flex items-center gap-2">
                                <span className={`text-xs font-bold w-5 h-5 rounded flex items-center justify-center ${i === 0 ? 'bg-amber-500/20 text-amber-400' : i === 1 ? 'bg-gray-400/20 text-gray-300' : i === 2 ? 'bg-orange-500/20 text-orange-400' : 'bg-white/5 text-gray-500'}`}>
                                  {i + 1}
                                </span>
                                <span className="text-sm font-medium text-white">{pair.pair}</span>
                              </div>
                            </td>
                            <td className="py-3 text-center text-sm text-gray-400 font-mono">{pair.total}</td>
                            <td className="py-3 text-center text-sm text-emerald-400 font-mono">{pair.wins}</td>
                            <td className="py-3 text-center text-sm text-red-400 font-mono">{pair.losses}</td>
                            <td className="py-3 text-right">
                              <span className={`text-sm font-bold font-mono ${pair.winRate >= 60 ? 'text-emerald-400' : pair.winRate >= 55 ? 'text-amber-400' : 'text-red-400'}`}>
                                {pair.winRate}%
                              </span>
                            </td>
                            <td className="py-3 text-right w-32">
                              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${pair.winRate >= 60 ? 'bg-emerald-500' : pair.winRate >= 55 ? 'bg-amber-500' : 'bg-red-500'}`}
                                  style={{ width: `${pair.winRate}%` }}
                                />
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <BarChart3 className="w-8 h-8 text-gray-600 mb-3" />
              <p className="text-sm text-gray-500">No aggregate data available</p>
              <button onClick={loadAggStats} className="mt-3 px-4 py-2 bg-blue-500/20 text-blue-400 rounded-lg text-xs font-medium hover:bg-blue-500/30 transition-all">
                Load Stats
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== HISTORY TABLE TAB ==================== */}
      {tab === 'history' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Table2 className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">Market Conditions History (30 Days)</h3>
            </div>
            <button onClick={loadMarketHistory} disabled={historyLoading} className="p-2 rounded-lg hover:bg-white/5 text-gray-400">
              <RefreshCw className={`w-4 h-4 ${historyLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {historyLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 text-emerald-400 animate-spin" />
            </div>
          ) : sortedHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center bg-[#111827] border border-white/5 rounded-2xl">
              <Table2 className="w-8 h-8 text-gray-600 mb-3" />
              <p className="text-sm text-gray-500">No history records found</p>
            </div>
          ) : (
            <div className="bg-[#111827] border border-white/5 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-white/[0.02]">
                      <th className="px-4 py-3 cursor-pointer hover:bg-white/5 transition-colors" onClick={() => toggleHistorySort('date')}>
                        <div className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
                          Date
                          {historySortField === 'date' && (historySortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                        </div>
                      </th>
                      <th className="px-4 py-3 cursor-pointer hover:bg-white/5 transition-colors text-center" onClick={() => toggleHistorySort('win_rate')}>
                        <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400 font-medium">
                          Win Rate
                          {historySortField === 'win_rate' && (historySortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                        </div>
                      </th>
                      <th className="px-4 py-3 text-center"><span className="text-xs text-gray-400 font-medium">Status</span></th>
                      <th className="px-4 py-3 cursor-pointer hover:bg-white/5 transition-colors text-center" onClick={() => toggleHistorySort('total_signals')}>
                        <div className="flex items-center justify-center gap-1.5 text-xs text-gray-400 font-medium">
                          Signals
                          {historySortField === 'total_signals' && (historySortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                        </div>
                      </th>
                      <th className="px-4 py-3 text-center"><span className="text-xs text-gray-400 font-medium">Wins</span></th>
                      <th className="px-4 py-3 text-center"><span className="text-xs text-gray-400 font-medium">Losses</span></th>
                      <th className="px-4 py-3 text-center"><span className="text-xs text-gray-400 font-medium">Override</span></th>
                      <th className="px-4 py-3 text-right"><span className="text-xs text-gray-400 font-medium">Last Updated</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedHistory.map(row => {
                      const effectiveStatus = row.override_status || row.status;
                      const isOverridden = !!row.override_status;
                      const statusColors = effectiveStatus === 'danger'
                        ? 'bg-red-500/20 text-red-400 border-red-500/30'
                        : effectiveStatus === 'caution'
                        ? 'bg-amber-500/20 text-amber-400 border-amber-500/30'
                        : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
                      const StatusIcon = effectiveStatus === 'danger' ? Ban : effectiveStatus === 'caution' ? AlertTriangle : ShieldCheck;

                      return (
                        <tr key={row.date} className="border-t border-white/[0.03] hover:bg-white/[0.02] transition-colors">
                          <td className="px-4 py-3">
                            <span className="text-sm text-white font-mono">{row.date}</span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`text-sm font-bold font-mono ${
                              (row.win_rate || 0) >= 60 ? 'text-emerald-400' : (row.win_rate || 0) >= 55 ? 'text-amber-400' : 'text-red-400'
                            }`}>
                              {row.win_rate || 0}%
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold uppercase border ${statusColors}`}>
                              <StatusIcon className="w-3 h-3" />
                              {effectiveStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center text-sm text-white font-mono">{row.total_signals || 0}</td>
                          <td className="px-4 py-3 text-center text-sm text-emerald-400 font-mono">{row.winning_signals || 0}</td>
                          <td className="px-4 py-3 text-center text-sm text-red-400 font-mono">{row.losing_signals || 0}</td>
                          <td className="px-4 py-3 text-center">
                            {isOverridden ? (
                              <div className="flex flex-col items-center">
                                <span className="px-2 py-0.5 bg-purple-500/20 text-purple-400 text-[9px] font-bold rounded-full">OVERRIDE</span>
                                {row.override_by && <span className="text-[9px] text-purple-400/60 mt-0.5">{row.override_by}</span>}
                              </div>
                            ) : (
                              <span className="text-xs text-gray-600">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <span className="text-xs text-gray-500 font-mono">
                              {row.last_updated ? new Date(row.last_updated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 bg-white/[0.02] border-t border-white/5 flex items-center justify-between">
                <span className="text-xs text-gray-500">{sortedHistory.length} records</span>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-[10px] text-gray-500">Safe</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-amber-400" />
                    <span className="text-[10px] text-gray-500">Caution</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-red-400" />
                    <span className="text-[10px] text-gray-500">Danger</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-purple-400" />
                    <span className="text-[10px] text-gray-500">Override</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== BROADCAST ALERTS TAB ==================== */}
      {tab === 'alerts' && (
        <div className="space-y-5">
          {/* Broadcast Form */}
          <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <Megaphone className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-semibold text-white">Broadcast Market Alert</h3>
            </div>
            <p className="text-xs text-gray-500 mb-4">Send an alert to all users. This will appear as a notification on their dashboard.</p>

            <div className="space-y-4">
              {/* Alert Type */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Alert Type</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'danger', label: 'Danger', color: 'red', icon: Ban },
                    { id: 'warning', label: 'Warning', color: 'amber', icon: AlertTriangle },
                    { id: 'info', label: 'Info', color: 'blue', icon: Activity },
                    { id: 'success', label: 'Good News', color: 'emerald', icon: ShieldCheck },
                  ].map(t => {
                    const selected = alertForm.alert_type === t.id;
                    return (
                      <button
                        key={t.id}
                        onClick={() => setAlertForm(prev => ({ ...prev, alert_type: t.id }))}
                        className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                          selected
                            ? `bg-${t.color}-500/20 border-${t.color}-500/30 text-${t.color}-400`
                            : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/20'
                        }`}
                        style={selected ? {
                          backgroundColor: t.color === 'red' ? 'rgba(239,68,68,0.2)' : t.color === 'amber' ? 'rgba(245,158,11,0.2)' : t.color === 'blue' ? 'rgba(59,130,246,0.2)' : 'rgba(16,185,129,0.2)',
                          borderColor: t.color === 'red' ? 'rgba(239,68,68,0.3)' : t.color === 'amber' ? 'rgba(245,158,11,0.3)' : t.color === 'blue' ? 'rgba(59,130,246,0.3)' : 'rgba(16,185,129,0.3)',
                          color: t.color === 'red' ? '#f87171' : t.color === 'amber' ? '#fbbf24' : t.color === 'blue' ? '#60a5fa' : '#34d399',
                        } : {}}
                      >
                        <t.icon className="w-3.5 h-3.5" />
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Priority */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Priority</label>
                <div className="flex gap-2">
                  {['low', 'normal', 'high', 'critical'].map(p => (
                    <button
                      key={p}
                      onClick={() => setAlertForm(prev => ({ ...prev, priority: p }))}
                      className={`px-3 py-2 rounded-lg text-xs font-medium capitalize transition-all ${
                        alertForm.priority === p ? 'bg-purple-500/20 border border-purple-500/30 text-purple-400' : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Alert Title</label>
                <input
                  type="text"
                  value={alertForm.title}
                  onChange={e => setAlertForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g., Market Manipulation Alert"
                  className="w-full px-4 py-3 bg-black/30 border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50"
                />
              </div>

              {/* Message */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Alert Message</label>
                <textarea
                  value={alertForm.message}
                  onChange={e => setAlertForm(prev => ({ ...prev, message: e.target.value }))}
                  placeholder="Detailed message for all users..."
                  className="w-full px-4 py-3 bg-black/30 border border-white/10 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50 resize-none"
                  rows={4}
                />
              </div>

              {/* Expiry */}
              <div>
                <label className="text-xs text-gray-400 mb-1.5 block">Auto-expire after</label>
                <div className="flex gap-2">
                  {[
                    { hours: 1, label: '1h' },
                    { hours: 6, label: '6h' },
                    { hours: 12, label: '12h' },
                    { hours: 24, label: '24h' },
                    { hours: 48, label: '48h' },
                    { hours: 168, label: '7d' },
                  ].map(opt => (
                    <button
                      key={opt.hours}
                      onClick={() => setAlertForm(prev => ({ ...prev, expires_hours: opt.hours }))}
                      className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                        alertForm.expires_hours === opt.hours ? 'bg-blue-500/20 border border-blue-500/30 text-blue-400' : 'bg-white/5 border border-white/10 text-gray-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Send Button */}
              <button
                onClick={handleBroadcastAlert}
                disabled={alertSending || !alertForm.title.trim() || !alertForm.message.trim()}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 rounded-xl text-amber-400 text-sm font-bold hover:from-amber-500/30 hover:to-orange-500/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {alertSending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Broadcast Alert to All Users
              </button>

              {alertFeedback && (
                <div className={`p-3 rounded-xl text-xs font-medium ${
                  alertFeedback.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
                }`}>
                  {alertFeedback.text}
                </div>
              )}
            </div>
          </div>

          {/* Active Alerts */}
          <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-semibold text-white">Active Alerts</h3>
                <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-[10px] font-bold rounded-full">{alerts.length}</span>
              </div>
              <button onClick={loadAlerts} disabled={alertsLoading} className="p-2 rounded-lg hover:bg-white/5 text-gray-400">
                <RefreshCw className={`w-4 h-4 ${alertsLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {alertsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 text-blue-400 animate-spin" />
              </div>
            ) : alerts.length === 0 ? (
              <div className="text-center py-8">
                <Megaphone className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No active alerts</p>
              </div>
            ) : (
              <div className="space-y-3">
                {alerts.map(alert => {
                  const typeColors = alert.alert_type === 'danger'
                    ? 'border-red-500/20 bg-red-500/5'
                    : alert.alert_type === 'warning'
                    ? 'border-amber-500/20 bg-amber-500/5'
                    : alert.alert_type === 'success'
                    ? 'border-emerald-500/20 bg-emerald-500/5'
                    : 'border-blue-500/20 bg-blue-500/5';

                  return (
                    <div key={alert.id} className={`border rounded-xl p-4 ${typeColors}`}>
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="text-sm font-semibold text-white">{alert.title}</span>
                            <span className={`px-1.5 py-0.5 text-[9px] font-bold rounded uppercase ${
                              alert.priority === 'critical' ? 'bg-red-500/20 text-red-400'
                                : alert.priority === 'high' ? 'bg-amber-500/20 text-amber-400'
                                : 'bg-gray-500/20 text-gray-400'
                            }`}>
                              {alert.priority}
                            </span>
                          </div>
                          <p className="text-xs text-gray-400 leading-relaxed">{alert.message}</p>
                          <div className="flex items-center gap-3 mt-2">
                            <span className="text-[10px] text-gray-600 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {new Date(alert.created_at).toLocaleString()}
                            </span>
                            <span className="text-[10px] text-gray-600">by {alert.admin_name}</span>
                            {alert.expires_at && (
                              <span className="text-[10px] text-gray-600">
                                Expires: {new Date(alert.expires_at).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => handleDismissAlert(alert.id)}
                          className="p-1.5 rounded-lg hover:bg-red-500/20 text-gray-500 hover:text-red-400 transition-all ml-3"
                          title="Dismiss alert"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== PAYMENTS TAB ==================== */}
      {tab === 'payments' && (
        <div className="space-y-3">
          {payments.length === 0 ? (
            <div className="bg-[#111827] border border-white/5 rounded-2xl p-12 text-center">
              <CreditCard className="w-8 h-8 text-gray-600 mx-auto mb-3" />
              <p className="text-sm text-gray-500">No payments yet</p>
            </div>
          ) : (
            payments.map(p => (
              <div key={p.id} className="bg-[#111827] border border-white/5 rounded-xl p-4 flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                  p.status === 'approved' ? 'bg-emerald-500/20' : p.status === 'rejected' ? 'bg-red-500/20' : 'bg-amber-500/20'
                }`}>
                  <CreditCard className={`w-5 h-5 ${
                    p.status === 'approved' ? 'text-emerald-400' : p.status === 'rejected' ? 'text-red-400' : 'text-amber-400'
                  }`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-white">{p.payment_method} - ${p.amount}</div>
                  <div className="text-xs text-gray-500 font-mono">Ref: {p.transaction_reference}</div>
                  <div className="text-xs text-gray-600">Plan: {p.plan} | {new Date(p.created_at).toLocaleDateString()}</div>
                </div>
                <div className={`px-3 py-1 rounded-lg text-xs font-bold capitalize ${
                  p.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400'
                    : p.status === 'rejected' ? 'bg-red-500/20 text-red-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}>
                  {p.status}
                </div>
                {p.status === 'pending' && (
                  <div className="flex gap-1.5">
                    <button onClick={() => handlePaymentAction(p.id, 'approved')} className="p-1.5 bg-emerald-500/20 rounded-lg hover:bg-emerald-500/30">
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    </button>
                    <button onClick={() => handlePaymentAction(p.id, 'rejected')} className="p-1.5 bg-red-500/20 rounded-lg hover:bg-red-500/30">
                      <X className="w-3.5 h-3.5 text-red-400" />
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* ==================== USERS TAB ==================== */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search users..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#111827] border border-white/5 rounded-xl text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-purple-500/50"
            />
          </div>
          <div className="space-y-2">
            {filteredUsers.map(u => (
              <div key={u.id} className="bg-[#111827] border border-white/5 rounded-xl p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                  {u.name?.charAt(0) || '?'}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white">{u.name}</span>
                    {u.is_admin && <span className="px-1.5 py-0.5 bg-purple-500/20 text-purple-400 text-[9px] font-bold rounded">ADMIN</span>}
                  </div>
                  <div className="text-xs text-gray-500">{u.email}</div>
                  <div className="text-xs text-gray-600">{u.phone} | Referrals: {u.total_referrals}</div>
                </div>
                <div className="text-right">
                  <div className={`text-xs font-medium capitalize ${
                    u.subscription_type === 'free_trial' ? 'text-gray-400' : 'text-amber-400'
                  }`}>
                    {u.subscription_type?.replace('_', ' ')}
                  </div>
                  <div className="text-[10px] text-gray-600">
                    {u.created_at ? new Date(u.created_at).toLocaleDateString() : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;

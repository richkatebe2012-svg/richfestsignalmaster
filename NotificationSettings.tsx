import React, { useState, useEffect } from 'react';
import { useAppContext } from '@/contexts/AppContext';
import { supabase } from '@/lib/supabase';
import { OTC_PAIRS } from '@/data/constants';
import {
  Bell, BellOff, Mail, Save, Loader2, Check, AlertCircle,
  ChevronDown, ChevronUp, Search, Filter, Zap, Shield
} from 'lucide-react';

interface NotificationPrefs {
  email_alerts_enabled: boolean;
  min_strength_threshold: number;
  selected_pairs: string[];
}

const NotificationSettings: React.FC = () => {
  const { user } = useAppContext();
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    email_alerts_enabled: true,
    min_strength_threshold: 90,
    selected_pairs: ['EUR/USD OTC', 'GBP/USD OTC', 'AUD/USD OTC', 'USD/JPY OTC', 'EUR/JPY OTC', 'GBP/JPY OTC', 'BTC/USD OTC', 'ETH/USD OTC'],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const [showAllPairs, setShowAllPairs] = useState(false);
  const [pairSearch, setPairSearch] = useState('');
  const [notifLog, setNotifLog] = useState<any[]>([]);

  // Load existing preferences
  useEffect(() => {
    if (!user?.id) return;
    const loadPrefs = async () => {
      setLoading(true);
      try {
        const { data, error: fetchErr } = await supabase
          .from('notification_preferences')
          .select('*')
          .eq('user_id', user.id)
          .single();

        if (data) {
          setPrefs({
            email_alerts_enabled: data.email_alerts_enabled ?? true,
            min_strength_threshold: data.min_strength_threshold ?? 90,
            selected_pairs: data.selected_pairs ?? [],
          });
        }
        // If no data exists, we'll create on first save

        // Load notification log
        const { data: logData } = await supabase
          .from('email_notifications_log')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20);

        if (logData) setNotifLog(logData);
      } catch (err) {
        // No existing prefs, use defaults
      } finally {
        setLoading(false);
      }
    };
    loadPrefs();
  }, [user?.id]);

  const handleSave = async () => {
    if (!user?.id) return;
    setSaving(true);
    setError('');
    setSaved(false);

    try {
      const { error: upsertErr } = await supabase
        .from('notification_preferences')
        .upsert({
          user_id: user.id,
          email_alerts_enabled: prefs.email_alerts_enabled,
          min_strength_threshold: prefs.min_strength_threshold,
          selected_pairs: prefs.selected_pairs,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id' });

      if (upsertErr) throw upsertErr;
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to save preferences');
    } finally {
      setSaving(false);
    }
  };

  const togglePair = (pair: string) => {
    setPrefs(prev => ({
      ...prev,
      selected_pairs: prev.selected_pairs.includes(pair)
        ? prev.selected_pairs.filter(p => p !== pair)
        : [...prev.selected_pairs, pair],
    }));
  };

  const selectAllPairs = () => setPrefs(prev => ({ ...prev, selected_pairs: [...OTC_PAIRS] }));
  const deselectAllPairs = () => setPrefs(prev => ({ ...prev, selected_pairs: [] }));

  const filteredPairs = OTC_PAIRS.filter(p => p.toLowerCase().includes(pairSearch.toLowerCase()));
  const displayedPairs = showAllPairs ? filteredPairs : filteredPairs.slice(0, 8);

  const strengthColor = prefs.min_strength_threshold >= 95 ? 'text-emerald-400' : prefs.min_strength_threshold >= 90 ? 'text-amber-400' : 'text-orange-400';
  const strengthBg = prefs.min_strength_threshold >= 95 ? 'from-emerald-500' : prefs.min_strength_threshold >= 90 ? 'from-amber-500' : 'from-orange-500';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
        <span className="ml-3 text-sm text-gray-400">Loading notification settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold text-white flex items-center gap-2">
          <Bell className="w-5 h-5 text-amber-400" />
          Notification Settings
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">Configure email alerts for high-strength trading signals</p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2 px-4 py-3 bg-red-500/10 border border-red-500/20 rounded-xl">
          <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
          <span className="text-sm text-red-400">{error}</span>
        </div>
      )}

      {/* Success */}
      {saved && (
        <div className="flex items-center gap-2 px-4 py-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl animate-fade-in">
          <Check className="w-4 h-4 text-emerald-400 flex-shrink-0" />
          <span className="text-sm text-emerald-400">Notification preferences saved successfully!</span>
        </div>
      )}

      {/* Email Alerts Toggle */}
      <div className="bg-[#111827] border border-white/5 rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${prefs.email_alerts_enabled ? 'bg-amber-500/20' : 'bg-white/5'}`}>
              {prefs.email_alerts_enabled
                ? <Bell className="w-6 h-6 text-amber-400" />
                : <BellOff className="w-6 h-6 text-gray-600" />
              }
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Email Signal Alerts</h3>
              <p className="text-xs text-gray-500 mt-0.5">Receive email notifications when high-strength signals are detected</p>
            </div>
          </div>
          <button
            onClick={() => setPrefs(prev => ({ ...prev, email_alerts_enabled: !prev.email_alerts_enabled }))}
            className={`relative w-14 h-7 rounded-full transition-all duration-300 ${prefs.email_alerts_enabled ? 'bg-amber-500' : 'bg-white/10'}`}
          >
            <div className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-lg transition-all duration-300 ${prefs.email_alerts_enabled ? 'left-7' : 'left-0.5'}`} />
          </button>
        </div>

        {prefs.email_alerts_enabled && (
          <div className="mt-4 pt-4 border-t border-white/5">
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <Mail className="w-3.5 h-3.5" />
              Alerts will be sent to: <span className="text-white font-medium">{user?.email}</span>
            </div>
          </div>
        )}
      </div>

      {/* Minimum Strength Threshold */}
      <div className={`bg-[#111827] border border-white/5 rounded-2xl p-6 transition-opacity ${!prefs.email_alerts_enabled ? 'opacity-40 pointer-events-none' : ''}`}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center">
            <Zap className="w-5 h-5 text-purple-400" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">Minimum Signal Strength</h3>
            <p className="text-xs text-gray-500">Only receive alerts for signals at or above this strength</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* Strength Display */}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-400">Threshold</span>
            <div className="flex items-center gap-2">
              <span className={`text-3xl font-bold font-mono ${strengthColor}`}>{prefs.min_strength_threshold}</span>
              <span className="text-sm text-gray-500">/100</span>
            </div>
          </div>

          {/* Slider */}
          <div className="relative">
            <input
              type="range"
              min={75}
              max={100}
              value={prefs.min_strength_threshold}
              onChange={e => setPrefs(prev => ({ ...prev, min_strength_threshold: parseInt(e.target.value) }))}
              className="w-full h-2 bg-white/5 rounded-full appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-amber-400 [&::-webkit-slider-thumb]:shadow-lg [&::-webkit-slider-thumb]:shadow-amber-500/30 [&::-webkit-slider-thumb]:cursor-pointer"
            />
            <div className="flex justify-between mt-1">
              <span className="text-[10px] text-gray-600">75</span>
              <span className="text-[10px] text-gray-600">100</span>
            </div>
          </div>

          {/* Strength Bar Preview */}
          <div className="h-2 bg-white/5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full bg-gradient-to-r ${strengthBg} to-yellow-400 transition-all duration-300`}
              style={{ width: `${((prefs.min_strength_threshold - 75) / 25) * 100}%` }}
            />
          </div>

          {/* Quick Select */}
          <div className="flex gap-2">
            {[
              { label: '75+ (All)', value: 75 },
              { label: '85+ (Strong)', value: 85 },
              { label: '90+ (Very Strong)', value: 90 },
              { label: '95+ (Elite)', value: 95 },
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => setPrefs(prev => ({ ...prev, min_strength_threshold: opt.value }))}
                className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all ${
                  prefs.min_strength_threshold === opt.value
                    ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                    : 'bg-white/[0.03] text-gray-500 border border-white/5 hover:border-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* OTC Pair Selection */}
      <div className={`bg-[#111827] border border-white/5 rounded-2xl p-6 transition-opacity ${!prefs.email_alerts_enabled ? 'opacity-40 pointer-events-none' : ''}`}>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
              <Filter className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">OTC Pair Alerts</h3>
              <p className="text-xs text-gray-500">Choose which pairs to receive alerts for</p>
            </div>
          </div>
          <span className="text-xs text-gray-500 font-mono">{prefs.selected_pairs.length}/{OTC_PAIRS.length}</span>
        </div>

        {/* Search + Select All */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
            <input
              type="text"
              value={pairSearch}
              onChange={e => setPairSearch(e.target.value)}
              placeholder="Search pairs..."
              className="w-full pl-9 pr-3 py-2 bg-[#0a0e17] border border-white/10 rounded-lg text-white text-xs placeholder:text-gray-600 focus:outline-none focus:border-blue-500/50"
            />
          </div>
          <button onClick={selectAllPairs} className="px-3 py-2 bg-white/5 border border-white/5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/10 transition-all">
            All
          </button>
          <button onClick={deselectAllPairs} className="px-3 py-2 bg-white/5 border border-white/5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-white/10 transition-all">
            None
          </button>
        </div>

        {/* Pair Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {displayedPairs.map(pair => {
            const isSelected = prefs.selected_pairs.includes(pair);
            return (
              <button
                key={pair}
                onClick={() => togglePair(pair)}
                className={`px-3 py-2.5 rounded-xl text-xs font-mono font-medium transition-all border ${
                  isSelected
                    ? 'bg-blue-500/15 border-blue-500/30 text-blue-400'
                    : 'bg-white/[0.02] border-white/5 text-gray-600 hover:text-gray-400 hover:border-white/10'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${isSelected ? 'bg-blue-400' : 'bg-gray-700'}`} />
                  <span className="truncate">{pair.replace(' OTC', '')}</span>
                </div>
              </button>
            );
          })}
        </div>

        {filteredPairs.length > 8 && (
          <button
            onClick={() => setShowAllPairs(!showAllPairs)}
            className="mt-3 flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300 transition-colors mx-auto"
          >
            {showAllPairs ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {showAllPairs ? 'Show Less' : `Show All ${filteredPairs.length} Pairs`}
          </button>
        )}
      </div>

      {/* Save Button */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-yellow-400 text-black font-bold rounded-xl hover:shadow-xl hover:shadow-amber-500/25 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
        {saving ? 'Saving...' : saved ? 'Saved!' : 'Save Notification Preferences'}
      </button>

      {/* Notification History */}
      {notifLog.length > 0 && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-6">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Mail className="w-4 h-4 text-gray-500" />
            Recent Email Notifications
          </h3>
          <div className="space-y-2">
            {notifLog.map((log, i) => (
              <div key={log.id || i} className="flex items-center gap-3 px-3 py-2.5 bg-white/[0.02] rounded-lg">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${log.signal_direction === 'BUY' ? 'bg-emerald-400' : 'bg-red-400'}`} />
                <div className="flex-1 min-w-0">
                  <span className="text-xs text-white font-mono">{log.signal_pair}</span>
                  <span className={`ml-2 text-xs font-bold ${log.signal_direction === 'BUY' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {log.signal_direction}
                  </span>
                  <span className="ml-2 text-xs text-gray-500">Str: {log.signal_strength}</span>
                </div>
                <span className="text-[10px] text-gray-600">{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Info Box */}
      <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-semibold text-blue-400 mb-1">How Signal Alerts Work</h4>
            <ul className="text-xs text-blue-400/60 space-y-1">
              <li>When the AI scanner detects a signal matching your criteria, an email is sent instantly.</li>
              <li>Only signals that pass all 4 AI filters (Trend, Momentum, Candle Strength, Volatility) trigger alerts.</li>
              <li>Alerts include the pair, direction, strength score, and AI confidence values.</li>

              <li>Open the app to use the entry countdown timer for precise trade execution.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationSettings;

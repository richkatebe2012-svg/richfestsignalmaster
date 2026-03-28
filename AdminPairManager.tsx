import React, { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { OTC_PAIRS } from '@/data/constants';
import {
  Trash2, RefreshCw, Loader2, Camera, Plus, X, Check,
  Minus, BarChart3, Zap, Shield, Globe, Clock
} from 'lucide-react';


export interface GlobalPair {
  id: string;
  pair_name: string;
  screenshot_url?: string;
  screenshot_base64?: string;
  timeframe: string;
  tag: string;
  status: string;
  last_signal: string;
  last_signal_confidence: number;
  last_signal_strength: string;
  last_signal_direction?: string;
  last_scan_at?: string;
  last_scan_result?: any;
  win_count: number;
  loss_count: number;
  total_scans: number;
  added_by?: string;
  notes?: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const MAX_PAIRS = 10;

const AdminPairManager: React.FC = () => {
  const [pairs, setPairs] = useState<GlobalPair[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add form state
  const [newPairName, setNewPairName] = useState('');
  const [newTimeframe, setNewTimeframe] = useState('1m');
  const [newTag, setNewTag] = useState('neutral');
  const [newNotes, setNewNotes] = useState('');
  const [newScreenshot, setNewScreenshot] = useState<string | null>(null);
  const [newScreenshotPreview, setNewScreenshotPreview] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadPairs = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('global_pairs')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      setPairs(data || []);
    } catch (err: any) {
      console.error('Failed to load pairs:', err);
      setFeedback({ type: 'error', text: 'Failed to load pairs' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPairs();
  }, [loadPairs]);

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    if (file.size > 10 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'Image must be less than 10MB' });
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      setNewScreenshot(base64);
      setNewScreenshotPreview(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleAddPair = async () => {
    if (!newPairName) {
      setFeedback({ type: 'error', text: 'Please select a pair' });
      return;
    }
    if (pairs.length >= MAX_PAIRS) {
      setFeedback({ type: 'error', text: `Maximum ${MAX_PAIRS} pairs allowed` });
      return;
    }
    if (pairs.some(p => p.pair_name === newPairName)) {
      setFeedback({ type: 'error', text: 'This pair is already added' });
      return;
    }

    setIsAdding(true);
    setFeedback(null);
    try {
      const { error } = await supabase.from('global_pairs').insert({
        pair_name: newPairName,
        screenshot_base64: newScreenshot || null,
        timeframe: newTimeframe,
        tag: newTag,
        status: 'active',
        notes: newNotes || null,
        sort_order: pairs.length,
        added_by: 'admin',
      });
      if (error) throw error;

      setFeedback({ type: 'success', text: `${newPairName} added successfully!` });
      setShowAddForm(false);
      setNewPairName('');
      setNewScreenshot(null);
      setNewScreenshotPreview(null);
      setNewNotes('');
      loadPairs();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to add pair' });
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemovePair = async (id: string) => {
    try {
      const { error } = await supabase.from('global_pairs').delete().eq('id', id);
      if (error) throw error;
      setPairs(prev => prev.filter(p => p.id !== id));
      setFeedback({ type: 'success', text: 'Pair removed' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message || 'Failed to remove pair' });
    }
  };

  const handleUpdateScreenshot = async (pairId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = async (e) => {
      const base64 = e.target?.result as string;
      try {
        const { error } = await supabase
          .from('global_pairs')
          .update({ screenshot_base64: base64, updated_at: new Date().toISOString() })
          .eq('id', pairId);
        if (error) throw error;
        setPairs(prev => prev.map(p => p.id === pairId ? { ...p, screenshot_base64: base64 } : p));
        setFeedback({ type: 'success', text: 'Screenshot updated!' });
      } catch (err: any) {
        setFeedback({ type: 'error', text: 'Failed to update screenshot' });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleToggleStatus = async (pairId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'active' ? 'paused' : 'active';
    try {
      const { error } = await supabase
        .from('global_pairs')
        .update({ status: newStatus, updated_at: new Date().toISOString() })
        .eq('id', pairId);
      if (error) throw error;
      setPairs(prev => prev.map(p => p.id === pairId ? { ...p, status: newStatus } : p));
    } catch (err: any) {
      setFeedback({ type: 'error', text: 'Failed to update status' });
    }
  };

  const handleUpdateTag = async (pairId: string, tag: string) => {
    try {
      const { error } = await supabase
        .from('global_pairs')
        .update({ tag, updated_at: new Date().toISOString() })
        .eq('id', pairId);
      if (error) throw error;
      setPairs(prev => prev.map(p => p.id === pairId ? { ...p, tag } : p));
    } catch {}
  };

  const activePairs = pairs.filter(p => p.status === 'active');
  const pausedPairs = pairs.filter(p => p.status === 'paused');

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-cyan-400" />
          <h3 className="text-sm font-semibold text-white">Global Active Pairs</h3>
          <span className="px-2 py-0.5 bg-cyan-500/20 text-cyan-400 text-[10px] font-bold rounded-full">
            {activePairs.length}/{MAX_PAIRS}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadPairs}
            disabled={loading}
            className="p-2 rounded-lg hover:bg-white/5 text-gray-400"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {pairs.length < MAX_PAIRS && (
            <button
              onClick={() => setShowAddForm(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-cyan-500/20 border border-cyan-500/30 rounded-xl text-xs font-bold text-cyan-400 hover:bg-cyan-500/30 transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Pair
            </button>
          )}
        </div>
      </div>

      {/* Feedback */}
      {feedback && (
        <div className={`px-4 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between ${
          feedback.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border border-red-500/20 text-red-400'
        }`}>
          <span>{feedback.text}</span>
          <button onClick={() => setFeedback(null)} className="ml-2 opacity-60 hover:opacity-100">
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Info Banner */}
      <div className="px-4 py-3 bg-cyan-500/5 border border-cyan-500/15 rounded-xl">
        <div className="flex items-start gap-2">
          <Shield className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
          <div className="text-[11px] text-gray-400 leading-relaxed">
            <span className="text-cyan-400 font-bold">Admin Pair Control:</span> Upload up to {MAX_PAIRS} high-quality pairs with screenshots. 
            All users will see these pairs and can scan them for live signals. The AI uses screenshots as reference points 
            and generates signals based on current market conditions.
          </div>
        </div>
      </div>

      {/* Add Pair Form */}
      {showAddForm && (
        <div className="bg-[#111827] border border-cyan-500/20 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-cyan-400" />
              Add New Pair
            </h4>
            <button onClick={() => setShowAddForm(false)} className="text-gray-500 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            {/* Pair Selection */}
            <div>
              <label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1.5 block">Currency Pair</label>
              <select
                value={newPairName}
                onChange={(e) => setNewPairName(e.target.value)}
                className="w-full px-3 py-2.5 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500/50 appearance-none cursor-pointer"
              >
                <option value="">Select a pair...</option>
                {OTC_PAIRS.filter(p => !pairs.some(ep => ep.pair_name === p)).map(pair => (
                  <option key={pair} value={pair}>{pair}</option>
                ))}
              </select>
            </div>

            {/* Timeframe & Tag */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1.5 block">Timeframe</label>
                <select
                  value={newTimeframe}
                  onChange={(e) => setNewTimeframe(e.target.value)}
                  className="w-full px-3 py-2.5 bg-black/30 border border-white/10 rounded-xl text-sm text-white focus:outline-none focus:border-cyan-500/50 appearance-none cursor-pointer"
                >
                  <option value="1m">1 Minute</option>
                  <option value="5m">5 Minutes</option>
                  <option value="15m">15 Minutes</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1.5 block">Market Tag</label>
                <div className="flex gap-1.5">
                  {['trend', 'neutral', 'volatile'].map(t => (
                    <button
                      key={t}
                      onClick={() => setNewTag(t)}
                      className={`flex-1 px-2 py-2.5 rounded-xl text-[10px] font-bold capitalize transition-all ${
                        newTag === t
                          ? t === 'trend' ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-400'
                            : t === 'neutral' ? 'bg-blue-500/20 border border-blue-500/30 text-blue-400'
                            : 'bg-orange-500/20 border border-orange-500/30 text-orange-400'
                          : 'bg-white/5 border border-white/10 text-gray-500 hover:text-white'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Screenshot Upload */}
            <div>
              <label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1.5 block">Chart Screenshot</label>
              {newScreenshotPreview ? (
                <div className="relative rounded-xl overflow-hidden border border-white/10">
                  <img src={newScreenshotPreview} alt="Preview" className="w-full max-h-48 object-contain bg-black/50" />
                  <button
                    onClick={() => { setNewScreenshot(null); setNewScreenshotPreview(null); }}
                    className="absolute top-2 right-2 w-7 h-7 rounded-lg bg-black/60 flex items-center justify-center text-gray-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-white/10 rounded-xl p-6 text-center cursor-pointer hover:border-cyan-400/40 hover:bg-cyan-500/5 transition-all"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                    className="hidden"
                  />
                  <Camera className="w-8 h-8 text-gray-600 mx-auto mb-2" />
                  <p className="text-xs text-gray-500">Click to upload chart screenshot</p>
                  <p className="text-[10px] text-gray-600 mt-1">PNG, JPG — Max 10MB</p>
                </div>
              )}
            </div>

            {/* Notes */}
            <div>
              <label className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1.5 block">Notes (Optional)</label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="e.g., Strong trend detected, good for scalping..."
                className="w-full px-3 py-2.5 bg-black/30 border border-white/10 rounded-xl text-sm text-white placeholder:text-gray-600 focus:outline-none focus:border-cyan-500/50"
              />
            </div>

            {/* Submit */}
            <button
              onClick={handleAddPair}
              disabled={isAdding || !newPairName}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 rounded-xl text-cyan-400 text-sm font-bold hover:from-cyan-500/30 hover:to-blue-500/30 transition-all disabled:opacity-40"
            >
              {isAdding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add Pair to Global List
            </button>
          </div>
        </div>
      )}

      {/* Pairs List */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
        </div>
      ) : pairs.length === 0 ? (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-12 text-center">
          <Globe className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500 mb-2">No active pairs configured</p>
          <p className="text-[10px] text-gray-600">Add up to {MAX_PAIRS} pairs with screenshots for users to scan</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pairs.map((pair, idx) => {
            const winRate = pair.win_count + pair.loss_count > 0
              ? Math.round((pair.win_count / (pair.win_count + pair.loss_count)) * 100)
              : 0;
            const isActive = pair.status === 'active';
            const tagColors = pair.tag === 'trend' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
              : pair.tag === 'volatile' ? 'bg-orange-500/20 text-orange-400 border-orange-500/30'
              : 'bg-blue-500/20 text-blue-400 border-blue-500/30';

            return (
              <div key={pair.id} className={`bg-[#111827] border rounded-2xl overflow-hidden transition-all ${
                isActive ? 'border-white/5' : 'border-white/[0.03] opacity-60'
              }`}>
                <div className="p-4 flex items-center gap-4">
                  {/* Screenshot Thumbnail */}
                  <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-black/30 border border-white/10 flex-shrink-0">
                    {pair.screenshot_base64 ? (
                      <img src={pair.screenshot_base64} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Camera className="w-5 h-5 text-gray-600" />
                      </div>
                    )}
                    <div className="absolute top-0.5 right-0.5">
                      <span className={`text-[7px] font-bold px-1 py-0.5 rounded ${
                        isActive ? 'bg-emerald-500/80 text-white' : 'bg-gray-500/80 text-white'
                      }`}>
                        {isActive ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  </div>

                  {/* Pair Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-bold text-white">{pair.pair_name}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase border ${tagColors}`}>
                        {pair.tag}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[8px] font-bold text-gray-500 bg-white/5">
                        {pair.timeframe}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-gray-500">
                      <span>Scans: {pair.total_scans}</span>
                      <span className="text-emerald-400">W: {pair.win_count}</span>
                      <span className="text-red-400">L: {pair.loss_count}</span>
                      {winRate > 0 && (
                        <span className={winRate >= 60 ? 'text-emerald-400' : winRate >= 50 ? 'text-amber-400' : 'text-red-400'}>
                          WR: {winRate}%
                        </span>
                      )}
                      {pair.last_scan_at && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" />
                          {new Date(pair.last_scan_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    {pair.notes && (
                      <div className="text-[9px] text-gray-600 mt-0.5 truncate">{pair.notes}</div>
                    )}
                  </div>

                  {/* Last Signal */}
                  {pair.last_signal && pair.last_signal !== 'NONE' && (
                    <div className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      pair.last_signal === 'BUY' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : pair.last_signal === 'SELL' ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                        : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                    }`}>
                      {pair.last_signal}
                      {pair.last_signal_confidence > 0 && (
                        <span className="ml-1 text-[9px] opacity-70">{pair.last_signal_confidence}%</span>
                      )}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-1.5">
                    <label className="cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleUpdateScreenshot(pair.id, e.target.files[0])}
                      />
                      <div className="p-2 rounded-lg hover:bg-white/5 text-gray-500 hover:text-cyan-400 transition-all" title="Update screenshot">
                        <Camera className="w-3.5 h-3.5" />
                      </div>
                    </label>
                    <button
                      onClick={() => handleToggleStatus(pair.id, pair.status)}
                      className={`p-2 rounded-lg transition-all ${
                        isActive ? 'hover:bg-amber-500/10 text-gray-500 hover:text-amber-400' : 'hover:bg-emerald-500/10 text-gray-500 hover:text-emerald-400'
                      }`}
                      title={isActive ? 'Pause pair' : 'Activate pair'}
                    >
                      {isActive ? <Minus className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => handleRemovePair(pair.id)}
                      className="p-2 rounded-lg hover:bg-red-500/10 text-gray-500 hover:text-red-400 transition-all"
                      title="Remove pair"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Signal Strength Bar */}
                {pair.last_signal_strength && pair.last_signal_strength !== 'none' && (
                  <div className="px-4 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] text-gray-500 uppercase">Strength:</span>
                      <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pair.last_signal_strength === 'strong' ? 'bg-emerald-500 w-full'
                              : pair.last_signal_strength === 'medium' ? 'bg-amber-500 w-2/3'
                              : 'bg-red-500 w-1/3'
                          }`}
                        />
                      </div>
                      <span className={`text-[9px] font-bold capitalize ${
                        pair.last_signal_strength === 'strong' ? 'text-emerald-400'
                          : pair.last_signal_strength === 'medium' ? 'text-amber-400'
                          : 'text-red-400'
                      }`}>
                        {pair.last_signal_strength}
                      </span>
                    </div>
                  </div>
                )}

                {/* OTC Filter Results from Last Scan */}
                {pair.last_scan_result?.otcFilters && (
                  <div className="px-4 pb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[8px] text-gray-500 uppercase font-bold mr-1">OTC Filters:</span>
                      <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold border ${
                        pair.last_scan_result.otcFilters.fakeBreakout?.passed
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : 'bg-red-500/10 border-red-500/20 text-red-400'
                      }`}>
                        Breakout {pair.last_scan_result.otcFilters.fakeBreakout?.passed ? 'OK' : 'FAIL'}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold border ${
                        pair.last_scan_result.otcFilters.choppyMarket?.passed
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : 'bg-red-500/10 border-red-500/20 text-red-400'
                      }`}>
                        Choppy {pair.last_scan_result.otcFilters.choppyMarket?.passed ? 'OK' : 'FAIL'}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold border ${
                        pair.last_scan_result.otcFilters.momentumSpike?.passed
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : 'bg-red-500/10 border-red-500/20 text-red-400'
                      }`}>
                        Momentum {pair.last_scan_result.otcFilters.momentumSpike?.passed ? 'OK' : 'FAIL'}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold border ${
                        pair.last_scan_result.otcFilters.srConfluence?.detected
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                          : 'bg-gray-500/10 border-gray-500/20 text-gray-500'
                      }`}>
                        S/R {pair.last_scan_result.otcFilters.srConfluence?.detected ? pair.last_scan_result.otcFilters.srConfluence.strength : 'none'}
                      </span>
                      {pair.last_scan_result.pairRanking && (
                        <span className={`px-1.5 py-0.5 rounded text-[7px] font-bold border uppercase ${
                          pair.last_scan_result.pairRanking.manipulationRisk === 'low'
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                            : pair.last_scan_result.pairRanking.manipulationRisk === 'medium'
                            ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                            : 'bg-red-500/10 border-red-500/20 text-red-400'
                        }`}>
                          {pair.last_scan_result.pairRanking.manipulationRisk} manip
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {/* Confidence Breakdown from Last Scan */}
                {pair.last_scan_result?.confidenceBreakdown && (
                  <div className="px-4 pb-3">
                    <div className="flex items-center gap-2 text-[8px] text-gray-500">
                      <span className="uppercase font-bold">Conf:</span>
                      <span>Pattern:{pair.last_scan_result.confidenceBreakdown.screenshotMatch}%</span>
                      <span>Dir:{pair.last_scan_result.confidenceBreakdown.momentumAlignment}%</span>
                      <span>Zone:{pair.last_scan_result.confidenceBreakdown.srConfluence}%</span>
                      <span>Align:{pair.last_scan_result.confidenceBreakdown.candleTmaAlignment}%</span>
                      <span className="font-bold text-white">= {pair.last_scan_result.confidenceBreakdown.weightedTotal}%</span>
                    </div>

                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}


      {/* Pair Learning Suggestion */}
      {pairs.length >= 3 && (
        <div className="bg-[#111827] border border-white/5 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Zap className="w-4 h-4 text-amber-400" />
            <h4 className="text-sm font-bold text-white">Pair Performance Insights</h4>
          </div>
          <div className="space-y-2">
            {pairs
              .filter(p => p.win_count + p.loss_count > 0)
              .sort((a, b) => {
                const wrA = a.win_count / (a.win_count + a.loss_count);
                const wrB = b.win_count / (b.win_count + b.loss_count);
                return wrA - wrB;
              })
              .slice(0, 3)
              .map(p => {
                const wr = Math.round((p.win_count / (p.win_count + p.loss_count)) * 100);
                return (
                  <div key={p.id} className={`flex items-center justify-between px-3 py-2 rounded-lg ${
                    wr < 50 ? 'bg-red-500/5 border border-red-500/10' : 'bg-white/[0.02] border border-white/5'
                  }`}>
                    <span className="text-xs text-white">{p.pair_name}</span>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-bold ${wr >= 60 ? 'text-emerald-400' : wr >= 50 ? 'text-amber-400' : 'text-red-400'}`}>
                        {wr}% WR
                      </span>
                      {wr < 50 && (
                        <span className="px-1.5 py-0.5 bg-red-500/20 text-red-400 text-[8px] font-bold rounded">
                          REPLACE?
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
          {pairs.filter(p => p.win_count + p.loss_count === 0).length === pairs.length && (
            <p className="text-[10px] text-gray-600 text-center mt-2">No scan data yet — insights will appear after pairs are scanned</p>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminPairManager;

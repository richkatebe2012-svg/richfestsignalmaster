import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { ArrowUp, ArrowDown, RefreshCw, Activity, TrendingUp, TrendingDown, Zap, Eye, Filter, ChevronDown, ChevronUp } from 'lucide-react';

interface AssetROI {
  asset_name: string;
  symbol: string;
  asset_type: string;
  category: string;
  roi_percent: number;
  previous_roi: number;
  in_scan_pool: boolean;
  entered_pool_at: string | null;
  left_pool_at: string | null;
  last_updated: string;
}

interface ROIChange {
  asset_name: string;
  symbol: string;
  asset_type: string;
  old_roi: number;
  new_roi: number;
  change_type: 'entered_pool' | 'left_pool' | 'roi_change';
  created_at: string;
}

const TYPE_COLORS: Record<string, string> = {
  forex: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  otc: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  crypto: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  commodity: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  stock: 'bg-green-500/20 text-green-400 border-green-500/30',
  index: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  synthetic: 'bg-pink-500/20 text-pink-400 border-pink-500/30',
};

const ROIMonitorPanel: React.FC = () => {
  const [assets, setAssets] = useState<AssetROI[]>([]);
  const [changes, setChanges] = useState<ROIChange[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<string | null>(null);
  const [poolCount, setPoolCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [typeBreakdown, setTypeBreakdown] = useState<Record<string, number>>({});
  const [filterType, setFilterType] = useState<string>('all');
  const [showPoolOnly, setShowPoolOnly] = useState(true);
  const [expanded, setExpanded] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refreshROI = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('fetch-asset-roi', {
        body: { mode: 'refresh' },
      });
      if (error) throw error;
      const res = data?.data || data;
      if (res?.success) {
        setPoolCount(res.inScanPool || 0);
        setTotalCount(res.totalAssets || 0);
        setTypeBreakdown(res.typeBreakdown || {});
        setLastRefresh(new Date().toLocaleTimeString());
      }
      // Now fetch full status
      const { data: statusData } = await supabase.functions.invoke('fetch-asset-roi', {
        body: { mode: 'status' },
      });
      const statusRes = statusData?.data || statusData;
      if (statusRes?.success) {
        setAssets(statusRes.assets || []);
        setChanges(statusRes.recentChanges || []);
        setPoolCount(statusRes.inScanPool || 0);
        setTotalCount(statusRes.totalAssets || 0);
        setTypeBreakdown(statusRes.typeBreakdown || {});
      }
    } catch (err) {
      console.warn('ROI refresh error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshROI();
  }, [refreshROI]);

  useEffect(() => {
    if (autoRefresh) {
      intervalRef.current = setInterval(refreshROI, 60000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [autoRefresh, refreshROI]);

  const filteredAssets = assets.filter(a => {
    if (showPoolOnly && !a.in_scan_pool) return false;
    if (filterType !== 'all' && a.asset_type !== filterType) return false;
    return true;
  }).sort((a, b) => b.roi_percent - a.roi_percent);

  const roiChange = (a: AssetROI) => {
    const diff = a.roi_percent - a.previous_roi;
    return Math.round(diff * 10) / 10;
  };

  return (
    <div className="bg-gray-900/80 border border-gray-700/50 rounded-xl overflow-hidden">
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-emerald-900/40 to-cyan-900/40 cursor-pointer"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-emerald-400" />
          <span className="font-bold text-white text-sm">Real-Time ROI Scanner</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            {poolCount}/{totalCount} in pool
          </span>
          {loading && <RefreshCw className="w-3.5 h-3.5 text-cyan-400 animate-spin" />}
        </div>
        <div className="flex items-center gap-2">
          {lastRefresh && <span className="text-[10px] text-gray-500">Updated {lastRefresh}</span>}
          {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </div>
      </div>

      {expanded && (
        <div className="p-3 space-y-3">
          {/* Type breakdown badges */}
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(typeBreakdown).map(([type, count]) => (
              <button
                key={type}
                onClick={() => setFilterType(filterType === type ? 'all' : type)}
                className={`text-[10px] px-2 py-0.5 rounded-full border transition-all ${
                  filterType === type ? 'ring-1 ring-white/30 scale-105' : ''
                } ${TYPE_COLORS[type] || 'bg-gray-700 text-gray-300 border-gray-600'}`}
              >
                {type.toUpperCase()} {count}
              </button>
            ))}
            {filterType !== 'all' && (
              <button onClick={() => setFilterType('all')} className="text-[10px] px-2 py-0.5 rounded-full bg-gray-700 text-gray-300 border border-gray-600">
                Clear
              </button>
            )}
          </div>

          {/* Controls */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPoolOnly(!showPoolOnly)}
                className={`text-[10px] px-2 py-1 rounded border transition-all ${
                  showPoolOnly ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-gray-800 text-gray-400 border-gray-700'
                }`}
              >
                <Filter className="w-3 h-3 inline mr-1" />
                {showPoolOnly ? 'Pool Only' : 'All Assets'}
              </button>
              <button
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`text-[10px] px-2 py-1 rounded border transition-all ${
                  autoRefresh ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' : 'bg-gray-800 text-gray-400 border-gray-700'
                }`}
              >
                <Zap className="w-3 h-3 inline mr-1" />
                {autoRefresh ? 'Auto 60s' : 'Manual'}
              </button>
            </div>
            <button
              onClick={refreshROI}
              disabled={loading}
              className="text-[10px] px-2 py-1 rounded bg-gray-800 text-gray-300 border border-gray-700 hover:bg-gray-700 disabled:opacity-50 transition-all"
            >
              <RefreshCw className={`w-3 h-3 inline mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {/* Recent pool changes */}
          {changes.length > 0 && (
            <div className="space-y-1">
              <div className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">Recent Changes</div>
              <div className="max-h-24 overflow-y-auto space-y-0.5 scrollbar-thin">
                {changes.slice(0, 8).map((c, i) => (
                  <div key={i} className={`flex items-center justify-between text-[10px] px-2 py-1 rounded ${
                    c.change_type === 'entered_pool' ? 'bg-emerald-500/10 border border-emerald-500/20' :
                    c.change_type === 'left_pool' ? 'bg-red-500/10 border border-red-500/20' :
                    'bg-gray-800/50 border border-gray-700/30'
                  }`}>
                    <div className="flex items-center gap-1.5">
                      {c.change_type === 'entered_pool' && <ArrowUp className="w-3 h-3 text-emerald-400" />}
                      {c.change_type === 'left_pool' && <ArrowDown className="w-3 h-3 text-red-400" />}
                      {c.change_type === 'roi_change' && <TrendingUp className="w-3 h-3 text-yellow-400" />}
                      <span className="text-white font-medium">{c.asset_name}</span>
                      <span className={`px-1 rounded ${TYPE_COLORS[c.asset_type] || ''}`}>{c.asset_type}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-gray-500">{c.old_roi}%</span>
                      <span className="text-gray-600">→</span>
                      <span className={c.new_roi >= 80 ? 'text-emerald-400' : 'text-red-400'}>{c.new_roi}%</span>
                      {c.change_type === 'entered_pool' && <span className="text-emerald-400 font-bold">IN</span>}
                      {c.change_type === 'left_pool' && <span className="text-red-400 font-bold">OUT</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Asset grid */}
          <div className="max-h-64 overflow-y-auto space-y-0.5 scrollbar-thin">
            {filteredAssets.length === 0 && !loading && (
              <div className="text-center py-4 text-gray-500 text-xs">
                {assets.length === 0 ? 'Loading ROI data...' : 'No assets match filter'}
              </div>
            )}
            {filteredAssets.slice(0, 50).map((a) => {
              const change = roiChange(a);
              return (
                <div key={a.asset_name} className="flex items-center justify-between px-2 py-1.5 rounded bg-gray-800/40 hover:bg-gray-800/70 transition-all group">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className={`w-1.5 h-1.5 rounded-full ${a.in_scan_pool ? 'bg-emerald-400 shadow-emerald-400/50 shadow-sm' : 'bg-gray-600'}`} />
                    <span className="text-white text-xs font-medium truncate max-w-[140px]">{a.asset_name}</span>
                    <span className={`text-[9px] px-1 rounded ${TYPE_COLORS[a.asset_type] || 'bg-gray-700 text-gray-400'}`}>
                      {a.asset_type}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {change !== 0 && (
                      <span className={`text-[10px] flex items-center ${change > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {change > 0 ? <TrendingUp className="w-2.5 h-2.5 mr-0.5" /> : <TrendingDown className="w-2.5 h-2.5 mr-0.5" />}
                        {change > 0 ? '+' : ''}{change}%
                      </span>
                    )}
                    <span className={`text-xs font-bold min-w-[40px] text-right ${
                      a.roi_percent >= 90 ? 'text-emerald-400' :
                      a.roi_percent >= 85 ? 'text-cyan-400' :
                      a.roi_percent >= 80 ? 'text-yellow-400' :
                      'text-red-400'
                    }`}>
                      {a.roi_percent}%
                    </span>
                    <div className="w-16 h-1.5 bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          a.roi_percent >= 90 ? 'bg-emerald-500' :
                          a.roi_percent >= 85 ? 'bg-cyan-500' :
                          a.roi_percent >= 80 ? 'bg-yellow-500' :
                          'bg-red-500'
                        }`}
                        style={{ width: `${Math.min(100, (a.roi_percent / 100) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer stats */}
          <div className="flex items-center justify-between text-[10px] text-gray-500 pt-1 border-t border-gray-800">
            <span>Min ROI: 80% | Showing {filteredAssets.length} assets</span>
            <span className="flex items-center gap-1">
              <Eye className="w-3 h-3" />
              Dynamic scan pool — auto-updates every 60s
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ROIMonitorPanel;

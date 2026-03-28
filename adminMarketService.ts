import { supabase } from '@/lib/supabase';

export interface MarketConditionRecord {
  date: string;
  win_rate: number;
  total_signals: number;
  winning_signals: number;
  losing_signals: number;
  status: string;
  override_status: string | null;
  override_message: string | null;
  override_by: string | null;
  override_at: string | null;
  last_updated: string;
  is_overridden?: boolean;
  original_status?: string;
  message?: string;
}

export interface AggregateStats {
  totalTrades: number;
  wins: number;
  losses: number;
  overallWinRate: number;
  uniqueTraders: number;
  totalUsers: number;
  avgStrength: number;
  pairBreakdown: {
    pair: string;
    wins: number;
    losses: number;
    total: number;
    winRate: number;
  }[];
  directionBreakdown: {
    buy: { total: number; wins: number; winRate: number };
    sell: { total: number; wins: number; winRate: number };
  };
  dailyVolume: Record<string, number>;
  period: string;
}

export interface MarketAlert {
  id: string;
  admin_id: string;
  admin_name: string;
  alert_type: string;
  title: string;
  message: string;
  status: string;
  priority: string;
  created_at: string;
  expires_at: string | null;
}

// Override market condition
export async function overrideMarketCondition(params: {
  override_status: 'safe' | 'caution' | 'danger';
  override_message?: string;
  admin_id: string;
  admin_name: string;
}): Promise<{ success: boolean; condition?: MarketConditionRecord; message?: string; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'override', ...params },
    });
    if (error) return { success: false, error: error.message };
    const r = data?.data || data;
    if (r?.success) return { success: true, condition: r.condition, message: r.message };
    return { success: false, error: r?.error || 'Override failed' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Clear override
export async function clearMarketOverride(): Promise<{ success: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'clear-override' },
    });
    if (error) return { success: false, error: error.message };
    const r = data?.data || data;
    return { success: !!r?.success, error: r?.error };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Fetch 30-day history
export async function fetchMarketHistory(days: number = 30): Promise<{ success: boolean; conditions?: MarketConditionRecord[]; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'history', days },
    });
    if (error) return { success: false, error: error.message };
    const r = data?.data || data;
    if (r?.success) return { success: true, conditions: r.conditions || [] };
    return { success: false, error: r?.error || 'Failed to fetch history' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Fetch aggregate stats
export async function fetchAggregateStats(days: number = 30): Promise<{ success: boolean; stats?: AggregateStats; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'aggregate-stats', days },
    });
    if (error) return { success: false, error: error.message };
    const r = data?.data || data;
    if (r?.success) return { success: true, stats: r.stats };
    return { success: false, error: r?.error || 'Failed to fetch stats' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Broadcast alert
export async function broadcastAlert(params: {
  admin_id: string;
  admin_name: string;
  alert_type: string;
  title: string;
  message: string;
  priority: string;
  expires_hours?: number;
}): Promise<{ success: boolean; alert?: MarketAlert; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'broadcast-alert', ...params },
    });
    if (error) return { success: false, error: error.message };
    const r = data?.data || data;
    if (r?.success) return { success: true, alert: r.alert };
    return { success: false, error: r?.error || 'Failed to broadcast alert' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Get active alerts
export async function fetchActiveAlerts(): Promise<{ success: boolean; alerts?: MarketAlert[]; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'get-alerts' },
    });
    if (error) return { success: false, error: error.message };
    const r = data?.data || data;
    if (r?.success) return { success: true, alerts: r.alerts || [] };
    return { success: false, error: r?.error || 'Failed to fetch alerts' };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

// Dismiss alert
export async function dismissAlert(alertId: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'dismiss-alert', alert_id: alertId },
    });
    if (error) return { success: false, error: error.message };
    const r = data?.data || data;
    return { success: !!r?.success, error: r?.error };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

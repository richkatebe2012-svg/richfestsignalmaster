import { supabase } from '@/lib/supabase';

export interface MarketCondition {
  date: string;
  win_rate: number;
  total_signals: number;
  winning_signals: number;
  losing_signals: number;
  status: 'safe' | 'caution' | 'danger';
  last_updated: string;
  message: string;
}

// Fetch current market condition
export async function fetchMarketCondition(): Promise<{ success: boolean; condition?: MarketCondition; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'get' },
    });

    if (error) {
      console.warn('Market condition fetch error:', error);
      return { success: false, error: error.message };
    }

    const responseData = data?.data || data;
    if (responseData?.success && responseData.condition) {
      return { success: true, condition: responseData.condition as MarketCondition };
    }

    return { success: false, error: 'No condition data returned' };
  } catch (err: any) {
    console.warn('Market condition fetch exception:', err);
    return { success: false, error: err.message || 'Failed to fetch market condition' };
  }
}

// Trigger market condition update (recalculate from today's trades)
export async function updateMarketCondition(): Promise<{ success: boolean; condition?: MarketCondition; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'update' },
    });

    if (error) {
      console.warn('Market condition update error:', error);
      return { success: false, error: error.message };
    }

    const responseData = data?.data || data;
    if (responseData?.success && responseData.condition) {
      return { success: true, condition: responseData.condition as MarketCondition };
    }

    return { success: false, error: 'No condition data returned' };
  } catch (err: any) {
    console.warn('Market condition update exception:', err);
    return { success: false, error: err.message || 'Failed to update market condition' };
  }
}

// Fetch market condition history (for admin/analytics)
export async function fetchMarketConditionHistory(days: number = 7): Promise<{ success: boolean; conditions?: MarketCondition[]; error?: string }> {
  try {
    const { data, error } = await supabase.functions.invoke('market-condition-monitor', {
      body: { action: 'history', days },
    });

    if (error) {
      return { success: false, error: error.message };
    }

    const responseData = data?.data || data;
    if (responseData?.success) {
      return { success: true, conditions: responseData.conditions || [] };
    }

    return { success: false, error: 'No history data returned' };
  } catch (err: any) {
    return { success: false, error: err.message || 'Failed to fetch condition history' };
  }
}

// Calculate local market condition from signal history (fallback)
export function calculateLocalMarketCondition(
  wins: number,
  losses: number
): { status: 'safe' | 'caution' | 'danger'; winRate: number; message: string } {
  const total = wins + losses;
  if (total < 3) {
    return {
      status: 'safe',
      winRate: 0,
      message: 'Insufficient data to determine market condition. At least 3 resolved signals are needed.',
    };
  }

  const winRate = Math.round((wins / total) * 100);

  if (winRate <= 55) {
    return {
      status: 'danger',
      winRate,
      message: `WARNING: Market conditions are unfavorable. Win rate has dropped to ${winRate}% (${wins} wins out of ${total} signals). We strongly advise you to STOP TRADING until conditions improve. The market will be marked safe again when the win rate recovers to 60% or above.`,
    };
  }

  if (winRate < 60) {
    return {
      status: 'caution',
      winRate,
      message: `CAUTION: Market win rate is at ${winRate}% (${wins}/${total}). Conditions are borderline. Trade with reduced position sizes and extra caution.`,
    };
  }

  return {
    status: 'safe',
    winRate,
    message: `Market conditions are favorable. Current win rate: ${winRate}% (${wins} wins out of ${total} signals). Safe to trade.`,
  };
}

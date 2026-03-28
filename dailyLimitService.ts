// ============================================================
// DAILY LIMIT RESET SERVICE
// Resets signal and screenshot usage counters every 24 hours
// ============================================================

import { supabase } from '@/lib/supabase';
import { SIGNAL_LIMITS, SCREENSHOT_LIMITS } from '@/data/constants';

export interface DailyLimitStatus {
  signalsUsed: number;
  signalLimit: number;
  screenshotsUsed: number;
  screenshotLimit: number;
  wasReset: boolean;
  resetDate: string;
  nextResetIn: string; // human-readable
}

const STORAGE_KEY = 'richfest_daily_limits';

interface StoredLimits {
  date: string; // YYYY-MM-DD
  signalsUsed: number;
  screenshotsUsed: number;
}

function getTodayDateStr(): string {
  return new Date().toISOString().split('T')[0];
}

function getTimeUntilMidnight(): string {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  const diff = tomorrow.getTime() - now.getTime();
  const hours = Math.floor(diff / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  return `${hours}h ${minutes}m`;
}

// Get stored limits from localStorage
export function getStoredLimits(): StoredLimits {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.date === getTodayDateStr()) {
        return parsed;
      }
    }
  } catch {}
  // Return fresh limits for today
  return {
    date: getTodayDateStr(),
    signalsUsed: 0,
    screenshotsUsed: 0,
  };
}

// Save limits to localStorage
export function saveStoredLimits(limits: StoredLimits): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(limits));
  } catch {}
}

// Check if daily reset is needed and perform it
export async function checkAndResetDailyLimits(
  userId: string,
  subscriptionType: string
): Promise<DailyLimitStatus> {
  const today = getTodayDateStr();
  const stored = getStoredLimits();
  const signalLimit = SIGNAL_LIMITS[subscriptionType] || SIGNAL_LIMITS.free_trial;
  const screenshotLimit = SCREENSHOT_LIMITS[subscriptionType] || SCREENSHOT_LIMITS.free_trial;

  let wasReset = false;

  // Check if we need to reset (new day)
  if (stored.date !== today) {
    // Reset locally
    const newLimits: StoredLimits = {
      date: today,
      signalsUsed: 0,
      screenshotsUsed: 0,
    };
    saveStoredLimits(newLimits);
    wasReset = true;

    // Also reset in database
    try {
      await supabase
        .from('users')
        .update({
          signals_used_today: 0,
          screenshots_used_today: 0,
          daily_reset_date: today,
        })
        .eq('id', userId);
    } catch (err) {
      console.warn('Failed to reset daily limits in DB:', err);
    }

    return {
      signalsUsed: 0,
      signalLimit,
      screenshotsUsed: 0,
      screenshotLimit,
      wasReset: true,
      resetDate: today,
      nextResetIn: getTimeUntilMidnight(),
    };
  }

  return {
    signalsUsed: stored.signalsUsed,
    signalLimit,
    screenshotsUsed: stored.screenshotsUsed,
    screenshotLimit,
    wasReset: false,
    resetDate: today,
    nextResetIn: getTimeUntilMidnight(),
  };
}

// Increment signal usage
export function incrementSignalUsage(): number {
  const stored = getStoredLimits();
  stored.signalsUsed += 1;
  saveStoredLimits(stored);
  return stored.signalsUsed;
}

// Increment screenshot usage
export function incrementScreenshotUsage(): number {
  const stored = getStoredLimits();
  stored.screenshotsUsed += 1;
  saveStoredLimits(stored);
  return stored.screenshotsUsed;
}

// Get current screenshot usage
export function getScreenshotUsage(): number {
  return getStoredLimits().screenshotsUsed;
}

// Check if user can use a screenshot
export function canUseScreenshot(subscriptionType: string): boolean {
  const stored = getStoredLimits();
  const limit = SCREENSHOT_LIMITS[subscriptionType] || SCREENSHOT_LIMITS.free_trial;
  return stored.screenshotsUsed < limit;
}

// Get milliseconds until next reset (midnight)
export function getMsUntilReset(): number {
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(0, 0, 0, 0);
  return tomorrow.getTime() - now.getTime();
}

// Schedule automatic reset at midnight
export function scheduleAutoReset(callback: () => void): ReturnType<typeof setTimeout> {
  const msUntilReset = getMsUntilReset();
  return setTimeout(() => {
    callback();
  }, msUntilReset);
}

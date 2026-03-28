// ============================================================
// DEVICE SECURITY TRACKING SERVICE
// Prevents account sharing by tracking device fingerprints
// ============================================================

import { supabase } from '@/lib/supabase';

export interface DeviceInfo {
  fingerprint: string;
  userAgent: string;
  platform: string;
  language: string;
  screenResolution: string;
  timezone: string;
  cookieEnabled: boolean;
  lastSeen: string;
}

export interface DeviceSecurityStatus {
  isNewDevice: boolean;
  deviceCount: number;
  currentDevice: DeviceInfo;
  warning: string | null;
  blocked: boolean;
}

// Generate a simple but effective device fingerprint
export function generateDeviceFingerprint(): string {
  const components: string[] = [];

  // User agent
  components.push(navigator.userAgent || 'unknown');

  // Platform
  components.push(navigator.platform || 'unknown');

  // Language
  components.push(navigator.language || 'unknown');

  // Screen resolution
  components.push(`${screen.width}x${screen.height}x${screen.colorDepth}`);

  // Timezone offset
  components.push(String(new Date().getTimezoneOffset()));

  // Available plugins count (basic)
  components.push(String(navigator.hardwareConcurrency || 0));

  // Touch support
  components.push(String('ontouchstart' in window));

  // Cookie enabled
  components.push(String(navigator.cookieEnabled));

  // Combine and hash
  const raw = components.join('|');
  return simpleHash(raw);
}

// Simple hash function for fingerprint
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  // Convert to hex and pad
  const hexHash = Math.abs(hash).toString(16).padStart(8, '0');
  return `DEV-${hexHash.toUpperCase()}`;
}

// Get current device info
export function getCurrentDeviceInfo(): DeviceInfo {
  return {
    fingerprint: generateDeviceFingerprint(),
    userAgent: navigator.userAgent.slice(0, 200),
    platform: navigator.platform || 'unknown',
    language: navigator.language || 'unknown',
    screenResolution: `${screen.width}x${screen.height}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown',
    cookieEnabled: navigator.cookieEnabled,
    lastSeen: new Date().toISOString(),
  };
}

// Store device fingerprint on login/register
export async function registerDevice(userId: string): Promise<DeviceSecurityStatus> {
  const device = getCurrentDeviceInfo();

  try {
    // Check existing devices for this user
    const { data: existingDevices, error: fetchError } = await supabase
      .from('user_devices')
      .select('*')
      .eq('user_id', userId);

    if (fetchError) {
      // Table might not exist — return safe default
      console.warn('Device tracking table not available:', fetchError.message);
      return {
        isNewDevice: false,
        deviceCount: 1,
        currentDevice: device,
        warning: null,
        blocked: false,
      };
    }

    const devices = existingDevices || [];
    const existingDevice = devices.find((d: any) => d.fingerprint === device.fingerprint);
    const isNewDevice = !existingDevice;
    const deviceCount = devices.length;

    if (existingDevice) {
      // Update last seen
      await supabase
        .from('user_devices')
        .update({
          last_seen: new Date().toISOString(),
          user_agent: device.userAgent,
        })
        .eq('id', existingDevice.id);
    } else {
      // Register new device
      await supabase
        .from('user_devices')
        .insert({
          user_id: userId,
          fingerprint: device.fingerprint,
          user_agent: device.userAgent,
          platform: device.platform,
          screen_resolution: device.screenResolution,
          timezone: device.timezone,
          last_seen: new Date().toISOString(),
        });
    }

    // Determine warning level
    let warning: string | null = null;
    let blocked = false;

    if (isNewDevice && deviceCount >= 3) {
      warning = 'Multiple devices detected. Account sharing is not allowed. This device has been logged.';
      blocked = false; // Don't block, just warn
    } else if (isNewDevice && deviceCount >= 1) {
      warning = 'New device detected. Your login has been recorded for security.';
    }

    return {
      isNewDevice,
      deviceCount: deviceCount + (isNewDevice ? 1 : 0),
      currentDevice: device,
      warning,
      blocked,
    };
  } catch (err) {
    console.warn('Device registration failed:', err);
    return {
      isNewDevice: false,
      deviceCount: 1,
      currentDevice: device,
      warning: null,
      blocked: false,
    };
  }
}

// Check device on app load (from localStorage)
export function getStoredDeviceFingerprint(): string | null {
  try {
    return localStorage.getItem('richfest_device_fp');
  } catch {
    return null;
  }
}

export function storeDeviceFingerprint(fingerprint: string): void {
  try {
    localStorage.setItem('richfest_device_fp', fingerprint);
  } catch {}
}

// Get session info for security display
export function getSessionInfo(): {
  deviceId: string;
  loginTime: string;
  ipEstimate: string;
} {
  const fp = getStoredDeviceFingerprint() || generateDeviceFingerprint();
  const loginTime = localStorage.getItem('richfest_login_time') || new Date().toISOString();

  return {
    deviceId: fp,
    loginTime,
    ipEstimate: 'web-client',
  };
}

export function recordLoginTime(): void {
  try {
    localStorage.setItem('richfest_login_time', new Date().toISOString());
  } catch {}
}

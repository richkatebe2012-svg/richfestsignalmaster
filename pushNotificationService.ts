// ============================================================
// PUSH NOTIFICATION SERVICE
// Browser push notifications for signal alerts
// ============================================================

import { APP_NAME } from '@/data/constants';

export interface PushNotificationPayload {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  data?: Record<string, unknown>;
}

// Check if push notifications are supported
export function isPushSupported(): boolean {
  return 'Notification' in window;
}

// Get current permission status
export function getPermissionStatus(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

// Request notification permission
export async function requestPushPermission(): Promise<boolean> {
  if (!isPushSupported()) return false;
  
  try {
    const permission = await Notification.requestPermission();
    return permission === 'granted';
  } catch (err) {
    console.warn('Push permission request failed:', err);
    return false;
  }
}

// Send a local push notification
export function sendPushNotification(payload: PushNotificationPayload): void {
  if (!isPushSupported() || Notification.permission !== 'granted') return;

  try {
    const notification = new Notification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/placeholder.svg',
      tag: payload.tag || 'richfest-signal',
      badge: '/placeholder.svg',
      silent: false,
      requireInteraction: false,
    });

    // Auto-close after 8 seconds
    setTimeout(() => notification.close(), 8000);

    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch (err) {
    console.warn('Push notification failed:', err);
  }
}

// Send signal alert notification
export function notifySignalAlert(pair: string, direction: string, strength: number, platform: string): void {
  sendPushNotification({
    title: `${APP_NAME} — ${direction} Signal`,
    body: `${pair} | ${direction} | Strength: ${strength}% | Platform: ${platform}`,
    tag: `signal-${pair}-${Date.now()}`,
  });
}

// Send trade result notification
export function notifyTradeResult(pair: string, result: 'WIN' | 'LOSS'): void {
  sendPushNotification({
    title: `${APP_NAME} — Trade ${result}`,
    body: `${pair} trade result: ${result}`,
    tag: `result-${pair}-${Date.now()}`,
  });
}

// Send payment verification notification
export function notifyPaymentStatus(status: 'approved' | 'rejected', plan: string): void {
  sendPushNotification({
    title: `${APP_NAME} — Payment ${status === 'approved' ? 'Approved' : 'Rejected'}`,
    body: status === 'approved'
      ? `Your ${plan} subscription has been activated!`
      : `Your payment for ${plan} was rejected. Please contact support.`,
    tag: `payment-${Date.now()}`,
  });
}

// Send consecutive loss warning
export function notifyConsecutiveLoss(count: number): void {
  sendPushNotification({
    title: `${APP_NAME} — Risk Alert`,
    body: `${count} consecutive losses detected. Consider stopping trading and taking a break.`,
    tag: `loss-alert-${Date.now()}`,
  });
}

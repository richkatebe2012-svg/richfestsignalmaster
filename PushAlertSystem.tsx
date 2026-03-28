import React, { useState, useEffect, useCallback, useRef } from 'react';
import { usePlatform } from '@/contexts/PlatformContext';

import {
  isPushSupported, getPermissionStatus, requestPushPermission,
  notifySignalAlert, notifyTradeResult, notifyConsecutiveLoss,
} from '@/lib/pushNotificationService';
import {
  Bell, BellOff, BellRing, Shield, Volume2, VolumeX,
  CheckCircle, XCircle, AlertTriangle, Settings, Zap,
  ChevronDown, Trash2, Eye, EyeOff,
} from 'lucide-react';

interface AlertLogEntry {
  id: string;
  type: 'signal' | 'result' | 'warning' | 'system';
  title: string;
  message: string;
  platform: 'PO' | 'QX' | 'SYSTEM';
  timestamp: string;
  read: boolean;
}

interface AlertConfig {
  enabled: boolean;
  signalAlerts: boolean;
  resultAlerts: boolean;
  lossWarning: boolean;
  lossWarningThreshold: number;
  minConfidence: number;
  soundEnabled: boolean;
  vibrationEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: number; // 0-23
  quietHoursEnd: number;   // 0-23
}

const defaultConfig: AlertConfig = {
  enabled: true,
  signalAlerts: true,
  resultAlerts: true,
  lossWarning: true,
  lossWarningThreshold: 3,
  minConfidence: 70,
  soundEnabled: true,
  vibrationEnabled: true,
  quietHoursEnabled: false,
  quietHoursStart: 23,
  quietHoursEnd: 7,
};

const PushAlertSystem: React.FC = () => {
  const {
    quotexState, pocketOptionState,
    engineSoundSettings,
  } = usePlatform();

  const [config, setConfig] = useState<AlertConfig>(() => {
    try {
      const saved = localStorage.getItem('push_alert_config');
      if (saved) return { ...defaultConfig, ...JSON.parse(saved) };
    } catch {}
    return defaultConfig;
  });

  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const prevPoSignalsRef = useRef<string[]>([]);
  const prevQxSignalsRef = useRef<string[]>([]);
  const consecutiveLossRef = useRef(0);
  const logRef = useRef<AlertLogEntry[]>([]);

  // Save config to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('push_alert_config', JSON.stringify(config));
    } catch {}
  }, [config]);

  // Check permission on mount
  useEffect(() => {
    setPermission(getPermissionStatus());
  }, []);

  // Check if in quiet hours
  const isQuietHours = useCallback((): boolean => {
    if (!config.quietHoursEnabled) return false;
    const hour = new Date().getHours();
    if (config.quietHoursStart < config.quietHoursEnd) {
      return hour >= config.quietHoursStart && hour < config.quietHoursEnd;
    }
    return hour >= config.quietHoursStart || hour < config.quietHoursEnd;
  }, [config.quietHoursEnabled, config.quietHoursStart, config.quietHoursEnd]);

  // Add alert to log
  const addAlert = useCallback((entry: Omit<AlertLogEntry, 'id' | 'timestamp' | 'read'>) => {
    const newEntry: AlertLogEntry = {
      ...entry,
      id: `alert-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      read: false,
    };
    logRef.current = [newEntry, ...logRef.current].slice(0, 50);
    setAlertLog([...logRef.current]);
    setUnreadCount(prev => prev + 1);
  }, []);

  // Request permission
  const handleRequestPermission = useCallback(async () => {
    const granted = await requestPushPermission();
    setPermission(granted ? 'granted' : 'denied');
    addAlert({
      type: 'system',
      title: granted ? 'Notifications Enabled' : 'Notifications Blocked',
      message: granted
        ? 'You will now receive push alerts for signals and trade results.'
        : 'Push notifications were blocked. Enable them in your browser settings.',
      platform: 'SYSTEM',
    });
  }, [addAlert]);

  // Watch for new PO signals
  useEffect(() => {
    if (!config.enabled || !config.signalAlerts) return;
    if (isQuietHours()) return;

    const currentIds = pocketOptionState.signals.map(s => s.id);
    const newSignals = pocketOptionState.signals.filter(
      s => !prevPoSignalsRef.current.includes(s.id) && s.confidence >= config.minConfidence
    );

    if (newSignals.length > 0) {
      newSignals.forEach(sig => {
        // Push notification
        if (permission === 'granted') {
          notifySignalAlert(sig.pair, sig.direction, sig.confidence, 'Pocket Option');
        }
        // Vibrate
        if (config.vibrationEnabled && navigator.vibrate) {
          navigator.vibrate(sig.direction === 'BUY' ? [200, 100, 200] : [300, 100, 300]);
        }
        // Log
        addAlert({
          type: 'signal',
          title: `PO ${sig.direction} Signal`,
          message: `${sig.pair} — ${sig.confidence}% confidence — ${sig.expiry} expiry — ROI ${sig.roi}%`,
          platform: 'PO',
        });
      });
    }

    prevPoSignalsRef.current = currentIds;
  }, [pocketOptionState.signals, config, permission, isQuietHours, addAlert]);

  // Watch for new QX signals
  useEffect(() => {
    if (!config.enabled || !config.signalAlerts) return;
    if (isQuietHours()) return;

    const currentIds = quotexState.signals.map(s => s.id);
    const newSignals = quotexState.signals.filter(
      s => !prevQxSignalsRef.current.includes(s.id) && s.confidence >= config.minConfidence
    );

    if (newSignals.length > 0) {
      newSignals.forEach(sig => {
        if (permission === 'granted') {
          notifySignalAlert(sig.pair, sig.direction, sig.confidence, 'Quotex');
        }
        if (config.vibrationEnabled && navigator.vibrate) {
          navigator.vibrate(sig.direction === 'BUY' ? [200, 100, 200] : [300, 100, 300]);
        }
        addAlert({
          type: 'signal',
          title: `QX ${sig.direction} Signal`,
          message: `${sig.pair} — ${sig.confidence}% confidence — 3M FIXED — ROI ${sig.roi}%`,
          platform: 'QX',
        });
      });
    }

    prevQxSignalsRef.current = currentIds;
  }, [quotexState.signals, config, permission, isQuietHours, addAlert]);

  // Watch for trade results (WIN/LOSS updates)
  useEffect(() => {
    if (!config.enabled || !config.resultAlerts) return;

    const allSignals = [...pocketOptionState.signalHistory, ...quotexState.signalHistory];
    const recentResults = allSignals.filter(s => {
      if (s.result === 'PENDING') return false;
      const age = Date.now() - new Date(s.timestamp).getTime();
      return age < 5000; // Only very recent results
    });

    recentResults.forEach(sig => {
      if (permission === 'granted') {
        notifyTradeResult(sig.pair, sig.result as 'WIN' | 'LOSS');
      }

      // Track consecutive losses
      if (sig.result === 'LOSS') {
        consecutiveLossRef.current++;
        if (config.lossWarning && consecutiveLossRef.current >= config.lossWarningThreshold) {
          if (permission === 'granted') {
            notifyConsecutiveLoss(consecutiveLossRef.current);
          }
          addAlert({
            type: 'warning',
            title: `${consecutiveLossRef.current} Consecutive Losses`,
            message: 'Consider stopping and taking a break. Review your strategy before continuing.',
            platform: 'SYSTEM',
          });
        }
      } else {
        consecutiveLossRef.current = 0;
      }
    });
  }, [pocketOptionState.signalHistory.length, quotexState.signalHistory.length, config, permission, addAlert]);

  // Mark all as read
  const markAllRead = useCallback(() => {
    logRef.current = logRef.current.map(e => ({ ...e, read: true }));
    setAlertLog([...logRef.current]);
    setUnreadCount(0);
  }, []);

  // Clear log
  const clearLog = useCallback(() => {
    logRef.current = [];
    setAlertLog([]);
    setUnreadCount(0);
  }, []);

  // Update config
  const updateConfig = useCallback((updates: Partial<AlertConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }));
  }, []);

  const alertTypeIcons: Record<string, React.ReactNode> = {
    signal: <Zap className="w-3.5 h-3.5 text-blue-400" />,
    result: <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />,
    warning: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />,
    system: <Shield className="w-3.5 h-3.5 text-purple-400" />,
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between p-4 hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center relative ${config.enabled ? 'bg-blue-500/15' : 'bg-gray-500/15'}`}>
            {config.enabled ? (
              <BellRing className="w-4 h-4 text-blue-400" />
            ) : (
              <BellOff className="w-4 h-4 text-gray-500" />
            )}
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[8px] font-bold text-white flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </div>
          <div className="text-left">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              Push Alerts
              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${config.enabled ? 'bg-blue-500/15 text-blue-400' : 'bg-gray-500/15 text-gray-500'}`}>
                {config.enabled ? 'ACTIVE' : 'OFF'}
              </span>
              {permission === 'granted' && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                  PERMITTED
                </span>
              )}
            </h3>
            <p className="text-[10px] text-gray-500">
              {alertLog.length} alerts · {unreadCount} unread
              {isQuietHours() && ' · Quiet hours active'}
            </p>
          </div>
        </div>
        <svg className={`w-4 h-4 text-gray-500 transition-transform ${expanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {expanded && (
        <div className="px-4 pb-4 space-y-3 border-t border-white/5">
          {/* Permission Banner */}
          {permission !== 'granted' && (
            <div className={`mt-3 p-3 rounded-xl border ${permission === 'denied' ? 'border-red-500/20 bg-red-500/5' : 'border-blue-500/20 bg-blue-500/5'}`}>
              <div className="flex items-center gap-2 mb-2">
                {permission === 'denied' ? (
                  <XCircle className="w-4 h-4 text-red-400" />
                ) : (
                  <Bell className="w-4 h-4 text-blue-400" />
                )}
                <span className="text-xs font-semibold text-white">
                  {permission === 'denied' ? 'Notifications Blocked' : 'Enable Push Notifications'}
                </span>
              </div>
              <p className="text-[10px] text-gray-400 mb-2">
                {permission === 'denied'
                  ? 'Notifications are blocked by your browser. Please enable them in your browser settings to receive signal alerts.'
                  : 'Allow push notifications to receive instant alerts when new signals are detected or trades complete.'}
              </p>
              {permission !== 'denied' && (
                <button
                  onClick={handleRequestPermission}
                  className="px-3 py-1.5 rounded-lg bg-blue-500/20 text-blue-400 text-[10px] font-bold hover:bg-blue-500/30 transition-colors border border-blue-500/25"
                >
                  Enable Notifications
                </button>
              )}
            </div>
          )}

          {/* Quick Toggles */}
          <div className="grid grid-cols-2 gap-2 mt-3">
            <button
              onClick={() => updateConfig({ enabled: !config.enabled })}
              className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all ${config.enabled ? 'border-blue-500/25 bg-blue-500/10' : 'border-white/5 bg-white/[0.02]'}`}
            >
              {config.enabled ? <BellRing className="w-4 h-4 text-blue-400" /> : <BellOff className="w-4 h-4 text-gray-500" />}
              <div className="text-left">
                <p className="text-[10px] font-bold text-white">Master Switch</p>
                <p className="text-[8px] text-gray-500">{config.enabled ? 'Alerts ON' : 'Alerts OFF'}</p>
              </div>
            </button>
            <button
              onClick={() => updateConfig({ soundEnabled: !config.soundEnabled })}
              className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all ${config.soundEnabled ? 'border-purple-500/25 bg-purple-500/10' : 'border-white/5 bg-white/[0.02]'}`}
            >
              {config.soundEnabled ? <Volume2 className="w-4 h-4 text-purple-400" /> : <VolumeX className="w-4 h-4 text-gray-500" />}
              <div className="text-left">
                <p className="text-[10px] font-bold text-white">Sound</p>
                <p className="text-[8px] text-gray-500">{config.soundEnabled ? 'Sound ON' : 'Sound OFF'}</p>
              </div>
            </button>
          </div>

          {/* Alert Type Toggles */}
          <div className="space-y-1.5">
            {[
              { key: 'signalAlerts' as const, label: 'New Signal Alerts', desc: 'Notify when signals are detected', icon: <Zap className="w-3.5 h-3.5 text-blue-400" /> },
              { key: 'resultAlerts' as const, label: 'Trade Result Alerts', desc: 'Notify when trades complete', icon: <CheckCircle className="w-3.5 h-3.5 text-emerald-400" /> },
              { key: 'lossWarning' as const, label: 'Loss Streak Warning', desc: `Alert after ${config.lossWarningThreshold} consecutive losses`, icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> },
            ].map(item => (
              <div
                key={item.key}
                className="flex items-center justify-between p-2 rounded-lg hover:bg-white/[0.02] transition-colors"
              >
                <div className="flex items-center gap-2">
                  {item.icon}
                  <div>
                    <p className="text-[10px] font-semibold text-white">{item.label}</p>
                    <p className="text-[8px] text-gray-500">{item.desc}</p>
                  </div>
                </div>
                <button
                  onClick={() => updateConfig({ [item.key]: !config[item.key] })}
                  className={`w-8 h-4.5 rounded-full transition-all relative ${config[item.key] ? 'bg-blue-500' : 'bg-gray-700'}`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-all ${config[item.key] ? 'left-4' : 'left-0.5'}`} />
                </button>
              </div>
            ))}
          </div>

          {/* Settings */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="w-full flex items-center justify-between p-2 rounded-lg hover:bg-white/[0.03] transition-colors"
          >
            <div className="flex items-center gap-2">
              <Settings className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Advanced Settings</span>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-gray-500 transition-transform ${showSettings ? 'rotate-180' : ''}`} />
          </button>

          {showSettings && (
            <div className="space-y-2 p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-400">Min Confidence Filter</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={50}
                    max={95}
                    step={5}
                    value={config.minConfidence}
                    onChange={e => updateConfig({ minConfidence: parseInt(e.target.value) })}
                    className="w-20 h-1 accent-blue-500"
                  />
                  <span className="text-[10px] font-mono text-white w-8 text-right">{config.minConfidence}%</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-400">Loss Warning Threshold</span>
                <div className="flex items-center gap-1">
                  {[2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      onClick={() => updateConfig({ lossWarningThreshold: n })}
                      className={`w-6 h-6 rounded text-[9px] font-bold transition-all ${config.lossWarningThreshold === n ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'text-gray-500 hover:text-white hover:bg-white/5'}`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-gray-400">Quiet Hours</span>
                  {config.quietHoursEnabled && (
                    <span className="text-[8px] text-gray-600 ml-1">
                      {config.quietHoursStart}:00 - {config.quietHoursEnd}:00
                    </span>
                  )}
                </div>
                <button
                  onClick={() => updateConfig({ quietHoursEnabled: !config.quietHoursEnabled })}
                  className={`w-8 h-4.5 rounded-full transition-all relative ${config.quietHoursEnabled ? 'bg-blue-500' : 'bg-gray-700'}`}
                >
                  <div className={`w-3.5 h-3.5 rounded-full bg-white absolute top-0.5 transition-all ${config.quietHoursEnabled ? 'left-4' : 'left-0.5'}`} />
                </button>
              </div>
              {config.quietHoursEnabled && (
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <label className="text-[8px] text-gray-500">Start</label>
                    <select
                      value={config.quietHoursStart}
                      onChange={e => updateConfig({ quietHoursStart: parseInt(e.target.value) })}
                      className="w-full bg-black/30 border border-white/10 rounded px-1 py-0.5 text-[9px] text-white"
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="text-[8px] text-gray-500">End</label>
                    <select
                      value={config.quietHoursEnd}
                      onChange={e => updateConfig({ quietHoursEnd: parseInt(e.target.value) })}
                      className="w-full bg-black/30 border border-white/10 rounded px-1 py-0.5 text-[9px] text-white"
                    >
                      {Array.from({ length: 24 }, (_, i) => (
                        <option key={i} value={i}>{String(i).padStart(2, '0')}:00</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Alert Log */}
          <div className="flex items-center justify-between">
            <button
              onClick={() => setShowLog(!showLog)}
              className="flex items-center gap-2"
            >
              <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Alert History</span>
              <span className="text-[8px] text-gray-600">({alertLog.length})</span>
              <ChevronDown className={`w-3 h-3 text-gray-500 transition-transform ${showLog ? 'rotate-180' : ''}`} />
            </button>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="flex items-center gap-1 px-2 py-0.5 rounded text-[8px] text-gray-500 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <Eye className="w-3 h-3" /> Read All
                </button>
              )}
              <button
                onClick={clearLog}
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[8px] text-gray-500 hover:text-red-400 hover:bg-red-500/5 transition-colors"
              >
                <Trash2 className="w-3 h-3" /> Clear
              </button>
            </div>
          </div>

          {showLog && (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {alertLog.length === 0 ? (
                <div className="text-center py-4">
                  <Bell className="w-6 h-6 text-gray-700 mx-auto mb-1" />
                  <p className="text-[10px] text-gray-600">No alerts yet</p>
                </div>
              ) : (
                alertLog.map(entry => (
                  <div
                    key={entry.id}
                    className={`flex items-start gap-2 p-2 rounded-lg transition-colors ${entry.read ? 'bg-transparent' : 'bg-white/[0.02]'}`}
                  >
                    <div className="mt-0.5">{alertTypeIcons[entry.type]}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-semibold text-white">{entry.title}</span>
                        <span className={`text-[7px] font-bold px-1 py-0.5 rounded ${
                          entry.platform === 'PO' ? 'bg-amber-500/15 text-amber-400' :
                          entry.platform === 'QX' ? 'bg-cyan-500/15 text-cyan-400' :
                          'bg-purple-500/15 text-purple-400'
                        }`}>
                          {entry.platform}
                        </span>
                        {!entry.read && <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                      </div>
                      <p className="text-[9px] text-gray-500 truncate">{entry.message}</p>
                      <p className="text-[8px] text-gray-600">{new Date(entry.timestamp).toLocaleTimeString()}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PushAlertSystem;

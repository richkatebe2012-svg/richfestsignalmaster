// ============================================================
// CSV EXPORT SERVICE — Per-Platform Trade Logs
// Supports Pocket Option and Quotex independent exports
// ============================================================

import { APP_NAME } from '@/data/constants';

export interface CSVTradeRow {
  date: string;
  time: string;
  pair: string;
  direction: string;
  strength: number;
  result: string;
  platform: string;
  roi?: number;
  confidence?: string;
  market_condition?: string;
  entry_time?: string;
  crossover_quality?: string;
  win_probability?: number;
  trade_amount?: number;
  behavior_type?: string;
}

function escapeCSV(value: string | number | undefined): string {
  if (value === undefined || value === null) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function generateCSV(rows: CSVTradeRow[], platform: string): string {
  const headers = [
    'Date', 'Time', 'Pair', 'Direction', 'Strength', 'Result',
    'Platform', 'ROI', 'Confidence', 'Market Condition', 'Entry Time',
    'Crossover Quality', 'Win Probability', 'Trade Amount', 'Behavior Type'
  ];

  const csvRows = rows.map(row => [
    escapeCSV(row.date),
    escapeCSV(row.time),
    escapeCSV(row.pair),
    escapeCSV(row.direction),
    escapeCSV(row.strength),
    escapeCSV(row.result),
    escapeCSV(row.platform),
    escapeCSV(row.roi),
    escapeCSV(row.confidence),
    escapeCSV(row.market_condition),
    escapeCSV(row.entry_time),
    escapeCSV(row.crossover_quality),
    escapeCSV(row.win_probability),
    escapeCSV(row.trade_amount),
    escapeCSV(row.behavior_type),
  ].join(','));

  const header = headers.join(',');
  const metaLine = `# ${APP_NAME} — ${platform} Trade Log — Generated ${new Date().toISOString()}`;
  
  return [metaLine, header, ...csvRows].join('\n');
}

export function downloadCSV(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportPlatformCSV(
  trades: any[],
  platform: 'pocket_option' | 'quotex',
  userName?: string
): void {
  const platformLabel = platform === 'pocket_option' ? 'Pocket_Option' : 'Quotex';
  
  const rows: CSVTradeRow[] = trades.map(t => ({
    date: new Date(t.created_at || t.timestamp || Date.now()).toLocaleDateString(),
    time: new Date(t.created_at || t.timestamp || Date.now()).toLocaleTimeString(),
    pair: t.pair || '',
    direction: t.direction || '',
    strength: t.strength || t.confidence || 0,
    result: t.result || 'PENDING',
    platform: platformLabel,
    roi: t.roi || t.pairROI || undefined,
    confidence: t.confidence_mode || t.behaviorType || '',
    market_condition: t.market_condition || '',
    entry_time: t.entry_time ? new Date(t.entry_time).toLocaleTimeString() : '',
    crossover_quality: t.crossover_quality || t.crossoverQuality || '',
    win_probability: t.win_probability || t.winProbability || undefined,
    trade_amount: t.trade_amount || undefined,
    behavior_type: t.behaviorType || t.behavior_type || '',
  }));

  const csv = generateCSV(rows, platformLabel);
  const dateStr = new Date().toISOString().split('T')[0];
  const filename = `${APP_NAME.replace(/\s+/g, '_')}_${platformLabel}_trades_${dateStr}.csv`;
  downloadCSV(csv, filename);
}

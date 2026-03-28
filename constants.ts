// ============================================================
// RICHFEST POCKET OPTION SIGNAL MASTER
// "Aka chola Kali kuno"
// Platform: Pocket Option (Primary) | Quotex (Independent)
// Both engines: ROI >= 80% ONLY
// Pocket Option: TMA(7), EMA(9), 1m/3m switchable
// Quotex: EMA(9) crossing TMA(7), Body>TMA(5), 3M fixed, Momentum+FalseDetect
// Quotex Timeframe: 3M (3 Minutes)



export type AssetType = 'forex' | 'otc';

export interface UniversalAsset {
  name: string;
  symbol: string;
  type: AssetType;
  roi: number;
  basePrice: number;
  volatility: number;
  decimals: number;
  category: string;
  available24h: boolean;
}

// ─── STANDARD FOREX PAIRS (Live Market Hours) ────────────────
const FOREX_ASSETS: UniversalAsset[] = [
  // Major Pairs
  { name: 'EUR/USD', symbol: 'EUR/USD', type: 'forex', roi: 85, basePrice: 1.0842, volatility: 0.0008, decimals: 5, category: 'Major Forex', available24h: false },
  { name: 'GBP/USD', symbol: 'GBP/USD', type: 'forex', roi: 85, basePrice: 1.2715, volatility: 0.0010, decimals: 5, category: 'Major Forex', available24h: false },
  { name: 'USD/JPY', symbol: 'USD/JPY', type: 'forex', roi: 85, basePrice: 154.32, volatility: 0.15, decimals: 3, category: 'Major Forex', available24h: false },
  { name: 'AUD/USD', symbol: 'AUD/USD', type: 'forex', roi: 82, basePrice: 0.6543, volatility: 0.0007, decimals: 5, category: 'Major Forex', available24h: false },
  { name: 'NZD/USD', symbol: 'NZD/USD', type: 'forex', roi: 82, basePrice: 0.6012, volatility: 0.0007, decimals: 5, category: 'Major Forex', available24h: false },
  { name: 'USD/CAD', symbol: 'USD/CAD', type: 'forex', roi: 82, basePrice: 1.3645, volatility: 0.0008, decimals: 5, category: 'Major Forex', available24h: false },
  { name: 'USD/CHF', symbol: 'USD/CHF', type: 'forex', roi: 82, basePrice: 0.8812, volatility: 0.0008, decimals: 5, category: 'Major Forex', available24h: false },
  // Cross Pairs
  { name: 'EUR/GBP', symbol: 'EUR/GBP', type: 'forex', roi: 80, basePrice: 0.8527, volatility: 0.0006, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'EUR/JPY', symbol: 'EUR/JPY', type: 'forex', roi: 80, basePrice: 167.28, volatility: 0.18, decimals: 3, category: 'Cross Forex', available24h: false },
  { name: 'GBP/JPY', symbol: 'GBP/JPY', type: 'forex', roi: 80, basePrice: 196.15, volatility: 0.20, decimals: 3, category: 'Cross Forex', available24h: false },
  { name: 'AUD/JPY', symbol: 'AUD/JPY', type: 'forex', roi: 80, basePrice: 100.95, volatility: 0.12, decimals: 3, category: 'Cross Forex', available24h: false },
  { name: 'EUR/AUD', symbol: 'EUR/AUD', type: 'forex', roi: 80, basePrice: 1.6572, volatility: 0.0010, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'GBP/CAD', symbol: 'GBP/CAD', type: 'forex', roi: 80, basePrice: 1.7345, volatility: 0.0012, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'EUR/CAD', symbol: 'EUR/CAD', type: 'forex', roi: 80, basePrice: 1.4792, volatility: 0.0009, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'CAD/JPY', symbol: 'CAD/JPY', type: 'forex', roi: 80, basePrice: 113.08, volatility: 0.12, decimals: 3, category: 'Cross Forex', available24h: false },
  { name: 'CHF/JPY', symbol: 'CHF/JPY', type: 'forex', roi: 80, basePrice: 175.12, volatility: 0.15, decimals: 3, category: 'Cross Forex', available24h: false },
  { name: 'NZD/JPY', symbol: 'NZD/JPY', type: 'forex', roi: 80, basePrice: 92.78, volatility: 0.10, decimals: 3, category: 'Cross Forex', available24h: false },
  { name: 'EUR/NZD', symbol: 'EUR/NZD', type: 'forex', roi: 80, basePrice: 1.8032, volatility: 0.0012, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'GBP/AUD', symbol: 'GBP/AUD', type: 'forex', roi: 80, basePrice: 1.9438, volatility: 0.0012, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'GBP/CHF', symbol: 'GBP/CHF', type: 'forex', roi: 80, basePrice: 1.1203, volatility: 0.0010, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'GBP/NZD', symbol: 'GBP/NZD', type: 'forex', roi: 80, basePrice: 2.1152, volatility: 0.0014, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'AUD/CAD', symbol: 'AUD/CAD', type: 'forex', roi: 80, basePrice: 0.8932, volatility: 0.0007, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'AUD/CHF', symbol: 'AUD/CHF', type: 'forex', roi: 80, basePrice: 0.5765, volatility: 0.0006, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'AUD/NZD', symbol: 'AUD/NZD', type: 'forex', roi: 80, basePrice: 1.0882, volatility: 0.0006, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'NZD/CAD', symbol: 'NZD/CAD', type: 'forex', roi: 80, basePrice: 0.8205, volatility: 0.0006, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'NZD/CHF', symbol: 'NZD/CHF', type: 'forex', roi: 80, basePrice: 0.5302, volatility: 0.0005, decimals: 5, category: 'Cross Forex', available24h: false },
  { name: 'CAD/CHF', symbol: 'CAD/CHF', type: 'forex', roi: 80, basePrice: 0.6458, volatility: 0.0005, decimals: 5, category: 'Cross Forex', available24h: false },
  // Exotic Pairs
  { name: 'USD/SGD', symbol: 'USD/SGD', type: 'forex', roi: 82, basePrice: 1.3412, volatility: 0.0006, decimals: 5, category: 'Exotic Forex', available24h: false },
  { name: 'USD/HKD', symbol: 'USD/HKD', type: 'forex', roi: 80, basePrice: 7.8125, volatility: 0.003, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/NOK', symbol: 'USD/NOK', type: 'forex', roi: 82, basePrice: 10.8542, volatility: 0.015, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/SEK', symbol: 'USD/SEK', type: 'forex', roi: 82, basePrice: 10.6234, volatility: 0.015, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/MXN', symbol: 'USD/MXN', type: 'forex', roi: 84, basePrice: 17.1250, volatility: 0.03, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/ZAR', symbol: 'USD/ZAR', type: 'forex', roi: 84, basePrice: 18.2340, volatility: 0.04, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/TRY', symbol: 'USD/TRY', type: 'forex', roi: 85, basePrice: 32.1500, volatility: 0.05, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'EUR/TRY', symbol: 'EUR/TRY', type: 'forex', roi: 85, basePrice: 34.8700, volatility: 0.06, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/PLN', symbol: 'USD/PLN', type: 'forex', roi: 82, basePrice: 4.0125, volatility: 0.005, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'EUR/PLN', symbol: 'EUR/PLN', type: 'forex', roi: 82, basePrice: 4.3520, volatility: 0.005, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/INR', symbol: 'USD/INR', type: 'forex', roi: 83, basePrice: 83.4500, volatility: 0.05, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/CNH', symbol: 'USD/CNH', type: 'forex', roi: 82, basePrice: 7.2450, volatility: 0.005, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/THB', symbol: 'USD/THB', type: 'forex', roi: 82, basePrice: 35.4200, volatility: 0.04, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/CZK', symbol: 'USD/CZK', type: 'forex', roi: 80, basePrice: 23.1500, volatility: 0.025, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/HUF', symbol: 'USD/HUF', type: 'forex', roi: 82, basePrice: 365.50, volatility: 0.50, decimals: 2, category: 'Exotic Forex', available24h: false },
  { name: 'USD/DKK', symbol: 'USD/DKK', type: 'forex', roi: 80, basePrice: 6.8920, volatility: 0.006, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'EUR/HUF', symbol: 'EUR/HUF', type: 'forex', roi: 82, basePrice: 396.20, volatility: 0.55, decimals: 2, category: 'Exotic Forex', available24h: false },
  { name: 'EUR/CZK', symbol: 'EUR/CZK', type: 'forex', roi: 80, basePrice: 25.1200, volatility: 0.025, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'EUR/SEK', symbol: 'EUR/SEK', type: 'forex', roi: 80, basePrice: 11.5200, volatility: 0.012, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'EUR/NOK', symbol: 'EUR/NOK', type: 'forex', roi: 80, basePrice: 11.7600, volatility: 0.014, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'GBP/SGD', symbol: 'GBP/SGD', type: 'forex', roi: 80, basePrice: 1.7050, volatility: 0.0010, decimals: 5, category: 'Exotic Forex', available24h: false },
  { name: 'USD/ILS', symbol: 'USD/ILS', type: 'forex', roi: 82, basePrice: 3.6750, volatility: 0.005, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/CLP', symbol: 'USD/CLP', type: 'forex', roi: 84, basePrice: 925.50, volatility: 2.5, decimals: 2, category: 'Exotic Forex', available24h: false },
  { name: 'USD/COP', symbol: 'USD/COP', type: 'forex', roi: 84, basePrice: 4125.00, volatility: 8.0, decimals: 2, category: 'Exotic Forex', available24h: false },
  { name: 'USD/PHP', symbol: 'USD/PHP', type: 'forex', roi: 82, basePrice: 56.2500, volatility: 0.06, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/TWD', symbol: 'USD/TWD', type: 'forex', roi: 80, basePrice: 31.8500, volatility: 0.04, decimals: 4, category: 'Exotic Forex', available24h: false },
  { name: 'USD/KRW', symbol: 'USD/KRW', type: 'forex', roi: 82, basePrice: 1345.00, volatility: 2.0, decimals: 2, category: 'Exotic Forex', available24h: false },
];


// ─── OTC CURRENCY PAIRS (24/7 — Pocket Option) ───────────────
const OTC_ASSETS: UniversalAsset[] = [
  // Major OTC
  { name: 'EUR/USD OTC', symbol: 'EUR/USD', type: 'otc', roi: 92, basePrice: 1.0842, volatility: 0.0008, decimals: 5, category: 'Major OTC', available24h: true },
  { name: 'GBP/USD OTC', symbol: 'GBP/USD', type: 'otc', roi: 92, basePrice: 1.2715, volatility: 0.0010, decimals: 5, category: 'Major OTC', available24h: true },
  { name: 'USD/JPY OTC', symbol: 'USD/JPY', type: 'otc', roi: 90, basePrice: 154.32, volatility: 0.15, decimals: 3, category: 'Major OTC', available24h: true },
  { name: 'AUD/USD OTC', symbol: 'AUD/USD', type: 'otc', roi: 90, basePrice: 0.6543, volatility: 0.0007, decimals: 5, category: 'Major OTC', available24h: true },
  { name: 'NZD/USD OTC', symbol: 'NZD/USD', type: 'otc', roi: 92, basePrice: 0.6012, volatility: 0.0007, decimals: 5, category: 'Major OTC', available24h: true },
  { name: 'USD/CAD OTC', symbol: 'USD/CAD', type: 'otc', roi: 92, basePrice: 1.3645, volatility: 0.0008, decimals: 5, category: 'Major OTC', available24h: true },
  { name: 'USD/CHF OTC', symbol: 'USD/CHF', type: 'otc', roi: 90, basePrice: 0.8812, volatility: 0.0008, decimals: 5, category: 'Major OTC', available24h: true },
  // Cross OTC
  { name: 'EUR/GBP OTC', symbol: 'EUR/GBP', type: 'otc', roi: 92, basePrice: 0.8527, volatility: 0.0006, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'EUR/JPY OTC', symbol: 'EUR/JPY', type: 'otc', roi: 90, basePrice: 167.28, volatility: 0.18, decimals: 3, category: 'Cross OTC', available24h: true },
  { name: 'GBP/JPY OTC', symbol: 'GBP/JPY', type: 'otc', roi: 92, basePrice: 196.15, volatility: 0.20, decimals: 3, category: 'Cross OTC', available24h: true },
  { name: 'AUD/JPY OTC', symbol: 'AUD/JPY', type: 'otc', roi: 90, basePrice: 100.95, volatility: 0.12, decimals: 3, category: 'Cross OTC', available24h: true },
  { name: 'CAD/JPY OTC', symbol: 'CAD/JPY', type: 'otc', roi: 90, basePrice: 113.08, volatility: 0.12, decimals: 3, category: 'Cross OTC', available24h: true },
  { name: 'CHF/JPY OTC', symbol: 'CHF/JPY', type: 'otc', roi: 92, basePrice: 175.12, volatility: 0.15, decimals: 3, category: 'Cross OTC', available24h: true },
  { name: 'EUR/AUD OTC', symbol: 'EUR/AUD', type: 'otc', roi: 90, basePrice: 1.6572, volatility: 0.0010, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'EUR/CAD OTC', symbol: 'EUR/CAD', type: 'otc', roi: 90, basePrice: 1.4792, volatility: 0.0009, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'EUR/NZD OTC', symbol: 'EUR/NZD', type: 'otc', roi: 92, basePrice: 1.8032, volatility: 0.0012, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'GBP/AUD OTC', symbol: 'GBP/AUD', type: 'otc', roi: 90, basePrice: 1.9438, volatility: 0.0012, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'GBP/CAD OTC', symbol: 'GBP/CAD', type: 'otc', roi: 90, basePrice: 1.7345, volatility: 0.0012, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'GBP/CHF OTC', symbol: 'GBP/CHF', type: 'otc', roi: 90, basePrice: 1.1203, volatility: 0.0010, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'GBP/NZD OTC', symbol: 'GBP/NZD', type: 'otc', roi: 90, basePrice: 2.1152, volatility: 0.0014, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'AUD/CAD OTC', symbol: 'AUD/CAD', type: 'otc', roi: 92, basePrice: 0.8932, volatility: 0.0007, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'AUD/CHF OTC', symbol: 'AUD/CHF', type: 'otc', roi: 92, basePrice: 0.5765, volatility: 0.0006, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'AUD/NZD OTC', symbol: 'AUD/NZD', type: 'otc', roi: 90, basePrice: 1.0882, volatility: 0.0006, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'NZD/JPY OTC', symbol: 'NZD/JPY', type: 'otc', roi: 92, basePrice: 92.78, volatility: 0.10, decimals: 3, category: 'Cross OTC', available24h: true },
  { name: 'NZD/CHF OTC', symbol: 'NZD/CHF', type: 'otc', roi: 90, basePrice: 0.5302, volatility: 0.0005, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'NZD/CAD OTC', symbol: 'NZD/CAD', type: 'otc', roi: 90, basePrice: 0.8205, volatility: 0.0006, decimals: 5, category: 'Cross OTC', available24h: true },
  { name: 'CAD/CHF OTC', symbol: 'CAD/CHF', type: 'otc', roi: 90, basePrice: 0.6458, volatility: 0.0005, decimals: 5, category: 'Cross OTC', available24h: true },
  // Exotic OTC
  { name: 'USD/SGD OTC', symbol: 'USD/SGD', type: 'otc', roi: 90, basePrice: 1.3412, volatility: 0.0006, decimals: 5, category: 'Exotic OTC', available24h: true },
  { name: 'USD/NOK OTC', symbol: 'USD/NOK', type: 'otc', roi: 90, basePrice: 10.8542, volatility: 0.015, decimals: 4, category: 'Exotic OTC', available24h: true },
  { name: 'USD/SEK OTC', symbol: 'USD/SEK', type: 'otc', roi: 90, basePrice: 10.6234, volatility: 0.015, decimals: 4, category: 'Exotic OTC', available24h: true },
  { name: 'USD/MXN OTC', symbol: 'USD/MXN', type: 'otc', roi: 92, basePrice: 17.1250, volatility: 0.03, decimals: 4, category: 'Exotic OTC', available24h: true },
  { name: 'USD/ZAR OTC', symbol: 'USD/ZAR', type: 'otc', roi: 92, basePrice: 18.2340, volatility: 0.04, decimals: 4, category: 'Exotic OTC', available24h: true },
  { name: 'AED/CNY OTC', symbol: 'AED/CNY', type: 'otc', roi: 90, basePrice: 1.9820, volatility: 0.0015, decimals: 4, category: 'Exotic OTC', available24h: true },
  { name: 'CHF/NOK OTC', symbol: 'CHF/NOK', type: 'otc', roi: 90, basePrice: 12.3150, volatility: 0.018, decimals: 4, category: 'Exotic OTC', available24h: true },
  { name: 'USD/BRL OTC', symbol: 'USD/BRL', type: 'otc', roi: 92, basePrice: 5.7540, volatility: 0.012, decimals: 4, category: 'Exotic OTC', available24h: true },
];


// ============================================================
// CURRENCY PAIRS ONLY — NO Crypto, Commodities, Stocks, Indices
// ============================================================
export const UNIVERSAL_ASSETS: UniversalAsset[] = [
  ...FOREX_ASSETS,
  ...OTC_ASSETS,
];

// ─── POCKET OPTION ROI THRESHOLDS ────────────────────────────
// ALL currency pairs (OTC + Forex) with ROI >= 80% are eligible
export const PO_MIN_ROI = 80;
export const PO_OTC_MIN_ROI = 80;
export const PO_NON_OTC_MIN_ROI = 80;

// Legacy threshold kept for backward compat (used by some UI displays)
export const MIN_ROI_THRESHOLD = PO_MIN_ROI;

// ─── V3 CONFIDENCE THRESHOLD ────────────────────────────────
export const MIN_CONFIDENCE_THRESHOLD = 80;

// ─── POCKET OPTION ELIGIBLE ASSETS ──────────────────────────
// ALL currency pairs (OTC + Forex) with ROI >= 80%
export const ELIGIBLE_ASSETS = UNIVERSAL_ASSETS.filter(a => a.roi >= PO_MIN_ROI);


// All currency pairs for scanning (all assets, ROI filter applied at signal level)
export const ALL_CURRENCY_PAIRS = UNIVERSAL_ASSETS;

// Total asset counts by type
export const ASSET_COUNTS = {
  total: UNIVERSAL_ASSETS.length,
  eligible: ELIGIBLE_ASSETS.length,
  eligibleOtc: ELIGIBLE_ASSETS.filter(a => a.type === 'otc').length,
  eligibleForex: ELIGIBLE_ASSETS.filter(a => a.type === 'forex').length,
  forex: FOREX_ASSETS.length,
  otc: OTC_ASSETS.length,
};


// Asset type display labels
export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  forex: 'Forex',
  otc: 'OTC',
};

export const ASSET_TYPE_COLORS: Record<AssetType, { bg: string; text: string; border: string }> = {
  forex: { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/25' },
  otc: { bg: 'bg-purple-500/15', text: 'text-purple-400', border: 'border-purple-500/25' },
};

// ─── BACKWARD COMPATIBILITY ──────────────────────────────────
export const OTC_PAIRS = UNIVERSAL_ASSETS.filter(a => a.type === 'otc').map(a => a.name);

export const OTC_PAIR_ROI: Record<string, number> = {};
UNIVERSAL_ASSETS.forEach(a => { OTC_PAIR_ROI[a.name] = a.roi; });

export const OTC_PAIR_CATEGORIES: Record<string, string[]> = {
  'Major Forex': FOREX_ASSETS.filter(a => a.category === 'Major Forex').map(a => a.name),
  'Cross Forex': FOREX_ASSETS.filter(a => a.category === 'Cross Forex').map(a => a.name),
  'Exotic Forex': FOREX_ASSETS.filter(a => a.category.includes('Exotic')).map(a => a.name),
  'Major OTC': OTC_ASSETS.filter(a => a.category === 'Major OTC').map(a => a.name),
  'Cross OTC': OTC_ASSETS.filter(a => a.category === 'Cross OTC').map(a => a.name),
  'Exotic OTC': OTC_ASSETS.filter(a => a.category.includes('Exotic OTC')).map(a => a.name),
};

// ─── MARKET STATUS HELPERS ───────────────────────────────────
export function getMarketStatus(): { liveMarketOpen: boolean; availableTypes: AssetType[]; description: string } {
  const now = new Date();
  const utcDay = now.getUTCDay();
  const isWeekend = utcDay === 0 || utcDay === 6;


  const availableTypes: AssetType[] = ['otc']; // OTC always available 24/7

  if (!isWeekend) {
    availableTypes.push('forex');
  }

  const liveMarketOpen = availableTypes.includes('forex');
  let description = '';

  if (isWeekend) {
    description = `Weekend — OTC currency pairs active (${OTC_ASSETS.length} pairs)`;
  } else if (liveMarketOpen) {
    const activeCount = UNIVERSAL_ASSETS.length;
    description = `Live markets open — ${activeCount} currency pairs active`;
  } else {
    description = `Between sessions — OTC currency pairs active (${OTC_ASSETS.length} pairs)`;
  }

  return { liveMarketOpen, availableTypes, description };
}

// Pocket Option eligible assets now (respects market hours for forex)
// OTC (24/7, ROI >= 92%) + Forex (weekdays only, ROI >= 80%)
export function getEligibleAssetsNow(): UniversalAsset[] {
  const { availableTypes } = getMarketStatus();
  return UNIVERSAL_ASSETS.filter(a => {
    if (!availableTypes.includes(a.type)) return false;
    if (a.type === 'otc') return a.roi >= PO_OTC_MIN_ROI;
    if (a.type === 'forex') return a.roi >= PO_NON_OTC_MIN_ROI;
    return false;
  });
}


// ─── PRIORITY ENGINE ─────────────────────────────────────────
export function calculateAssetPriority(asset: UniversalAsset, strength: number, crossoverQuality: string, winProbability: number): number {
  const roiScore = (asset.roi / 100) * 30;
  const strengthScore = (strength / 100) * 30;
  const qualityScore = (crossoverQuality === 'perfect' ? 100 : crossoverQuality === 'strong' ? 80 : 60) / 100 * 20;
  const winProbScore = (winProbability / 100) * 20;
  return roiScore + strengthScore + qualityScore + winProbScore;
}

// ============================================================
// CAPITAL MANAGEMENT — Official Capital Plan
// ============================================================

export interface CapitalTier {
  min: number;
  max: number;
  trade: number;
  tierName: string;
  tierLevel: string;
}

export const CAPITAL_MANAGEMENT: CapitalTier[] = [
  { min: 10, max: 20, trade: 1, tierName: 'Starter', tierLevel: 'Starter' },
  { min: 21, max: 50, trade: 2, tierName: 'Starter', tierLevel: 'Starter' },
  { min: 51, max: 80, trade: 3, tierName: 'Beginner', tierLevel: 'Beginner' },
  { min: 81, max: 150, trade: 4, tierName: 'Beginner', tierLevel: 'Beginner' },
  { min: 151, max: 200, trade: 5, tierName: 'Growth', tierLevel: 'Growth' },
  { min: 201, max: 300, trade: 10, tierName: 'Growth', tierLevel: 'Growth' },
  { min: 301, max: 400, trade: 15, tierName: 'Advanced', tierLevel: 'Advanced' },
  { min: 401, max: 500, trade: 20, tierName: 'Advanced', tierLevel: 'Advanced' },
  { min: 501, max: 700, trade: 30, tierName: 'Advanced', tierLevel: 'Advanced' },
  { min: 701, max: 1200, trade: 50, tierName: 'Pro', tierLevel: 'Pro' },
  { min: 1201, max: Infinity, trade: 100, tierName: 'Pro', tierLevel: 'Pro' },
];

// Tier classification for UI display
export const TIER_CLASSIFICATIONS = [
  { min: 10, max: 50, name: 'Starter', color: 'emerald', icon: 'seedling' },
  { min: 51, max: 150, name: 'Beginner', color: 'blue', icon: 'sprout' },
  { min: 151, max: 300, name: 'Growth', color: 'amber', icon: 'trending' },
  { min: 301, max: 700, name: 'Advanced', color: 'purple', icon: 'rocket' },
  { min: 701, max: Infinity, name: 'Pro', color: 'red', icon: 'crown' },
];

// Get tier classification for a given capital
export function getTierClassification(capital: number): { name: string; color: string; icon: string } {
  const tier = TIER_CLASSIFICATIONS.find(t => capital >= t.min && capital <= t.max);
  return tier || { name: 'Below Minimum', color: 'gray', icon: 'alert' };
}

// Martingale rules
export const MARTINGALE_RULES = {
  maxLevels: 1,              // Only ONE martingale level allowed
  multiplier: 2,             // Double the entry after first loss
  consecutiveLossLimit: 2,   // Two consecutive losses = STOPLOSS
  stopLossMessage: 'STOPLOSS TRIGGERED: 2 consecutive losses detected. Stop trading for this session to protect your capital.',
  warningMessage: 'After 1 loss, entry doubles to recover. A 2nd consecutive loss triggers stoploss — stop trading.',
};

// Get martingale-adjusted entry amount
export function getMartingaleEntry(baseEntry: number, consecutiveLosses: number): { entry: number; isStoploss: boolean; level: number } {
  if (consecutiveLosses >= MARTINGALE_RULES.consecutiveLossLimit) {
    return { entry: 0, isStoploss: true, level: consecutiveLosses };
  }
  if (consecutiveLosses === 1) {
    return { entry: baseEntry * MARTINGALE_RULES.multiplier, isStoploss: false, level: 1 };
  }
  return { entry: baseEntry, isStoploss: false, level: 0 };
}

// ============================================================
export interface PlanTooltip {
  text: string;
}

export const PLAN_TOOLTIPS: Record<string, PlanTooltip> = {
  plan_a: {
    text: 'Signals are allocated per platform per day. Screenshots and auto signals are counted separately. Daily reset applies.',
  },
  plan_b: {
    text: 'Each platform has independent daily allocation. Signals do not carry over to the next day or platform.',
  },
  plan_c: {
    text: 'Signals are per platform per day. Both screenshots and auto signals are counted separately for Pocket Option and Quotex.',
  },
  plan_d: {
    text: 'Daily signal allocation resets at 00:00 server time. Each platform operates independently.',
  },
};

export const SUBSCRIPTION_PLANS = [
  {
    id: 'free_trial',
    name: 'Free Trial',
    planLabel: 'Trial',
    price: 0,
    duration: '3 Days',
    signalsPerDay: 12,
    screenshotsPerDay: 12,
    features: [
      '12 AI auto signals per platform per day',
      '12 screenshot analyses per platform per day',
      'Pocket Option + Quotex engines',
      '3-day full access trial',
      'Capital management guide',
    ],
    popular: false,
  },
  {
    id: 'plan_a',
    name: 'Plan A — Starter',
    planLabel: 'A',
    price: 70,
    duration: '1 Month',
    signalsPerDay: 25,
    screenshotsPerDay: 25,
    features: [
      '25 screenshot signals per platform per day',
      '25 auto signals per platform per day',
      'Pocket Option engine (ROI \u2265 80%)',
      'Quotex engine (ROI \u2265 80%)',
      'Auto market scanner',
      'Live signal window',
      'Entry countdown timer',
      'Capital management guide',
    ],
    popular: false,
  },
  {
    id: 'plan_b',
    name: 'Plan B — Standard',
    planLabel: 'B',
    price: 180,
    duration: '3 Months',
    signalsPerDay: 50,
    screenshotsPerDay: 50,
    features: [
      '50 screenshot signals per platform per day',
      '50 auto signals per platform per day',
      'Pocket Option engine (ROI \u2265 80%)',
      'Quotex engine (ROI \u2265 80%)',
      'Auto market scanner',
      'Live signal window',
      'Entry countdown timer',
      'Capital management guide',
      'Priority customer support',
      'Performance analytics',
    ],
    popular: true,
  },
  {
    id: 'plan_c',
    name: 'Plan C — Pro',
    planLabel: 'C',
    price: 350,
    duration: '6 Months',
    signalsPerDay: 75,
    screenshotsPerDay: 75,
    features: [
      '75 screenshot signals per platform per day',
      '75 auto signals per platform per day',
      'Pocket Option engine (ROI \u2265 80%)',
      'Quotex engine (ROI \u2265 80%)',
      'Auto market scanner',
      'Live signal window',
      'Entry countdown timer',
      'Capital management guide',
      'Priority customer support',
      'Performance analytics',
      'Trade journal access',
      'Multi-pair scheduler',
    ],
    popular: false,
  },
  {
    id: 'plan_d',
    name: 'Plan D — Premium',
    planLabel: 'D',
    price: 600,
    duration: '1 Year',
    signalsPerDay: 100,
    screenshotsPerDay: 100,
    features: [
      '100 screenshot signals per platform per day',
      '100 auto signals per platform per day',
      'Pocket Option engine (ROI \u2265 80%)',
      'Quotex engine (ROI \u2265 80%)',
      'Auto market scanner',
      'Live signal window',
      'Entry countdown timer',
      'Capital management guide',
      'Priority customer support',
      'Performance analytics',
      'Trade journal access',
      'Multi-pair scheduler',
      'CSV export logs',
      'VIP Telegram group access',
    ],
    popular: false,
  },
];


// ============================================================
// V3 SIGNAL LIMITS (UPDATED — Plan A/B/C/D)
// ============================================================
export const SIGNAL_LIMITS: Record<string, number> = {
  free_trial: 12,
  plan_a: 25,
  plan_b: 50,
  plan_c: 75,
  plan_d: 100,
  // Legacy compatibility
  monthly: 25,
  quarterly: 50,
  annual: 100,
  admin: 999999,
};

export const SCREENSHOT_LIMITS: Record<string, number> = {
  free_trial: 12,
  plan_a: 25,
  plan_b: 50,
  plan_c: 75,
  plan_d: 100,
  // Legacy compatibility
  monthly: 25,
  quarterly: 50,
  annual: 100,
  admin: 999999,
};


// ============================================================
// V3 PAYMENT METHODS (COMPLETE)
// ============================================================
export const PAYMENT_METHODS = {
  mobileMoney: [
    { name: 'Airtel Money (Richard)', number: '+260975357773', holder: 'Richard Katebe', icon: 'phone' },
    { name: 'MTN Mobile Money', number: '+260767402060', holder: 'Richard Katebe', icon: 'phone' },
    { name: 'Zamtel Money', number: '+260950092429', holder: 'Richard Katebe', icon: 'phone' },
    { name: 'Airtel Money (Festacy)', number: '+260975851741', holder: 'Festacy Handiya', icon: 'phone' },
  ],
  online: [
    { name: 'Binance Pay', address: 'richkatebe2012@gmail.com', icon: 'globe' },
  ],
  bank: [
    {
      name: 'ECO Bank Zambia',
      branch: 'Kitwe Branch',
      accountName: 'Richard Katebe',
      accountNumber: '5600000158402',
      swiftCode: 'ECOCZMLX',
      icon: 'building',
    },
  ],
};

// V3 ADMIN EMAILS
// ============================================================
export const ADMIN_EMAILS = [
  'richkatebe',
  'richkatebe2012@gmail.com',
  'richkatebe2@yahoo.com',
  'festacyhandiya63@gmail.com',
  'kabangulabridget09@gmail.com',
];

// ============================================================
// OWNER EMAILS — Full unrestricted access, any device, any platform
// ============================================================
export const OWNER_EMAILS = [
  'richkatebe2012@gmail.com',
  'richkatebe2@yahoo.com',
  'richkatebe',
  'festacyhandiya63@gmail.com',
];

export function isOwnerAccount(email: string): boolean {
  return OWNER_EMAILS.some(e => email.toLowerCase().includes(e.toLowerCase()));
}

// ============================================================
// V3 SUPPORT CONTACTS
// ============================================================
export const SUPPORT_CONTACTS = {
  email: 'richfestsupport@gmail.com',
  whatsapp: [
    { number: '+260950092429', label: 'Support Line 1', displayNumber: '+260 950 092 429' },
    { number: '+260975851741', label: 'Support Line 2', displayNumber: '+260 975 851 741' },
  ],
};
// REBRANDED — RICHFEST POCKET OPTION SIGNAL MASTER
// ============================================================
export const APP_NAME = 'RICHFEST Pocket Option Signal Master';
export const APP_SHORT_NAME = 'Richfest Signal Master';
export const APP_TAGLINE = 'Aka chola Kali kuno';
export const COPYRIGHT_TEXT = '\u00A9 RICHFEST Pocket Option Signal Master \u2014 Owned by Richard Katebe';
export const LEGAL_NOTICE = 'No copying. No resale. No redistribution.';
export const IP_NOTICE = 'RICHFEST Pocket Option Signal Master — Aka chola Kali kuno. Owned by Richard Katebe. All rights reserved. No copying, cloning, reverse engineering or redistribution allowed.';


// ============================================================
// PLATFORM TYPES — Pocket Option | Quotex
// ============================================================
export type TradingPlatform = 'pocket_option' | 'quotex';

export const PLATFORM_CONFIG = {
  pocket_option: {
    name: 'Pocket Option',
    shortName: 'PO',
    minROI: 80,
    minROI_OTC: 92,
    minROI_NonOTC: 80,
    expiryOptions: ['30 sec', '1 min', '3 min'],
    defaultExpiry: '1 min',
    indicators: ['EMA(9)', 'TMA(7)', 'DeMarker'],
    description: 'OTC + Non-OTC Forex | ROI \u2265 80% | EMA(9) x TMA(7) + DeMarker | 30s / 1m / 3m expiry',
    color: 'amber',
    gradient: 'from-amber-500 to-yellow-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/20',
    textColor: 'text-amber-400',
    assetsFilter: 'all',
  },


  quotex: {
    name: 'Quotex',
    shortName: 'QX',
    minROI: 80,
    expiryOptions: ['3 min'],
    defaultExpiry: '3 min',
    indicators: ['EMA(3)', 'TMA(5)', 'EMA Slope'],
    description: 'Currency pairs | ROI \u2265 80% | EMA(3) x TMA(5) | Fixed 3m expiry',
    color: 'cyan',
    gradient: 'from-cyan-500 to-blue-400',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/20',
    textColor: 'text-cyan-400',
    assetsFilter: 'all',
  },
} as const;







// Quotex-eligible assets: OTC currency pairs with ROI >= 90%
export const QUOTEX_ELIGIBLE_ASSETS = OTC_ASSETS.filter(a => a.roi >= 90);
// Pocket Option eligible assets: ALL currency pairs (OTC + Forex) with ROI >= 80%
export const PO_ELIGIBLE_ASSETS = UNIVERSAL_ASSETS.filter(a => a.roi >= PO_MIN_ROI);




// ============================================================
// IMAGES
// ============================================================
export const HERO_IMAGE = 'https://d64gsuwffb70l.cloudfront.net/69b912441dcad24be867b623_1773736647222_071cccf9.jpg';
export const LOGO_IMAGE = 'https://d64gsuwffb70l.cloudfront.net/69b912441dcad24be867b623_1773736664916_5d09fce8.jpg';

// ============================================================
// UTILITY FUNCTIONS
// ============================================================
export function getTradeSize(equity: number): number {
  const tier = CAPITAL_MANAGEMENT.find(t => equity >= t.min && equity <= t.max);
  return tier ? tier.trade : 1;
}

export function generateReferralCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `RICHFEST-${num}`;
}

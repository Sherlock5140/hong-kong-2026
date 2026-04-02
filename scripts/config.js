export const DEBUG = false;
export const APP_VERSION = '2026.04.02-modular';

export const DEFAULT_GAS_API_URL = 'https://script.google.com/macros/s/AKfycbxaBY-4GrXAHHDOqCW3KRTzyyVMjDVFzXOdw_0kymtOPGCPS_P8tiVtp7WjtOrMab0BOw/exec';

export const DEFAULT_TRIP_ID = 'HONGKONG_2026';
export const LEGACY_TRIP_STORAGE_KEYS = ['hongkong2026_data'];

export const STORAGE_KEYS = {
  activeTripId: 'activeTripId',
  rateDirection: 'travelguide_rate_direction',
  hkdToTwd: 'travelguide_hkd_to_twd',
  usdToTwd: 'travelguide_usd_to_twd',
  rateUpdatedAt: 'travelguide_rate_updated_at',
};

export const CATEGORY_CONFIG = {
  transport: { color: '#8FA39D', icon: 'bg-s-green', label: 'Transport', markerColor: '#8FA39D' },
  food: { color: '#D6C0B3', icon: 'bg-s-sand', label: 'Food', markerColor: '#D6C0B3' },
  shopping: { color: '#8E9AAF', icon: 'bg-s-blue', label: 'Shopping', markerColor: '#8E9AAF' },
  activity: { color: '#C8A7A1', icon: 'bg-s-pin', label: 'Activity', markerColor: '#C8A7A1' },
  hotel: { color: '#2F2F2D', icon: 'bg-typo-title', label: 'Hotel', markerColor: '#2F2F2D' },
  flight: { color: '#D6C0B3', icon: 'bg-s-sand', label: 'Flight', markerColor: '#D6C0B3' },
  alert: { color: '#B0726B', icon: 'bg-s-alert', label: 'Important', markerColor: '#B0726B' },
  default: { color: '#757573', icon: 'bg-m-sub', label: 'Other', markerColor: '#8E8E8C' },
};

export const VALID_MEAL_EVENT_CATEGORIES = ['food', 'shopping', 'activity', 'hotel', 'flight', 'transport'];

export const REGEX_NEWLINE = /\n/g;
export const REGEX_KEYWORDS = /(死線|風險|關鍵動作|Plan A|Plan B|SOP)/g;

export const DEFAULT_AI_PROMPT = `請扮演資深資料工程師。分析我上傳的行程表圖片，將其轉換為符合以下規範的 JSON 格式。
核心規則:
1. Time: 轉為 "HH:MM" (24h)。
2. Category: transport, food, shopping, activity, hotel, flight, alert.
3. Map Term: 取最獨特的中英文地點名稱，香港景點優先保留原店名。
4. Structure: 必須完全符合 App 的 SCHEDULE_DATA 結構。
5. Country: 請在 root 屬性加入 country: 'HK'。
輸出 JSON Array。`;

export const MAP_DEFAULTS = {
  center: [22.3193, 114.1694],
  zoom: 12,
  focusZoom: 16,
  maxBoundsZoom: 14,
  tileUrl: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
  maxZoom: 20,
  subdomains: 'abcd',
};

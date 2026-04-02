import { DEBUG, LEGACY_TRIP_STORAGE_KEYS, STORAGE_KEYS } from '../scripts/config.js';

const createLocalStorageAdapter = () => ({
  getItem(key) {
    return window.localStorage.getItem(key);
  },
  setItem(key, value) {
    window.localStorage.setItem(key, value);
  },
});

const safeJsonParse = (value) => {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch (error) {
    return null;
  }
};

export function createStorageService({ adapter = createLocalStorageAdapter(), debug = DEBUG } = {}) {
  const log = (...args) => {
    if (debug) console.info('[storage]', ...args);
  };

  return {
    adapter,
    getActiveTripId(fallbackTripId) {
      return adapter.getItem(STORAGE_KEYS.activeTripId) || fallbackTripId;
    },
    setActiveTripId(tripId) {
      adapter.setItem(STORAGE_KEYS.activeTripId, tripId);
    },
    loadTripData(tripId, legacyKeys = LEGACY_TRIP_STORAGE_KEYS) {
      const primary = safeJsonParse(adapter.getItem(`${tripId}_data`));
      if (primary) return primary;
      for (const legacyKey of legacyKeys) {
        const fallback = safeJsonParse(adapter.getItem(legacyKey));
        if (fallback) return fallback;
      }
      return null;
    },
    saveTripData(tripId, payload) {
      adapter.setItem(`${tripId}_data`, JSON.stringify(payload));
      log('saved trip payload', tripId);
    },
    loadRateState(defaults) {
      return {
        rateDirection: adapter.getItem(STORAGE_KEYS.rateDirection) || defaults.rateDirection,
        exchangeRates: {
          hkdToTwd: Number(adapter.getItem(STORAGE_KEYS.hkdToTwd)) || defaults.exchangeRates.hkdToTwd,
          usdToTwd: Number(adapter.getItem(STORAGE_KEYS.usdToTwd)) || defaults.exchangeRates.usdToTwd,
        },
        rateUpdatedAt: adapter.getItem(STORAGE_KEYS.rateUpdatedAt) || defaults.rateUpdatedAt,
      };
    },
    saveRateState({ rateDirection, exchangeRates, rateUpdatedAt }) {
      adapter.setItem(STORAGE_KEYS.rateDirection, rateDirection);
      adapter.setItem(STORAGE_KEYS.hkdToTwd, String(exchangeRates.hkdToTwd || ''));
      adapter.setItem(STORAGE_KEYS.usdToTwd, String(exchangeRates.usdToTwd || ''));
      adapter.setItem(STORAGE_KEYS.rateUpdatedAt, rateUpdatedAt || '');
    },
    getAvailableBackends() {
      return ['localStorage', 'gas', 'notion'];
    },
  };
}

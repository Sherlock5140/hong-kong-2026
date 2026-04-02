import { formatConvertedValue } from '../scripts/utils.js';

const DEFAULT_RATE_STATE = {
  rateDirection: 'hkd_to_twd',
  exchangeRates: {
    hkdToTwd: 4.12,
    usdToTwd: 32.5,
  },
  rateUpdatedAt: '',
};

export function createRatesService({ storage, fetchImpl = window.fetch.bind(window) } = {}) {
  return {
    getInitialState() {
      return storage ? storage.loadRateState(DEFAULT_RATE_STATE) : DEFAULT_RATE_STATE;
    },
    formatConvertedValue,
    toggleDirection(currentDirection) {
      return currentDirection === 'hkd_to_twd' ? 'twd_to_hkd' : 'hkd_to_twd';
    },
    convertHkdToTwd(amount, rate) {
      return formatConvertedValue(Number(amount) * rate);
    },
    convertTwdToHkd(amount, rate) {
      return formatConvertedValue(Number(amount) / rate);
    },
    async refreshRates() {
      const response = await fetchImpl('https://open.er-api.com/v6/latest/USD');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!data?.rates?.TWD || !data?.rates?.HKD) throw new Error('Invalid rate payload');

      const nextState = {
        exchangeRates: {
          usdToTwd: Number(data.rates.TWD),
          hkdToTwd: Number(data.rates.TWD) / Number(data.rates.HKD),
        },
        rateUpdatedAt: new Date().toLocaleTimeString('zh-TW', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        }),
      };

      if (storage) {
        const currentState = storage.loadRateState(DEFAULT_RATE_STATE);
        storage.saveRateState({
          rateDirection: currentState.rateDirection,
          exchangeRates: nextState.exchangeRates,
          rateUpdatedAt: nextState.rateUpdatedAt,
        });
      }

      return nextState;
    },
    persistRateState(rateState) {
      if (storage) storage.saveRateState(rateState);
    },
  };
}

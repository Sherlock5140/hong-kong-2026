import { DEFAULT_TRIP_ID } from './config.js';

export const clone = (value) => JSON.parse(JSON.stringify(value));

export const escapeHtml = (text) => {
  if (typeof text !== 'string') return text;
  const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return text.replace(/[&<>"']/g, (match) => entities[match]);
};

export const debounce = (fn, delay) => {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => fn(...args), delay);
  };
};

export const fallbackCopyText = (text) => {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.style.position = 'fixed';
  textArea.style.opacity = '0';
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();
  document.execCommand('copy');
  document.body.removeChild(textArea);
};

export const copyText = (text) => {
  if (!text) return Promise.resolve(false);
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(() => true).catch(() => {
      fallbackCopyText(text);
      return true;
    });
  }
  fallbackCopyText(text);
  return Promise.resolve(true);
};

export const normalizeTripId = (value, fallback = DEFAULT_TRIP_ID) => (value === DEFAULT_TRIP_ID ? value : fallback);

export const formatConvertedValue = (value) => {
  if (!Number.isFinite(value)) return '';
  if (Math.abs(value) >= 1000) return String(Math.round(value));
  return value.toFixed(2).replace(/\.?0+$/, '');
};

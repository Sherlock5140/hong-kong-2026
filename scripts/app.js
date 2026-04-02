import {
  CATEGORY_CONFIG,
  DEFAULT_TRIP_ID,
  LEGACY_TRIP_STORAGE_KEYS,
  REGEX_KEYWORDS,
  REGEX_NEWLINE,
  VALID_MEAL_EVENT_CATEGORIES,
} from './config.js';
import { clone, copyText, debounce, escapeHtml, normalizeTripId } from './utils.js';
import { HONG_KONG_2026_TRIP } from '../data/hong-kong-2026.js';
import { createStorageService } from '../services/storage.js';
import { createRatesService } from '../services/rates.js';
import { createMapService, getCleanMapQuery, openExternalMap } from '../services/map.js';

const { createApp, ref, computed, onMounted, onUnmounted, nextTick } = Vue;

const storage = createStorageService();
const ratesService = createRatesService({ storage });

const defaultTripPayload = (trip) => ({
  notes: '',
  schedule: clone(trip.schedule),
  tripMeta: clone(trip.meta),
  meta: {
    title: trip.title,
    country: trip.country,
  },
});

const createInitialTripState = (trip, savedData = null) => {
  const payload = defaultTripPayload(trip);
  if (!savedData) return payload;
  return {
    ...payload,
    notes: savedData.notes || '',
  };
};

const formatNoticeInline = (line) => {
  let processed = escapeHtml(line || '');
  processed = processed.replace(REGEX_KEYWORDS, '<span class="font-bold text-typo-title bg-yellow-100 px-1 rounded">$1</span>');
  processed = processed.replace(/([0-9,]+)\s*(港幣|HKD|韓元|元|KRW)/g, '<span class="font-mono font-bold text-s-green">$1 $2</span>');
  processed = processed.replace(/([0-9]{2}:[0-9]{2})/g, '<span class="font-mono font-bold text-typo-title bg-gray-100 px-1 rounded">$1</span>');
  return processed;
};

const registerServiceWorker = async () => {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('./sw.js');
  } catch (error) {
    console.warn('Service worker register failed', error);
  }
};

window.appOpenMap = openExternalMap;

createApp({
  setup() {
    const trip = HONG_KONG_2026_TRIP;
    const savedRateState = ratesService.getInitialState();

    const showNotebook = ref(false);
    const showSync = ref(false);
    const showRates = ref(false);
    const userNotes = ref('');
    const saveStatus = ref('Ready');
    const currentDayIndex = ref(0);
    const activeEventId = ref(null);
    const mapError = ref(false);
    const initLoading = ref(false);
    const ratesLoading = ref(false);
    const rateDirection = ref(savedRateState.rateDirection);
    const exchangeRates = ref(savedRateState.exchangeRates);
    const rateUpdatedAt = ref(savedRateState.rateUpdatedAt);
    const hkdInput = ref('1000');
    const twdInput = ref('');
    const lastRateInput = ref('hkd');

    const activeTripId = ref(normalizeTripId(storage.getActiveTripId(DEFAULT_TRIP_ID)));
    const currentTripTitle = ref(trip.title);
    const countrySetting = ref(trip.country);
    const tripMeta = ref(clone(trip.meta));
    const schedule = ref(clone(trip.schedule));

    const timelineContainerRef = ref(null);
    const dayRefs = ref({});
    const openNoteBtn = ref(null);
    const noteTextarea = ref(null);
    const closeNoteBtn = ref(null);

    const currentTripId = computed(() => activeTripId.value);
    const currentTripDisplayName = computed(() => trip.displayName);
    const currentDay = computed(() => schedule.value[currentDayIndex.value] || { date: '', title: '', events: [] });
    const displayEvents = computed(() => currentDay.value.events || []);
    const rateDirectionLabel = computed(() => (rateDirection.value === 'hkd_to_twd' ? 'HKD → TWD' : 'TWD → HKD'));
    const displayHkdRate = computed(() => {
      const rate = exchangeRates.value.hkdToTwd || 0;
      if (!rate) return '--';
      return rateDirection.value === 'hkd_to_twd' ? rate.toFixed(4) : (1 / rate).toFixed(3);
    });
    const displayUsdRate = computed(() => {
      const rate = exchangeRates.value.usdToTwd || 0;
      return rate ? rate.toFixed(2) : '--';
    });
    const rateHintText = computed(() => {
      const rate = exchangeRates.value.hkdToTwd || 0;
      if (!rate) return '匯率資料尚未更新';
      return rateDirection.value === 'hkd_to_twd' ? `1 HKD ≈ ${rate.toFixed(4)} TWD` : `1 TWD ≈ ${(1 / rate).toFixed(3)} HKD`;
    });
    const rateUpdatedLabel = computed(() => rateUpdatedAt.value || '尚未更新');
    const mapLegendItems = computed(() => {
      const items = {};
      Object.values(CATEGORY_CONFIG).forEach((item) => {
        if (item.label !== 'Other') items[item.label] = item;
      });
      return items;
    });

    const mapService = createMapService({
      categoryConfig: CATEGORY_CONFIG,
      onMarkerClick: (id) => focusEvent(id),
      onMapError: (value) => {
        mapError.value = value;
      },
    });

    const persistTripPayload = (notes = userNotes.value) => {
      storage.saveTripData(activeTripId.value, {
        notes,
        schedule: schedule.value,
        tripMeta: tripMeta.value,
        meta: {
          title: currentTripTitle.value,
          country: countrySetting.value,
        },
      });
      storage.setActiveTripId(activeTripId.value);
    };

    const saveNotes = debounce(() => {
      saveStatus.value = 'Saving...';
      try {
        persistTripPayload();
        saveStatus.value = 'Saved';
        window.setTimeout(() => {
          if (saveStatus.value === 'Saved') saveStatus.value = 'Ready';
        }, 1800);
      } catch (error) {
        console.error('Save failed', error);
        saveStatus.value = 'Error';
      }
    }, 600);

    const formatNote = (note) => {
      if (!note) return '';
      let processed = escapeHtml(note);
      processed = processed.replace(REGEX_NEWLINE, '<br>');
      processed = processed.replace(REGEX_KEYWORDS, '<span class="font-bold text-typo-title bg-yellow-100 px-1 rounded">$1</span>');
      processed = processed.replace(/([0-9,]+)\s*(港幣|HKD|韓元|元|KRW)/g, '<span class="font-mono font-bold text-s-green">$1 $2</span>');
      processed = processed.replace(/([0-9]{2}:[0-9]{2})/g, '<span class="font-mono font-bold text-typo-title bg-gray-100 px-1 rounded">$1</span>');
      return processed;
    };

    const formatDayNotice = (note) => {
      if (!note) return '';
      const lines = String(note).split('\n');
      const sections = [];
      let current = { title: '', lines: [] };
      const pushCurrent = () => {
        if (current.title || current.lines.length) sections.push(current);
        current = { title: '', lines: [] };
      };

      lines.forEach((rawLine) => {
        const line = rawLine.trim();
        if (!line) return;
        if (/^=+$/.test(line) || /^[-_]{4,}$/.test(line)) {
          pushCurrent();
          return;
        }
        if (/^=+.*[^=].*=+$/.test(line)) {
          pushCurrent();
          current.title = line.replace(/^=+/, '').replace(/=+$/, '').trim();
          return;
        }
        current.lines.push(line);
      });
      pushCurrent();

      return sections
        .map((section) => {
          const titleHtml = section.title ? `<div class="notice-section-title">${formatNoticeInline(section.title)}</div>` : '';
          const bodyHtml = section.lines
            .map((line) => {
              if (/^▼/.test(line)) return `<div class="notice-line notice-decision-line">${formatNoticeInline(line)}</div>`;
              if (/^[*＊]/.test(line)) return `<div class="notice-line">${formatNoticeInline(line)}</div>`;
              const scheduleMatch = line.match(/^([0-9]{1,2}:[0-9]{2})\s*｜\s*(.+)$/);
              if (scheduleMatch) {
                return `<div class="notice-line notice-schedule-line"><div class="notice-schedule-time">${scheduleMatch[1]}</div><div>${formatNoticeInline(scheduleMatch[2])}</div></div>`;
              }
              return `<div class="notice-line">${formatNoticeInline(line)}</div>`;
            })
            .join('');
          return `<div class="notice-section-card">${titleHtml}${bodyHtml}</div>`;
        })
        .join('<div class="notice-divider-line"></div>');
    };

    const getDotColor = (cat) => (CATEGORY_CONFIG[cat] || CATEGORY_CONFIG.default).icon;
    const getCategoryBadge = (cat) => (CATEGORY_CONFIG[cat] || CATEGORY_CONFIG.default).icon;
    const getTagStyle = (tag) => {
      if (tag === '死線' || tag === '風險') return 'bg-s-alert/20 text-s-alert';
      if (tag === '關鍵') return 'bg-s-warn/20 text-s-warn';
      if (tag === '現金') return 'bg-s-green/20 text-s-green';
      return 'bg-m-border text-m-sub';
    };
    const extractCrowdBadge = (title) => {
      const match = String(title || '').match(/(👥\s*.+)$/);
      return match ? match[1] : '';
    };
    const cleanDayTitle = (title) => String(title || '').replace(/\s*👥\s*.+$/, '').trim();

    const openMapService = (event) => {
      const query = event.map_term || getCleanMapQuery(event.location);
      if (query) openExternalMap(query);
    };

    const handleHkdInput = () => {
      const rate = exchangeRates.value.hkdToTwd || 0;
      const value = Number(hkdInput.value);
      if (!hkdInput.value || !Number.isFinite(value) || !rate) {
        twdInput.value = '';
        return;
      }
      twdInput.value = ratesService.convertHkdToTwd(value, rate);
    };

    const handleTwdInput = () => {
      const rate = exchangeRates.value.hkdToTwd || 0;
      const value = Number(twdInput.value);
      if (!twdInput.value || !Number.isFinite(value) || !rate) {
        hkdInput.value = '';
        return;
      }
      hkdInput.value = ratesService.convertTwdToHkd(value, rate);
    };

    const persistRates = () => {
      ratesService.persistRateState({
        rateDirection: rateDirection.value,
        exchangeRates: exchangeRates.value,
        rateUpdatedAt: rateUpdatedAt.value,
      });
    };

    const toggleRateDirection = () => {
      rateDirection.value = ratesService.toggleDirection(rateDirection.value);
      persistRates();
    };

    const refreshRates = async () => {
      ratesLoading.value = true;
      try {
        const nextState = await ratesService.refreshRates();
        exchangeRates.value = nextState.exchangeRates;
        rateUpdatedAt.value = nextState.rateUpdatedAt;
        persistRates();
        if (lastRateInput.value === 'hkd') handleHkdInput();
        else handleTwdInput();
      } catch (error) {
        console.warn('Rate refresh failed', error);
      } finally {
        ratesLoading.value = false;
      }
    };

    const selectDay = (index) => {
      currentDayIndex.value = index;
      activeEventId.value = null;
      if (timelineContainerRef.value) timelineContainerRef.value.scrollTop = 0;
      nextTick(() => {
        const btn = dayRefs.value[index];
        if (btn) btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
        mapService.render(displayEvents.value);
      });
    };

    const focusEvent = (id) => {
      activeEventId.value = id;
      const event = displayEvents.value.find((item) => item.id === id);
      if (event) mapService.focus(event);
      nextTick(() => {
        const element = document.getElementById(`event-${id}`);
        if (element) element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    };

    const openMealMap = (type) => {
      const day = currentDay.value;
      const name = day[type];
      const id = day[`${type}Id`];
      if (!name || name.includes('_______')) return;
      const blocklist = ['機上', '自理', '外送', '泡麵', '超商', '機場'];
      if (!id && blocklist.some((keyword) => name.includes(keyword))) return;
      if (id) {
        focusEvent(id);
        return;
      }
      openExternalMap(name);
    };

    const openNotebook = () => {
      showNotebook.value = true;
      nextTick(() => {
        if (noteTextarea.value) noteTextarea.value.focus();
      });
    };

    const closeNotebook = () => {
      showNotebook.value = false;
      nextTick(() => {
        if (openNoteBtn.value) openNoteBtn.value.focus();
      });
    };

    const trapFocus = (event) => {
      if (!showNotebook.value) return;
      const focusable = [noteTextarea.value, closeNoteBtn.value].filter(Boolean);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey) {
        if (document.activeElement === first) {
          last.focus();
          event.preventDefault();
        }
      } else if (document.activeElement === last) {
        first.focus();
        event.preventDefault();
      }
    };

    const handleGlobalKeydown = (event) => {
      if (event.key === 'Escape') {
        if (showNotebook.value) closeNotebook();
        if (showSync.value) showSync.value = false;
      }
    };

    const resetMap = () => {
      mapService.reset(displayEvents.value);
      activeEventId.value = null;
    };

    const retryMap = () => {
      mapService.retry(displayEvents.value);
    };

    const validateSchedule = () => {
      schedule.value.forEach((day) => {
        ['lunch', 'tea', 'dinner'].forEach((type) => {
          const eventId = day[`${type}Id`];
          if (!eventId) return;
          const event = day.events.find((item) => item.id === eventId);
          if (!event || !VALID_MEAL_EVENT_CATEGORIES.includes(event.category)) {
            day[`${type}Id`] = null;
          }
        });
      });
    };

    onMounted(async () => {
      try {
        initLoading.value = true;
        activeTripId.value = normalizeTripId(activeTripId.value);
        storage.setActiveTripId(activeTripId.value);

        const savedData = storage.loadTripData(activeTripId.value, LEGACY_TRIP_STORAGE_KEYS);
        const nextTripState = createInitialTripState(trip, savedData);

        userNotes.value = nextTripState.notes;
        schedule.value = clone(nextTripState.schedule);
        tripMeta.value = clone(nextTripState.tripMeta);
        currentTripTitle.value = nextTripState.meta.title;
        countrySetting.value = nextTripState.meta.country;

        storage.saveTripData(activeTripId.value, nextTripState);
        validateSchedule();
        handleHkdInput();
        await refreshRates();
        await registerServiceWorker();

        const checkMap = () => {
          if (document.getElementById('map')) mapService.init(displayEvents.value);
          else window.setTimeout(checkMap, 100);
        };

        nextTick(checkMap);
        window.addEventListener('keydown', handleGlobalKeydown);
      } catch (error) {
        console.error('App mount failed:', error);
      } finally {
        initLoading.value = false;
      }
    });

    onUnmounted(() => {
      mapService.destroy();
      window.removeEventListener('keydown', handleGlobalKeydown);
    });

    return {
      schedule,
      currentDay,
      currentDayIndex,
      activeEventId,
      showNotebook,
      showSync,
      showRates,
      userNotes,
      saveStatus,
      displayEvents,
      mapError,
      timelineContainerRef,
      dayRefs,
      mapLegendItems,
      openNoteBtn,
      noteTextarea,
      closeNoteBtn,
      currentTripId,
      currentTripDisplayName,
      currentTripTitle,
      activeTripId,
      countrySetting,
      tripMeta,
      initLoading,
      ratesLoading,
      hkdInput,
      twdInput,
      lastRateInput,
      rateDirectionLabel,
      displayHkdRate,
      displayUsdRate,
      rateHintText,
      rateUpdatedLabel,
      selectDay,
      focusEvent,
      openNotebook,
      closeNotebook,
      saveNotes,
      resetMap,
      retryMap,
      copyText,
      getDotColor,
      getCategoryBadge,
      getTagStyle,
      extractCrowdBadge,
      cleanDayTitle,
      formatNote,
      formatDayNotice,
      trapFocus,
      openMapService,
      openMealMap,
      handleHkdInput,
      handleTwdInput,
      toggleRateDirection,
      refreshRates,
      validateSchedule,
    };
  },
}).mount('#app');

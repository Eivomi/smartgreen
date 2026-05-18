import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import api from '../utils/api';

const useGreenhouseStore = create(subscribeWithSelector((set, get) => ({
  greenhouses: [],
  activeId:    localStorage.getItem('sg_active_gh') || null,
  sensors:     {},
  alerts:      [],
  devices:     [],
  rules:       [],
  schedules:   [],
  isLoading:   false,

  get active() {
    return get().greenhouses.find(g => g.id === get().activeId);
  },

  clearData: () => set({ sensors: {}, alerts: [], devices: [], rules: [], schedules: [] }),

  setActiveId: (id) => {
    if (!id) return;
    localStorage.setItem('sg_active_gh', id);
    set({ activeId: id });
    const store = get();
    store.clearData();
    store.fetchLatestSensors();
    store.fetchAlerts();
    store.fetchDevices();
    store.fetchRules();
    store.fetchSchedules();
  },

  // ── Devices ────────────────────────────────────────────────────────────────
  addDevice: async (deviceData) => {
    try {
      const activeId = get().activeId;
      if (!activeId) throw new Error('Виберіть теплицю');
      const { data } = await api.post(`/greenhouses/${activeId}/devices`, deviceData);
      set(state => ({ devices: [data, ...state.devices] }));
      get().fetchLatestSensors();
      return data;
    } catch (error) {
      throw error.response?.data?.error || 'Помилка при додаванні пристрою';
    }
  },

  // Ручне увімкнення/вимкнення (status ON/OFF + mode=manual)
  toggleDeviceManual: async (deviceId, status) => {
    try {
      const { data } = await api.patch(`/devices/${deviceId}/toggle`, { status });
      set(state => ({
        devices: state.devices.map(d => d.id === deviceId ? { ...d, ...data } : d),
      }));
      return data;
    } catch (error) {
      throw error.response?.data?.error || 'Помилка керування пристроєм';
    }
  },

  // Увімкнення/вимкнення пристрою в профілі (is_active)
  toggleDeviceActive: async (deviceId, is_active) => {
    try {
      const { data } = await api.patch(`/devices/${deviceId}/active`, { is_active });
      set(state => ({
        devices: state.devices.map(d => d.id === deviceId ? { ...d, is_active: data.is_active } : d),
      }));
      return data;
    } catch (error) {
      throw error.response?.data?.error || 'Помилка зміни статусу пристрою';
    }
  },

  // Обробка WebSocket-оновлення статусу пристрою
  applyDeviceUpdate: (update) => {
    set(state => ({
      devices: state.devices.map(d => d.id === update.id ? { ...d, ...update } : d),
    }));
  },

  fetchDevices: async () => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      const { data } = await api.get(`/greenhouses/${activeId}/devices`);
      set({ devices: data });
    } catch (error) {
      console.error('Помилка при завантаженні пристроїв:', error);
    }
  },

  // ── Greenhouses ────────────────────────────────────────────────────────────
  fetchGreenhouses: async () => {
    set({ isLoading: true });
    try {
      const { data } = await api.get('/greenhouses');
      if (Array.isArray(data) && data.length > 0) {
        const newActiveId = get().activeId || data[0].id;
        set({ greenhouses: data, activeId: newActiveId, isLoading: false });
      } else {
        set({ greenhouses: [], isLoading: false });
      }
    } catch (error) {
      console.error('Помилка при завантаженні теплиць:', error);
      set({ isLoading: false });
    }
  },

  // ── Sensors ────────────────────────────────────────────────────────────────
  fetchLatestSensors: async () => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      const { data } = await api.get(`/sensors/${activeId}/latest`);
      set(state => ({ sensors: { ...state.sensors, ...data } }));
    } catch (error) {
      console.error('Помилка завантаження останніх показників:', error);
    }
  },

  updateLiveSensors: (newData) => set((state) => ({
    sensors: { ...state.sensors, ...newData },
  })),

  // ── Alerts ─────────────────────────────────────────────────────────────────
  fetchAlerts: async () => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      const { data } = await api.get(`/greenhouses/${activeId}/alerts`);
      set({ alerts: data });
    } catch {}
  },
  addLiveAlert: (alert) => {
    set(state => ({ alerts: [alert, ...state.alerts].slice(0, 50) }));
  },

  markAlertsRead: async () => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      await api.patch(`/greenhouses/${activeId}/alerts/read-all`);
      set(s => ({ alerts: s.alerts.map(a => ({ ...a, is_read: true })) }));
    } catch {}
  },

  clearAlerts: async () => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      await api.delete(`/greenhouses/${activeId}/alerts`);
      set({ alerts: [] });
    } catch (error) {
      console.error('Помилка очищення сповіщень', error);
    }
  },

  // ── Rules ──────────────────────────────────────────────────────────────────
  fetchRules: async () => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      const { data } = await api.get(`/rules/${activeId}`);
      set({ rules: data });
    } catch (error) {
      console.error('Помилка завантаження правил:', error);
      set({ rules: [] });
    }
  },

  addRule: async (ruleData) => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      await api.post('/rules', { ...ruleData, greenhouse_id: activeId });
      // Оновлюємо список з бекенду, щоб підтягнути гарні назви (JOIN)
      await get().fetchRules();
    } catch (error) {
      throw error.response?.data?.error || 'Помилка створення правила';
    }
  },

  deleteRule: async (ruleId) => {
    try {
      await api.delete(`/rules/${ruleId}`);
      set(state => ({ rules: state.rules.filter(r => r.id !== ruleId) }));
    } catch (error) {
      throw error.response?.data?.error || 'Помилка видалення правила';
    }
  },

  // ── Schedules ──────────────────────────────────────────────────────────────
  fetchSchedules: async () => {
    const { activeId } = get();
    if (!activeId) return;
    try {
      const { data } = await api.get(`/schedules/${activeId}`);
      set({ schedules: data });
    } catch (error) {
      console.error('Помилка завантаження розкладу:', error);
      set({ schedules: [] });
    }
  },

  addSchedule: async (scheduleData) => {
    try {
      await api.post('/schedules', scheduleData);
      // Оновлюємо список з бекенду, щоб підтягнути назву пристрою
      await get().fetchSchedules();
    } catch (error) {
      throw error.response?.data?.error || 'Помилка створення розкладу';
    }
  },

  deleteSchedule: async (scheduleId) => {
    try {
      await api.delete(`/schedules/${scheduleId}`);
      set(state => ({ schedules: state.schedules.filter(s => s.id !== scheduleId) }));
    } catch (error) {
      throw error.response?.data?.error || 'Помилка видалення розкладу';
    }
  },

  toggleDevice: async (deviceId, status) => {
    return get().toggleDeviceManual(deviceId, status === 'active' ? 'ON' : 'OFF');
  },
  toggleRule: async () => {},
})));

export default useGreenhouseStore;

import { create } from 'zustand';
import api from '../utils/api';
import useGreenhouseStore from '../context/greenhouseStore';

const useAuthStore = create((set) => ({
  user:      JSON.parse(localStorage.getItem('sg_user') || 'null'),
  token:     localStorage.getItem('sg_token') || null,
  isLoading: false,
  error:     null,

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.post('/auth/login', { email, password });
      localStorage.setItem('sg_token', data.token);
      localStorage.setItem('sg_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, isLoading: false });
      useGreenhouseStore.getState().clearData();
      useGreenhouseStore.setState({ greenhouses: [], activeId: null });
      return data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Помилка входу';
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  register: async (email, password, username) => {
    set({ isLoading: true, error: null });
    try {
      const { data } = await api.post('/auth/register', { email, password, username });
      localStorage.setItem('sg_token', data.token);
      localStorage.setItem('sg_user', JSON.stringify(data.user));
      set({ user: data.user, token: data.token, isLoading: false });
      useGreenhouseStore.getState().clearData();
      useGreenhouseStore.setState({ greenhouses: [], activeId: null });
      return data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Помилка реєстрації';
      set({ error: msg, isLoading: false });
      throw new Error(msg);
    }
  },

  logout: () => {
    localStorage.removeItem('sg_token');
    localStorage.removeItem('sg_user');
    localStorage.removeItem('sg_active_gh');
    useGreenhouseStore.getState().clearData();
    useGreenhouseStore.setState({ greenhouses: [], activeId: null });
    set({ user: null, token: null });
  },

  updateUser: (user) => {
    localStorage.setItem('sg_user', JSON.stringify(user));
    set({ user });
  },
}));

export default useAuthStore;
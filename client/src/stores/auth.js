import { defineStore } from 'pinia';
import { api } from '../api';

export const useAuthStore = defineStore('auth', {
  state: () => ({ user: null, ready: false }),
  getters: {
    isLoggedIn: (s) => !!s.user,
    isAdmin: (s) => !!s.user && s.user.role === 'admin',
  },
  actions: {
    async fetchMe() {
      try {
        const { user } = await api('/auth/me');
        this.user = user || null;
      } catch (e) {
        this.user = null;
      } finally {
        this.ready = true;
      }
    },
    async login(username, password) {
      const { user } = await api('/auth/login', { method: 'POST', body: { username, password } });
      this.user = user;
      return user;
    },
    async register(payload) {
      const { user } = await api('/auth/register', { method: 'POST', body: payload });
      this.user = user;
      return user;
    },
    async logout() {
      try { await api('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
      this.user = null;
    },
    async updateProfile(payload) {
      const { user } = await api('/auth/me', { method: 'PATCH', body: payload });
      this.user = user;
      return user;
    },
  },
});

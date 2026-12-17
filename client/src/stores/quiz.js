import { defineStore } from 'pinia';
import { useDataStore } from './data';

export const useQuizStore = defineStore('quiz', {
  state: () => ({ session: null }),
  getters: {
    current(state) {
      if (!state.session) return null;
      const id = state.session.queue[state.session.pos];
      if (id === undefined) return null;
      return useDataStore().byId.get(id) || null;
    },
    answered(state) {
      return (state.session && state.session.answered) || {};
    },
    total(state) {
      return state.session ? state.session.queue.length : 0;
    },
    remaining() {
      const d = useDataStore();
      if (!this.session) return 0;
      return this.session.queue.filter((id) => {
        const r = d.records[id];
        return !(r && r.ok === 1);
      }).length;
    },
  },
  actions: {
    restore(sess) {
      this.session = sess ? JSON.parse(JSON.stringify(sess)) : null;
      if (this.session) {
        this.session.queue = this.session.queue || [];
        this.session.answered = this.session.answered || {};
        this.session.pos = Math.min(this.session.pos || 0, Math.max(this.session.queue.length - 1, 0));
      }
    },
    async start({ chapter, type, mode, queue }) {
      this.session = { chapter, type, mode, queue, pos: 0, answered: {} };
      await useDataStore().saveSession(this.session);
    },
    async persist() {
      if (this.session) await useDataStore().saveSession(this.session);
    },
    async go(i) {
      if (!this.session) return 'end';
      if (i < 0) return 'ok';
      if (i >= this.session.queue.length) return 'end';
      this.session.pos = i;
      await this.persist();
      return 'ok';
    },
    async recordAnswer(qid, sel, ok) {
      if (!this.session) return;
      this.session.answered[qid] = { sel, ok: !!ok };
      await this.persist();
    },
    async finish() {
      this.session = null;
      await useDataStore().clearSession();
    },
    reset() {
      this.session = null;
    },
  },
});

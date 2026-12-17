import { defineStore } from 'pinia';
import { api } from '../api';
import { toast } from '../toast';

const PENDING_KEY = 'my_pending_records_v2';

export function normLetters(s) {
  return String(s || '').toUpperCase().replace(/[^A-E]/g, '')
    .split('').filter((v, i, a) => a.indexOf(v) === i).sort().join('');
}

function loadPending() {
  try { return JSON.parse(localStorage.getItem(PENDING_KEY) || '[]'); } catch (e) { return []; }
}
function savePending(list) {
  try { localStorage.setItem(PENDING_KEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
}

export const useDataStore = defineStore('data', {
  state: () => ({
    questions: [],
    loaded: false,
    records: {},
    pref: { chapter: 'all', type: 'all', mode: 'seq' },
    bookmarks: [],
    session: null,
    stats: null,
    pending: loadPending(),
    syncing: false,
  }),
  getters: {
    byId: (s) => {
      const m = new Map();
      s.questions.forEach((q) => m.set(q.id, q));
      return m;
    },
    total: (s) => s.questions.length,
    doneCount: (s) => Object.keys(s.records).length,
    correctCount: (s) => Object.values(s.records).filter((r) => r.ok === 1).length,
    wrongIds: (s) => s.questions.filter((q) => s.records[q.id] && s.records[q.id].wrong > 0).map((q) => q.id),
    chapters: (s) => {
      const out = [];
      const map = new Map();
      s.questions.forEach((q) => {
        if (!map.has(q.chapter)) {
          const o = { name: q.chapter, total: 0 };
          map.set(q.chapter, o);
          out.push(o);
        }
        map.get(q.chapter).total += 1;
      });
      return out;
    },
    typeCounts: (s) => {
      const c = { single: 0, multi: 0, judge: 0 };
      s.questions.forEach((q) => { if (c[q.type] !== undefined) c[q.type] += 1; });
      return c;
    },
  },
  actions: {
    isDone(id) {
      const r = this.records[id];
      return !!(r && r.ok !== null && r.ok !== undefined);
    },
    async load() {
      const [q, p] = await Promise.all([api('/questions'), api('/progress')]);
      this.questions = q.questions;
      this.records = p.records || {};
      this.pref = p.pref || this.pref;
      this.bookmarks = p.bookmarks || [];
      this.session = p.session || null;
      this.loaded = true;
      this.flushPending();
    },
    reset() {
      this.questions = [];
      this.loaded = false;
      this.records = {};
      this.pref = { chapter: 'all', type: 'all', mode: 'seq' };
      this.bookmarks = [];
      this.session = null;
      this.stats = null;
    },

    /** 提交作答：服务端判分；断网时本地判分并进入待同步队列 */
    async submit(qid, answer) {
      const q = this.byId.get(qid);
      try {
        const r = await api('/records', { method: 'POST', body: { questionId: qid, answer } });
        this.records[qid] = { ok: r.ok ? 1 : 0, wrong: r.wrong, streak: r.streak, sel: answer };
        return r;
      } catch (e) {
        if (!e.network) throw e;
        const ok = normLetters(answer) === normLetters(q.answer);
        const old = this.records[qid] || { wrong: 0, streak: 0 };
        let wrong = old.wrong;
        let streak = old.streak;
        let movedOut = false;
        if (ok) {
          streak += 1;
          if (wrong > 0 && streak >= 2) { wrong = 0; streak = 0; movedOut = true; }
        } else {
          wrong += 1;
          streak = 0;
        }
        this.records[qid] = { ok: ok ? 1 : 0, wrong, streak, sel: answer };
        this.pending.push({ questionId: qid, answer, ts: Date.now() });
        savePending(this.pending);
        return { ok, correct: normLetters(q.answer), answer, wrong, streak, movedOut, offline: true };
      }
    },
    async flushPending() {
      if (this.syncing || !this.pending.length) return;
      this.syncing = true;
      try {
        while (this.pending.length) {
          const item = this.pending[0];
          try {
            const r = await api('/records', { method: 'POST', body: { questionId: item.questionId, answer: item.answer } });
            this.records[item.questionId] = { ok: r.ok ? 1 : 0, wrong: r.wrong, streak: r.streak, sel: item.answer };
            this.pending.shift();
            savePending(this.pending);
          } catch (e) {
            break;
          }
        }
      } finally {
        this.syncing = false;
      }
    },

    async toggleBookmark(qid) {
      const has = this.bookmarks.includes(qid);
      this.bookmarks = has ? this.bookmarks.filter((x) => x !== qid) : [...this.bookmarks, qid];
      try {
        const r = has
          ? await api('/bookmarks/' + qid, { method: 'DELETE' })
          : await api('/bookmarks', { method: 'POST', body: { questionId: qid } });
        this.bookmarks = r.bookmarks;
        return !has;
      } catch (e) {
        this.bookmarks = has ? [...this.bookmarks, qid] : this.bookmarks.filter((x) => x !== qid);
        toast(e.message || '收藏失败');
        return has;
      }
    },

    async saveSession(sess) {
      this.session = JSON.parse(JSON.stringify(sess));
      try {
        await api('/session', { method: 'PUT', body: sess });
      } catch (e) { /* 离线时忽略，下次操作会再保存 */ }
    },
    async clearSession() {
      this.session = null;
      try { await api('/session', { method: 'DELETE' }); } catch (e) { /* ignore */ }
    },

    async setPref(patch) {
      this.pref = { ...this.pref, ...patch };
      try { await api('/pref', { method: 'PUT', body: this.pref }); } catch (e) { /* ignore */ }
    },

    async removeRecord(qid) {
      const old = this.records[qid];
      delete this.records[qid];
      try {
        await api('/records/' + qid, { method: 'DELETE' });
      } catch (e) {
        if (old) this.records[qid] = old;
        toast(e.message || '操作失败');
      }
    },
    async clearRecords() {
      const old = this.records;
      this.records = {};
      try {
        await api('/records', { method: 'DELETE' });
      } catch (e) {
        this.records = old;
        toast(e.message || '操作失败');
      }
    },
    async refreshStats() {
      this.stats = await api('/stats');
      return this.stats;
    },
  },
});

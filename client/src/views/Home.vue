<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useDataStore } from '../stores/data';
import { useQuizStore } from '../stores/quiz';
import { useAuthStore } from '../stores/auth';
import { toast } from '../toast';
import Icon from '../components/Icon.vue';

const router = useRouter();
const data = useDataStore();
const quiz = useQuizStore();
const auth = useAuthStore();

const CHAP_ORDER = ['导论', '第一章', '第二章', '第三章', '第四章', '第五章', '第六章', '第七章'];
const TYPE_NAME = { all: '全部题型', single: '单选题', multi: '多选题', judge: '判断题' };
const MODE_NAME = { seq: '顺序', rand: '乱序', undone: '未做', wrong: '错题', bookmark: '收藏' };
const RING_C = 2 * Math.PI * 40;

const greeting = computed(() => {
  const h = new Date().getHours();
  if (h < 6) return '夜深了';
  if (h < 11) return '早上好';
  if (h < 13) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
});
const displayName = computed(() => auth.user?.nickname || auth.user?.username || '');

const chapters = computed(() => data.chapters.slice().sort((a, b) => {
  const ia = CHAP_ORDER.indexOf(a.name);
  const ib = CHAP_ORDER.indexOf(b.name);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
}));

const types = computed(() => [
  { key: 'all', label: '全部题型', count: data.total },
  { key: 'single', label: '单选题', count: data.typeCounts.single },
  { key: 'multi', label: '多选题', count: data.typeCounts.multi },
  { key: 'judge', label: '判断题', count: data.typeCounts.judge },
]);

const modes = [
  { key: 'seq', label: '顺序作答' },
  { key: 'rand', label: '随机乱序' },
  { key: 'undone', label: '只做未做' },
  { key: 'wrong', label: '只做错题' },
  { key: 'bookmark', label: '只做收藏' },
];

const pool = computed(() => data.questions.filter((q) => {
  if (data.pref.chapter !== 'all' && q.chapter !== data.pref.chapter) return false;
  if (data.pref.type !== 'all' && q.type !== data.pref.type) return false;
  const m = data.pref.mode;
  if (m === 'undone' && data.isDone(q.id)) return false;
  if (m === 'wrong' && !(data.records[q.id] && data.records[q.id].wrong > 0)) return false;
  if (m === 'bookmark' && !data.bookmarks.includes(q.id)) return false;
  return true;
}));

const doneInPool = computed(() => pool.value.filter((q) => data.isDone(q.id)).length);
const acc = computed(() => (data.doneCount ? Math.round((data.correctCount / data.doneCount) * 100) : 0));
const mastery = computed(() => (data.total ? Math.round((data.correctCount / data.total) * 100) : 0));
const ringOffset = computed(() => RING_C * (1 - mastery.value / 100));

function sessionLabel(s) {
  return `${s.chapter === 'all' ? '全部章节' : s.chapter} · ${TYPE_NAME[s.type] || '全部题型'} · ${MODE_NAME[s.mode] || ''}`;
}
const resume = computed(() => {
  const s = quiz.session;
  if (!s || !s.queue || !s.queue.length) return null;
  const pos = Math.min(s.pos || 0, s.queue.length - 1);
  return { pos, total: s.queue.length, label: sessionLabel(s) };
});

const startLabel = computed(() => {
  if (!pool.value.length) return '该范围暂无题目';
  if (doneInPool.value >= pool.value.length) return `重新开始本组（${pool.value.length} 题）`;
  return '开 始 答 题';
});

function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function start() {
  const list = pool.value.slice();
  if (!list.length) {
    toast('该范围内没有题目');
    return;
  }
  let queue = list.map((q) => q.id);
  if (data.pref.mode === 'rand') queue = shuffle(queue);
  await quiz.start({ chapter: data.pref.chapter, type: data.pref.type, mode: data.pref.mode, queue });
  router.push('/quiz');
}
</script>

<template>
  <div>
    <section class="card hero-card">
      <div>
        <p class="eyebrow">2025—2026 学年第二学期</p>
        <h1 class="hero-title">{{ greeting }}{{ displayName ? '，' + displayName : '' }}</h1>
        <p class="hero-sub">马克思主义基本原理 · 客观题 {{ data.total }} 题</p>
      </div>
      <div class="ring" :title="'已答对 ' + data.correctCount + ' / ' + data.total + ' 题'">
        <svg viewBox="0 0 96 96" width="96" height="96" aria-hidden="true">
          <circle cx="48" cy="48" r="40" fill="none" stroke="#efe6da" stroke-width="8" />
          <circle
            cx="48" cy="48" r="40" fill="none" stroke="var(--accent)" stroke-width="8" stroke-linecap="round"
            :stroke-dasharray="RING_C" :stroke-dashoffset="ringOffset" transform="rotate(-90 48 48)"
            style="transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)"
          />
        </svg>
        <div class="ring-txt"><b>{{ mastery }}%</b><span>掌握</span></div>
      </div>
    </section>

    <div v-if="resume" class="resume" style="margin-top:14px" role="button" tabindex="0" @click="router.push('/quiz')" @keydown.enter="router.push('/quiz')">
      <span class="resume-ico"><Icon name="rotate" :size="19" /></span>
      <div class="resume-txt">
        <b>继续上次进度</b>
        <span>{{ resume.label }} · 第 {{ resume.pos + 1 }}/{{ resume.total }} 题</span>
      </div>
      <span class="go">继续<Icon name="chevron-right" :size="15" /></span>
    </div>

    <div class="card panel" style="margin-top:14px">
      <h2 class="sec-title">章节范围</h2>
      <div class="row">
        <button class="chip" :class="{ sel: data.pref.chapter === 'all' }" @click="data.setPref({ chapter: 'all' })">
          全部<small>{{ data.total }}</small>
        </button>
        <button
          v-for="c in chapters" :key="c.name" class="chip" :class="{ sel: data.pref.chapter === c.name }"
          @click="data.setPref({ chapter: c.name })"
        >
          {{ c.name }}<small>{{ c.total }}</small>
        </button>
      </div>
    </div>

    <div class="card panel">
      <h2 class="sec-title">题型</h2>
      <div class="row">
        <button
          v-for="t in types" :key="t.key" class="chip" :class="{ sel: data.pref.type === t.key }"
          @click="data.setPref({ type: t.key })"
        >
          {{ t.label }}<small>{{ t.count }}</small>
        </button>
      </div>
    </div>

    <div class="card panel">
      <h2 class="sec-title">练习方式</h2>
      <div class="row">
        <button
          v-for="m in modes" :key="m.key" class="chip" :class="{ sel: data.pref.mode === m.key }"
          @click="data.setPref({ mode: m.key })"
        >
          {{ m.label }}
        </button>
      </div>

      <div class="mini-stats">
        <div class="ms"><b>{{ pool.length }}</b><span>本组题量</span></div>
        <div class="ms"><b>{{ doneInPool }}</b><span>本组已做</span></div>
        <div class="ms"><b>{{ data.total - data.doneCount }}</b><span>全库剩余</span></div>
        <div class="ms"><b>{{ acc }}%</b><span>总正确率</span></div>
      </div>

      <button class="start" :disabled="!pool.length" @click="start">{{ startLabel }}</button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { useRouter } from 'vue-router';
import { useDataStore, normLetters } from '../stores/data';
import { useQuizStore } from '../stores/quiz';
import { toast, toastOk } from '../toast';
import Icon from '../components/Icon.vue';

const router = useRouter();
const data = useDataStore();
const quiz = useQuizStore();

const TYPE_NAME = { single: '单选题', multi: '多选题', judge: '判断题' };
const TYPE_CLS = { single: 't1', multi: 't2', judge: 't3' };

const q = computed(() => quiz.current);
const picked = ref('');
const revealed = ref(false);
const sheetOpen = ref(false);
const busy = ref(false);

const qkey = computed(() => (q.value && quiz.session ? `${quiz.session.pos}:${q.value.id}` : ''));
watch(qkey, () => {
  const cur = q.value;
  if (!cur) return;
  const a = quiz.answered[cur.id];
  picked.value = a ? a.sel : '';
  revealed.value = !!a;
}, { immediate: true });

const options = computed(() => {
  if (!q.value) return [];
  return Object.keys(q.value.options).sort().map((k) => ({ k, text: q.value.options[k] }));
});
const correct = computed(() => (q.value ? normLetters(q.value.answer) : ''));
const mine = computed(() => normLetters(picked.value));
const stemParts = computed(() => (q.value ? q.value.stem.split('（\u3000）') : []));

function optClass(k) {
  const cls = [];
  if (mine.value.includes(k)) cls.push('sel');
  if (!revealed.value) return cls;
  cls.push('locked');
  const isC = correct.value.includes(k);
  const isM = mine.value.includes(k);
  if (isC) cls.push('ok');
  else if (isM) cls.push('bad');
  else cls.push('dim');
  return cls;
}
function markText(k) {
  if (!revealed.value) return '';
  const isC = correct.value.includes(k);
  const isM = mine.value.includes(k);
  if (isC && isM) return '✓ 正确';
  if (isC) return '正确答案';
  if (isM) return '✗ 选错';
  return '';
}

function choose(k) {
  if (!q.value || revealed.value) return;
  if (q.value.type === 'multi') {
    picked.value = picked.value.includes(k)
      ? picked.value.replace(k, '')
      : (picked.value + k).split('').sort().join('');
  } else {
    picked.value = picked.value === k ? '' : k;
  }
}

const fb = computed(() => {
  if (!revealed.value || !q.value) return null;
  const ok = mine.value === correct.value;
  const ansTxt = q.value.type === 'judge'
    ? (correct.value === 'A' ? 'A · 正确' : 'B · 错误')
    : correct.value.split('').join('');
  const mineTxt = (picked.value || '').split('').join('') || '—';
  return { ok, ansTxt, mineTxt, note: q.value.type === 'multi' && !ok ? '多选题需全部选对才算正确' : '' };
});

async function confirm() {
  if (!q.value || busy.value || revealed.value) return;
  if (!picked.value) {
    toast('请先选择一个答案');
    return;
  }
  busy.value = true;
  try {
    const r = await data.submit(q.value.id, picked.value);
    await quiz.recordAnswer(q.value.id, picked.value, r.ok);
    revealed.value = true;
    if (r.movedOut) toastOk('已连续答对 2 次，移出错题本');
    else if (r.offline) toast('网络异常，已暂存本地，联网后自动同步', 'info', 2400);
  } catch (e) {
    if (e.status === 401) {
      router.replace('/login');
      return;
    }
    toast(e.message || '提交失败，请重试', 'error');
  } finally {
    busy.value = false;
  }
}

async function next() {
  if (!quiz.session) return;
  if (quiz.session.pos + 1 >= quiz.total) {
    await finish();
    return;
  }
  await quiz.go(quiz.session.pos + 1);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function prev() {
  if (quiz.session && quiz.session.pos > 0) {
    await quiz.go(quiz.session.pos - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}
async function finish() {
  const n = quiz.total;
  await quiz.finish();
  toastOk(`本组已完成，共 ${n} 题`, 2400);
  router.push('/stats');
}
async function jump(i) {
  await quiz.go(i);
  sheetOpen.value = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

const isBm = computed(() => !!q.value && data.bookmarks.includes(q.value.id));
async function toggleBm() {
  if (!q.value) return;
  const now = await data.toggleBookmark(q.value.id);
  toast(now ? '已收藏，可在「收藏」里重点复习' : '已取消收藏', now ? 'success' : 'info');
}

const sheet = computed(() => {
  if (!quiz.session) return [];
  return quiz.session.queue.map((id, i) => {
    const a = quiz.session.answered[id];
    let cls = '';
    if (a) cls = a.ok ? 'done' : 'err';
    else if (data.isDone(id)) cls = data.records[id].ok ? 'done' : 'err';
    if (i === quiz.session.pos) cls += ' cur';
    return { i, cls, n: i + 1 };
  });
});

const sheetStats = computed(() => {
  if (!quiz.session) return { done: 0, right: 0, wrong: 0 };
  let done = 0, right = 0, wrong = 0;
  Object.values(quiz.session.answered).forEach((a) => {
    done += 1;
    if (a.ok) right += 1; else wrong += 1;
  });
  return { done, right, wrong };
});

const qidxText = computed(() => {
  if (!quiz.session) return '';
  return `第 ${quiz.session.pos + 1} / ${quiz.total} 题 · 剩 ${quiz.remaining} 未掌握`;
});
const progressPct = computed(() => {
  if (!quiz.session || !quiz.total) return 0;
  return Math.round(((quiz.session.pos + 1) / quiz.total) * 100);
});

function onKey(e) {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (sheetOpen.value) {
    if (e.key === 'Escape') {
      sheetOpen.value = false;
      e.preventDefault();
    }
    return;
  }
  if (!q.value) return;
  const k = e.key.toUpperCase();
  if (/^[A-E]$/.test(k)) { choose(k); e.preventDefault(); return; }
  if (/^[1-5]$/.test(k)) {
    const o = options.value[parseInt(k, 10) - 1];
    if (o) choose(o.k);
    e.preventDefault();
    return;
  }
  if (e.key === 'Enter') {
    if (revealed.value) next(); else confirm();
    e.preventDefault();
    return;
  }
  if (e.key === 'ArrowRight' && revealed.value) next();
  if (e.key === 'ArrowLeft') prev();
}

onMounted(() => {
  window.addEventListener('keydown', onKey);
  if (!quiz.session) router.replace('/');
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <div>
    <div v-if="q" class="card qcard">
      <div class="qtop">
        <span class="tag" :class="TYPE_CLS[q.type]">{{ TYPE_NAME[q.type] }}</span>
        <span class="tag ch">{{ q.chapter }}</span>
        <button class="star" :class="{ on: isBm }" :aria-pressed="isBm" @click="toggleBm">
          <Icon :name="isBm ? 'star-fill' : 'star'" :size="15" />{{ isBm ? '已收藏' : '收藏' }}
        </button>
        <button class="icon-btn" style="height:30px;font-size:12.5px" :class="{ on: sheetOpen }" @click="sheetOpen = true">
          <Icon name="grid" :size="15" />答题卡
        </button>
        <span class="qidx mono">{{ qidxText }}</span>
      </div>
      <div class="qbar"><i :style="{ width: progressPct + '%' }"></i></div>

      <div class="qbody">
        <p class="qstem">
          <template v-for="(seg, i) in stemParts" :key="i">{{ seg }}<span v-if="i < stemParts.length - 1" class="blank">（　　）</span></template>
        </p>
        <div class="opts" :class="{ multi: q.type === 'multi' }">
          <button
            v-for="o in options" :key="o.k" type="button" class="opt" :class="optClass(o.k)"
            :aria-pressed="mine.includes(o.k)" @click="choose(o.k)"
          >
            <span class="k">{{ o.k }}</span>
            <span class="t">{{ o.text }}</span>
            <span v-if="markText(o.k)" class="mark">{{ markText(o.k) }}</span>
          </button>
        </div>
      </div>

      <div v-if="fb" class="feedback" :class="fb.ok ? 'good' : 'err'" role="status">
        <span class="fb-ico"><Icon :name="fb.ok ? 'check' : 'x'" :size="16" /></span>
        <div>
          <b>{{ fb.ok ? '回答正确' : '回答错误' }}</b>　你的答案 <span class="ans">{{ fb.mineTxt }}</span>　正确答案 <span class="ans">{{ fb.ansTxt }}</span>
          <span v-if="fb.note" class="note">　{{ fb.note }}</span>
        </div>
      </div>

      <div class="qfoot">
        <button class="btn ghost" :disabled="quiz.session.pos === 0" @click="prev">
          <Icon name="chevron-left" :size="16" />上一题
        </button>
        <button v-if="!revealed" class="btn primary" :disabled="!picked || busy" @click="confirm">
          {{ busy ? '提交中…' : '确认答案' }}
        </button>
        <button v-else class="btn primary" @click="next">
          {{ quiz.session.pos + 1 >= quiz.total ? '完成本组' : '下一题' }}<Icon name="chevron-right" :size="16" />
        </button>
        <div class="spacer"></div>
        <span class="hint"><kbd>A</kbd>–<kbd>E</kbd> 选择 · <kbd>Enter</kbd> 确认 / 下一题</span>
      </div>
    </div>

    <div v-else class="card">
      <div class="empty">
        <div class="big"><Icon name="inbox" :size="28" /></div>
        <b>当前没有进行中的练习</b>
        <span>回到首页选择范围，开始新的一组</span>
        <div style="margin-top:16px"><button class="btn primary" @click="router.push('/')">回到首页</button></div>
      </div>
    </div>

    <Teleport to="body">
      <Transition name="modal">
        <div v-if="sheetOpen" class="mask" @click.self="sheetOpen = false">
          <div class="sheet-panel" role="dialog" aria-modal="true" aria-label="答题卡">
            <div class="sheet-head">
              <b>答题卡</b>
              <span style="font-size:12.5px;color:var(--muted)">共 {{ quiz.total }} 题</span>
              <button class="x-btn" aria-label="关闭" @click="sheetOpen = false"><Icon name="x" :size="18" /></button>
            </div>
            <div class="sheet-legend">
              <span><i class="lg done"></i>答对</span>
              <span><i class="lg err"></i>答错</span>
              <span><i class="lg"></i>未答</span>
              <span><i class="lg cur"></i>当前</span>
            </div>
            <div class="sheet-grid">
              <button v-for="s in sheet" :key="s.i" class="sq" :class="s.cls" @click="jump(s.i)">{{ s.n }}</button>
            </div>
            <div class="sheet-foot">
              <span>已答 <b>{{ sheetStats.done }}</b></span>
              <span>答对 <b>{{ sheetStats.right }}</b></span>
              <span>答错 <b>{{ sheetStats.wrong }}</b></span>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

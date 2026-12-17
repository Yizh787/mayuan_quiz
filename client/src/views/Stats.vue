<script setup>
import { ref, computed, onMounted } from 'vue';
import { useDataStore } from '../stores/data';
import { toast, toastOk } from '../toast';
import { confirmDialog } from '../confirm';
import Icon from '../components/Icon.vue';

const data = useDataStore();
const loading = ref(true);
const TYPE_NAME = { single: '单选题', multi: '多选题', judge: '判断题' };

onMounted(async () => {
  try {
    await data.refreshStats();
  } catch (e) {
    toast(e.message || '加载失败', 'error');
  } finally {
    loading.value = false;
  }
});

const st = computed(() => data.stats);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const barCls = (p) => (p < 40 ? 'low' : p < 75 ? 'mid' : '');
const acc = computed(() => (st.value ? pct(st.value.overall.correct, st.value.overall.done) : 0));

async function resetAll() {
  const ok = await confirmDialog({
    title: '重置答题记录',
    message: '将清除全部答题记录与错题本，收藏保留。\n此操作不可恢复，确定继续吗？',
    confirmText: '重置',
    danger: true,
  });
  if (!ok) return;
  await data.clearRecords();
  await data.refreshStats();
  toastOk('答题记录已重置');
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">掌握情况</h1>
        <p class="page-sub" style="margin-top:4px">
          <template v-if="st">已做 {{ st.overall.done }}/{{ st.overall.total }} 题 · 答对 {{ st.overall.correct }} 题 · 正确率 {{ acc }}%</template>
          <template v-else>正在加载…</template>
        </p>
      </div>
    </div>

    <template v-if="st">
      <div class="stat-grid">
        <div class="stat-tile">
          <span class="si a"><Icon name="target" :size="18" /></span>
          <div><b>{{ st.overall.done }}/{{ st.overall.total }}</b><span>已做题数</span></div>
        </div>
        <div class="stat-tile">
          <span class="si g"><Icon name="award" :size="18" /></span>
          <div><b>{{ acc }}%</b><span>总正确率</span></div>
        </div>
        <div class="stat-tile">
          <span class="si r"><Icon name="book" :size="18" /></span>
          <div><b>{{ st.overall.wrong }}</b><span>错题本</span></div>
        </div>
        <div class="stat-tile">
          <span class="si y"><Icon name="bookmark" :size="18" /></span>
          <div><b>{{ st.overall.bookmarks }}</b><span>收藏</span></div>
        </div>
      </div>

      <div class="card st">
        <div class="bar-sec">
          <h3>按章节</h3>
          <div v-for="c in st.chapters" :key="c.name" class="st-row">
            <span class="nm">{{ c.name }}</span>
            <div class="track"><i :class="barCls(pct(c.correct, c.total))" :style="{ width: pct(c.correct, c.total) + '%' }"></i></div>
            <span class="num">{{ c.correct }}/{{ c.total }} · {{ pct(c.correct, c.total) }}%</span>
          </div>
        </div>
        <div class="bar-sec">
          <h3>按题型</h3>
          <div v-for="t in st.types" :key="t.type" class="st-row">
            <span class="nm">{{ TYPE_NAME[t.type] }}</span>
            <div class="track"><i :class="barCls(pct(t.correct, t.total))" :style="{ width: pct(t.correct, t.total) + '%' }"></i></div>
            <span class="num">{{ t.correct }}/{{ t.total }} · {{ pct(t.correct, t.total) }}%</span>
          </div>
        </div>
      </div>

      <div class="danger-zone">
        <p>重置会清除所有答题记录与错题本，收藏保留，不可恢复。</p>
        <button class="sbtn danger" @click="resetAll"><Icon name="rotate" :size="14" />重置答题记录</button>
      </div>
    </template>

    <div v-else-if="loading" class="card">
      <div class="empty"><div class="big"><Icon name="chart" :size="28" /></div><b>加载中…</b></div>
    </div>
  </div>
</template>

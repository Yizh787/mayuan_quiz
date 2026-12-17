<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useDataStore } from '../stores/data';
import { useQuizStore } from '../stores/quiz';
import { toast, toastOk } from '../toast';
import { confirmDialog } from '../confirm';
import Icon from '../components/Icon.vue';

const router = useRouter();
const data = useDataStore();
const quiz = useQuizStore();
const TYPE_NAME = { single: '单选题', multi: '多选题', judge: '判断题' };

const list = computed(() => data.bookmarks.map((id) => data.byId.get(id)).filter(Boolean));

function ansText(q) {
  return q.type === 'judge' ? (q.answer === 'A' ? '正确' : '错误') : q.answer;
}

async function startOne(id) {
  await quiz.start({ chapter: 'bookmark', type: 'all', mode: 'bookmark', queue: [id] });
  router.push('/quiz');
}
async function practiceAll() {
  const ids = list.value.map((q) => q.id);
  if (!ids.length) return;
  await quiz.start({ chapter: 'bookmark', type: 'all', mode: 'bookmark', queue: ids });
  router.push('/quiz');
}
async function remove(id) {
  await data.toggleBookmark(id);
  toast('已取消收藏');
}
async function clearAll() {
  if (!list.value.length) {
    toast('还没有收藏任何题目');
    return;
  }
  const ok = await confirmDialog({
    title: '清空收藏',
    message: `将取消全部 ${list.value.length} 道题的收藏标记，答题记录不受影响。`,
    confirmText: '清空',
    danger: true,
  });
  if (!ok) return;
  for (const q of list.value.slice()) await data.toggleBookmark(q.id);
  toastOk('收藏已清空');
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">收藏 / 标记</h1>
        <p class="page-sub" style="margin-top:4px">共 {{ list.length }} 题 · 标记不确定的题，回头重点看</p>
      </div>
      <div class="page-actions">
        <button class="sbtn" :disabled="!list.length" @click="practiceAll"><Icon name="rotate" :size="14" />重做收藏</button>
        <button class="sbtn danger" :disabled="!list.length" @click="clearAll"><Icon name="trash" :size="14" />清空</button>
      </div>
    </div>

    <div class="card">
      <div v-if="!list.length" class="empty">
        <div class="big"><Icon name="bookmark" :size="28" /></div>
        <b>还没有收藏任何题目</b>
        <span>答题时点击右上角「收藏」，把不确定的题标出来</span>
      </div>
      <div v-else class="wlist">
        <div v-for="q in list" :key="q.id" class="witem" role="button" tabindex="0" @click="startOne(q.id)" @keydown.enter="startOne(q.id)">
          <div class="n bm"><Icon name="star-fill" :size="15" /></div>
          <div class="body">
            <p>{{ q.stem.replace(/（\u3000）/g, '（　）') }}</p>
            <div class="meta">
              <span>{{ q.chapter }}</span>
              <span>{{ TYPE_NAME[q.type] }}</span>
              <span>正确答案 <b class="ans-ok">{{ ansText(q) }}</b></span>
            </div>
          </div>
          <div class="ops">
            <button class="sbtn" @click.stop="startOne(q.id)">重做</button>
            <button class="sbtn" @click.stop="remove(q.id)">移除</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

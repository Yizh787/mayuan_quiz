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

const list = computed(() => data.wrongIds
  .map((id) => ({ q: data.byId.get(id), rec: data.records[id] }))
  .filter((x) => x.q));

function ansText(q) {
  return q.type === 'judge' ? (q.answer === 'A' ? '正确' : '错误') : q.answer;
}
function shuffle(a) {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function startOne(id) {
  await quiz.start({ chapter: 'wrong', type: 'all', mode: 'wrong', queue: [id] });
  router.push('/quiz');
}
async function practiceAll() {
  const ids = list.value.map((x) => x.q.id);
  if (!ids.length) return;
  await quiz.start({ chapter: 'wrong', type: 'all', mode: 'wrong', queue: shuffle(ids) });
  router.push('/quiz');
}
async function remove(id) {
  await data.removeRecord(id);
  toastOk('已移出错题本');
}
async function clearAll() {
  if (!list.value.length) {
    toast('错题本已经是空的');
    return;
  }
  const ok = await confirmDialog({
    title: '清空错题本',
    message: `将移除全部 ${list.value.length} 道错题，并清除这些题的答题记录，不可恢复。`,
    confirmText: '清空',
    danger: true,
  });
  if (!ok) return;
  const ids = list.value.map((x) => x.q.id);
  for (const id of ids) await data.removeRecord(id);
  toastOk('错题本已清空');
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">错题本</h1>
        <p class="page-sub" style="margin-top:4px">共 {{ list.length }} 题 · 连续答对 2 次自动移出</p>
      </div>
      <div class="page-actions">
        <button class="sbtn" :disabled="!list.length" @click="practiceAll"><Icon name="rotate" :size="14" />重做错题</button>
        <button class="sbtn danger" :disabled="!list.length" @click="clearAll"><Icon name="trash" :size="14" />清空</button>
      </div>
    </div>

    <div class="card">
      <div v-if="!list.length" class="empty">
        <div class="big"><Icon name="book" :size="28" /></div>
        <b>错题本是空的</b>
        <span>答错的题目会自动收进来，连续答对 2 次后移出</span>
      </div>
      <div v-else class="wlist">
        <div v-for="it in list" :key="it.q.id" class="witem" role="button" tabindex="0" @click="startOne(it.q.id)" @keydown.enter="startOne(it.q.id)">
          <div class="n">{{ it.rec.wrong }}</div>
          <div class="body">
            <p>{{ it.q.stem.replace(/（\u3000）/g, '（　）') }}</p>
            <div class="meta">
              <span>{{ it.q.chapter }}</span>
              <span>{{ TYPE_NAME[it.q.type] }}</span>
              <span>正确答案 <b class="ans-ok">{{ ansText(it.q) }}</b></span>
              <span class="times">错 {{ it.rec.wrong }} 次</span>
            </div>
          </div>
          <div class="ops">
            <button class="sbtn" @click.stop="startOne(it.q.id)">重做</button>
            <button class="sbtn" @click.stop="remove(it.q.id)">移除</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

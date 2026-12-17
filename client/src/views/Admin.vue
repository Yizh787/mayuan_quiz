<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { api, post, put, patch, del } from '../api';
import { useDataStore } from '../stores/data';
import { useAuthStore } from '../stores/auth';
import { toast, toastOk, toastErr } from '../toast';
import { confirmDialog } from '../confirm';
import Icon from '../components/Icon.vue';

const data = useDataStore();
const auth = useAuthStore();
const TYPE_NAME = { single: '单选题', multi: '多选题', judge: '判断题' };
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

const tab = ref('questions');
const chapters = computed(() => data.chapters.map((c) => c.name));

/* ---------------- 题库列表 ---------------- */
const keyword = ref('');
const fChapter = ref('all');
const fType = ref('all');
const page = ref(1);
const pageSize = 12;

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return data.questions.filter((q) => {
    if (fChapter.value !== 'all' && q.chapter !== fChapter.value) return false;
    if (fType.value !== 'all' && q.type !== fType.value) return false;
    if (kw && !q.stem.toLowerCase().includes(kw) && String(q.id) !== kw) return false;
    return true;
  });
});
const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / pageSize)));
const paged = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize));
watch([keyword, fChapter, fType], () => { page.value = 1; });
watch(pageCount, (n) => { if (page.value > n) page.value = n; });

/* ---------------- 新增 / 编辑 ---------------- */
const editing = ref(null);
const editErr = ref('');
const saving = ref(false);

const optKeys = computed(() => (editing.value ? Object.keys(editing.value.options).sort() : []));

function openCreate() {
  editing.value = {
    id: null, chapter: chapters.value[0] || '导论', type: 'single', no: 0,
    stem: '', options: { A: '', B: '', C: '', D: '' }, answer: [],
  };
  editErr.value = '';
}
function openEdit(q) {
  editing.value = {
    id: q.id, chapter: q.chapter, type: q.type, no: q.no, stem: q.stem,
    options: { ...q.options }, answer: q.answer.split(''),
  };
  editErr.value = '';
}

watch(() => (editing.value ? editing.value.type : null), (t, old) => {
  const e = editing.value;
  if (!e) return;
  if (t === 'judge') {
    e.options = { A: '正确', B: '错误' };
    e.answer = e.answer.includes('A') || e.answer.includes('B') ? [e.answer[0]] : ['A'];
  } else if (old === 'judge') {
    e.options = { A: '', B: '', C: '', D: '' };
    e.answer = [];
  } else if (t === 'single' && e.answer.length > 1) {
    e.answer = [e.answer[0]];
  }
});

function pickAnswer(k) {
  const e = editing.value;
  if (!e) return;
  if (e.type === 'multi') {
    e.answer = e.answer.includes(k) ? e.answer.filter((x) => x !== k) : [...e.answer, k].sort();
  } else {
    e.answer = [k];
  }
}
function addOption() {
  const e = editing.value;
  const keys = optKeys.value;
  if (keys.length >= 5) return;
  e.options[LETTERS[keys.length]] = '';
}
function removeOption(k) {
  const e = editing.value;
  const keys = optKeys.value;
  if (keys.length <= 2) {
    editErr.value = '至少保留 2 个选项';
    return;
  }
  const idx = keys.indexOf(k);
  const texts = keys.map((x) => e.options[x]);
  texts.splice(idx, 1);
  const newAns = [];
  keys.forEach((key, i) => {
    if (i === idx) return;
    if (e.answer.includes(key)) newAns.push(LETTERS[i > idx ? i - 1 : i]);
  });
  const newOpts = {};
  texts.forEach((t, i) => { newOpts[LETTERS[i]] = t; });
  e.options = newOpts;
  e.answer = newAns.sort();
  editErr.value = '';
}

async function saveEdit() {
  const e = editing.value;
  if (!e) return;
  editErr.value = '';
  const payload = {
    chapter: e.chapter.trim(), type: e.type, no: Number(e.no) || 0, stem: e.stem.trim(),
    options: e.options, answer: e.answer.join(''),
  };
  if (!payload.chapter) { editErr.value = '请填写章节'; return; }
  if (!payload.stem) { editErr.value = '请填写题干'; return; }
  if (!payload.answer) { editErr.value = '请点击选项字母选择正确答案'; return; }
  if (e.type !== 'judge' && Object.values(e.options).some((v) => !String(v).trim())) {
    editErr.value = '选项内容不能为空';
    return;
  }
  saving.value = true;
  try {
    if (e.id) await put('/questions/' + e.id, payload);
    else await post('/questions', payload);
    const isEdit = !!e.id;
    editing.value = null;
    await data.load();
    toastOk(isEdit ? '已保存修改' : '已新增题目');
  } catch (err) {
    editErr.value = err.message || '保存失败';
  } finally {
    saving.value = false;
  }
}

async function removeQuestion(q) {
  const ok = await confirmDialog({
    title: `删除第 ${q.id} 题`,
    message: `${q.stem.slice(0, 46)}${q.stem.length > 46 ? '…' : ''}\n该题的答题记录与收藏会一并删除，不可恢复。`,
    confirmText: '删除',
    danger: true,
  });
  if (!ok) return;
  try {
    await del('/questions/' + q.id);
    await data.load();
    toastOk('已删除');
  } catch (e) {
    toastErr(e.message || '删除失败');
  }
}

/* ---------------- 批量导入 ---------------- */
const importOpen = ref(false);
const importText = ref('');
const importMode = ref('append');
const importErr = ref('');
const importing = ref(false);
const IMPORT_SAMPLE = `[
  {"chapter":"第一章","type":"single","no":1,"stem":"题干文字（　）","options":{"A":"选项A","B":"选项B","C":"选项C","D":"选项D"},"answer":"A"},
  {"chapter":"第一章","type":"multi","no":2,"stem":"多选题干（　）","options":{"A":"甲","B":"乙","C":"丙","D":"丁"},"answer":"ACD"},
  {"chapter":"第一章","type":"judge","no":3,"stem":"判断题干。","answer":"A"}
]`;

function openImport() {
  importOpen.value = true;
  importErr.value = '';
}
async function doImport() {
  importErr.value = '';
  let list;
  try {
    const parsed = JSON.parse(importText.value);
    list = Array.isArray(parsed) ? parsed : (parsed.questions || []);
  } catch (e) {
    importErr.value = 'JSON 解析失败：' + e.message;
    return;
  }
  if (!Array.isArray(list) || !list.length) {
    importErr.value = '请粘贴题目数组（格式见示例）';
    return;
  }
  if (importMode.value === 'replace') {
    const ok = await confirmDialog({
      title: '替换全部题目',
      message: '将清空现有全部题目、答题记录和收藏，再导入新题库。此操作不可恢复。',
      confirmText: '替换并导入',
      danger: true,
    });
    if (!ok) return;
  }
  importing.value = true;
  try {
    const r = await post('/questions/import', { questions: list, mode: importMode.value });
    importOpen.value = false;
    importText.value = '';
    await data.load();
    toastOk(`导入成功：${r.imported} 题，当前共 ${r.total} 题`, 2400);
  } catch (e) {
    importErr.value = e.message || '导入失败';
  } finally {
    importing.value = false;
  }
}

/* ---------------- 用户管理 ---------------- */
const users = ref([]);
const usersLoading = ref(false);

async function loadUsers() {
  usersLoading.value = true;
  try {
    const r = await api('/admin/users');
    users.value = r.users;
  } catch (e) {
    toastErr(e.message || '加载失败');
  } finally {
    usersLoading.value = false;
  }
}
onMounted(loadUsers);
watch(tab, (t) => { if (t === 'users') loadUsers(); });

function fmtTime(s) {
  if (!s) return '—';
  return s.slice(5, 16).replace('T', ' ');
}
function userAcc(u) {
  return u.done ? Math.round((u.correct / u.done) * 100) : 0;
}
function initialOf(u) {
  return (u.nickname || u.username || '?').slice(0, 1).toUpperCase();
}

async function toggleRole(u) {
  const role = u.role === 'admin' ? 'user' : 'admin';
  const ok = await confirmDialog({
    title: role === 'admin' ? '设为管理员' : '取消管理员',
    message: role === 'admin'
      ? `确定将「${u.nickname || u.username}」设为管理员？对方将可以管理题库和用户。`
      : `确定取消「${u.nickname || u.username}」的管理员权限？`,
    confirmText: '确定',
  });
  if (!ok) return;
  try {
    await patch('/admin/users/' + u.id, { role });
    await loadUsers();
    toastOk('角色已更新');
  } catch (e) {
    toastErr(e.message || '操作失败');
  }
}
async function removeUser(u) {
  const ok = await confirmDialog({
    title: '删除用户',
    message: `确定删除用户「${u.nickname || u.username}」（@${u.username}）？\n其全部答题记录、错题本与收藏将一并删除，不可恢复。`,
    confirmText: '删除用户',
    danger: true,
  });
  if (!ok) return;
  try {
    await del('/admin/users/' + u.id);
    await loadUsers();
    toastOk('用户已删除');
  } catch (e) {
    toastErr(e.message || '操作失败');
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1 class="page-title">管理后台</h1>
        <p class="page-sub" style="margin-top:4px">共 {{ data.total }} 题 · 可增删改、批量导入、管理用户</p>
      </div>
      <div class="page-actions">
        <button class="sbtn" @click="openCreate"><Icon name="plus" :size="14" />新增题目</button>
        <button class="sbtn" @click="openImport"><Icon name="upload" :size="14" />导入 JSON</button>
      </div>
    </div>

    <div class="seg" style="max-width:300px;margin-bottom:14px" role="tablist">
      <button type="button" role="tab" :class="{ on: tab === 'questions' }" @click="tab = 'questions'">题库管理</button>
      <button type="button" role="tab" :class="{ on: tab === 'users' }" @click="tab = 'users'">用户管理</button>
    </div>

    <!-- ============ 题库 ============ -->
    <div v-if="tab === 'questions'" class="card">
      <div class="toolbar">
        <div class="search-box">
          <span class="ico"><Icon name="search" :size="16" /></span>
          <input v-model="keyword" placeholder="搜索题干或题目 ID" aria-label="搜索题目" />
        </div>
        <select v-model="fChapter" aria-label="按章节筛选">
          <option value="all">全部章节</option>
          <option v-for="c in chapters" :key="c" :value="c">{{ c }}</option>
        </select>
        <select v-model="fType" aria-label="按题型筛选">
          <option value="all">全部题型</option>
          <option value="single">单选题</option>
          <option value="multi">多选题</option>
          <option value="judge">判断题</option>
        </select>
        <span class="count">筛选出 {{ filtered.length }} 题</span>
      </div>
      <div class="tbl-wrap">
        <table class="tbl">
          <thead>
            <tr><th>ID</th><th>章节</th><th>题型</th><th>题干</th><th>答案</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="q in paged" :key="q.id">
              <td class="mono">{{ q.id }}</td>
              <td style="white-space:nowrap">{{ q.chapter }}</td>
              <td style="white-space:nowrap">{{ TYPE_NAME[q.type] }}</td>
              <td class="stem" :title="q.stem">{{ q.stem }}</td>
              <td><b style="color:var(--ok)">{{ q.answer }}</b></td>
              <td style="white-space:nowrap">
                <button class="sbtn" @click="openEdit(q)"><Icon name="edit" :size="13" />编辑</button>
                <button class="sbtn danger" style="margin-left:6px" @click="removeQuestion(q)"><Icon name="trash" :size="13" />删除</button>
              </td>
            </tr>
            <tr v-if="!paged.length">
              <td colspan="6" style="text-align:center;color:var(--muted);padding:34px">没有符合条件的题目</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="pager">
        <span>第 {{ page }} / {{ pageCount }} 页</span>
        <button class="sbtn" :disabled="page <= 1" @click="page--">上一页</button>
        <button class="sbtn" :disabled="page >= pageCount" @click="page++">下一页</button>
      </div>
    </div>

    <!-- ============ 用户 ============ -->
    <div v-else class="card">
      <div class="toolbar">
        <span class="count">共 {{ users.length }} 位用户</span>
        <div class="spacer"></div>
        <button class="sbtn" :disabled="usersLoading" @click="loadUsers"><Icon name="rotate" :size="13" />刷新</button>
      </div>
      <div class="tbl-wrap">
        <table class="tbl">
          <thead>
            <tr><th>用户</th><th>角色</th><th>答题情况</th><th>时间</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="u in users" :key="u.id">
              <td>
                <div class="u-cell">
                  <span class="avatar-sm">{{ initialOf(u) }}</span>
                  <div class="un">
                    <b>{{ u.nickname || u.username }}</b>
                    <span>@{{ u.username }}</span>
                  </div>
                </div>
              </td>
              <td><span class="badge" :class="u.role === 'admin' ? 'adm' : 'usr'">{{ u.role === 'admin' ? '管理员' : '用户' }}</span></td>
              <td>
                <div class="u-stat">
                  <b>已做 {{ u.done }}</b> · 答对 {{ u.correct }} · 正确率
                  <span class="rate" :class="u.done ? (userAcc(u) >= 60 ? 'good' : 'bad') : ''">{{ u.done ? userAcc(u) + '%' : '—' }}</span>
                </div>
                <div class="u-sub">错题 {{ u.wrong }} · 收藏 {{ u.bookmarks }}</div>
              </td>
              <td class="u-time">
                <div>注册 {{ fmtTime(u.createdAt) }}</div>
                <div>最近 {{ fmtTime(u.lastLoginAt) }}</div>
              </td>
              <td style="white-space:nowrap">
                <template v-if="u.id !== (auth.user && auth.user.id)">
                  <button class="sbtn" @click="toggleRole(u)">{{ u.role === 'admin' ? '降为普通' : '设为管理员' }}</button>
                  <button class="sbtn danger" style="margin-left:6px" @click="removeUser(u)"><Icon name="trash" :size="13" />删除</button>
                </template>
                <span v-else style="font-size:12px;color:var(--muted)">当前账号</span>
              </td>
            </tr>
            <tr v-if="!users.length">
              <td colspan="5" style="text-align:center;color:var(--muted);padding:34px">{{ usersLoading ? '加载中…' : '暂无用户' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ============ 编辑弹窗 ============ -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="editing" class="mask" @click.self="editing = null">
          <div class="modal" role="dialog" aria-modal="true" :aria-label="editing.id ? '编辑题目' : '新增题目'">
            <div class="m-head">
              <b>{{ editing.id ? '编辑题目 #' + editing.id : '新增题目' }}</b>
              <button class="x-btn" aria-label="关闭" @click="editing = null"><Icon name="x" :size="18" /></button>
            </div>
            <div class="m-body">
              <div class="grid2">
                <div class="field">
                  <label>章节</label>
                  <input v-model="editing.chapter" list="chap-list" maxlength="20" placeholder="如：第一章" />
                </div>
                <div class="field">
                  <label>题型</label>
                  <select v-model="editing.type">
                    <option value="single">单选题</option>
                    <option value="multi">多选题</option>
                    <option value="judge">判断题</option>
                  </select>
                </div>
              </div>
              <datalist id="chap-list"><option v-for="c in chapters" :key="c" :value="c" /></datalist>

              <div class="field">
                <label>题干</label>
                <textarea v-model="editing.stem" rows="3" placeholder="用「（　）」表示填空处"></textarea>
              </div>

              <div class="field">
                <label>选项<span class="opt-tag">点左侧字母标记正确答案{{ editing.type === 'multi' ? '，可多选' : '' }}</span></label>
                <template v-if="editing.type === 'judge'">
                  <div v-for="k in ['A', 'B']" :key="k" class="opt-edit">
                    <button type="button" class="kk" :class="{ sel: editing.answer.includes(k) }" @click="pickAnswer(k)">{{ k }}</button>
                    <input :value="editing.options[k]" disabled />
                  </div>
                </template>
                <template v-else>
                  <div v-for="k in optKeys" :key="k" class="opt-edit">
                    <button type="button" class="kk" :class="{ sel: editing.answer.includes(k) }" @click="pickAnswer(k)">{{ k }}</button>
                    <input v-model="editing.options[k]" :placeholder="'选项 ' + k" maxlength="500" />
                    <button type="button" class="del" title="删除该选项" aria-label="删除该选项" @click="removeOption(k)"><Icon name="x" :size="16" /></button>
                  </div>
                  <button v-if="optKeys.length < 5" type="button" class="sbtn" @click="addOption"><Icon name="plus" :size="13" />添加选项</button>
                </template>
              </div>

              <div class="field" style="max-width:180px">
                <label>题号<span class="opt-tag">排序用，可留空</span></label>
                <input v-model.number="editing.no" type="number" min="0" />
              </div>

              <div v-if="editErr" class="form-err" role="alert"><Icon name="alert" :size="15" /><span>{{ editErr }}</span></div>
            </div>
            <div class="m-foot">
              <button class="btn sm" @click="editing = null">取消</button>
              <button class="btn sm primary" :disabled="saving" @click="saveEdit">{{ saving ? '保存中…' : '保存' }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>

    <!-- ============ 导入弹窗 ============ -->
    <Teleport to="body">
      <Transition name="modal">
        <div v-if="importOpen" class="mask" @click.self="importOpen = false">
          <div class="modal" role="dialog" aria-modal="true" aria-label="批量导入题目">
            <div class="m-head">
              <b>批量导入题目</b>
              <button class="x-btn" aria-label="关闭" @click="importOpen = false"><Icon name="x" :size="18" /></button>
            </div>
            <div class="m-body">
              <div class="field">
                <label>粘贴 JSON 数组</label>
                <textarea v-model="importText" rows="9" :placeholder="IMPORT_SAMPLE" style="font-family:ui-monospace,Consolas,monospace;font-size:12.5px"></textarea>
                <div class="tip">字段：chapter 章节、type（single / multi / judge）、no 题号、stem 题干、options 选项对象、answer 答案字母（判断题 A=正确 B=错误）</div>
              </div>
              <div class="field">
                <label>导入方式</label>
                <div class="row">
                  <button type="button" class="chip" :class="{ sel: importMode === 'append' }" @click="importMode = 'append'">追加到现有题库</button>
                  <button type="button" class="chip" :class="{ sel: importMode === 'replace' }" @click="importMode = 'replace'">替换全部（清空记录）</button>
                </div>
              </div>
              <div v-if="importErr" class="form-err" role="alert"><Icon name="alert" :size="15" /><span>{{ importErr }}</span></div>
            </div>
            <div class="m-foot">
              <button class="btn sm" @click="importOpen = false">取消</button>
              <button class="btn sm primary" :disabled="importing" @click="doImport">{{ importing ? '导入中…' : '开始导入' }}</button>
            </div>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

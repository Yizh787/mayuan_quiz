<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import { useDataStore } from '../stores/data';
import { useQuizStore } from '../stores/quiz';
import { confirmDialog } from '../confirm';
import Icon from './Icon.vue';

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const data = useDataStore();
const quiz = useQuizStore();

const pct = computed(() => (data.total ? Math.round((data.doneCount / data.total) * 100) : 0));
const initial = computed(() => (auth.user?.nickname || auth.user?.username || '?').slice(0, 1).toUpperCase());
const menuOpen = ref(false);

const navItems = computed(() => {
  const items = [
    { path: '/', label: '首页', icon: 'home' },
    { path: '/wrong', label: '错题本', icon: 'book', badge: data.wrongIds.length },
    { path: '/bookmarks', label: '收藏', icon: 'bookmark', badge: data.bookmarks.length },
    { path: '/stats', label: '统计', icon: 'chart' },
  ];
  if (auth.isAdmin) items.push({ path: '/admin', label: '管理', icon: 'shield' });
  return items;
});

function isActive(path) {
  return path === '/' ? route.path === '/' : route.path.startsWith(path);
}

function go(path) {
  menuOpen.value = false;
  router.push(path);
}

async function logout() {
  menuOpen.value = false;
  const ok = await confirmDialog({
    title: '退出登录',
    message: '确定要退出当前账号吗？进度已保存在服务器，下次登录可继续。',
    confirmText: '退出登录',
  });
  if (!ok) return;
  await auth.logout();
  data.reset();
  quiz.reset();
  router.replace('/login');
}

function onDocClick(e) {
  if (menuOpen.value && !(e.target instanceof Element && e.target.closest('.user-box'))) menuOpen.value = false;
}
function onKey(e) {
  if (e.key === 'Escape') menuOpen.value = false;
}
onMounted(() => {
  document.addEventListener('click', onDocClick);
  window.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick);
  window.removeEventListener('keydown', onKey);
});
</script>

<template>
  <header class="top">
    <div class="hd">
      <div class="brand" @click="go('/')" role="link" tabindex="0" @keydown.enter="go('/')">
        <span class="seal" aria-hidden="true">马</span>
        <div class="brand-text">
          <b class="b-full">马克思主义基本原理</b>
          <b class="b-short">马原刷题</b>
          <span v-if="data.total">客观题 · {{ data.total }} 题</span>
        </div>
      </div>

      <nav class="nav-pills" aria-label="主导航">
        <button
          v-for="it in navItems" :key="it.path" class="nav-pill" :class="{ active: isActive(it.path) }"
          :aria-current="isActive(it.path) ? 'page' : undefined" @click="go(it.path)"
        >
          {{ it.label }}<span v-if="it.badge" class="pill-badge">{{ it.badge }}</span>
        </button>
      </nav>

      <div class="hd-right">
        <div class="user-box">
          <button class="user-btn" :aria-expanded="menuOpen" aria-haspopup="menu" @click.stop="menuOpen = !menuOpen">
            <span class="avatar">{{ initial }}</span>
            <span class="u-name">{{ auth.user?.nickname || auth.user?.username }}</span>
            <span class="chev"><Icon name="chevron-down" :size="14" /></span>
          </button>
          <Transition name="pop">
            <div v-if="menuOpen" class="user-menu" role="menu">
              <div class="um-head">
                <b>{{ auth.user?.nickname || auth.user?.username }}</b>
                <span>@{{ auth.user?.username }} · {{ auth.isAdmin ? '管理员' : '普通用户' }}</span>
              </div>
              <button class="menu-item" role="menuitem" @click="go('/stats')"><Icon name="chart" :size="16" />我的统计</button>
              <button v-if="auth.isAdmin" class="menu-item" role="menuitem" @click="go('/admin')"><Icon name="shield" :size="16" />管理后台</button>
              <button class="menu-item danger" role="menuitem" @click="logout"><Icon name="logout" :size="16" />退出登录</button>
            </div>
          </Transition>
        </div>
      </div>
    </div>
    <div class="topbar"><i :style="{ width: pct + '%' }"></i></div>
  </header>

  <nav class="tabbar" aria-label="底部导航">
    <button
      v-for="it in navItems" :key="it.path" class="tab-item" :class="{ active: isActive(it.path) }"
      :aria-current="isActive(it.path) ? 'page' : undefined" @click="go(it.path)"
    >
      <span class="ti-ico"><Icon :name="it.icon" :size="20" /><span v-if="it.badge" class="ti-badge">{{ it.badge }}</span></span>
      <span>{{ it.label }}</span>
    </button>
  </nav>
</template>

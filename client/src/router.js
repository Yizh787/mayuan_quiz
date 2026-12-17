import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from './stores/auth';
import { useDataStore } from './stores/data';
import { useQuizStore } from './stores/quiz';

const routes = [
  { path: '/login', name: 'login', component: () => import('./views/Login.vue'), meta: { public: true } },
  { path: '/', name: 'home', component: () => import('./views/Home.vue'), meta: { auth: true } },
  { path: '/quiz', name: 'quiz', component: () => import('./views/Quiz.vue'), meta: { auth: true } },
  { path: '/wrong', name: 'wrong', component: () => import('./views/Wrong.vue'), meta: { auth: true } },
  { path: '/bookmarks', name: 'bookmarks', component: () => import('./views/Bookmarks.vue'), meta: { auth: true } },
  { path: '/stats', name: 'stats', component: () => import('./views/Stats.vue'), meta: { auth: true } },
  { path: '/admin', name: 'admin', component: () => import('./views/Admin.vue'), meta: { auth: true, admin: true } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 };
  },
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.ready) await auth.fetchMe();

  if (to.meta.public) {
    if (auth.user) return '/';
    return true;
  }
  if (!auth.user) {
    const query = to.fullPath && to.fullPath !== '/' ? { redirect: to.fullPath } : {};
    return { path: '/login', query };
  }
  if (to.meta.admin && auth.user.role !== 'admin') return '/';

  const data = useDataStore();
  if (!data.loaded) {
    try {
      await data.load();
      useQuizStore().restore(data.session);
    } catch (e) {
      if (e.status === 401) {
        auth.user = null;
        return '/login';
      }
      // 网络异常：允许进入页面，由页面自行提示
    }
  }
  return true;
});

export default router;

<script setup>
import { ref, reactive, computed, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import Icon from '../components/Icon.vue';

const router = useRouter();
const route = useRoute();
const auth = useAuthStore();

const mode = ref('login');
const form = reactive({ username: '', nickname: '', inviteCode: '', password: '', confirm: '' });
const error = ref('');
const loading = ref(false);
const showPw = ref(false);
const usernameEl = ref(null);

const isRegister = computed(() => mode.value === 'register');

function switchMode(m) {
  mode.value = m;
  error.value = '';
  nextTick(() => { if (usernameEl.value) usernameEl.value.focus(); });
}

async function submit() {
  error.value = '';
  const username = form.username.trim();
  const password = form.password;

  if (!username) {
    error.value = '请输入用户名';
    return;
  }
  if (!password) {
    error.value = '请输入密码';
    return;
  }
  if (isRegister.value) {
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      error.value = '用户名需为 3-20 位字母、数字或下划线';
      return;
    }
    if (!form.inviteCode.trim()) {
      error.value = '请输入邀请码';
      return;
    }
    if (password.length < 6) {
      error.value = '密码至少 6 位';
      return;
    }
    if (password !== form.confirm) {
      error.value = '两次输入的密码不一致';
      return;
    }
  }

  loading.value = true;
  try {
    if (mode.value === 'login') {
      await auth.login(username, password);
    } else {
      await auth.register({
        username,
        password,
        nickname: form.nickname.trim(),
        inviteCode: form.inviteCode.trim(),
      });
    }
    const redirect = typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
      ? route.query.redirect
      : '/';
    router.replace(redirect);
  } catch (e) {
    error.value = e.message || '操作失败，请重试';
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="auth-wrap">
    <div class="card auth-card">
      <div class="auth-logo">
        <span class="seal" aria-hidden="true">马</span>
        <div>
          <b>马克思主义基本原理</b>
          <span>2025—2026 学年第二学期 · 客观题题库</span>
        </div>
      </div>

      <h1 class="auth-title">{{ isRegister ? '创建账号' : '欢迎回来' }}</h1>
      <p class="auth-sub">{{ isRegister ? '填写信息完成注册，即可开始刷题' : '登录后继续你的复习进度' }}</p>

      <div class="seg" role="tablist">
        <button type="button" role="tab" :aria-selected="!isRegister" :class="{ on: !isRegister }" @click="switchMode('login')">登录</button>
        <button type="button" role="tab" :aria-selected="isRegister" :class="{ on: isRegister }" @click="switchMode('register')">注册</button>
      </div>

      <form novalidate @submit.prevent="submit">
        <div class="field">
          <label for="f-username">用户名</label>
          <div class="input-wrap">
            <span class="ico"><Icon name="user" :size="17" /></span>
            <input
              id="f-username" ref="usernameEl" v-model="form.username" autocomplete="username" maxlength="20"
              placeholder="3-20 位，字母 / 数字 / 下划线" autocapitalize="off" spellcheck="false"
            />
          </div>
        </div>

        <template v-if="isRegister">
          <div class="field">
            <label for="f-nick">昵称<span class="opt-tag">选填</span></label>
            <div class="input-wrap">
              <span class="ico"><Icon name="edit" :size="16" /></span>
              <input id="f-nick" v-model="form.nickname" maxlength="20" placeholder="显示在右上角，不填就用用户名" />
            </div>
          </div>
          <div class="field">
            <label for="f-invite">邀请码</label>
            <div class="input-wrap">
              <span class="ico"><Icon name="key" :size="17" /></span>
              <input id="f-invite" v-model="form.inviteCode" maxlength="32" placeholder="请输入邀请码" autocapitalize="off" spellcheck="false" />
            </div>
            <div class="tip">没有邀请码请联系管理员获取</div>
          </div>
        </template>

        <div class="field">
          <label for="f-pw">密码</label>
          <div class="input-wrap has-suffix">
            <span class="ico"><Icon name="lock" :size="17" /></span>
            <input
              id="f-pw" v-model="form.password" :type="showPw ? 'text' : 'password'" maxlength="64"
              :autocomplete="isRegister ? 'new-password' : 'current-password'" :placeholder="isRegister ? '至少 6 位' : '请输入密码'"
            />
            <span class="suffix">
              <button type="button" class="pw-toggle" :aria-label="showPw ? '隐藏密码' : '显示密码'" @click="showPw = !showPw">
                <Icon :name="showPw ? 'eye-off' : 'eye'" :size="17" />
              </button>
            </span>
          </div>
        </div>

        <div v-if="isRegister" class="field">
          <label for="f-pw2">确认密码</label>
          <div class="input-wrap">
            <span class="ico"><Icon name="lock" :size="17" /></span>
            <input id="f-pw2" v-model="form.confirm" :type="showPw ? 'text' : 'password'" maxlength="64" autocomplete="new-password" placeholder="再输入一次密码" />
          </div>
        </div>

        <div v-if="error" class="form-err" role="alert">
          <Icon name="alert" :size="15" /><span>{{ error }}</span>
        </div>

        <button class="start" type="submit" :disabled="loading" style="margin-top:6px;letter-spacing:1.5px">
          {{ loading ? '请稍候…' : (isRegister ? '注 册 并 登 录' : '登 录') }}
        </button>
      </form>

      <div class="auth-foot">
        进度、错题本与收藏保存在账号中，手机和电脑登录同一账号即可同步
      </div>
    </div>
  </div>
</template>

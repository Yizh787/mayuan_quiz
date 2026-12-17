<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import AppHeader from './components/AppHeader.vue';
import ConfirmDialog from './components/ConfirmDialog.vue';
import Icon from './components/Icon.vue';
import { toastState } from './toast';

const route = useRoute();
const isAuthPage = computed(() => route.path === '/login');
</script>

<template>
  <template v-if="isAuthPage">
    <router-view />
  </template>
  <template v-else>
    <AppHeader />
    <main class="wrap">
      <router-view v-slot="{ Component }">
        <transition name="fade" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
    </main>
  </template>

  <ConfirmDialog />

  <Teleport to="body">
    <Transition name="toast">
      <div v-if="toastState.show" class="toast" :class="toastState.type" role="status" aria-live="polite">
        <Icon v-if="toastState.type === 'success'" name="check" :size="15" />
        <Icon v-else-if="toastState.type === 'error'" name="alert" :size="15" />
        <span>{{ toastState.msg }}</span>
      </div>
    </Transition>
  </Teleport>
</template>

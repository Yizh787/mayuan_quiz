<script setup>
import { onMounted, onBeforeUnmount } from 'vue';
import { confirmState, settleConfirm } from '../confirm';
import Icon from './Icon.vue';

function onKey(e) {
  if (!confirmState.open) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    settleConfirm(false);
  } else if (e.key === 'Enter' && !confirmState.danger) {
    e.preventDefault();
    settleConfirm(true);
  }
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="confirmState.open" class="mask" @click.self="settleConfirm(false)">
        <div class="confirm" role="alertdialog" aria-modal="true" :aria-label="confirmState.title">
          <div class="confirm-ico" :class="{ danger: confirmState.danger }">
            <Icon :name="confirmState.danger ? 'alert' : 'help'" :size="22" />
          </div>
          <h3>{{ confirmState.title }}</h3>
          <p v-if="confirmState.message" class="confirm-msg">{{ confirmState.message }}</p>
          <div class="confirm-actions">
            <button class="btn" @click="settleConfirm(false)">{{ confirmState.cancelText }}</button>
            <button class="btn" :class="confirmState.danger ? 'danger-solid' : 'primary'" @click="settleConfirm(true)">
              {{ confirmState.confirmText }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

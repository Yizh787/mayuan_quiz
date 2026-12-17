import { reactive } from 'vue';

export const confirmState = reactive({
  open: false,
  title: '',
  message: '',
  confirmText: '确定',
  cancelText: '取消',
  danger: false,
  _resolve: null,
});

/**
 * 统一确认弹窗（替代 window.confirm）
 * const ok = await confirmDialog({ title, message, confirmText, danger })
 */
export function confirmDialog(opts = {}) {
  return new Promise((resolve) => {
    confirmState.open = true;
    confirmState.title = opts.title || '请确认';
    confirmState.message = opts.message || '';
    confirmState.confirmText = opts.confirmText || '确定';
    confirmState.cancelText = opts.cancelText || '取消';
    confirmState.danger = !!opts.danger;
    confirmState._resolve = resolve;
  });
}

export function settleConfirm(ok) {
  confirmState.open = false;
  const r = confirmState._resolve;
  confirmState._resolve = null;
  if (r) r(ok);
}

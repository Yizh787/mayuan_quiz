import { reactive } from 'vue';

export const toastState = reactive({ msg: '', type: 'info', show: false });
let timer = null;

/**
 * type: 'info' | 'success' | 'error'
 */
export function toast(msg, type = 'info', ms = 2000) {
  toastState.msg = msg;
  toastState.type = type;
  toastState.show = true;
  clearTimeout(timer);
  timer = setTimeout(() => { toastState.show = false; }, ms);
}

export const toastOk = (msg, ms) => toast(msg, 'success', ms);
export const toastErr = (msg, ms) => toast(msg, 'error', ms);

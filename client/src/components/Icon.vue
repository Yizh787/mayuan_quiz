<script setup>
defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 18 },
  stroke: { type: [Number, String], default: 1.8 },
});
</script>

<template>
  <svg
    :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    :stroke-width="stroke" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"
  >
    <template v-if="name === 'home'">
      <path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5" /><path d="M9.5 21v-6h5v6" />
    </template>
    <template v-else-if="name === 'book'">
      <path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2V5z" /><path d="M6 18h13v3H6a2 2 0 0 1 0-5" />
    </template>
    <template v-else-if="name === 'bookmark'">
      <path d="M6.5 3h11a1 1 0 0 1 1 1v17l-6.5-4.3L5.5 21V4a1 1 0 0 1 1-1z" />
    </template>
    <template v-else-if="name === 'chart'">
      <path d="M4 20V11" /><path d="M10 20V4" /><path d="M16 20v-6" /><path d="M21 20H3" />
    </template>
    <template v-else-if="name === 'shield'">
      <path d="M12 3l8 3v6c0 4.8-3.4 7.9-8 9-4.6-1.1-8-4.2-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" />
    </template>
    <template v-else-if="name === 'logout'">
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="M10 17l5-5-5-5" /><path d="M15 12H4" />
    </template>
    <template v-else-if="name === 'check'">
      <path d="M4.5 12.5l5 5L19.5 6.5" />
    </template>
    <template v-else-if="name === 'x'">
      <path d="M6 6l12 12" /><path d="M18 6L6 18" />
    </template>
    <template v-else-if="name === 'chevron-down'">
      <path d="M6 9l6 6 6-6" />
    </template>
    <template v-else-if="name === 'chevron-left'">
      <path d="M15 6l-6 6 6 6" />
    </template>
    <template v-else-if="name === 'chevron-right'">
      <path d="M9 6l6 6-6 6" />
    </template>
    <template v-else-if="name === 'search'">
      <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.6-3.6" />
    </template>
    <template v-else-if="name === 'plus'">
      <path d="M12 5v14" /><path d="M5 12h14" />
    </template>
    <template v-else-if="name === 'edit'">
      <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
    </template>
    <template v-else-if="name === 'trash'">
      <path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6.5 7l.9 13h9.2l.9-13" /><path d="M10 11v5" /><path d="M14 11v5" />
    </template>
    <template v-else-if="name === 'clock'">
      <circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.2 2" />
    </template>
    <template v-else-if="name === 'target'">
      <circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" />
    </template>
    <template v-else-if="name === 'star'">
      <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6z" />
    </template>
    <template v-else-if="name === 'star-fill'">
      <path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8L12 3.6z" fill="currentColor" />
    </template>
    <template v-else-if="name === 'user'">
      <circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </template>
    <template v-else-if="name === 'upload'">
      <path d="M12 16V4" /><path d="M7 9l5-5 5 5" /><path d="M4 20h16" />
    </template>
    <template v-else-if="name === 'rotate'">
      <path d="M20 12a8 8 0 1 1-2.4-5.7" /><path d="M20 4v5h-5" />
    </template>
    <template v-else-if="name === 'key'">
      <circle cx="8" cy="15" r="4" /><path d="M11 12l9-9" /><path d="M17 6l3 3" /><path d="M14 9l2 2" />
    </template>
    <template v-else-if="name === 'grid'">
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </template>
    <template v-else-if="name === 'alert'">
      <path d="M12 4l9 16H3L12 4z" /><path d="M12 10v4.5" /><path d="M12 17.5h.01" />
    </template>
    <template v-else-if="name === 'help'">
      <circle cx="12" cy="12" r="9" /><path d="M9.3 9.3a2.8 2.8 0 1 1 4.3 2.4c-.9.6-1.6 1.1-1.6 2.1" /><path d="M12 17h.01" />
    </template>
    <template v-else-if="name === 'eye'">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" />
    </template>
    <template v-else-if="name === 'eye-off'">
      <path d="M3 3l18 18" /><path d="M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3.3 3.9" /><path d="M6.6 7.6C4 9.2 2.5 12 2.5 12s3.5 6 9.5 6c1.5 0 2.9-.4 4.1-1" />
    </template>
    <template v-else-if="name === 'flame'">
      <path d="M12 3c1 3.5 5 5.2 5 9.5a5 5 0 0 1-10 0c0-1.6.6-2.9 1.5-4 .3 1.2 1 2 2 2.3C10.5 7.5 11 5 12 3z" />
    </template>
    <template v-else-if="name === 'award'">
      <circle cx="12" cy="9" r="6" /><path d="M8.5 14l-1.5 7 5-3 5 3-1.5-7" />
    </template>
    <template v-else-if="name === 'inbox'">
      <path d="M4 13l2.5-8h11L20 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-6z" /><path d="M4 13h5l1 2.5h4l1-2.5h5" />
    </template>
    <template v-else-if="name === 'lock'">
      <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /><path d="M12 15v2.5" />
    </template>
    <template v-else-if="name === 'arrow-right'">
      <path d="M4 12h15" /><path d="M13 6l6 6-6 6" />
    </template>
  </svg>
</template>

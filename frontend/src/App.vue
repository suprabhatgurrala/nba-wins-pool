<script setup lang="ts">
import { RouterView } from 'vue-router'
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
</script>

<template>
  <link rel="shortcut icon" type="image/png" href="/static/favicon.png" />
  <Toast class="max-w-[90vw] sm:max-w-md" />
  <!-- The note after closing the new design's banner, centered so it doesn't cover the menu it points to -->
  <Toast group="design-tip" position="top-center" class="max-w-[90vw] sm:max-w-md" />
  <ConfirmDialog />
  <RouterView />
</template>

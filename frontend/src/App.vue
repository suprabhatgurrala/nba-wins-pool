<script setup lang="ts">
import { RouterView } from 'vue-router'
import Toast from 'primevue/toast'
import ConfirmDialog from 'primevue/confirmdialog'
</script>

<template>
  <link rel="shortcut icon" type="image/png" href="/static/favicon.png" />
  <Toast class="max-w-[90vw] sm:max-w-md" />
  <!-- Notes about the design switch, centered so they don't cover the menu they point to -->
  <Toast group="design-tip" position="top-center" class="max-w-[90vw] sm:max-w-md" />
  <ConfirmDialog />
  <RouterView />
</template>

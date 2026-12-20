<script setup lang="ts">
import { useRouter } from 'vue-router'
import LiveDot from '@/components/common/LiveDot.vue'

const props = withDefaults(
  defineProps<{
    /** Where the banner goes; without it, clicking emits `click` instead. */
    to?: string
    label?: string
    showDot?: boolean
    dotColor?: string
    dotSize?: number
    trailingIcon?: string
    /** Show a close button, which emits `dismiss`. */
    dismissible?: boolean
  }>(),
  {
    label: 'Auction Live Now',
    showDot: true,
    dotColor: 'var(--p-red-500)',
    dotSize: 10,
    trailingIcon: 'pi pi-arrow-right',
  },
)

const emit = defineEmits<{ click: []; dismiss: [] }>()
const router = useRouter()
const go = () => (props.to ? router.push(props.to) : emit('click'))
const onKey = (e: KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    go()
  }
}
</script>

<template>
  <div
    class="relative cursor-pointer bg-primary text-primary-contrast py-2"
    role="link"
    tabindex="0"
    @click="go"
    @keydown="onKey"
  >
    <div class="flex items-center justify-center gap-3 text-p-primary-contrast">
      <LiveDot
        v-if="props.showDot"
        :size="props.dotSize"
        :color="props.dotColor"
        aria-label="Live"
      />
      <span class="font-bold">{{ props.label }}</span>
      <i :class="props.trailingIcon" aria-hidden="true"></i>
    </div>
    <button
      v-if="props.dismissible"
      type="button"
      class="absolute inset-y-0 right-0 flex items-center px-3 opacity-70 hover:opacity-100"
      aria-label="Close"
      @click.stop="emit('dismiss')"
      @keydown.stop
    >
      <i class="pi pi-times" aria-hidden="true"></i>
    </button>
  </div>
</template>

<script setup lang="ts">
import basketballUrl from '@/assets/icons/basketball.svg'
import trophyUrl from '@/assets/icons/trophy.svg'

// Drop-in replacement for the 🏀 / 🏆 emojis: sized in em so it scales with the
// surrounding text, and sits on the text baseline the way an emoji glyph does.
// Both SVGs use a square viewBox framed tightly around the artwork, so the two
// render at the same height with the same centre.
// Decorative by default; pass `label` where the icon carries meaning.
const props = defineProps<{ name: 'basketball' | 'trophy'; label?: string }>()

const SOURCES = { basketball: basketballUrl, trophy: trophyUrl } as const
</script>

<template>
  <img
    :src="SOURCES[props.name]"
    :alt="props.label ?? ''"
    :aria-hidden="props.label ? undefined : 'true'"
    draggable="false"
    class="inline-block h-[1em] w-[1em] select-none align-[-0.125em]"
  />
</template>

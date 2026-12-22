<script setup lang="ts">
/** Classic's "Try the new design (beta)" banner. Closing it on one page closes it on them all. */
import { useToast } from 'primevue/usetoast'
import TopBanner from '@/components/common/TopBanner.vue'
import { setting, switchDesign } from '@/v2/utils/prefs'

const props = defineProps<{
  /** The page to open in the new design. */
  path: string
  /** Where the new design can still be found, said once the banner is closed. */
  closedDetail: string
}>()

const toast = useToast()
const hidden = setting('hideDesignBanner')

function dismiss() {
  hidden.value = true
  toast.add({
    group: 'design-tip',
    severity: 'info',
    summary: 'Banner closed',
    detail: props.closedDetail,
    life: 6000,
  })
}
</script>

<template>
  <TopBanner
    v-if="!hidden"
    data-design-banner
    label="Try the new design (beta)"
    :show-dot="false"
    dismissible
    @click="switchDesign('new', path)"
    @dismiss="dismiss"
  />
</template>

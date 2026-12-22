/** Whether the screen is phone-sized: narrower than Tailwind's `sm`. */
import { useMediaQuery } from '@vueuse/core'

export const useIsPhone = () => useMediaQuery('(max-width: 639px)')

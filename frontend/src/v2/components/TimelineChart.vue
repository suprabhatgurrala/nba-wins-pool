<script setup lang="ts">
/**
 * v2 timeline chart in the redesign's style: dim gridlines, a glass tooltip, a slim zoom slider,
 * and no legend (RosterChips sit below instead). When some rosters are highlighted, the rest turn
 * gray, and highlighted lines get a soft gradient fill.
 */
import { computed, ref, watch } from 'vue'
import { onClickOutside, useMediaQuery, usePreferredReducedMotion } from '@vueuse/core'
import { use, graphic } from 'echarts/core'
import type { EChartsOption, SeriesOption } from 'echarts'
import VChart from 'vue-echarts'
import {
  DataZoomComponent,
  GridComponent,
  MarkLineComponent,
  TooltipComponent,
} from 'echarts/components'
import { LineChart } from 'echarts/charts'
import { LabelLayout } from 'echarts/features'
import { SVGRenderer } from 'echarts/renderers'
import { phoneChartLabels } from '@/v2/utils/prefs'

use([
  DataZoomComponent,
  GridComponent,
  LabelLayout,
  LineChart,
  MarkLineComponent,
  SVGRenderer,
  TooltipComponent,
])

export interface ChartLine {
  name: string
  color: string
  points: [number, number | null][]
}

const props = withDefaults(
  defineProps<{
    lines: ChartLine[]
    /** Names to highlight; empty highlights everyone. */
    highlighted: Set<string>
    /** How far back to show, in ms; null shows everything. */
    span: number | null
    formatValue: (v: number, name: string, t: number) => string
    formatAxisValue?: (v: number) => string
    stacked?: boolean
    yMax?: number
    /** Round the top of the y-axis up to a multiple of this. */
    yStep?: number
    hourly?: boolean
    /** Values run either side of zero: let the axis go negative. */
    signed?: boolean
    /** Draw a firm line at zero. Leave it out when a roster's own line runs along zero. */
    zeroLine?: boolean
    /**
     * Name each line at its right end, with this text after the name. Phones leave the names out, so
     * the lines get the full width, unless the menu's setting turns them on.
     */
    endLabel?: (v: number) => string
    /** Dates to mark with a dashed vertical line. */
    milestones?: { t: number; label: string }[]
  }>(),
  {
    formatAxisValue: undefined,
    stacked: false,
    yMax: undefined,
    yStep: undefined,
    hourly: false,
    signed: false,
    zeroLine: false,
    endLabel: undefined,
    milestones: undefined,
  },
)

const MUTED = '#3f3f46'
const reducedMotion = usePreferredReducedMotion()
const isPhone = useMediaQuery('(max-width: 639px)')
const showEndLabels = computed(() => !!props.endLabel && (!isPhone.value || phoneChartLabels.value))
const chart = ref<InstanceType<typeof VChart>>()

/**
 * On a touch screen the tooltip stays up after a tap, since no pointer ever leaves the chart; a
 * tap anywhere else on the page hides it and the crosshair. A mouse hides it by leaving.
 */
const root = ref<HTMLElement>()
onClickOutside(root, () => {
  chart.value?.dispatchAction({ type: 'hideTip' })
  chart.value?.dispatchAction({ type: 'updateAxisPointer', currTrigger: 'leave' })
})

const extent = computed(() => {
  let min = Infinity
  let max = -Infinity
  for (const l of props.lines)
    for (const [t] of l.points) {
      if (t < min) min = t
      if (t > max) max = t
    }
  return Number.isFinite(min) ? { min, max } : null
})

const window = computed(() => {
  const e = extent.value
  if (!e) return null
  return { start: props.span == null ? e.min : Math.max(e.min, e.max - props.span), end: e.max }
})

/** Follow the range picker without rebuilding the chart (keeps any pan the user made until then). */
watch(window, (w) => {
  if (w) chart.value?.dispatchAction({ type: 'dataZoom', startValue: w.start, endValue: w.end })
})

function fade(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}

const fmtDate = (v: number, o: Intl.DateTimeFormatOptions) => new Date(v).toLocaleString('en-US', o)

const option = computed<EChartsOption>(() => {
  const anyHighlighted = props.highlighted.size > 0
  const isLit = (name: string) => !anyHighlighted || props.highlighted.has(name)
  // Gray lines first so the lit ones draw on top (stacked areas keep their order).
  const ordered = props.stacked
    ? props.lines
    : [...props.lines].sort((a, b) => Number(isLit(a.name)) - Number(isLit(b.name)))

  const marks = [
    ...(props.zeroLine
      ? [
          {
            yAxis: 0,
            label: { show: false },
            lineStyle: { color: '#a1a1aa', width: 1.2, type: 'solid' as const },
          },
        ]
      : []),
    ...(props.milestones ?? []).map((m) => ({
      xAxis: m.t,
      label: { formatter: m.label, position: 'insideEndTop' as const, rotate: 0 },
    })),
  ]

  const series: SeriesOption[] = ordered.map((l, i) => {
    const lit = isLit(l.name)
    const color = lit ? l.color : MUTED
    return {
      type: 'line',
      name: l.name,
      data: l.points,
      color,
      showSymbol: false,
      connectNulls: true,
      sampling: 'lttb',
      z: lit ? 3 : 2,
      lineStyle: { width: props.stacked ? 1 : lit ? 2.2 : 1.2, color },
      emphasis: { disabled: true },
      ...(i === 0 &&
        marks.length && {
          markLine: {
            silent: true,
            symbol: 'none',
            animation: false,
            label: { color: '#a1a1aa', fontSize: 10 },
            lineStyle: { color: '#52525b', width: 1, type: 'dashed' as const },
            data: marks,
          },
        }),
      ...(props.endLabel && {
        endLabel: {
          show: showEndLabels.value,
          distance: 6,
          formatter: (p: any) => `{dot|●} {name|${l.name}} {value|${props.endLabel!(p.value[1])}}`,
          rich: {
            dot: { color, fontSize: 9 },
            name: { color: lit ? '#ffffff' : '#71717a', fontSize: 11, fontWeight: 600 },
            value: { color: lit ? '#a1a1aa' : '#71717a', fontSize: 11 },
          },
        },
        labelLayout: { moveOverlap: 'shiftY' as const },
      }),
      ...(props.stacked
        ? { stack: 'total', areaStyle: { color: lit ? fade(l.color, 0.6) : fade(MUTED, 0.5) } }
        : anyHighlighted && lit
          ? {
              areaStyle: {
                color: props.signed
                  ? fade(l.color, 0.14)
                  : new graphic.LinearGradient(0, 0, 0, 1, [
                      { offset: 0, color: fade(l.color, 0.2) },
                      { offset: 1, color: fade(l.color, 0) },
                    ]),
              },
            }
          : {}),
    }
  })

  const w = window.value
  const step = props.yStep
  const short = w ? w.end - w.start <= 2 * 24 * 3600 * 1000 : false

  return {
    animation: reducedMotion.value !== 'reduce',
    backgroundColor: 'transparent',
    series,
    grid: {
      left: 4,
      right: showEndLabels.value ? 92 : 8,
      top: props.milestones?.length ? 22 : 12,
      bottom: 44,
      containLabel: true,
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(24,24,27,0.72)',
      borderColor: 'rgba(255,255,255,0.08)',
      borderWidth: 1,
      padding: [8, 10],
      textStyle: { color: '#ffffff', fontSize: 12 },
      extraCssText: 'backdrop-filter: blur(10px); border-radius: 10px;',
      axisPointer: { type: 'line', lineStyle: { color: 'rgba(255,255,255,0.25)' } },
      formatter: (params: any) => {
        if (!Array.isArray(params) || !params.length) return ''
        const head = fmtDate(
          params[0].axisValue,
          props.hourly
            ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
            : { month: 'short', day: 'numeric' },
        )
        const colors = new Map(props.lines.map((l) => [l.name, l.color]))
        const rows = params
          .filter((p: any) => p.value?.[1] != null)
          .sort((a: any, b: any) => b.value[1] - a.value[1])
          .map(
            (p: any) =>
              `<div style="display:flex;gap:8px;align-items:center;opacity:${isLit(p.seriesName) ? 1 : 0.55}">` +
              `<span style="width:3px;height:10px;border-radius:2px;background:${colors.get(p.seriesName)}"></span>` +
              `<span style="flex:1">${p.seriesName}</span>` +
              `<b style="font-variant-numeric:tabular-nums">${props.formatValue(p.value[1], p.seriesName, p.value[0])}</b></div>`,
          )
        return `<div style="color:#a1a1aa;margin-bottom:4px">${head}</div>${rows.join('')}`
      },
    },
    dataZoom: [
      // Dragging the plot only moves the tooltip (tap or swipe through points); the slider
      // underneath pans. The mouse wheel still zooms on desktop.
      {
        type: 'inside',
        filterMode: 'weakFilter',
        startValue: w?.start,
        endValue: w?.end,
        moveOnMouseMove: false,
        moveOnMouseWheel: false,
        zoomOnMouseWheel: true,
      },
      {
        type: 'slider',
        filterMode: 'weakFilter',
        startValue: w?.start,
        endValue: w?.end,
        bottom: 6,
        height: 20,
        left: 8,
        right: 8,
        brushSelect: false,
        showDetail: false,
        borderColor: 'rgba(255,255,255,0.06)',
        backgroundColor: 'rgba(255,255,255,0.02)',
        fillerColor: 'rgba(255,255,255,0.08)',
        dataBackground: {
          lineStyle: { color: 'rgba(255,255,255,0.15)' },
          areaStyle: { color: 'rgba(255,255,255,0.04)' },
        },
        selectedDataBackground: {
          lineStyle: { color: 'rgba(255,255,255,0.3)' },
          areaStyle: { color: 'rgba(255,255,255,0.08)' },
        },
        handleStyle: { color: '#52525b', borderColor: '#a1a1aa' },
        moveHandleStyle: { color: 'rgba(255,255,255,0.12)' },
        emphasis: { moveHandleStyle: { color: 'rgba(255,255,255,0.25)' } },
      },
    ],
    xAxis: {
      type: 'time',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { show: false },
      axisLabel: {
        color: '#a1a1aa',
        fontSize: 10,
        hideOverlap: true,
        formatter: (v: number) =>
          fmtDate(
            v,
            short && props.hourly ? { hour: 'numeric' } : { month: 'numeric', day: 'numeric' },
          ),
      },
    },
    yAxis: {
      type: 'value',
      ...(!props.signed && { min: 0 }),
      ...(step && { max: (v: { max: number }) => Math.max(step, Math.ceil(v.max / step) * step) }),
      ...(props.yMax !== undefined && { max: props.yMax, interval: props.yMax / 4 }),
      splitNumber: 3,
      splitLine: { lineStyle: { color: '#27272a' } },
      axisLabel: {
        color: '#a1a1aa',
        fontSize: 10,
        ...(props.formatAxisValue && { formatter: props.formatAxisValue }),
      },
    },
  }
})
</script>

<template>
  <div ref="root">
    <v-chart ref="chart" :option="option" class="min-h-64 w-full sm:min-h-72" autoresize />
  </div>
</template>

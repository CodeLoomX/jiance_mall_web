<template>
  <section class="ops-sheet">
    <div class="ops-between">
      <h2>近 7 天</h2>
      <div class="legend">
        <span v-for="item in lines" :key="item.key"><i :style="{ background: item.color }" />{{ item.name }}</span>
      </div>
    </div>
    <div
      class="chart"
      ref="trendEl"
      role="img"
      :aria-label="trendLabel"
    ></div>
  </section>
  <section class="ops-sheet">
    <h2>业务分布</h2>
    <div class="distribution">
      <div class="donut">
        <div ref="donutEl" class="chart"></div>
        <div class="total">
          <strong>{{ count }}</strong
          >累计单据
        </div>
      </div>
      <div class="types">
        <span v-for="(item, i) in parts" :key="item.name"
          ><i :style="{ background: colors[i] }" />{{ item.name }}<b>{{ item.value }}</b></span
        >
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount } from '@vue/runtime-core'
import { use, init, type EChartsType } from 'echarts/core'
import { PieChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
use([PieChart, LineChart, GridComponent, TooltipComponent, SVGRenderer])
type Activity = { date: string; mockOrders: number; products: number; inquiries: number; registrations: number }
const props = defineProps<{
  salesOnly: boolean
  trend: Activity[]
  totals: { mockOrders: number; inquiries: number; registrations: number; visits: number; products: number }
}>()
const colors = ['#2865cb', '#179783', '#e0a442', '#8491b2', '#805fa9']
const lines = computed(() => [
  { key: 'inquiries', name: '咨询', color: colors[0] },
  { key: props.salesOnly ? 'products' : 'registrations', name: props.salesOnly ? '成交' : '报名', color: colors[1] },
  ...(props.totals.mockOrders ? [{ key: 'mockOrders', name: '模拟订单', color: colors[4] }] : [])
])
const trendLabel = computed(() => '近七天' + lines.value.map(item => item.name).join('、') + '次数')
const parts = computed(() => [
  { name: '咨询意向', value: props.totals.inquiries },
  { name: '课程报名', value: props.totals.registrations },
  { name: '到访预约', value: props.totals.visits },
  { name: '商品订单', value: props.totals.products },
  ...(props.totals.mockOrders ? [{ name: '模拟订单', value: props.totals.mockOrders }] : [])
])
const count = computed(() => parts.value.reduce((n, o) => n + Number(o.value), 0))
const trendEl = ref<HTMLDivElement>(),
  donutEl = ref<HTMLDivElement>()
let line: EChartsType, donut: EChartsType
const resize = new ResizeObserver(() => {
  line?.resize()
  donut?.resize()
})
function draw() {
  const style = getComputedStyle(trendEl.value!)
  const text = style.getPropertyValue('--muted').trim(),
    rule = style.getPropertyValue('--rule').trim()
  line.setOption({
    animation: false,
    color: colors,
    grid: { left: 32, bottom: 35, top: 25, right: 20 },
    tooltip: { trigger: 'axis', confine: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: props.trend.map((d: Activity) => d.date.slice(5).replace('-', '/')),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: text, margin: 14 }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      min: 0,
      splitNumber: 4,
      axisLabel: { color: text },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } }
    },
    series: lines.value.map(({ key, name, color }) => ({
      name,
      color,
      type: 'line',
      symbol: 'circle',
      symbolSize: 7,
      lineStyle: { width: 2.5 },
      data: props.trend.map((d: Activity) => d[key as keyof Activity])
    }))
  }, { replaceMerge: ['series'] })
  donut.setOption({
    animation: false,
    color: colors,
    tooltip: { trigger: 'item', confine: true, formatter: '{b} {c}（{d}%）' },
    series: [
      {
        type: 'pie',
        radius: ['70%', '93%'],
        stillShowZeroSum: false,
        label: { show: false },
        emphasis: { scale: false },
        data: count.value ? parts.value : [],
        emptyCircleStyle: { color: rule }
      }
    ]
  })
}
let theme: MutationObserver
onMounted(() => {
  line = init(trendEl.value!, undefined, { renderer: 'svg' })
  donut = init(donutEl.value!, undefined, { renderer: 'svg' })
  resize.observe(trendEl.value!)
  resize.observe(donutEl.value!)
  theme = new MutationObserver(draw)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  draw()
})
watch(() => props.trend, draw, { flush: 'post' })
onBeforeUnmount(() => {
  theme?.disconnect()
  resize.disconnect()
  line?.dispose()
  donut?.dispose()
})
</script>
<style scoped>
.ops-sheet {
  padding: 20px 24px 12px;
}
@container (max-width: 885px) {
  .ops-sheet {
    padding: 16px;
  }
}
.chart {
  height: 220px;
  width: 100%;
  min-width: 0;
}
.legend,
.legend span,
.types span {
  display: flex;
  gap: 7px;
  align-items: center;
  color: var(--muted);
  font-size: 13px;
}
.legend {
  flex-wrap: wrap;
  gap: 8px 14px;
}
i {
  width: 9px;
  height: 9px;
  border-radius: 50%;
}
.distribution {
  display: flex;
  gap: clamp(16px, 2vw, 32px);
  align-items: center;
  justify-content: center;
  min-height: 220px;
}
.donut {
  position: relative;
  width: min(47%, 182px);
  aspect-ratio: 1;
}
.donut .chart {
  position: absolute;
  inset: 0;
  height: 100%;
}
.total {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  color: var(--muted);
  pointer-events: none;
  font-size: 12px;
}
.total strong {
  font-size: clamp(18px, 2vw, 24px);
  color: var(--ink);
}
.types {
  display: grid;
  gap: 12px;
  min-width: 110px;
}
.types b {
  margin-left: auto;
  padding-left: 8px;
  font-size: 15px;
  color: var(--ink);
  font-weight: 550;
}
</style>

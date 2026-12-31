<template>
  <div ref="host" class="chart-host" role="img" :aria-label="description"></div>
</template>
<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onMounted, ref, watch } from '@vue/runtime-core'
import { use, init, type EChartsType } from 'echarts/core'
import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { SVGRenderer } from 'echarts/renderers'
import { yuan, type Bucket } from './revenue'
use([BarChart, LineChart, GridComponent, TooltipComponent, SVGRenderer])
const props = defineProps<{
  data: Bucket[]
  limit: number
  customers?: boolean
  selected?: number
  month?: number
}>()
const emit = defineEmits<{ select: [month: number] }>()
const host = ref<HTMLDivElement>()
let chart: EChartsType | undefined
let observer: ResizeObserver | undefined
const label = (i: number) => String(i + 1) + (props.month ? '日' : '月')
function summary(i: number) {
  const row = props.data[i]
  return props.customers
    ? ['新增 ' + row.additions + ' 人', '微信 ' + row.wechat + ' 人', '线下 ' + row.offline + ' 人']
    : ['净营收 ' + yuan(row.net), '收款 ' + yuan(row.receipts), '退款 ' + yuan(row.refunds), '收款订单 ' + row.orders + ' 笔']
}
const description = computed(() => props.data.slice(0, props.limit).map((_:Bucket,i:number) => label(i) + summary(i)[0]).join('，'))
function render() {
  if (!chart || !host.value?.clientWidth) return
  const small = host.value.clientWidth < 440
  const blue = '#2463cc'
  const green = '#008678'
  const orange = '#cf6028'
  const visible = props.data.slice(0, props.limit)
  const nonzero = visible.some((d:Bucket) => props.customers ? d.additions : d.net)
  const labels = props.data.map((_:Bucket, i:number) => label(i))
  const size = props.month ? 1 : 2
  const showValues = host.value.clientWidth >= 600
  const net = props.data.map((b:Bucket,i:number) => i >= props.limit ? null : b.net / 100)
  const color = (n: number, i: number) => n < 0 ? orange : props.selected === i + 1 ? '#15469f' : blue
  const series = props.customers
    ? ['wechat','offline'].map((key, j) => ({
        name: j ? '线下' : '微信', type: 'bar', stack: '新增', barMaxWidth: 24,
        itemStyle: { color: j ? '#94d7cc' : green },
        data: props.data.map((d:Bucket, i:number) => i >= props.limit ? null : j ? d.offline : d.wechat)
      }))
    : props.month
      ? [{ type: 'line', name: '净营收', symbol: 'circle', symbolSize: 6, showSymbol: false,
           lineStyle: { width: 2.5 }, itemStyle: { color: blue }, areaStyle: { color: 'rgba(51,123,227,.12)' }, data: net }]
      : [{ type: 'bar', name: '净营收', barMaxWidth: 34,
           label: { show:showValues, position:'top', color:'#365377',fontSize:12,
             formatter:({value}:{value:number})=>value>0 ? value>=10000 ? Number((value/10000).toFixed(1))+'万' : Number(value.toFixed(2)).toString() : '' },
           data: net.map((n:number|null, i:number) => n === null ? null : ({
             value:n, itemStyle: { color: color(n,i), borderRadius: n < 0 ? [0,0,4,4] : [4,4,0,0] }
           })) }]
  if (!nonzero && !visible.some((d:Bucket)=>!props.customers && (d.receipts || d.refunds))) {
    chart.clear()
    host.value.dataset.empty = props.customers ? '所选年份暂无新增客户' : '所选时段暂无收款或退款'
    return
  }
  delete host.value.dataset.empty
  chart.setOption({
    animationDuration: 260,
    textStyle: { fontFamily: getComputedStyle(host.value).fontFamily },
    grid: { top: 23, bottom: 8, left: 4, right: 10, containLabel: true },
    tooltip: {
      trigger: 'axis', confine: true, renderMode: 'richText',
      axisPointer: { type: props.month ? 'line' : 'shadow', shadowStyle: { color: '#eaf1fc' } },
      formatter: (params: { dataIndex: number }[]) => {
        const i = params[0]?.dataIndex
        if (i == null || i >= props.limit) return ''
        return [(props.month ? props.month + '月' : '') + label(i), ...summary(i)].join('\n')
      }
    },
    xAxis: {
      type: 'category', data: labels, axisTick: { show: false }, axisLine:{ lineStyle:{color:'#d6dfe9'},onZero:false },
      axisLabel: {
        formatter:(value:string)=> small && !props.month ? value.replace('月','') : value,
        interval: props.month ? (small ? 5 : 3) : 0, margin: 12, hideOverlap: true, fontSize:12,
        color: (_: string, i: number) => i >= props.limit ? '#acb5c3' : i+1 === props.selected ? blue : '#56667e'
      }
    },
    yAxis: {
      type:'value', splitNumber: 4, ...(nonzero ? {} : { min:0,max:4 }),
      minInterval:props.customers ? 1 : 0.01,
      axisLabel: { color:'#687a90', formatter:(n:number)=> Math.abs(n)>=10000 ? Number((n/10000).toFixed(size))+'万' : n.toLocaleString('zh-CN') },
      splitLine:{ lineStyle:{type:'dashed',color:'#e0e7f0'} }
    },
    series
  },true)
}
onMounted(() => {
  chart = init(host.value!, undefined, { renderer:'svg' })
  chart.getZr().on('click', (e) => {
    const point = [e.offsetX,e.offsetY]
    if (!chart || props.month || !chart.containPixel('grid',point)) return
    const i = Number(chart.convertFromPixel({xAxisIndex:0},e.offsetX))
    if (Number.isInteger(i) && i >= 0 && i < props.limit) emit('select', i+1)
  })
  observer = new ResizeObserver(() => {
    if (!host.value?.clientWidth) return
    chart?.resize()
    render()
  })
  observer.observe(host.value!)
  render()
})
watch(() => [props.data,props.limit,props.selected,props.month],render,{flush:'post'})
onActivated(() => chart?.resize())
onBeforeUnmount(() => { observer?.disconnect();chart?.dispose() })
</script>
<style scoped>
.chart-host { height: 214px; width: 100%; min-width: 0; position:relative }
.chart-host[data-empty]::after {content:attr(data-empty);position:absolute;inset:0;display:grid;place-items:center;color:var(--muted);background:var(--el-fill-color-lighter);font-size:14px}
</style>

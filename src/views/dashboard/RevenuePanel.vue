<template>
  <section class="revenue" v-loading="loading" aria-label="经营看板">
    <div class="ops-sheet ops-empty" v-if="failed">经营数据加载失败 <el-button @click="load(requested)">重试</el-button></div>
    <el-skeleton v-else-if="!report" :rows="9" animated />
    <template v-else-if="stats">
      <section class="ops-sheet totals">
        <div class="bar">
          <div class="tools">
            <el-date-picker type="year" value-format="YYYY" format="YYYY 年" aria-label="统计年份"
              :model-value="String(report.year)" :clearable="false" :editable="false"
              :disabled-date="(d: Date) => d.getFullYear() > currentYear || d.getFullYear() < 1900"
              @update:model-value="load(Number($event))" />
            <el-select v-model="month" aria-label="统计月份" class="months">
              <el-option v-for="n in monthLimit" :key="n" :label="n+' 月'" :value="n" />
            </el-select>
            <el-button v-if="report.year !== currentYear || month !== currentMonth" link type="primary" @click="reset">回到本月</el-button>
          </div>
          <div class="tools">
            <el-radio-group v-if="report.canSimulate" v-model="mock" aria-label="收款范围">
              <el-radio-button :value="false">实际收款</el-radio-button>
              <el-radio-button :value="true">模拟收款</el-radio-button>
            </el-radio-group>
            <el-popover placement="bottom-end" width="310" trigger="click">
              <template #reference><el-button link icon="InfoFilled">统计说明</el-button></template>
              按北京时间统计，数据截至 {{ report.today }}。净营收为收款减退款，两者分别按实际发生日期计入。待退款仍计入收款，撤销和未登记金额不计入。订单只统计有权限的业务。客户按当前有效档案计数，新增按建档日期统计。
            </el-popover>
          </div>
        </div>
        <div v-if="mock" class="note mock">模拟收款仅用于演练，未计入实际营收。客户数据仍按有效档案统计。</div>
        <div v-else-if="hasMock && !stats.annual.receipts && !stats.annual.refunds" class="note">
          {{ report.year }} 年暂无实际收款，有模拟订单。<el-button link type="primary" @click="mock=true">查看模拟收款 →</el-button>
        </div>
        <div class="overview">
          <div>
            <span>{{ report.year }} 年{{ prefix }}净营收</span>
            <strong :class="{ loss:stats.annual.net<0 }">{{ yuan(stats.annual.net) }}</strong>
            <small>收款 {{ yuan(stats.annual.receipts) }}<span>退款 {{ yuan(stats.annual.refunds) }}</span></small>
          </div>
          <div>
            <span>{{ month }} 月{{ prefix }}净营收</span>
            <strong :class="{ loss:stats.monthly.net<0 }">{{ yuan(stats.monthly.net) }}</strong>
            <small>收款 {{ yuan(stats.monthly.receipts) }}<span>退款 {{ yuan(stats.monthly.refunds) }}</span></small>
          </div>
          <div>
            <span>当前客户总数</span><strong>{{ totals.customers.toLocaleString() }}<em>人</em></strong>
            <small>全年新增 {{ stats.annual.additions }} 人<span>{{ month }} 月新增 {{ stats.monthly.additions }} 人</span></small>
          </div>
          <div>
            <span>{{ month }} 月{{ prefix }}收款订单</span><strong>{{ stats.monthly.orders }}<em>笔</em></strong>
            <small>平均每笔 {{ average }}<span>全年 {{ stats.annual.orders }} 笔</span></small>
          </div>
        </div>
      </section>
      <div class="plots">
        <section class="ops-sheet panel">
          <div class="ops-between"><h2>每月{{ prefix }}净营收 <i>元</i></h2><span class="hint" v-if="stats.annual.receipts || stats.annual.refunds">点击月份查看明细</span></div>
          <MetricChart :data="stats.months" :limit="monthLimit" :selected="month" @select="month=$event" />
          <div class="foot">
            <span v-if="peak">{{ peak }} 月净营收最高 <b>{{ yuan(stats.months[peak-1].net) }}</b></span>
            <span v-else>全年净营收 {{ yuan(stats.annual.net) }}</span>
            <span v-if="stats.annual.refunds">全年退款 {{ yuan(stats.annual.refunds) }}</span>
          </div>
        </section>
        <section class="ops-sheet panel">
          <div class="ops-between"><h2>每月新增客户 <i>人</i></h2><span class="legend">微信 <i></i> 线下</span></div>
          <MetricChart :data="stats.months" :limit="monthLimit" :selected="month" customers @select="month=$event" />
          <div class="foot"><span>{{ month }} 月新增 <b>{{ stats.monthly.additions }} 人</b></span><span>微信 {{ stats.monthly.wechat }} · 线下 {{ stats.monthly.offline }}</span></div>
        </section>
        <section class="ops-sheet panel">
          <div class="ops-between"><h2>{{ month }} 月每日{{ prefix }}净营收 <i>元</i></h2><span class="hint">{{ report.year }} 年 {{ month }} 月 1 日至 {{ dayLimit }} 日</span></div>
          <MetricChart :data="stats.days" :limit="dayLimit" :month="month" />
          <div class="foot"><span>{{ month }} 月收款 <b>{{ yuan(stats.monthly.receipts) }}</b></span><span>退款 {{ yuan(stats.monthly.refunds) }}</span></div>
        </section>
        <section class="ops-sheet panel">
          <div class="ops-between"><h2>{{ month }} 月{{ prefix }}收款构成</h2><span class="hint">按退款前收款金额</span></div>
          <div class="split">
            <div class="ring" role="img" :aria-label="'课程 '+ratio+'%，商品 '+other+'%'" :style="{background:ring}">
              <div><b>{{ stats.monthly.orders }}</b><span>收款笔数</span></div>
            </div>
            <div class="types">
              <div><span>课程 <b>{{ ratio }}%</b></span><strong>{{ yuan(stats.monthly.course) }}</strong></div>
              <div><span>商品 <b>{{ other }}%</b></span><strong>{{ yuan(stats.monthly.product) }}</strong></div>
            </div>
          </div>
          <div class="foot">{{ stats.monthly.receipts ? '本月合计 ' + yuan(stats.monthly.receipts) : '所选月份暂无收款' }}</div>
        </section>
      </div>
    </template>
  </section>
</template>
<script setup lang="ts">
import { ref, computed, watch, onMounted } from '@vue/runtime-core'
import { detail } from '@/api/business'
import { aggregate, yuan, type RevenueReport } from './revenue'
import MetricChart from './MetricChart.vue'
const props = defineProps<{ totals: { customers:number } }>()
const report = ref<RevenueReport>()
const mock = ref(false)
const prefix = computed(() => mock.value ? '模拟' : '')
const month = ref(0)
const loading = ref(false)
const failed = ref(false)
let requested: number | undefined
const currentYear = computed(() => Number(report.value?.today.slice(0,4)))
const currentMonth = computed(() => Number(report.value?.today.slice(5,7)))
const monthLimit = computed(() => report.value?.year === currentYear.value ? currentMonth.value : 12)
const stats = computed(() => report.value && month.value ? aggregate(report.value,month.value,mock.value) : undefined)
const dayLimit = computed(() => report.value?.year === currentYear.value && month.value === currentMonth.value
  ? Number(report.value.today.slice(-2)) : stats.value?.days.length || 0)
const hasMock = computed(() => report.value?.canSimulate && report.value.cash.some(r => Number(r.simulated)))
const peak = computed(() => {
  const entries = stats.value?.months.map(b=>b.net) || []
  const max = Math.max(0,...entries)
  return max ? entries.indexOf(max)+1 : 0
})
const average = computed(() => {
  const m = stats.value?.monthly
  return m?.orders ? yuan(Math.round(m.receipts/m.orders)) : '—'
})
const ratio = computed(() => {
  const m = stats.value?.monthly
  return m?.receipts ? Math.round(1000*m.course/m.receipts)/10 : 0
})
const other = computed(() => stats.value?.monthly.receipts ? Number((100-ratio.value).toFixed(1)) : 0)
const ring = computed(() => stats.value?.monthly.receipts
  ? 'conic-gradient(#2463cc '+ratio.value+'%, #008678 0)' : '#e8eef6')
function reset() {
  if (currentYear.value === report.value?.year) month.value = currentMonth.value
  else load()
}
let sequence = 0
async function load(year?:number) {
  const stamp = ++sequence
  requested = year
  loading.value = true
  try {
    const result = await detail<RevenueReport>('dashboard/revenue' + (year ? '?year='+year : ''))
    if (stamp !== sequence) return
    report.value = result
    if (!result.canSimulate) mock.value=false
    month.value = year ? Math.min(month.value || monthLimit.value,monthLimit.value) : currentMonth.value
    failed.value = false
  } catch {
    if (stamp === sequence) failed.value=true
  } finally {
    if (stamp === sequence) loading.value=false
  }
}
onMounted(()=>load())
watch(()=>props.totals,()=>load(report.value?.year))
</script>
<style scoped>
.revenue { margin-bottom:16px; color:var(--ink) }
.bar,.tools,.foot,.split {display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.bar,.foot {justify-content:space-between}
.totals {margin-bottom:16px}
.bar {padding:12px var(--ops-inset);border-bottom:1px solid var(--rule)}
.tools :deep(.el-date-editor.el-input) {width:132px}
.tools .months {width:95px}
.tools :deep(.el-button) {font-size:var(--ops-body); color:var(--muted)}
.note {display:flex;align-items:center;flex-wrap:wrap;background:#eaf3ff;color:#285291;border-radius:6px;padding:7px 16px;margin-bottom:0}
.note.mock {background:#fff4dc;color:#8c4c05;padding:11px 16px}
.overview {display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:16px 0;row-gap:16px}
.overview>div {padding:0 var(--ops-inset);display:flex;flex-direction:column;gap:4px;min-width:0}
.overview small span {display:inline-block}
.overview small span::before {content:"·";margin:0 6px}
.overview>div+div {border-left:1px solid var(--rule)}
.overview strong {font-size:clamp(24px,2vw,30px);line-height:1.35;font-weight:600;overflow-wrap:anywhere}
.overview>div:first-child strong {color:#1c58b5}
.overview strong.loss {color:#b34b21!important}
.overview em {font-size:14px;font-weight:400;margin-left:5px;font-style:normal}
.overview small,.foot,.hint,h2 i,.legend {font-size:var(--ops-caption);color:var(--muted);font-style:normal;font-weight:400}
.plots {display:grid;grid-template-columns:minmax(0,1.44fr) minmax(0,1fr);gap:16px}
.panel {min-width:0;padding:16px var(--ops-inset) 12px;display:flex;flex-direction:column}
.panel .ops-between {gap:4px 12px;margin-bottom:8px}
.panel h2 i {margin-left:4px}
.legend::before,.legend i,.types span::before {content:"";display:inline-block;width:9px;height:9px;border-radius:2px;background:#008678;margin-right:6px}
.legend i {background:#94d7cc;margin:0 2px 0 12px}
.foot {border-top:1px solid var(--rule);padding-top:11px;margin-top:10px;gap:4px}
.foot b {color:var(--ink);margin-left:4px}
.split {flex:1;justify-content:space-evenly;gap:18px;min-height:210px;padding:12px 0}
.ring {width:clamp(120px,12vw,174px);aspect-ratio:1;border-radius:50%;padding:17px;flex-shrink:0}
.ring>div {height:100%;display:grid;align-content:center;text-align:center;border-radius:50%;background:var(--el-bg-color);color:var(--muted);font-size:13px}
.ring b {display:block;color:var(--ink);font-size:24px;line-height:1.3}
.types {display:grid;gap:15px;min-width:110px}
.types span {display:flex;align-items:center;font-size:var(--ops-caption);color:var(--muted)}
.types span b {margin-left:auto}
.types div:first-child span::before {background:#2463cc}
.types strong {font-size:18px;overflow-wrap:anywhere}
@container (min-width:1031px) and (max-width:1120px) {
  .overview>div {padding:0 16px}
}
@container (max-width:1030px) {
  .overview {grid-template-columns:1fr 1fr}
  .overview>div:nth-child(3){border-left:0}
  .plots {grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container (max-width:805px) {
  .plots {grid-template-columns:minmax(0,1fr)}
  .panel {padding:14px}
  .overview strong {font-size:22px}
}
@container (max-width:440px) {
  .bar {padding:12px}
  .overview small {font-size:12px;line-height:18px}
  .overview small span {display:block}
  .overview small span::before {content:none}
  .overview>div {padding:0 10px}
  .tools {gap:6px;justify-content:space-between}
  .tools :deep(.el-date-editor.el-input) {width:117px}
  .tools .months {width:81px}
}
</style>

<template>
  <el-drawer
    v-model="open"
    class="ops ops-panel"
    size="min(100vw, 1020px)"
    title="访问统计"
    append-to-body
    destroy-on-close
    @open="start"
    @close="clear"
  >
    <div class="ops-actions traffic-filters">
      <el-radio-group :model-value="preset" aria-label="统计周期" @change="chooseRange">
        <el-radio-button v-for="days in periods" :key="days" :value="days">
          {{ days === 1 ? '今日' : '近 ' + days + ' 天' }}
        </el-radio-button>
      </el-radio-group>
      <el-date-picker
        type="daterange"
        v-model="dates"
        :clearable="false"
        :editable="false"
        :disabled-date="disabledDate"
        range-separator="至"
        value-format="YYYY-MM-DD"
        start-placeholder="访问开始"
        end-placeholder="访问结束"
        @change="search"
      />
      <span class="ops-muted">北京时间</span>
      <el-button icon="Refresh" :loading="loading" @click="load">刷新</el-button>
    </div>
    <div v-if="failed" class="ops-empty">统计加载失败 <el-button @click="load">重试</el-button></div>
    <div v-else v-loading="loading" class="traffic-content">
      <template v-if="result">
        <section class="ops-sheet metrics" aria-label="访客概览">
          <div>访客总数<strong>{{ result.summary.visitors }}</strong></div>
          <div>未登录访客<strong>{{ result.summary.guestVisitors }}</strong></div>
          <div>已登录访客<strong>{{ result.summary.memberVisitors }}</strong></div>
          <div>访问次数<strong>{{ result.summary.sessions }}</strong></div>
        </section>
        <p class="ops-muted">按访客编号去重，所选时段内登录过的访客计入已登录访客。</p>
        <header class="ops-between">
          <h2>访问明细</h2>
          <el-radio-group v-model="kind" aria-label="本次访问登录状态" @change="search">
            <el-radio-button value="all">全部</el-radio-button>
            <el-radio-button value="guest">未登录</el-radio-button>
            <el-radio-button value="member">已登录</el-radio-button>
          </el-radio-group>
        </header>
        <section class="ops-sheet">
          <table class="ops-table">
            <thead>
              <tr>
                <th style="width: 22%">访客</th>
                <th style="width: 16%">入口页面</th>
                <th style="width: 18%">开始访问</th>
                <th style="width: 18%">最后活动</th>
                <th>访问 IP</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in result.rows" :key="row.id">
                <td>
                  <div class="ops-name">{{ row.kind === 'member' ? row.memberName || '微信用户' : '访客 ' + row.visitorNo }}</div>
                  <small v-if="row.kind === 'member'">已登录 · 访客 {{ row.visitorNo }}</small>
                  <small v-else>未登录</small>
                </td>
                <td data-label="入口页面">{{ row.entryPage || '—' }}</td>
                <td data-label="开始访问">{{ row.startedAt || '—' }}</td>
                <td data-label="最后活动">{{ row.lastSeenAt || '—' }}</td>
                <td data-label="访问 IP">
                  <AccessIp :record-id="row.id" :masked="row.ip" :disclosure="disclosure" @toggle="toggleIp" />
                </td>
              </tr>
            </tbody>
          </table>
          <div v-if="!result.total" class="ops-empty">暂无访问记录</div>
          <footer class="ops-pages">
            <span>共 {{ result.total }} 条</span>
            <el-pagination
              v-model:current-page="page"
              v-model:page-size="size"
              :total="Number(result.total)"
              layout="sizes,prev,pager,next"
              :page-sizes="[10, 20, 50]"
              :pager-count="5"
              @change="load"
            />
          </footer>
        </section>
      </template>
    </div>
  </el-drawer>
</template>
<script setup lang="ts">
import { computed, onBeforeUnmount, onDeactivated, ref } from '@vue/runtime-core'
import { nowBJ } from '@/components/Operations/workspace'
import { customerTraffic, trafficIp, type TrafficQuery } from '@/api/business'
import AccessIp from './AccessIp.vue'
import { outsideTrafficWindow, trafficRange, useTraffic } from './traffic'

const open = defineModel<boolean>({ required: true })
const today = () => nowBJ().slice(0, 10)
const periods = [1, 7, 30]
const dates = ref(trafficRange(today(), 1))
const kind = ref<TrafficQuery['kind']>('all')
const preset = computed(() => periods.find(days => {
  const [from, to] = trafficRange(today(), days)
  return dates.value[0] === from && dates.value[1] === to
}))
const disabledDate = (day: Date) => outsideTrafficWindow(day, today())
const { result, loading, failed, page, size, disclosure, toggleIp, clear, load: fetchRows } =
  useTraffic(customerTraffic, trafficIp)
function load() {
  if (!open.value) return
  const [from, to] = dates.value
  return fetchRows({ from, to, kind: kind.value })
}
function search() {
  page.value = 1
  return load()
}
function chooseRange(days: string | number | boolean | undefined) {
  if (typeof days !== 'number' || !periods.includes(days)) return
  dates.value = trafficRange(today(), days)
  return search()
}
function start() {
  kind.value = 'all'
  chooseRange(1)
}
onBeforeUnmount(clear)
onDeactivated(() => {
  clear()
  open.value = false
})
</script>
<style scoped>
.traffic-filters {
  margin-bottom: 18px;
}
.traffic-filters :deep(.el-date-editor.el-input__wrapper) {
  width: min(275px, 100%);
  flex: none;
}
.traffic-filters .el-button {
  margin-left: auto;
}
.traffic-content {
  min-height: 270px;
  padding-bottom: 16px;
}
.traffic-content header {
  margin: 26px 0 12px;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  padding: 18px 0;
  margin-bottom: 8px;
  color: var(--muted);
}
.metrics > div {
  padding: 0 clamp(14px, 2vw, 24px);
}
.metrics > div + div {
  border-left: 1px solid var(--rule);
}
.metrics strong {
  display: block;
  margin-top: 4px;
  font-size: 25px;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.metrics > div:first-child strong {
  color: var(--el-color-primary);
}
@media (max-width: 740px) {
  .traffic-content {
    container-type: inline-size;
  }
  .ops-table td:last-child {
    text-align: left;
  }
  .metrics {
    grid-template-columns: repeat(2, 1fr);
    row-gap: 16px;
  }
  .metrics > div:nth-child(odd) {
    border: none;
  }
}
</style>

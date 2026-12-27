<template>
  <main class="ops dashboard">
    <header class="ops-header">
      <h1>{{ allowed ? '运营看板' : title }}</h1>
      <div v-if="allowed" class="ops-actions">
        <el-button v-if="mayOrders" @click="visit({ section: 'order', todo: '1' })">待处理订单</el-button>
        <el-button v-if="mayOrders" @click="visit({ section: 'inquiry', todo: '1' })">待处理申请</el-button>
        <el-button :loading="loading" aria-label="刷新" icon="Refresh" @click="refresh" />
      </div>
    </header>
    <section v-if="!allowed" class="ops-sheet">
      <h2>常用功能</h2>
      <div class="ops-actions" v-if="shortcuts.length">
        <el-button v-for="link in shortcuts" :key="link[1]" @click="router.push(link[1])">{{ link[0] }}</el-button>
      </div>
      <div v-else>通过左侧菜单进入已授权的功能。</div>
    </section>
    <section v-else-if="failed" class="ops-empty ops-sheet">
      统计加载失败 <el-button @click="refresh">重试</el-button>
    </section>
    <el-skeleton v-else-if="!data" :rows="10" animated />
    <template v-else>
      <section class="metrics ops-sheet">
        <div v-for="item in metrics" :key="item.label">
          <span>{{ item.label }}</span>
          <strong>{{ item.number }}</strong>
          <span>{{ item.summary || '今日 ' + item.today }}</span>
        </div>
      </section>
      <div class="row">
        <ActivityCharts :trend="data.trend" :totals="data.totals" :sales-only="salesOnly" />
        <section v-if="can('business:scope:course')" class="ops-sheet" :class="{ whole: !mayOrders }">
          <div class="ops-between">
            <h2>即将开班</h2>
            <el-button
              v-if="can('business:course:schedule:list')"
              link
              type="primary"
              @click="router.push('/business/schedule')"
              >开班计划</el-button
            >
          </div>
          <div v-if="!data.plans.length" class="ops-empty">暂无即将开班的班期</div>
          <div class="plan" v-for="plan in data.plans" :key="plan.id">
            <div class="ops-between">
              <strong>{{ plan.scheduleName }}{{ plan.name ? ' · ' + plan.name : '' }}</strong>
              <span>占用 {{ plan.enrolledCount + plan.mockCount }} / {{ plan.capacity }}</span>
            </div>
            <div class="track"><span :style="{ width: used(plan) + '%' }"></span></div>
            <div class="ops-between plan-meta">
              <span>{{ plan.startDate }} {{ plan.startTime?.slice(0, 5) || '时间待补全' }}</span>
              <span>
                <el-button
                  v-if="mayOrders && plan.registrations + plan.mockCount > 0"
                  type="primary"
                  link
                  @click="visit({ section: 'order', scheduleId: String(plan.id) })"
                  >报名 {{ plan.registrations }}</el-button
                >
                <template v-else>报名 {{ plan.registrations }}</template>
                <template v-if="plan.enrolledCount > plan.registrations">
                  ·
                  <el-button
                    v-if="mayRoster"
                    link
                    type="primary"
                    @click="router.push({ path: '/business/schedule', query: { rosterId: plan.id } })"
                    >待补名单 {{ plan.enrolledCount - plan.registrations }}</el-button
                  >
                  <template v-else>待补名单 {{ plan.enrolledCount - plan.registrations }}</template>
                </template>
                <template v-if="plan.mockCount"> · 模拟 {{ plan.mockCount }}</template>
              </span>
            </div>
          </div>
        </section>
        <section v-if="mayOrders" class="ops-sheet" :class="{ whole: !can('business:scope:course') }">
          <div class="ops-between">
            <h2>最新待办</h2>
            <el-button type="primary" link @click="visit({})">订单跟进</el-button>
          </div>
          <div v-if="!data.todos.length" class="ops-empty">暂无待办</div>
          <button
            type="button"
            class="todo"
            v-for="o in data.todos"
            :key="o.section + o.id"
            @click="
              visit({
                section: o.section,
                id: String(o.id),
                ...(o.status === 'callback' ? { due: '1' } : o.status === 'first_contact' ? { contact: '1' } : { todo: '1' })
              })
            "
          >
            <div>
              <strong>{{ o.itemName }}</strong
              ><span
                >{{ o.payMethod ? states[o.payMethod] : '联系申请' }} ·
                {{ (o.dueTime || o.updateTime).slice(5, 16) }}</span
              >
            </div>
            <span class="ops-status wait">{{ states[o.status] }}</span>
          </button>
        </section>
      </div>
    </template>
  </main>
</template>
<script setup lang="ts" name="Index">
import { computed, ref, onMounted, onActivated, onDeactivated } from '@vue/runtime-core'
import { useRouter } from 'vue-router'
import { can } from '@/components/Operations/workspace'
import { detail, money, states } from '@/api/business'
import ActivityCharts from './dashboard/ActivityCharts.vue'
interface Plan {
  id: number
  courseId?: number
  name: string
  scheduleName: string
  startDate: string
  startTime?: string
  capacity: number
  enrolledCount: number
  mockCount: number
  registrations: number
}
interface Overview {
  totals: {
    incomeFen: number
    registrations: number
    inquiries: number
    members: number
    customers: number
    todayCustomers: number
    offlineCustomers: number
    todayProducts: number
    products: number
    visits: number
    todayIncomeFen: number
    todayRegistrations: number
    todayInquiries: number
    todayMembers: number
  }
  plans: Plan[]
  trend: { date: string; products: number; registrations: number; inquiries: number }[]
  todos: {
    section: string
    dueTime?: string
    id: number
    itemName: string
    payMethod?: string
    updateTime: string
    status: string
  }[]
}
const title = import.meta.env.VITE_APP_TITLE
const allowed = can('dashboard:view'),
  mayOrders = can('business:order:list'),
  mayRoster = can('business:course:schedule:list', 'business:course:schedule:students', 'business:scope:course')
const router = useRouter()
const salesOnly = !can('business:scope:course') && can('business:scope:product')
const shortcuts = [
  ['开班计划', '/business/schedule', 'business:course:schedule:list'],
  ['认证课程', '/business/course', 'business:course:list'],
  ['产品商城', '/business/product', 'business:product:list'],
  ['订单跟进', '/trade/order', 'business:order:list'],
  ['客户档案', '/trade/customer', 'business:customer:list'],
  ['首页公告', '/content/notice', 'business:content:notice:list']
].filter((a) => can(a[2]))
const data = ref<Overview>(),
  loading = ref(false),
  failed = ref(false)
const metrics = computed(() => {
  const t = data.value!.totals
  return [
    { label: '累计实收', number: money(t.incomeFen), today: money(t.todayIncomeFen) },
    salesOnly
      ? { label: '商品成交', number: t.products, today: t.todayProducts }
      : { label: '课程报名', number: t.registrations, today: t.todayRegistrations },
    { label: '咨询意向', number: t.inquiries, today: t.todayInquiries },
    {
      label: '客户总数',
      number: t.customers,
      today: t.todayCustomers,
      summary: '微信 ' + t.members + ' · 线下 ' + t.offlineCustomers
    }
  ]
})
const used = (plan: Plan) => Math.min(100, (100 * (plan.mockCount + plan.enrolledCount)) / Math.max(plan.capacity, 1))
function visit(query: Record<string, string>) {
  router.push({ path: '/trade/order', query })
}
async function refresh() {
  if (!allowed || loading.value) return
  loading.value = true
  try {
    data.value = await detail<Overview>('dashboard/overview')
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
let returned = false
onMounted(refresh)
onDeactivated(() => {
  returned = true
})
onActivated(() => {
  if (returned) refresh()
})
</script>
<style scoped>
.ops-sheet {
  padding: 20px 24px;
}
.ops-sheet > h2 {
  margin-bottom: 12px;
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 18px;
}
.whole {
  grid-column: 1/-1;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin-bottom: 18px;
  padding: 22px 0;
}
.metrics > div {
  display: grid;
  gap: 5px;
  padding: 0 clamp(18px, 2vw, 32px);
  color: var(--muted);
}
.metrics > div + div {
  border-left: 1px solid var(--rule);
}
.metrics strong {
  color: var(--ink);
  font-size: clamp(22px, 2.1vw, 32px);
  font-weight: 600;
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}
.metrics > div:first-child strong {
  color: var(--el-color-primary);
}
.metrics span:last-child,
.todo div span,
.plan-meta {
  font-size: 13px;
  color: var(--muted);
}
.todo {
  display: flex;
  align-items: center;
  gap: 16px;
  justify-content: space-between;
  width: 100%;
  padding: 14px 0;
  text-align: left;
  border: 0;
  background: transparent;
  cursor: pointer;
  color: var(--ink);
  line-height: 1.6;
}
.todo + .todo {
  border-top: 1px solid var(--rule);
}
.todo div {
  display: grid;
  min-width: 0;
}
.todo strong {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.todo strong,
.plan strong {
  font-weight: 550;
}
.todo:hover strong {
  color: var(--el-color-primary);
}
.todo > span {
  flex-shrink: 0;
}
.plan {
  margin-top: 15px;
}
.plan .ops-between {
  gap: 6px;
}
.plan .el-button {
  min-height: 0;
  font-size: 13px;
}
.track {
  height: 6px;
  border-radius: 10px;
  margin: 8px 0 5px;
  background: var(--rule);
  overflow: hidden;
}
.track span {
  display: block;
  border-radius: 10px;
  background: #3b72ce;
  height: 100%;
}
@container (max-width: 885px) {
  .row {
    grid-template-columns: 1fr;
  }
  .ops-sheet:not(.metrics) {
    padding: 16px;
  }
  .metrics {
    grid-template-columns: 1.3fr 1fr;
    gap: 18px 0;
  }
  .metrics > div:nth-child(3) {
    border-left: 0;
  }
}
</style>

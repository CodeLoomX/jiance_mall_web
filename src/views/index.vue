<template>
  <main class="ops dashboard">
    <header class="ops-header">
      <h1>{{ allowed ? '运营总览' : title }}</h1>
      <div v-if="allowed" class="ops-actions">
        <el-radio-group v-if="mayOrders" v-model="analysis">
          <el-radio-button :value="false">当前待办</el-radio-button>
          <el-radio-button :value="true">经营分析</el-radio-button>
        </el-radio-group>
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
      <section v-if="!analysis" class="ops-sheet work-counts">
        <button v-for="item in workload" :key="item.title" @click="router.push(item.to)">
          <span>{{ item.title }}<el-icon><ArrowRight /></el-icon></span>
          <strong>{{ item.number }}</strong>
        </button>
      </section>
      <div class="scheduling-queues" v-if="!analysis && mayOrders && can('business:scope:course')">
        <span>排班跟进</span>
        <button @click="router.push('/teach/pending?queue=followed')">已联系待分班 <b>{{ data.totals.followedCount }}</b> ›</button>
        <button @click="router.push('/teach/pending?queue=noPlan')">暂无可用班级 <b>{{ data.totals.noPlanCount }}</b> ›</button>
      </div>
      <section v-if="analysis" class="metrics ops-sheet">
        <div v-for="item in metrics" :key="item.label">
          <span>{{ item.label }}</span>
          <strong>{{ item.number }}</strong>
          <span>{{ item.summary || '今日 ' + item.today }}</span>
        </div>
      </section>
      <div class="row">
        <ActivityCharts v-if="analysis" :trend="data.trend" :totals="data.totals" :sales-only="salesOnly" />
        <section v-if="(!analysis || !mayOrders) && can('business:scope:course')" class="ops-sheet" :class="{ whole: !mayOrders }">
          <div class="ops-between">
            <h2>即将开班</h2>
            <el-button
              v-if="can('business:course:schedule:list')"
              link
              type="primary"
              @click="router.push('/teach/schedule')"
              >班级管理</el-button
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
                  >{{ plan.registrations ? '报名 ' + plan.registrations : '模拟 ' + plan.mockCount }}</el-button
                >
                <template v-else>报名 {{ plan.registrations }}</template>
                <template v-if="plan.enrolledCount > plan.registrations">
                  ·
                  <el-button
                    v-if="mayRoster"
                    link
                    type="primary"
                    @click="router.push({ path: '/teach/schedule', query: { rosterId: plan.id } })"
                    >待补名单 {{ plan.enrolledCount - plan.registrations }}</el-button
                  >
                  <template v-else>待补名单 {{ plan.enrolledCount - plan.registrations }}</template>
                </template>
                <template v-if="plan.mockCount && (!mayOrders || plan.registrations)"> · 模拟 {{ plan.mockCount }}</template>
              </span>
            </div>
          </div>
        </section>
        <section v-if="!analysis && mayOrders" class="ops-sheet queue" :class="{ whole: !can('business:scope:course') }">
          <div class="ops-between">
            <h2>待处理事项</h2>
            <div class="ops-actions">
              <el-button v-if="sales" type="primary" link @click="router.push('/trade/inquiry?todo=1')">咨询跟进</el-button>
              <el-button v-if="can('business:scope:visit')" type="primary" link @click="router.push('/trade/visit')">接待日历</el-button>
            </div>
          </div>
          <div v-if="!data.todos.length" class="ops-empty">暂无待办</div>
          <button
            type="button"
            class="todo"
            v-for="o in data.todos"
            :key="o.section + o.id"
            @click="
              visit({
                section: o.section, kind: o.kind,
                id: String(o.id),
                ...(o.status === 'callback' ? { due: '1' } : o.status === 'first_contact' ? { contact: '1' } : { todo: '1' })
              })
            "
          >
            <div>
              <strong>{{ o.contactName }}　{{ o.itemName }}</strong
              ><span
                >{{ o.payMethod ? states[o.payMethod] : o.kind === 'visit' ? '到访预约' : '咨询跟进' }} ·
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
    mockOrders: number
    contactCount: number
    scheduleCount: number
    followedCount: number
    noPlanCount: number
    changeCount: number
    refundCount: number
    visitCount: number
  }
  plans: Plan[]
  trend: { date: string; mockOrders: number; products: number; registrations: number; inquiries: number }[]
  todos: {
    section: string
    contactName: string
    kind: string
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
const sales = can('business:scope:course') || can('business:scope:product')
const analysis = ref(!mayOrders)
const salesOnly = !can('business:scope:course') && can('business:scope:product')
const shortcuts = [
  ['学员排班', '/teach/pending', 'business:order:list'],
  ['到访预约', '/trade/visit', 'business:order:list'],
  ['咨询跟进', '/trade/inquiry', 'business:order:list'],
  ['班级管理', '/teach/schedule', 'business:course:schedule:list'],
  ['课程管理', '/business/course', 'business:course:list'],
  ['产品展示', '/content/product', 'business:product:list'],
  ['报名订单', '/business/order', 'business:order:list'],
  ['客户档案', '/trade/customer', 'business:customer:list'],
  ['首页公告', '/content/notice', 'business:content:notice:list']
].filter((a) => can(a[2]) && router.resolve(a[1]).matched.some(r => r.path === a[1]))
const data = ref<Overview>(),
  loading = ref(false),
  failed = ref(false)
const workload = computed(() => {
  const t = data.value!.totals
  return [
    { title: '待联系', number: t.contactCount, to: '/business/order?contact=1', visible: sales },
    { title: '待排班', number: t.scheduleCount, to: '/teach/pending', visible: can('business:scope:course') },
    { title: '调班申请', number: t.changeCount, to: '/business/order?reply=change', visible: can('business:scope:course') },
    { title: '到访待确认', number: t.visitCount, to: '/trade/visit?status=pending', visible: can('business:scope:visit') },
    { title: '退款待审', number: t.refundCount, to: '/business/order?pay=refunding', visible: sales }
  ].filter(item => item.visible)
})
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
  const { section, kind, ...params } = query
  const path = section === 'inquiry' ? kind === 'visit' ? '/trade/visit' : '/trade/inquiry' : '/business/order'
  router.push({ path, query: params })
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
.queue { order:-1 }
.scheduling-queues {display:flex;align-items:center;gap:8px 22px;flex-wrap:wrap;margin:-3px 0 15px;padding:0 6px;color:var(--muted);font-size:14px}
.scheduling-queues button {background:none;border:0;font:inherit;padding:5px 0;color:var(--el-color-primary);cursor:pointer}
.scheduling-queues b {margin:0 6px;font-variant-numeric:tabular-nums}
.ops-sheet.work-counts { display:flex; padding:16px 0; margin-bottom:18px; flex-wrap:wrap }
.work-counts button { flex:1; min-width:126px; padding:3px 22px; text-align:left; background:none; border:0; color:var(--ink); cursor:pointer; font:inherit }
.work-counts button + button { border-left:1px solid var(--rule) }
.work-counts span { display:flex; align-items:center; gap:7px; color:var(--muted) }
.work-counts button:hover span, .work-counts button:hover strong { color:var(--el-color-primary) }
.work-counts strong { font-size:27px; display:block; font-weight:600 }
@media(max-width:680px){ .work-counts button { flex-basis:50%; padding:6px 14px } }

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

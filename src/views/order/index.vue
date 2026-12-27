<template>
  <div class="ops-page">
    <Workspace
      title="订单跟进"
      :columns="[
        '项目 / 客户',
        '联系电话',
        orders ? '金额' : '类型',
        '状态',
        '跟进人',
        orders ? '收款 / 登记时间' : '申请时间'
      ]"
      :widths="['', '14%', '12%', '13%', '12%', '15%']"
      action-width="148px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      @search="search"
      @reset="clear"
      @load="load"
    >
      <template #actions>
        <el-radio-group v-model="section" @change="switchSection">
          <el-radio-button value="order">交易订单</el-radio-button>
          <el-radio-button value="inquiry">联系申请</el-radio-button>
        </el-radio-group>
        <el-button v-if="can('business:' + section + ':export')" icon="Download" @click="exportRows">导出</el-button>
        <el-button
          v-if="orders && !query.scheduleId && can(prefix + 'manual') && (can('business:scope:course') || can('business:scope:product'))"
          type="primary"
          icon="Plus"
          @click="startManual"
          >线下补录</el-button
        >
        <el-button icon="Refresh" aria-label="刷新" @click="load" />
      </template>
      <template #filters>
        <el-tag v-if="query.memberId" closable @close="forget('memberId')">客户 ID {{ query.memberId }}</el-tag>
        <el-tag v-if="query.scheduleId" closable @close="forget('scheduleId')">班期 ID {{ query.scheduleId }}</el-tag>
        <el-tag v-if="query.todo" closable @close="forget('todo')">待处理</el-tag>
        <el-input
          v-model.trim="query.keyword"
          clearable
          :placeholder="orders ? '订单号、项目、姓名、电话' : '项目、姓名、电话'"
          @clear="search"
        />
        <el-select v-if="!query.scheduleId" v-model="query.type" clearable placeholder="项目类型" @change="changeType">
          <el-option v-if="can('business:scope:course')" label="课程" value="course" />
          <el-option v-if="can('business:scope:product')" label="商品" value="product" />
          <el-option v-if="!orders && can('business:scope:visit')" label="到访预约" value="visit" />
        </el-select>
        <el-select
          v-if="
            !query.scheduleId &&
            query.type !== 'visit' &&
            (can('business:scope:course') || can('business:scope:product'))
          "
          class="ops-wide"
          v-model="itemKey"
          clearable
          filterable
          :placeholder="query.type ? '选择' + states[query.type] : '选择课程或商品'"
          @change="search"
          @visible-change="reloadItems"
        >
          <el-option v-for="item in itemOptions" :key="item.key" :value="item.key" :label="item.label" />
        </el-select>
        <el-select v-if="orders" v-model="query.method" clearable placeholder="订单渠道" @change="search">
          <el-option v-for="key in ['offline', 'mock']" :key="key" :label="states[key]" :value="key" />
        </el-select>
        <el-button class="more-filters" text @click="more = !more">{{
          more ? '收起筛选' : '更多筛选' + (moreCount ? '（' + moreCount + '）' : '')
        }}</el-button>
        <el-select
          v-if="orders"
          class="optional"
          :class="{ collapsed: !more }"
          v-model="query.pay"
          clearable
          placeholder="支付状态"
          @change="search"
        >
          <el-option
            v-for="key in ['unrecorded', 'paid', 'refunding', 'refunded', 'voided']"
            :key="key"
            :label="states[key]"
            :value="key"
          />
        </el-select>
        <el-select v-model="query.status" clearable :placeholder="orders ? '履约状态' : '跟进状态'" @change="search">
          <el-option
            v-for="key in statusOptions"
            :key="key"
            :label="key === 'pending' && query.type === 'visit' ? '待确认' : states[key]"
            :value="key"
          />
        </el-select>
        <el-date-picker
          v-model="dates"
          type="daterange"
          range-separator="至"
          start-placeholder="开始日期"
          end-placeholder="结束日期"
          value-format="YYYY-MM-DD"
          :editable="false"
          @change="search"
        />
        <el-input
          v-model.trim="query.actor"
          class="actor optional"
          :class="{ collapsed: !more }"
          clearable
          placeholder="跟进人"
          @clear="search"
        />
        <el-checkbox v-if="orders" v-model="query.contact" true-value="1" false-value="" @change="search"
          >待联系</el-checkbox
        >
        <el-checkbox
          class="optional"
          :class="{ collapsed: !more }"
          v-if="query.type !== 'visit'"
          v-model="query.due"
          true-value="1"
          false-value=""
          @change="search"
          >回访到期</el-checkbox
        >
        <el-checkbox
          v-model="query.unlinked"
          class="optional"
          :class="{ collapsed: !more }"
          true-value="1"
          false-value=""
          @change="search"
          >未关联客户</el-checkbox
        >
        <el-checkbox
          v-if="orders"
          v-model="query.historical"
          class="optional"
          :class="{ collapsed: !more }"
          true-value="1"
          false-value=""
          @change="search"
          >历史补录</el-checkbox
        >
      </template>
      <tr v-for="item in rows" :key="item.id">
        <td>
          <div class="ops-name">{{ item.itemName }}</div>
          <small
            >{{ item.name }}{{ !item.memberId ? ' · 访客' : ''
            }}{{ item.scheduleName ? ' · ' + item.scheduleName : '' }}</small
          >
          <small v-if="item.orderStatus === 'pending_schedule' && item.buyerRemark">{{ item.buyerRemark }}</small>
        </td>
        <td data-label="联系电话">{{ item.phone }}</td>
        <td :data-label="orders ? '金额' : '类型'">
          {{ orders ? orderAmount(item) : states[item.kind!]
          }}<small v-if="orders">{{ item.historical ? '历史补录' : states[item.payMethod] }}</small>
        </td>
        <td data-label="状态">
          <span class="ops-status" :class="{ live: item.payStatus === 'paid' || item.status === 'callback' }">{{
            recordStatus(item)
          }}</span>
          <small v-if="item.kind === 'visit'">{{ item.receptionTime?.slice(0, 16) || item.visitDate }}</small>
          <small v-if="item.payStatus === 'paid'">{{ states[item.orderStatus] }}</small>
        </td>
        <td data-label="跟进人">
          <span v-if="item.contactTask" class="ops-status wait">{{ item.contactTask === 'callback' ? '回访到期' : '待联系' }}</span>
          {{ item.actor || (item.contactTask ? '' : '—') }}<small v-if="item.nextTime">{{ item.nextTime.slice(5, 16) }}</small>
        </td>
        <td data-label="时间">
          {{ (item.payTime || item.createTime).slice(0, 16) }}
          <small v-if="orders && !item.payTime">登记时间</small>
        </td>
        <td>
          <el-button v-if="can(prefix + 'query')" link type="primary" @click="show(item.id)">{{
            item.contactTask && can(prefix + 'follow') ? '跟进' : '查看'
          }}</el-button>
          <el-button v-if="mayAssign && canFulfill(item) && item.orderStatus === 'pending_schedule'"
            link type="primary" @click="assignment?.start({ order: item })">排班</el-button>
        </td>
      </tr>
    </Workspace>
    <AssignStudents ref="assignment" @saved="refreshDetail" />
    <CustomerLink ref="link" @saved="refreshDetail" />
    <ManualOrder ref="manual" @saved="openRelated('order', $event)" />
    <el-drawer
      v-model="open"
      class="ops ops-panel"
      :title="orders ? '订单详情' : '联系申请'"
      size="min(100vw,620px)"
      destroy-on-close
      append-to-body
    >
      <template v-if="current">
        <div class="section-head">
          <h2>{{ current.itemName }}</h2>
          <span>{{ recordStatus(current) }}</span>
        </div>
        <dl>
          <template v-if="orders">
            <dt>订单编号</dt>
            <dd>{{ current.orderNo }}</dd>
            <dt>订单渠道</dt>
            <dd>{{ states[current.payMethod] }}</dd>
            <dt>订单金额</dt>
            <dd>
              {{ orderAmount(current) }}
              <RecordAmount
                v-if="actions.addAmount && canCorrect && can(prefix + 'manual', 'business:scope:' + current.bizType)"
                :key="current.id"
                :row="current"
                :disabled="busy"
                @saved="refreshDetail"
              />
            </dd>
            <template v-if="current.payTime">
              <dt>收款时间</dt>
              <dd>{{ current.payTime }}</dd>
            </template>
            <dt v-if="current.refundTime">退款时间</dt>
            <dd v-if="current.refundTime">{{ current.refundTime }}</dd>
            <template v-if="current.payMethod === 'offline'">
              <dt>登记时间</dt>
              <dd>{{ current.createTime }}{{ current.historical ? ' · 历史补录' : '' }}</dd>
              <template v-if="current.scheduleName"
                ><dt>名额来源</dt>
                <dd>
                  {{ current.snapshot?.counted ? '原有名额' : current.historical ? '补计人数' : '教务排班' }}
                </dd></template
              >
              <template v-if="current.sourceInquiryId"
                ><dt>来源</dt>
                <dd>
                  <el-button type="primary" link @click="openRelated('inquiry', current.sourceInquiryId)"
                    >联系申请 #{{ current.sourceInquiryId }}</el-button
                  >
                </dd></template
              >
            </template>
            <dt>办理状态</dt>
            <dd>{{ states[current.orderStatus] }}</dd>
          </template>
          <template v-if="current.linkedOrder"
            ><dt>成交订单</dt>
            <dd>
              <el-button type="primary" link @click="openRelated('order', current.linkedOrder.id)">{{
                current.linkedOrder.orderNo
              }}</el-button>
            </dd></template
          >
          <template v-if="current.buyerRemark"
            ><dt>订单备注</dt>
            <dd>{{ current.buyerRemark }}</dd></template
          >
          <dt>联系人</dt>
          <dd>
            {{ current.name }} ·
            <template v-if="current.memberId">
              <el-button
                v-if="can('business:customer:list', 'business:customer:query') && !current.customerArchived"
                link
                type="primary"
                @click="router.push({ path: '/trade/customer', query: { id: current.memberId } })"
                >客户 #{{ current.memberId }}</el-button
              >
              <span v-else>客户 #{{ current.memberId }}{{ current.customerArchived ? '（已归档）' : '' }}</span>
            </template>
            <template v-else>访客</template>
            <el-button
              v-if="!current.memberId && can('business:customer:link', 'business:customer:list')"
              link
              type="primary"
              @click="link?.start(current)"
              >关联客户</el-button
            >
          </dd>
          <dt>联系电话</dt>
          <dd>
            {{ current.phone }}
            <el-button v-if="can(prefix + 'phone') && current.phone.includes('*')" link type="primary" @click="reveal"
              >查看</el-button
            >
          </dd>
          <template v-if="current.scheduleName">
            <dt>初次安排</dt>
            <dd>
              {{ current.scheduleName }} · {{ current.startDate }} {{ current.startTime?.slice(0, 5) }} ·
              {{ current.location }}
            </dd>
            <template
              v-if="
                current.current &&
                (current.current.scheduleName !== current.scheduleName || current.current.startDate !== current.startDate ||
                  current.current.startTime !== current.startTime ||
                  current.current.location !== current.location)
              "
            >
              <dt>当前安排</dt>
              <dd>
                {{ current.current?.scheduleName }} · {{ current.current?.startDate }} {{ current.current?.startTime?.slice(0, 5) }} ·
                {{ current.current?.location }}
              </dd></template
            >
          </template>
          <template v-if="current.snapshot?.specs">
            <dt>购买配置</dt>
            <dd>
              1 {{ current.snapshot.unit }}
              <div v-for="(spec, i) in current.snapshot.specs" :key="i">{{ spec.name }} {{ spec.value }}</div>
            </dd>
            <template v-if="current.snapshot.deliveryDesc">
              <dt>交付方式</dt>
              <dd>{{ current.snapshot.deliveryDesc }}</dd>
            </template>
          </template>
          <template v-if="current.deliveryNote"
            ><dt>办理说明</dt>
            <dd>{{ current.deliveryNote }}</dd></template
          >
          <template v-if="current.visitDate"
            ><dt>预约日期</dt>
            <dd>{{ current.visitDate }}</dd></template
          >
          <template v-if="current.receptionTime">
            <dt>接待时间</dt>
            <dd>{{ current.receptionTime }}</dd>
            <dt>接待地址</dt>
            <dd>{{ current.receptionAddress }}</dd>
            <template v-if="current.receptionNote"
              ><dt>接待说明</dt>
              <dd>{{ current.receptionNote }}</dd></template
            >
          </template>
          <template v-if="current.detail"
            ><dt>需求</dt>
            <dd>{{ current.detail }}</dd></template
          >
        </dl>
        <Reception v-if="current.kind === 'visit'" :row="current" @saved="refreshDetail" />
        <div class="ops-actions" v-if="orders">
          <el-button
            v-if="actions.voidOrder && can(prefix + 'void') && canCorrect"
            :disabled="busy"
            @click="closeOffline(false)"
            >撤销补录</el-button
          >
          <el-button
            v-if="actions.refund && can(prefix + 'refund', prefix + 'manual') && canCorrect"
            :disabled="busy"
            @click="closeOffline(true)"
            >登记线下退款</el-button
          >
          <template v-if="current.payStatus === 'refunding' && can(prefix + 'refund')">
            <el-button type="primary" @click="processOrder('approve', '同意模拟退款')">同意退款</el-button>
            <el-button @click="processOrder('reject', '驳回退款')">驳回退款</el-button>
          </template>
          <template v-if="can(prefix + 'handle') && canFulfill(current)">
            <el-button v-if="mayAssign && current.orderStatus === 'pending_schedule'" type="primary"
              @click="assignment?.start({ order: current })">分配班级</el-button>
            <el-button v-if="mayAssign && current.orderStatus === 'scheduled' && current.current?.future &&
              current.assignedAt" @click="unassign(current)">取消排班</el-button>
            <el-button
              v-if="current.orderStatus === 'pending_confirm'"
              type="primary"
              @click="processOrder('schedule', '确认排班')"
              >确认排班</el-button
            >
            <el-button
              v-if="['scheduled', 'pending_delivery'].includes(current.orderStatus)"
              type="primary"
              :disabled="courseNotStarted"
              :title="courseNotStarted ? '尚未开班' : undefined"
              @click="processOrder('complete', current.bizType === 'course' ? '完成课程' : '确认交付')"
              >{{ current.bizType === 'course' ? '完成课程' : '确认交付' }}</el-button
            >
          </template>
        </div>
        <el-button
          v-if="
            !orders &&
            canFollow &&
            current.kind !== 'visit' &&
            current.itemId &&
            can(prefix + 'manual', prefix + 'follow')
          "
          type="primary"
          @click="manual?.start(current)"
          >登记成交</el-button
        >
        <div v-if="can(prefix + 'follow') && canFollow" class="follow">
          <h3>联系跟进</h3>
          <el-input type="textarea" :rows="3" maxlength="500" v-model.trim="note" placeholder="填写本次联系结果" />
          <div class="ops-actions">
            <el-select v-if="!orders" v-model="nextStatus" style="width: 115px">
              <el-option
                v-for="key in ['contacted', 'callback', 'closed']"
                :key="key"
                :label="states[key]"
                :value="key"
              />
            </el-select>
            <el-date-picker
              v-if="orders || nextStatus === 'callback'"
              v-model="nextTime"
              type="datetime"
              :editable="false"
              placeholder="下次回访"
              value-format="YYYY-MM-DD HH:mm:ss"
              style="width: 215px"
            />
            <el-button :loading="busy" @click="follow">保存跟进</el-button>
          </div>
        </div>
        <h3 class="history">处理记录</h3>
        <el-empty v-if="!current.events.length" description="暂无记录" :image-size="64" />
        <el-timeline>
          <el-timeline-item v-for="(event, i) in current.events" :key="i" :timestamp="event.createTime">
            {{ event.action }} · {{ event.actor }}
            <div v-if="event.detail">{{ event.detail }}</div>
            <div v-if="event.nextTime">下次回访 {{ event.nextTime }}</div>
          </el-timeline-item>
        </el-timeline>
      </template>
    </el-drawer>
  </div>
</template>
<script setup lang="ts" name="Order">
import { useRoute, useRouter } from 'vue-router'
import { useEventBus } from '@vueuse/core'
import { download } from '@/utils/request'
import { useTradeItems } from './useTradeItems'
import CustomerLink from '../customer/CustomerLink.vue'
import Reception from './Reception.vue'
import ManualOrder from './ManualOrder.vue'
import RecordAmount from './RecordAmount.vue'
import AssignStudents from './AssignStudents.vue'
import { canFulfill, offlineActions } from '@/utils/receipt'
import { computed, watch, onActivated, onDeactivated, onMounted, onUnmounted, ref } from '@vue/runtime-core'
import { ElMessageBox } from 'element-plus'
import Workspace from '@/components/Operations/Workspace.vue'
import { can, invalid, useWorkspace, confirmAction, nowBJ } from '@/components/Operations/workspace'
import {
  detail,
  list,
  send,
  money,
  orderAmount,
  states,
  recordStatus,
  type RecordRow,
  type Filters,
  type Member
} from '@/api/business'
const prefix = 'business:order:'
const reminders = useEventBus<'refresh' | 'open'>('order:contacts')
const route = useRoute()
const router = useRouter()
const path = route.path
const section = ref(route.query.section === 'inquiry' ? 'inquiry' : 'order')
const link = ref<InstanceType<typeof CustomerLink>>()
const assignment = ref<InstanceType<typeof AssignStudents>>()
const mayAssign = can(prefix + 'handle', 'business:scope:course', 'business:course:schedule:list')
async function unassign(row: RecordRow) {
  if (!(await confirmAction('将' + row.name + '移回待排班名单并释放名额，保留原订单？', '取消排班'))) return
  await run(async () => {
    await send('order/unassign', { scheduleId: row.scheduleId, version: row.current?.version, orderIds: [row.id] })
    if (open.value) await show(row.id)
  })
}
const manual = ref<InstanceType<typeof ManualOrder>>()
const orders = computed(() => section.value === 'order')
const dates = ref<string[]>([])
const more = ref(false)
const current = ref<RecordRow>()
const actions = computed(() => offlineActions(current.value))
const canFollow = computed(() =>
  orders.value
    ? current.value && canFulfill(current.value) && current.value.orderStatus !== 'completed'
    : current.value?.kind !== 'visit' && current.value?.status !== 'closed'
)
const courseNotStarted = computed(() => {
  const row = current.value
  if (!row || row.bizType !== 'course') return false
  const plan = row.current || row
  return !plan.startDate || plan.startDate + ' ' + (plan.startTime || '23:59:59') > nowBJ()
})
const canCorrect = computed(() => !current.value?.historical || can(prefix + 'history'))
async function refreshDetail() {
  if (open.value && current.value) await show(current.value.id)
  await load()
}
const filters = (q: Filters) => ({ ...q, from: dates.value?.[0], to: dates.value?.[1] })
function exportRows() {
  return download('/admin/' + section.value + '/export', filters(query.value), states[section.value] + '.xlsx', {
    timeout: 120000
  })
}
const note = ref(''),
  nextTime = ref(''),
  nextStatus = ref('contacted')
const { query, open, beginEdit, rows, page, size, total, loading, busy, failed, load, search, reset, run } =
  useWorkspace(
    (q: Filters) => list<RecordRow>(section.value, filters(q)),
    (): Filters => ({}),
    () => reloadItems()
  )
const { reloadItems, itemKey, itemOptions, selectedItem } = useTradeItems(query)
const moreCount = computed(
  () =>
    [query.value.pay, query.value.actor, query.value.due, query.value.historical, query.value.unlinked].filter(Boolean)
      .length
)
const statusOptions = computed(() => {
  if (orders.value) {
    const options = []
    if (query.value.type !== 'product' && can('business:scope:course')) {
      if (!query.value.scheduleId) options.push('pending_schedule')
      options.push('pending_confirm', 'scheduled')
    }
    if (!query.value.scheduleId && query.value.type !== 'course' && can('business:scope:product')) options.push('pending_delivery')
    return [...options, 'completed', 'refunded', 'voided']
  }
  if (query.value.type === 'visit') return ['pending', 'confirmed', 'arrived', 'cancelled', 'closed']
  const basic = ['pending', 'contacted', 'callback', 'closed']
  return !query.value.type && can('business:scope:visit') ? [...basic, 'confirmed', 'arrived', 'cancelled'] : basic
})
function changeType() {
  query.value.itemId = undefined
  query.value.status = undefined
  if (query.value.type === 'visit') query.value.due = undefined
  search()
}
function forget(key: 'memberId' | 'scheduleId' | 'todo') {
  delete query.value[key]
  search()
}
async function startManual() {
  const q = query.value
  const selected = selectedItem.value
  if (q.itemId && !selected) return invalid('请重新选择课程或商品')
  if (selected?.state === 'deleted') return invalid('已删除的项目仅可查历史单据，请更换项目后补录')
  if (selected?.state === 'offline' && !can(prefix + 'history')) return invalid('下架项目需要历史补录权限')
  let customer: Member | undefined
  if (q.memberId) {
    if (!can('business:customer:query', 'business:customer:list')) return invalid('请先清除客户筛选再登记')
    const active = beginEdit()
    customer = await detail<Member>('customer/' + q.memberId)
    if (!active() || q !== query.value) return
    if (customer.status !== '1') return invalid('该客户已停用，无法登记')
  }
  manual.value?.start(undefined, {
    customer,
    type: q.type,
    itemId: q.itemId ? Number(q.itemId) : undefined,
    historical: q.historical === '1' || selected?.state === 'offline'
  })
}
function switchSection() {
  const { itemId, type, memberId, scheduleId } = query.value
  beginEdit()
  dates.value = []
  current.value = undefined
  query.value = {
    memberId,
    itemId,
    type: itemId ? type : undefined,
    scheduleId: orders.value ? scheduleId : undefined
  }
  search()
}
function openRelated(area: string, id: number) {
  open.value = false
  section.value = area
  switchSection()
  if (can(prefix + 'query')) show(id)
}
function clear() {
  beginEdit()
  dates.value = []
  current.value = undefined
  reset()
}
async function show(id: number) {
  const here = beginEdit(),
    area = section.value
  const data = await detail<RecordRow>(area + '/' + id)
  if (!here() || area !== section.value) return
  current.value = data
  note.value = nextTime.value = ''
  nextStatus.value = 'contacted'
  open.value = true
}
async function closeOffline(refund: boolean) {
  const row = current.value!
  if (refund ? !actions.value.refund : !actions.value.voidOrder) return
  const result = await ElMessageBox.prompt(
    refund
      ? '请确认已在线下退回 ' + money(row.paidFen) + '，填写退款原因。登记仅更新记录。'
      : (row.payStatus === 'unrecorded' ? '确认撤销这笔订单' : '撤销后将扣除本单实收统计') +
          (row.scheduleName && !row.snapshot?.counted ? '并释放名额' : '') +
          '。请填写原因。',
    refund ? '登记线下退款' : '撤销补录',
    {
      confirmButtonText: refund ? '确认已退款' : '确认撤销',
      cancelButtonText: '取消',
      inputType: 'textarea',
      inputValidator: (v: string) => (!!v?.trim() && v.trim().length <= 300) || '请填写 1 至 300 字的原因'
    }
  ).catch(() => null)
  if (!result) return
  await run(
    async () => {
      await send('order/' + row.id + (refund ? '/offline-refund' : '/void'), { note: result.value.trim() })
      reminders.emit('refresh')
      if (open.value) await show(row.id)
    },
    refund ? '已登记退款' : '已撤销补录'
  )
}
async function reveal() {
  const row = current.value!
  const res = await send<{ phone: string }>(section.value + '/' + row.id + '/phone')
  if (res.data) row.phone = res.data.phone
}
async function processOrder(action: string, title: string) {
  const row = current.value!
  let text = ''
  if (action === 'approve') {
    if (!(await confirmAction('确认退回 ' + money(row.paidFen) + (row.scheduleName ? ' 并释放名额？' : '？'), title)))
      return
  } else {
    const prompt =
      action === 'reject'
        ? '驳回原因'
        : action === 'schedule'
          ? '上课通知（选填）'
          : row.bizType === 'product'
            ? '交付说明'
            : '完成说明（选填）'
    const result = await ElMessageBox.prompt(prompt, title, {
      confirmButtonText: title,
      cancelButtonText: '取消',
      inputType: 'textarea'
    }).catch(() => null)
    if (!result) return
    text = result.value?.trim() || ''
    if (!text && (action === 'reject' || row.bizType === 'product')) return invalid('请填写' + prompt)
  }
  return run(async () => {
    await send('order/' + row.id + '/' + action, { note: text })
    reminders.emit('refresh')
    if (open.value) await show(row.id)
  })
}
function follow() {
  if (!note.value) return invalid('请填写联系结果')
  if (!orders.value && nextStatus.value === 'callback' && !nextTime.value) return invalid('请选择回访时间')
  const next = orders.value || nextStatus.value === 'callback' ? nextTime.value : ''
  if (next && next <= nowBJ()) return invalid('下次回访时间应晚于当前时间')
  const id = current.value!.id
  return run(async () => {
    await send(section.value + '/' + id + '/follow', {
      note: note.value,
      status: nextStatus.value,
      nextTime: next
    })
    if (orders.value) reminders.emit('refresh')
    if (open.value) await show(id)
  })
}
function applyLink() {
  if (route.path !== path) return
  const q = route.query
  const type = (q.type === 'course' || q.type === 'product') && can('business:scope:' + q.type) ? q.type : undefined
  beginEdit()
  open.value = false
  current.value = undefined
  section.value = q.section === 'inquiry' ? 'inquiry' : 'order'
  dates.value = []
  const n = (v: unknown) => (typeof v === 'string' && /^[1-9][0-9]*$/.test(v) ? v : undefined)
  query.value = {
    memberId: n(q.memberId),
    type,
    itemId: type ? n(q.itemId) : undefined,
    scheduleId: orders.value ? n(q.scheduleId) : undefined,
    status: orders.value && q.status === 'pending_schedule' ? 'pending_schedule' : undefined,
    contact: orders.value && q.contact === '1' ? '1' : undefined,
    todo: q.todo === '1' ? '1' : undefined
  }
  if (!orders.value && q.status === 'pending') query.value.status = 'pending'
  more.value = q.due === '1'
  if (q.due === '1') query.value.due = '1'
  page.value = 1
  if (n(q.id) && can(prefix + 'query')) show(Number(q.id))
}
applyLink()
reminders.on(event => {
  if (event === 'open' && route.path === path) {
    applyLink()
    load()
  }
})
watch(
  () => route.fullPath,
  () => {
    if (route.path === path) {
      applyLink()
      load()
    }
  }
)
let timer: ReturnType<typeof setInterval>
function start() {
  clearInterval(timer)
  timer = setInterval(() => {
    if (!document.hidden && !open.value && !busy.value && !loading.value) load()
  }, 30000)
}
onMounted(start)
onActivated(start)
onDeactivated(() => clearInterval(timer))
onUnmounted(() => clearInterval(timer))
</script>
<style scoped>
.more-filters {
  display: none;
}
@media (max-width: 700px) {
  .ops-filters > .optional.collapsed {
    display: none;
  }
  .more-filters {
    display: inline-flex;
    order: 1;
  }
  .ops-filters > .optional {
    order: 2;
  }
  :deep(.ops-filters > .ops-actions) {
    order: 3;
  }
  :deep(.ops-header .el-radio-group) {
    flex-basis: 100%;
  }
}
.ops-filters > .actor {
  width: 134px;
}
.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}
.section-head span {
  color: #2361b8;
  white-space: nowrap;
}
dl {
  display: grid;
  grid-template-columns: 85px 1fr;
  gap: 12px 8px;
  align-items: baseline;
  margin: 20px 0;
}
dt {
  color: var(--muted);
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
.follow,
.history {
  margin: 24px 0 16px;
  padding-top: 18px;
  border-top: 1px solid var(--rule);
}
.follow {
  display: grid;
  gap: 12px;
}
</style>

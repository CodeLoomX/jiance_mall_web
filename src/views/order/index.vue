<template>
  <div class="ops-page">
    <Workspace
      title="订单与联系"
      :columns="[
        '项目 / 客户',
        '联系电话',
        orders ? '金额' : '类型',
        '状态',
        '跟进人',
        orders ? '下单时间' : '申请时间'
      ]"
      :widths="['', '14%', '12%', '13%', '12%', '15%']"
      action-width="105px"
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
        <el-radio-group v-model="section" @change="clear">
          <el-radio-button value="order">交易订单</el-radio-button>
          <el-radio-button value="inquiry">联系申请</el-radio-button>
        </el-radio-group>
        <el-button icon="Refresh" aria-label="刷新" @click="load" />
      </template>
      <template #filters>
        <el-input
          v-model.trim="query.keyword"
          clearable
          :placeholder="orders ? '订单号、项目、姓名、电话' : '项目、姓名、电话'"
          @clear="search"
        />
        <el-select v-model="query.type" clearable placeholder="项目类型" @change="search">
          <el-option label="课程" value="course" /><el-option label="商品" value="product" />
          <el-option v-if="!orders" label="到访预约" value="visit" />
        </el-select>
        <el-select v-if="orders" v-model="query.pay" clearable placeholder="支付状态" @change="search">
          <el-option v-for="key in ['paid', 'refunding', 'refunded']" :key="key" :label="states[key]" :value="key" />
        </el-select>
        <el-select v-model="query.status" clearable :placeholder="orders ? '履约状态' : '跟进状态'" @change="search">
          <el-option
            v-for="key in orders
              ? ['pending_confirm', 'scheduled', 'pending_delivery', 'completed', 'refunded']
              : ['pending', 'contacted', 'callback', 'closed']"
            :key="key"
            :label="states[key]"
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
        <el-input v-model.trim="query.actor" class="actor" clearable placeholder="跟进人" @clear="search" />
        <el-checkbox v-model="query.due" true-value="1" false-value="" @change="search">回访到期</el-checkbox>
      </template>
      <tr v-for="item in rows" :key="item.id">
        <td>
          <div class="ops-name">{{ item.itemName }}</div>
          <small>{{ item.name }}{{ item.scheduleName ? ' · ' + item.scheduleName : '' }}</small>
        </td>
        <td data-label="联系电话">{{ item.phone }}</td>
        <td :data-label="orders ? '金额' : '类型'">
          {{ orders ? money(item.amountFen) : states[item.kind!]
          }}<small v-if="item.payMethod === 'mock'">模拟支付</small>
        </td>
        <td data-label="状态">
          <span class="ops-status" :class="{ live: item.payStatus === 'paid' || item.status === 'callback' }">{{
            states[orders ? item.payStatus : item.status]
          }}</span>
          <small v-if="item.payStatus === 'paid'">{{ states[item.orderStatus] }}</small>
        </td>
        <td data-label="跟进人">
          {{ item.actor || '—' }}<small v-if="item.nextTime">{{ item.nextTime.slice(5, 16) }}</small>
        </td>
        <td data-label="时间">{{ item.createTime.slice(0, 16) }}</td>
        <td><el-button v-if="can(prefix + 'query')" link type="primary" @click="show(item.id)">查看</el-button></td>
      </tr>
    </Workspace>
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
          <span>{{ states[orders ? current.payStatus : current.status] }}</span>
        </div>
        <dl>
          <template v-if="orders">
            <dt>订单编号</dt>
            <dd>{{ current.orderNo }}</dd>
            <dt>支付方式</dt>
            <dd>{{ current.payMethod === 'mock' ? '模拟支付' : '微信支付' }} · {{ money(current.paidFen) }}</dd>
            <dt>付款时间</dt>
            <dd>{{ current.payTime }}</dd>
            <dt v-if="current.refundTime">退款时间</dt>
            <dd v-if="current.refundTime">{{ current.refundTime }}</dd>
            <dt>办理状态</dt>
            <dd>{{ states[current.orderStatus] }}</dd>
          </template>
          <dt>联系人</dt>
          <dd>{{ current.name }} {{ current.memberId ? ' · ID ' + current.memberId : ' · 访客' }}</dd>
          <dt>联系电话</dt>
          <dd>
            {{ current.phone }}
            <el-button v-if="can(prefix + 'phone') && current.phone.includes('*')" link type="primary" @click="reveal"
              >查看</el-button
            >
          </dd>
          <template v-if="current.scheduleName">
            <dt>报名班期</dt>
            <dd>
              {{ current.scheduleName }} · {{ current.startDate }} {{ current.startTime?.slice(0, 5) }} ·
              {{ current.location }}
            </dd>
            <template
              v-if="
                current.current &&
                (current.current.startDate !== current.startDate ||
                  current.current.startTime !== current.startTime ||
                  current.current.location !== current.location)
              "
            >
              <dt>当前安排</dt>
              <dd>
                {{ current.current?.startDate }} {{ current.current?.startTime?.slice(0, 5) }} ·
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
            <dt>交付方式</dt>
            <dd>{{ current.snapshot.deliveryDesc }}</dd>
          </template>
          <template v-if="current.deliveryNote"
            ><dt>办理说明</dt>
            <dd>{{ current.deliveryNote }}</dd></template
          >
          <template v-if="current.visitDate"
            ><dt>预约日期</dt>
            <dd>{{ current.visitDate }}</dd></template
          >
          <template v-if="current.detail"
            ><dt>需求</dt>
            <dd>{{ current.detail }}</dd></template
          >
        </dl>
        <div class="ops-actions" v-if="orders">
          <template v-if="current.payStatus === 'refunding' && can(prefix + 'refund')">
            <el-button type="primary" @click="processOrder('approve', '同意模拟退款')">同意退款</el-button>
            <el-button @click="processOrder('reject', '驳回退款')">驳回退款</el-button>
          </template>
          <template v-if="can(prefix + 'handle') && current.payStatus === 'paid'">
            <el-button
              v-if="current.orderStatus === 'pending_confirm'"
              type="primary"
              @click="processOrder('schedule', '确认排班')"
              >确认排班</el-button
            >
            <el-button
              v-if="['scheduled', 'pending_delivery'].includes(current.orderStatus)"
              type="primary"
              @click="processOrder('complete', current.bizType === 'course' ? '完成课程' : '确认交付')"
              >{{ current.bizType === 'course' ? '完成课程' : '确认交付' }}</el-button
            >
          </template>
        </div>
        <div v-if="can(prefix + 'follow') && current.status !== 'closed'" class="follow">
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
import { computed, onActivated, onDeactivated, onMounted, onUnmounted, ref } from '@vue/runtime-core'
import { ElMessageBox } from 'element-plus'
import Workspace from '@/components/Operations/Workspace.vue'
import { can, invalid, useWorkspace, confirmAction } from '@/components/Operations/workspace'
import { detail, list, send, money, states, type RecordRow, type Filters } from '@/api/business'
const prefix = 'business:order:'
const section = ref('order')
const orders = computed(() => section.value === 'order')
const dates = ref<string[]>([])
const current = ref<RecordRow>()
const note = ref(''),
  nextTime = ref(''),
  nextStatus = ref('contacted')
const { query, open, beginEdit, rows, page, size, total, loading, busy, failed, load, search, reset, run } =
  useWorkspace(
    (q: Filters) => list<RecordRow>(section.value, { ...q, from: dates.value?.[0], to: dates.value?.[1] }),
    (): Filters => ({})
  )
function clear() {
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
    if (open.value) await show(row.id)
  })
}
function follow() {
  if (!note.value) return invalid('请填写联系结果')
  if (!orders.value && nextStatus.value === 'callback' && !nextTime.value) return invalid('请选择回访时间')
  const id = current.value!.id
  return run(async () => {
    await send(section.value + '/' + id + '/follow', {
      note: note.value,
      status: nextStatus.value,
      nextTime: nextTime.value
    })
    if (open.value) await show(id)
  })
}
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

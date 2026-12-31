<template>
  <div class="ops-page trade-page">
    <Workspace
      :title="title"
      :columns="columns"
      :widths="widths"
      amount-column="订单金额"
      action-width="116px"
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
      <template v-if="calendar" #calendar>
        <AgendaCalendar ref="agenda" :day="String(route.query.day || '')" @day="setCalendar(true, $event)" />
      </template>
      <template #actions>
        <el-radio-group v-if="visiting" :model-value="calendar" @change="setCalendar(Boolean($event))">
          <el-radio-button :value="true">日历</el-radio-button>
          <el-radio-button :value="false">列表</el-radio-button>
        </el-radio-group>
        <el-button v-if="!calendar && can('business:' + section + ':export')" icon="Download" @click="exportRows">导出</el-button>
        <el-button v-if="pending && can('business:course:schedule:list')" @click="router.push('/teach/schedule')">班级管理</el-button>
        <el-button v-if="pending && mayAssign" type="primary" :disabled="!picked.length" @click="batchAssign">
          批量分班{{ picked.length ? '（' + picked.length + '）' : '' }}
        </el-button>
        <el-button v-if="orders && !pending && !query.scheduleId && can(prefix + 'manual')" type="primary" icon="Plus" @click="startManual">线下登记</el-button>
        <el-button v-if="!calendar" icon="Refresh" aria-label="刷新" @click="load" />
      </template>
      <template #filters>
        <el-tag v-if="query.memberId" closable @close="forget('memberId')">客户 #{{ query.memberId }}</el-tag>
        <el-tag v-if="query.scheduleId" closable @close="forget('scheduleId')">班级 #{{ query.scheduleId }}</el-tag>
        <el-tag v-if="query.todo" closable @close="forget('todo')">待处理</el-tag>
        <el-input v-model.trim="query.keyword" :class="{ 'order-keyword': orders }" clearable :placeholder="visiting ? '来访人、电话' : orders ? '姓名、电话、订单号' : '项目、姓名、电话'" @clear="search" />
        <el-select v-if="!query.scheduleId && !pending && !visiting" v-model="query.type" clearable placeholder="项目类型" @change="changeType">
          <el-option v-if="can('business:scope:course')" label="课程" value="course" />
          <el-option v-if="can('business:scope:product')" label="商品" value="product" />
        </el-select>
        <el-select v-if="!query.scheduleId && !visiting" class="ops-wide" v-model="itemKey" clearable filterable
          :placeholder="query.type ? '选择' + states[query.type] : '选择课程或商品'" @change="search" @visible-change="reloadItems">
          <el-option v-for="item in itemOptions" :key="item.key" :value="item.key" :label="item.label" />
        </el-select>
        <el-select v-if="!pending" v-model="query.status" clearable :placeholder="orders ? '履约状态' : visiting ? '预约状态' : '跟进状态'" @change="search">
          <el-option v-for="key in statusOptions" :key="key" :label="key === 'pending' && visiting ? '待确认' : states[key]" :value="key" />
        </el-select>
        <el-select v-if="orders && !pending" v-model="query.pay" clearable placeholder="支付状态" @change="search">
          <el-option v-for="key in ['unrecorded', 'paid', 'refunding', 'refunded', 'voided']" :key="key" :label="states[key]" :value="key" />
        </el-select>
        <el-select v-if="pending" v-model="query.preference" placeholder="上课偏好" clearable @change="search">
          <el-option v-for="time in ['工作日','周末','晚间','时间灵活']" :key="time" :value="time" :label="time" />
        </el-select>
        <el-select v-if="pending" v-model="query.queue" placeholder="排班跟进" clearable @change="search">
          <el-option label="已联系待分班" value="followed" />
          <el-option label="暂无可用班级" value="noPlan" />
        </el-select>
        <el-checkbox v-if="pending" v-model="query.contact" true-value="1" false-value="" @change="search">待联系</el-checkbox>
        <el-button v-if="!visiting" text @click="more = !more">{{ more ? '收起' : '更多筛选' + (moreCount ? '（' + moreCount + '）' : '') }}</el-button>
        <div v-if="more || visiting" :class="visiting ? 'visit-filters' : 'advanced-filters'">
          <el-select v-if="orders" v-model="query.method" clearable placeholder="订单渠道" @change="search">
            <el-option v-for="key in ['offline', 'mock']" :key="key" :label="states[key]" :value="key" />
          </el-select>
          <el-select v-if="orders && !pending" v-model="query.reply" placeholder="学员反馈" clearable @change="search">
            <el-option v-for="(label,value) in replyLabels" :key="value" :label="label" :value="value" />
          </el-select>
          <el-date-picker v-model="dates" type="daterange" range-separator="至" :start-placeholder="visiting ? '接待日期' : '开始日期'" end-placeholder="结束日期"
            value-format="YYYY-MM-DD" :editable="false" @change="search" />
          <el-input v-model.trim="query.actor" class="actor" clearable placeholder="经办人" @clear="search" />
          <el-checkbox v-if="orders && !pending" v-model="query.contact" true-value="1" false-value="" @change="search">待联系</el-checkbox>
          <el-checkbox v-if="!visiting" v-model="query.due" true-value="1" false-value="" @change="search">回访到期</el-checkbox>
          <el-checkbox v-model="query.unlinked" true-value="1" false-value="" @change="search">未关联客户</el-checkbox>
          <el-checkbox v-if="orders && !pending" v-model="query.historical" true-value="1" false-value="" @change="search">历史补录</el-checkbox>
        </div>
      </template>
      <tr v-for="item in rows" :key="item.id">
        <template v-if="pending">
          <td :title="item.name">
            <el-checkbox v-if="mayAssign" v-model="picked" :value="item.id">{{ item.name }}</el-checkbox>
            <strong v-else>{{ item.name }}</strong>
          </td>
          <td data-label="联系电话">{{ item.phone }}</td>
          <td data-label="报名课程" :title="item.itemName">{{ item.itemName }}</td>
          <td data-label="支付渠道" :class="{ simulation: item.payMethod === 'mock' }">{{ states[item.payMethod] }}</td>
          <td data-label="时间偏好">{{ item.preference || '—' }}</td>
          <td data-label="报名备注" :title="item.buyerRemark">{{ item.buyerRemark || '—' }}</td>
          <td data-label="已等待" :title="item.contactBy ? '预计联系截止 ' + item.contactBy : ''"
            :class="{ late: item.contactTask === 'first_contact' && item.contactBy && item.contactBy < nowBJ() }">{{ elapsed(item.payTime || item.createTime) }}</td>
          <td data-label="联系进度">{{ item.contactTask ? states[item.contactTask] : item.actor ? '已跟进' : '—' }}</td>
          <td data-label="下次回访" :title="item.nextTime">{{ item.nextTime?.slice(5,16) || '—' }}</td>
        </template>
        <template v-else>
          <td :title="visiting ? item.name : [item.itemName, item.scheduleName].filter(Boolean).join(' · ')">
            <strong>{{ visiting ? item.name : item.itemName }}</strong>
          </td>
          <td v-if="!visiting" data-label="客户姓名" :title="item.name">{{ item.name }}</td>
          <td data-label="联系电话">{{ item.phone }}</td>
          <template v-if="orders">
            <td class="ops-money" data-label="订单金额" :title="orderAmount(item)">{{ orderAmount(item) }}</td>
            <td data-label="支付渠道" :class="{ simulation: item.payMethod === 'mock' }">{{ item.historical ? '历史补录' : states[item.payMethod] }}</td>
            <td data-label="支付状态">
              <span :class="{ received: item.payStatus === 'paid', late: item.payStatus === 'refunding' }">{{ states[item.payStatus] }}</span>
            </td>
            <td data-label="履约状态" :class="{ late: item.reply === 'change' && item.payStatus === 'paid' }">
              {{ item.orderStatus === 'scheduled' && item.payStatus === 'paid' && item.reply ? replyLabels[item.reply] || states[item.orderStatus] : states[item.orderStatus] }}
            </td>
          </template>
          <template v-else>
            <td :data-label="visiting ? '接待日期' : '咨询类型'">
              {{ visiting ? item.receptionTime?.slice(0,16) || item.visitDate : states[item.kind!] }}
            </td>
            <td :data-label="visiting ? '预约状态' : '跟进状态'">
              <span class="ops-status" :class="{ live: ['confirmed','arrived'].includes(item.status || ''), wait: item.status === 'pending' }">
                {{ recordStatus(item) }}
              </span>
            </td>
          </template>
          <td :data-label="orders ? '联系进度' : '经办人'" :title="item.actor">
            {{ orders ? (item.contactTask ? states[item.contactTask] : item.actor ? '已跟进' : '—') : item.actor || '—' }}
          </td>
          <td v-if="!orders && !visiting" data-label="下次回访" :title="item.nextTime">{{ item.nextTime?.slice(5,16) || '—' }}</td>
          <td v-if="orders" data-label="订单编号" :title="item.orderNo">
            <el-tooltip :content="item.orderNo" placement="top">
              <span class="order-number">…{{ item.orderNo?.slice(-8) }}</span>
            </el-tooltip>
          </td>
          <td :data-label="orders ? '订单时间' : '申请时间'" :title="item.payTime || item.createTime">
            {{ (item.payTime || item.createTime).slice(orders ? 5 : 0,16) }}
          </td>
        </template>
        <td>
          <el-button v-if="can(prefix + 'query')" link type="primary" @click="show(item.id)">
            {{ visiting && ['pending','confirmed'].includes(item.status!) && can(prefix + 'visit') ? '办理接待' :
              (orders && item.reply === 'change' && item.payStatus === 'paid' && item.orderStatus === 'scheduled' && mayAssign) ? '处理调班' :
              (item.contactTask || (!orders && !visiting && item.status !== 'closed')) && can(prefix + 'follow') ? '跟进' : '查看' }}
          </el-button>
          <el-button v-if="mayAssign && item.payStatus === 'paid' && item.orderStatus === 'pending_schedule'"
            link type="primary" @click="assignment?.start({ order: item })">分班</el-button>
        </td>
      </tr>
    </Workspace>
    <AssignStudents ref="assignment" @saved="refreshDetail" />
    <CustomerLink ref="link" @saved="refreshDetail" />
    <ManualOrder ref="manual" @saved="openRelated('order', $event)" />
    <el-drawer
      v-model="open"
      class="ops ops-panel"
      :title="orders ? '订单详情' : visiting ? '到访预约' : '咨询详情'"
      size="min(100vw,620px)"
      destroy-on-close
      append-to-body
    >
      <template v-if="current">
        <div class="section-head">
          <h2>{{ current.itemName }}</h2>
          <span>{{ recordStatus(current) }}</span>
        </div>
        <div v-if="orders && current.payMethod === 'mock'" class="mock-notice">
          模拟订单，不计入实收{{ current.bizType === 'course' ? '，分班会占用班级名额' : '' }}。
        </div>
        <dl>
          <template v-if="orders">
            <dt>订单编号</dt>
            <dd class="full-order-no">{{ current.orderNo }}</dd>
            <dt>订单渠道</dt>
            <dd :class="{ simulation: current.payMethod === 'mock' }">{{ states[current.payMethod] }}</dd>
            <dt>{{ current.payMethod === 'mock' ? '模拟金额' : '订单金额' }}</dt>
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
              <dt>{{ current.payMethod === 'mock' ? '模拟支付时间' : '收款时间' }}</dt>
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
            <template v-if="current.journey?.preference"><dt>上课偏好</dt><dd>{{ current.journey.preference }}</dd></template>
            <template v-if="current.journey?.contactBy && !current.journey.contactedAt && current.orderStatus === 'pending_schedule'">
              <dt>预计联系截止</dt><dd :class="{late:current.journey.contactBy < nowBJ()}">{{ current.journey.contactBy }}</dd>
            </template>
            <template v-if="current.orderStatus === 'scheduled' && current.journey?.reply && current.payStatus === 'paid'">
              <dt>学员反馈</dt><dd :class="{ late: current.journey.reply === 'change' }">{{ replyLabels[current.journey.reply] || '—' }}</dd>
              <template v-if="current.journey.reason"><dt>调整原因</dt><dd>{{ current.journey.reason }}</dd></template>
            </template>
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
            <template v-if="current.orderStatus==='scheduled' && completionHint">
              <dt>结课条件</dt><dd>{{ completionHint }}</dd>
            </template>
            <dt>上课班级</dt>
            <dd>{{ current.current?.scheduleName || current.scheduleName }}</dd>
            <dt>开班时间</dt>
            <dd>{{ current.current?.startDate || current.startDate }} {{ (current.current?.startTime || current.startTime)?.slice(0, 5) }}</dd>
            <dt>上课地点</dt>
            <dd>{{ current.current?.location || current.location }}</dd>
            <template v-if="current.lessons?.length">
              <dt>课次安排</dt><dd>
                <details class="order-lessons">
                  <summary>{{ current.lessons.length }} 个时段 · 末课结束 {{ lastLesson?.date }} {{ lastLesson?.end }}</summary>
                  <div v-for="l of current.lessons" :key="l.date+l.start">{{ l.date }}　{{ l.start }} – {{ l.end }}</div>
                </details>
              </dd>
            </template>
            <template v-if="current.current">
              <template v-if="current.current.scheduleName !== current.scheduleName">
                <dt>原班级</dt><dd>{{ current.scheduleName }}</dd>
              </template>
              <template v-if="current.current.startDate !== current.startDate || current.current.startTime !== current.startTime">
                <dt>原开班时间</dt><dd>{{ current.startDate }} {{ current.startTime?.slice(0, 5) }}</dd>
              </template>
              <template v-if="current.current.location !== current.location">
                <dt>原上课地点</dt><dd>{{ current.location }}</dd>
              </template>
            </template>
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
            <el-button v-if="mayAssign && current.payStatus === 'paid' && current.orderStatus === 'pending_schedule'" type="primary"
              @click="assignment?.start({ order: current })">分配班级</el-button>
            <el-button v-if="mayAssign && current.payStatus === 'paid' && current.orderStatus === 'scheduled' &&
              current.current?.future && current.assignedAt" type="primary" @click="assignment?.start({ order: current })">调整班级</el-button>
            <el-button v-if="mayAssign && current.orderStatus === 'scheduled' && current.journey?.reply === 'change'" @click="keepSchedule">保留原班</el-button>
            <el-button v-if="mayAssign && current.orderStatus === 'scheduled' && current.current?.future &&
              current.assignedAt && current.journey?.reply!=='change'" @click="unassign(current)">取消排班</el-button>
            <el-button
              v-if="current.payStatus === 'paid' && current.orderStatus === 'pending_confirm'"
              type="primary"
              @click="processOrder('schedule', '确认排班')"
              >确认排班</el-button
            >
            <el-button
              v-if="current.orderStatus === 'pending_delivery' || (current.payStatus === 'paid' && current.orderStatus === 'scheduled')"
              type="primary"
              :disabled="!!completionHint"
              :title="completionHint"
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
        <template v-if="current.notices?.length">
          <h3 class="history">排班通知</h3>
          <div v-for="n in current.notices" :key="n.revision" class="schedule-notice">
            <strong>{{ n.title }}</strong><span>{{ n.createdAt }}</span>
            <div>{{ n.content }}</div>
            <small>站内已发布 · {{ deliveryLabels[n.delivery] }}{{ n.wxResult && n.wxResult !== '0' ? '（' + n.wxResult + '）' : '' }}</small>
          </div>
        </template>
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
import AgendaCalendar from '@/components/Operations/AgendaCalendar.vue'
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
const visiting = path === '/trade/visit'
const pending = path === '/teach/pending'
const section = ref(visiting || path === '/trade/inquiry' ? 'inquiry' : 'order')
const title = String(route.meta.title)
const replyLabels: Record<string,string> = { waiting: '待学员确认', accepted: '学员已确认', change: '申请调班' }
const deliveryLabels: Record<string,string> = {inbox:'仅站内通知',queued:'微信待发送',sending:'微信发送中',sent:'微信已受理',failed:'微信发送失败',skipped:'安排已过期，跳过微信发送',unknown:'微信结果待核实'}
const headers = pending
  ? [['学员姓名','10%'], ['联系电话','11.5%'], ['报名课程','15%'], ['支付渠道','8%'], ['时间偏好','8%'], ['报名备注',''], ['已等待','7%'], ['联系进度','8%'], ['下次回访','10%']]
  : visiting
    ? [['来访人',''], ['联系电话','15%'], ['接待日期','17%'], ['预约状态','13%'], ['经办人','13%'], ['申请时间','17%']]
    : path === '/trade/inquiry'
      ? [['咨询项目',''], ['客户姓名','11%'], ['联系电话','13%'], ['咨询类型','10%'], ['跟进状态','10%'], ['经办人','10%'], ['下次回访','12%'], ['申请时间','16%']]
      : [['项目名称',''], ['客户姓名','7%'], ['联系电话','10%'], ['订单金额','9%'], ['支付渠道','7.5%'], ['支付状态','7%'], ['履约状态','9%'], ['联系进度','7.5%'], ['订单编号','8.5%'], ['订单时间','10%']]
const columns = headers.map(([label]) => label)
const widths = headers.map(([,width]) => width)
const agenda = ref<InstanceType<typeof AgendaCalendar>>()
const calendar = computed(() => visiting && route.query.calendar !== '0' && !route.query.todo && !route.query.memberId && !route.query.status)
function setCalendar(show: boolean, day?: string) {
  router.replace({ path, query: { calendar: show ? '1' : '0', day } })
}
function elapsed(time: string) {
  const mins = Math.max(0, Math.floor((Date.parse(nowBJ().replace(' ', 'T')) - Date.parse(time.replace(' ', 'T'))) / 60000))
  return mins >= 1440 ? Math.floor(mins / 1440) + ' 天' : mins >= 60 ? Math.floor(mins / 60) + ' 小时' : mins + ' 分钟'
}
const picked = ref<number[]>([])
function batchAssign() {
  const batch = rows.value.filter(r => picked.value.includes(r.id))
  if (!batch.length || batch.length !== picked.value.length) return invalid('请重新选择学员')
  if (batch.some(r => r.courseId !== batch[0].courseId)) return invalid('请勾选同一课程的学员')
  assignment.value?.start({ batch })
}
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
const lastLesson=computed(()=>current.value?.lessons?.at(-1))
const completionHint = computed(() => {
  const row = current.value
  if (!row || row.bizType !== 'course') return
  const plan = row.current || row
  if (!plan.startDate || plan.startDate + ' ' + (plan.startTime || '23:59:59') > nowBJ()) return '尚未开班'
  if (row.journey?.reply==='change') return '请先处理调班申请'
  const end=lastLesson.value
  if (!end || new Set(row.lessons?.map(l=>l.date)).size<(row.snapshot?.trainingDays || 1)) return '请先在班级管理补齐课表'
  if (end.date+' '+end.end+':00'>nowBJ()) return '末课结束后可结课 · '+end.date+' '+end.end
})
const canCorrect = computed(() => !current.value?.historical || can(prefix + 'history'))
async function refreshDetail() {
  picked.value = []
  agenda.value?.load()
  if (open.value && current.value) await show(current.value.id)
  await load()
}
const defaults = (): Filters => pending ? { type: 'course', unassigned: '1' } : visiting ? { type: 'visit' } :
  !orders.value ? { consult: '1' } : {}
const filters = (q: Filters) => ({ ...q, ...defaults(), from: dates.value?.[0], to: dates.value?.[1] })
function exportRows() {
  return download('/admin/' + section.value + '/export', filters(query.value), title + '.xlsx', {
    timeout: 120000
  })
}
const note = ref(''),
  nextTime = ref(''),
  nextStatus = ref('contacted')
const { query, open, beginEdit, rows, page, size, total, loading, busy, failed, load, search, reset, run } =
  useWorkspace(
    (q: Filters) => list<RecordRow>(section.value, filters(q)),
    defaults,
    () => visiting ? Promise.resolve() : reloadItems()
  )
const { reloadItems, itemKey, itemOptions, selectedItem } = useTradeItems(query)
const moreCount = computed(
  () =>
    [query.value.method, query.value.reply, query.value.actor, query.value.due, query.value.historical, query.value.unlinked, dates.value?.[0], !pending && query.value.contact].filter(Boolean)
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
  return basic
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
function openRelated(area: string, id: number) {
  router.push({ path: area === 'inquiry' ? '/trade/inquiry' : '/business/order', query: { id } })
}
function clear() {
  beginEdit()
  dates.value = []
  more.value = false
  current.value = undefined
  if (Object.keys(route.query).some(key => key !== 'calendar' && key !== 'day')) {
    router.replace({ path, query: visiting ? { calendar: '0' } : {} })
  } else reset()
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
async function keepSchedule() {
  const row = current.value!
  const result = await ElMessageBox.prompt('原名额将保留，处理说明会展示给学员。','保留原班', {
    inputType: 'textarea', confirmButtonText: '发送说明', cancelButtonText: '取消',
    inputValidator: (value: string) => (!!value?.trim() && value.trim().length <= 180) || '请填写 1 至 180 字的原因'
  }).catch(() => null)
  if (!result) return
  await run(async () => {
    await send('order/' + row.id + '/keep-schedule', { revision: row.journey?.revision, reason: result.value.trim() })
    if (open.value) await show(row.id)
  }, '处理说明已发送')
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
  } else if (action === 'complete' && row.bizType === 'course') {
    if (!(await confirmAction('确认「' + row.itemName + '」已完成全部课时？', title))) return
  } else {
    const prompt =
      action === 'reject'
        ? '驳回原因'
        : action === 'schedule'
          ? '上课通知（选填）'
          : '交付说明'
    const result = await ElMessageBox.prompt(prompt, title, {
      confirmButtonText: title,
      cancelButtonText: '取消',
      inputType: 'textarea'
    }).catch(() => null)
    if (!result) return
    text = result.value?.trim() || ''
    if (!text && action !== 'schedule') return invalid('请填写' + prompt)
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
  if (!q.id) open.value = false
  current.value = undefined
  dates.value = []
  const n = (v: unknown) => (typeof v === 'string' && /^[1-9][0-9]*$/.test(v) ? v : undefined)
  query.value = {
    memberId: n(q.memberId),
    type: defaults().type || type,
    pay: orders.value && !pending && ['unrecorded','paid','refunding','refunded','voided'].includes(String(q.pay)) ? String(q.pay) : undefined,
    itemId: type ? n(q.itemId) : undefined,
    scheduleId: orders.value ? n(q.scheduleId) : undefined,
    status: orders.value && q.status === 'pending_schedule' ? 'pending_schedule' : undefined,
    queue: pending && (q.queue==='followed' || q.queue==='noPlan') ? q.queue : undefined,
    contact: orders.value && q.contact === '1' ? '1' : undefined,
    reply: orders.value && !pending && q.reply === 'change' ? 'change' : undefined,
    todo: q.todo === '1' ? '1' : undefined
  }
  if (!orders.value && q.status === 'pending') query.value.status = 'pending'
  more.value = q.due === '1' || q.contact === '1' || !!query.value.reply || !!query.value.method
  if (q.due === '1') query.value.due = '1'
  page.value = 1
  if (n(q.id) && can(prefix + 'query')) show(Number(q.id))
}
watch(rows, () => { picked.value = [] })
watch(open, value => {
  if (!value && route.path === path && route.query.id) {
    const { id, ...query } = route.query
    router.replace({ query })
  }
})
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
      if (!calendar.value) load()
    }
  }
)
let timer: ReturnType<typeof setInterval>
function start() {
  clearInterval(timer)
  timer = setInterval(() => {
    if (!document.hidden && !open.value && !busy.value && !loading.value && !picked.value.length) {
      if (calendar.value) agenda.value?.load()
      else load()
    }
  }, 30000)
}
onMounted(start)
onActivated(start)
onDeactivated(() => clearInterval(timer))
onUnmounted(() => clearInterval(timer))
</script>
<style scoped>
.trade-page .late, .late { color: #be401a; font-weight: 600; }
.order-lessons summary {cursor:pointer;color:var(--el-color-primary)}
.order-lessons div {padding:4px 0;font-variant-numeric:tabular-nums}
.schedule-notice { padding: 12px 14px; background: var(--el-fill-color-lighter); border-radius: 8px; line-height: 1.7; margin-bottom: 10px; overflow-wrap: anywhere; }
.schedule-notice span, .schedule-notice small { font-size: 13px; color: var(--el-text-color-regular); }
.schedule-notice span { margin-left: 12px; }
.trade-page .simulation { color: #985309; font-weight: 600; }
.mock-notice { margin: 12px 0; padding: 10px 14px; font-size: 14px; color: #874806; background: #fff7e7; border-radius: 6px; }
.full-order-no { font: 13px/1.6 ui-monospace, Consolas, monospace; user-select: all; }
@media (max-width: 470px) { .full-order-no { grid-column: 1/-1; margin-top: -8px; } }
.trade-page .received { color: #137052; }
:global(html.dark .trade-page .received) { color: #52c798; }
.trade-page td:last-child .el-button + .el-button { margin-left: 8px; }
.order-number { color:var(--muted); font-size:13px; font-variant-numeric:tabular-nums }
@container (min-width: 981px) {
  .trade-page :deep(.ops-table th), .trade-page :deep(.ops-table td) {
    white-space: nowrap;
    padding-inline: 8px;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .trade-page :deep(.ops-table th:first-child), .trade-page :deep(.ops-table td:first-child) { padding-left: 16px }
  .trade-page :deep(.ops-table th:last-child), .trade-page :deep(.ops-table td:last-child) { padding-right: 16px }
  .trade-page :deep(.ops-table .ops-money) { padding-right: 18px; }
  .trade-page :deep(.ops-table td:first-child) { white-space: normal; }
  .trade-page :deep(.el-checkbox__label) { overflow: hidden; text-overflow: ellipsis }
  .trade-page :deep(td .el-checkbox) { max-width: 100% }
}
@container (min-width: 981px) and (max-width: 1120px) {
  .trade-page :deep(.ops-table th), .trade-page :deep(.ops-table td) { font-size: 13px; padding-inline: 5px }
}

.ops-filters > .el-select:not(.ops-wide) { width: 126px; }
.ops-filters > .ops-wide { width: 182px; }
@container (min-width: 981px) and (max-width: 1320px) {
  .ops-filters > .order-keyword { width: 190px; }
  .ops-filters > .order-keyword ~ .el-select:not(.ops-wide) { width: 114px; }
  .ops-filters > .order-keyword ~ .ops-wide { width: 166px; }
}
.visit-filters { display: contents; }
.advanced-filters {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  order: 1;
  width: 100%;
  padding-top: 12px;
  border-top: 1px solid var(--rule);
}
.advanced-filters .el-select, .ops-filters .actor { width: 136px; }
.ops-filters .el-range-editor.el-input__wrapper { width: min(280px, 100%); flex: none; }
.advanced-filters .el-checkbox { margin-right: 4px; }
@media (max-width: 700px) {
  .advanced-filters .el-select, .ops-filters .actor { flex: 1 1 130px; min-width: 0; }
  .ops-filters .el-range-editor.el-input__wrapper { width: 100%; }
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
  grid-template-columns: 96px minmax(0,1fr);
  gap: 14px 16px;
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

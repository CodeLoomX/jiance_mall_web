<template>
  <EditorPanel
    v-model="open"
    :busy="saving"
    :value="form"
    :title="source ? '登记成交' : selected.originalOnly ? '补全原有名单' : '线下补录'"
    save-label="确认收款登记"
    @save="save"
  >
    <div v-if="source" class="ops-box">
      <h3>{{ source.itemName }}</h3>
      <span>{{ source.name }} · {{ source.phone }}</span>
    </div>
    <el-form-item v-else-if="!selected.itemId && !selected.scheduleId" label="成交类型">
      <el-radio-group v-model="form.type" @change="changeType">
        <el-radio-button v-if="can('business:scope:course')" value="course">课程报名</el-radio-button>
        <el-radio-button v-if="can('business:scope:product')" value="product">商品购买</el-radio-button>
      </el-radio-group>
    </el-form-item>
    <el-form-item v-if="can('business:order:history')" label="登记方式">
      <el-radio-group v-model="form.historical" @change="changeType">
        <el-radio-button :value="false">常规登记</el-radio-button>
        <el-radio-button :value="true">历史补录</el-radio-button>
      </el-radio-group>
    </el-form-item>
    <el-form-item v-if="course || !source" required :label="course ? (form.historical || selected.scheduleId ? '原课程与班期' : '成交课程') : '成交商品'">
      <el-select
        v-model="form.item"
        value-key="key"
        remote
        filterable
        :remote-method="lookup"
        :loading="searching"
        :placeholder="course ? (form.historical ? '搜索课程、班期或地点' : '搜索课程名称') : '搜索商品名称'"
        no-data-text="暂无可选项目"
        @change="setItem"
      >
        <el-option v-for="o in items" :key="o.key" :label="o.label" :value="o" />
      </el-select>
    </el-form-item>
    <div
      v-if="!searching && !items.length && (source || selected.itemId || selected.scheduleId)"
      class="ops-box ops-warn"
    >
      {{ course ? '暂无可登记的课程或原班期' : '暂无可登记的商品' }}
    </div>
    <div v-if="course && form.item && !form.item.scheduleId" class="ops-box">
      登记收款后进入待排班名单，教务可根据学员时间安排班级。
    </div>
    <el-form-item v-if="form.item?.scheduleId" label="名额">
      <el-radio-group v-model="form.counted">
        <el-radio v-if="form.historical && !selected.originalOnly" :value="false" :disabled="!form.item.available"
          >补计人数（余 {{ form.item.remaining }}）</el-radio
        >
        <el-radio v-if="form.item.unmatched" :value="true">补全原有名单（待补 {{ form.item.unmatched }}）</el-radio>
      </el-radio-group>
    </el-form-item>
    <template v-if="!source">
      <el-form-item v-if="can('business:customer:list')" label="关联客户">
        <CustomerPicker v-model="form.member" @update:model-value="resetContact" />
      </el-form-item>
      <div class="ops-grid">
        <el-form-item v-if="!form.member?.realName" required label="姓名"
          ><el-input v-model.trim="form.name" maxlength="50" placeholder="联系人姓名"
        /></el-form-item>
        <el-form-item v-if="!form.member?.phone" required label="联系电话"
          ><el-input v-model.trim="form.phone" maxlength="11" placeholder="11 位手机号"
        /></el-form-item>
      </div>
    </template>
    <div class="ops-grid">
      <el-form-item required label="实收金额（元）">
        <el-input v-model.trim="form.amount" inputmode="decimal" maxlength="11" placeholder="填写实际收款金额">
          <template #prefix>¥</template>
        </el-input>
        <span v-if="price" class="ops-muted">标价 {{ price }}</span>
      </el-form-item>
      <el-form-item label="收款时间" :required="form.historical">
        <el-date-picker
          type="datetime"
          :editable="false"
          v-model="form.receivedAt"
          value-format="YYYY-MM-DD HH:mm:ss"
          :placeholder="form.historical ? '选择原收款时间' : '默认当前时间'"
          :disabled-date="futureDay"
        />
      </el-form-item>
    </div>
    <el-form-item v-if="form.historical" label="办理状态">
      <el-radio-group v-model="form.completed">
        <el-radio :value="false">{{ course ? '待确认排班' : '待交付' }}</el-radio>
        <el-radio :value="true" :disabled="!canComplete">{{ course ? '课程已完成' : '已交付' }}</el-radio>
      </el-radio-group>
    </el-form-item>
    <el-form-item label="订单备注（客户可见）"
      ><el-input v-model.trim="form.remark" type="textarea" :rows="2" maxlength="300" placeholder="选填"
    /></el-form-item>
  </EditorPanel>
</template>
<script setup lang="ts">
import { ref, computed, onDeactivated } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import request from '@/utils/request'
import { type AjaxResult } from '@/types/api/common'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import { can, invalid, nowBJ } from '@/components/Operations/workspace'
import CustomerPicker from '../customer/CustomerPicker.vue'
import { money, send, type Member, type RecordRow } from '@/api/business'

interface Choice {
  key: number
  label: string
  itemId: number
  name: string
  version: number
  priceFen?: number
  priceLabel?: string
  scheduleId?: number
  scheduleName?: string
  scheduleVersion?: number
  startDate?: string
  startTime?: string
  remaining?: number
  status: string
  available?: number
  unmatched?: number
}
const emit = defineEmits<{ saved: [id: number] }>()
const open = ref(false),
  saving = ref(false),
  searching = ref(false)
const source = ref<RecordRow>()
const items = ref<Choice[]>([])
const selected = ref<Preset>({})
const blank = (type: string) => ({
  type,
  counted: false,
  historical: false,
  completed: false,
  item: undefined as Choice | undefined,
  member: undefined as Member | undefined,
  name: '',
  phone: '',
  amount: '',
  receivedAt: '',
  remark: ''
})
const form = ref(blank('course'))
const course = computed(() => form.value.type === 'course')
const canComplete = computed(() => {
  const item = form.value.item
  return !!item && (!course.value || item.startDate + ' ' + (item.startTime || '23:59:59') <= nowBJ())
})
const price = computed(() => {
  const o = form.value.item
  return o?.priceFen ? money(o.priceFen) : o?.priceLabel
})
function futureDay(day: Date) {
  const [y, m, d] = nowBJ().slice(0, 10).split('-').map(Number)
  return day > new Date(y, m - 1, d)
}
let itemSeq = 0,
  requestKey = ''
async function lookup(keyword = '') {
  const seq = ++itemSeq
  searching.value = true
  try {
    const res: AjaxResult<Choice[]> = await request({
      url: '/admin/order/manual/options',
      params: {
        type: form.value.type,
        keyword,
        historical: form.value.historical,
        itemId: source.value?.itemId || selected.value.itemId,
        scheduleId: selected.value.scheduleId
      }
    })
    if (seq !== itemSeq) return
    items.value = (res.data || []).map((o) => ({
      ...o,
      key: o.scheduleId || o.itemId,
      label: o.scheduleId
        ? [
            o.name,
            o.status === '0' ? '已下架' : '',
            o.scheduleName,
            o.startDate,
            o.startTime?.slice(0, 5),
            o.available ? '' : '仅补名单'
          ]
            .filter(Boolean)
            .join(' · ')
        : o.name + (o.status === '0' ? ' · 已下架' : '')
    }))
    if (!keyword && (source.value || selected.value.itemId || selected.value.scheduleId) && items.value.length === 1) {
      form.value.item = items.value[0]
      setItem()
    }
  } finally {
    if (seq === itemSeq) searching.value = false
  }
}
function setItem() {
  const item = form.value.item
  if (course.value && !item?.scheduleId) form.value.amount = item?.priceFen ? (item.priceFen / 100).toFixed(2) : ''
  form.value.counted =
    !!form.value.item?.unmatched &&
    (selected.value.originalOnly || !form.value.item?.available || form.value.historical)
  if (!canComplete.value) form.value.completed = false
}
function changeType() {
  form.value.item = undefined
  form.value.counted = false
  form.value.completed = false
  form.value.amount = ''
  items.value = []
  lookup()
}
function resetContact(member?: Member) {
  form.value.name = member?.realName || ''
  form.value.phone = ''
}
type Preset = {
  type?: string
  customer?: Member
  itemId?: number
  scheduleId?: number
  historical?: boolean
  originalOnly?: boolean
}
async function start(row?: RecordRow, preset: Preset = {}) {
  if (saving.value) return
  source.value = row
  form.value = blank(row?.kind || preset.type || (can('business:scope:course') ? 'course' : 'product'))
  form.value.historical = !!preset.historical && can('business:order:history')
  form.value.member = preset.customer
  resetContact(preset.customer)
  selected.value = preset
  items.value = []
  requestKey = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  let seq = itemSeq + 1
  await lookup()
  if (seq !== itemSeq) return
  if (!items.value.length && (row || preset.itemId || preset.scheduleId)) {
    if (preset.scheduleId && !form.value.historical && can('business:order:history')) {
      form.value.historical = true
      seq++
      await lookup()
      if (seq !== itemSeq) return
    }
    if (!items.value.length)
      return invalid(course.value ? '暂无可登记的课程或原班期，请核对所选项目' : '商品已下架或不存在')
  }
  if (preset.originalOnly && !form.value.item?.unmatched) return invalid('原有名额已补全，请刷新名单')
  open.value = true
}
async function save() {
  if (saving.value) return
  const f = form.value,
    o = f.item
  if (!o) return invalid(course.value ? '请选择课程' : '请选择商品')
  if (f.historical && !f.receivedAt) return invalid('请选择原收款时间')
  if (selected.value.originalOnly && !f.counted) return invalid('原有名额已补全，请刷新名单')
  if (o.scheduleId && (f.counted ? !o.unmatched : !o.available)) return invalid('请选择可用名额')
  if (!source.value && !f.name) return invalid('请填写真实姓名')
  if (!source.value && !f.member?.phone && !/^1[3-9]\d{9}$/.test(f.phone)) return invalid('请填写正确的 11 位手机号')
  const amountFen = Math.round(Number(f.amount) * 100)
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(f.amount) || !(amountFen > 0 && amountFen <= 2147483647))
    return invalid('请填写有效的实收金额，最多两位小数')
  if (f.receivedAt && f.receivedAt > nowBJ()) return invalid('收款时间不能晚于现在')
  saving.value = true
  try {
    const res = await send<{ id: number }>('order/manual', {
      requestKey,
      type: f.type,
      itemId: o.itemId,
      version: o.version,
      scheduleId: o.scheduleId,
      scheduleVersion: o.scheduleVersion,
      counted: f.counted,
      historical: f.historical,
      completed: f.historical && f.completed,
      inquiryId: source.value?.id,
      memberId: source.value?.memberId || f.member?.id,
      profileVersion: f.member?.profileVersion,
      name: f.member?.realName ? undefined : f.name,
      phone: f.member?.phone ? undefined : f.phone,
      amountFen,
      receivedAt: f.receivedAt || undefined,
      remark: f.remark
    })
    open.value = false
    ElMessage.success('已登记线下收款')
    emit('saved', res.data!.id)
  } finally {
    saving.value = false
  }
}
onDeactivated(() => {
  ++itemSeq
  open.value = false
})
defineExpose({ start })
</script>

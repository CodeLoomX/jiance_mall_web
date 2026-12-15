<template>
  <EditorPanel
    v-model="open"
    :busy="saving"
    :value="form"
    :title="source ? '登记成交' : '线下补录'"
    save-label="确认收款登记"
    @save="save"
  >
    <div v-if="source" class="ops-box">
      <h3>{{ source.itemName }}</h3>
      <span>{{ source.name }} · {{ source.phone }}</span>
    </div>
    <el-form-item v-else label="成交类型">
      <el-radio-group v-model="form.type" @change="changeType">
        <el-radio-button value="course">课程报名</el-radio-button>
        <el-radio-button value="product">商品购买</el-radio-button>
      </el-radio-group>
    </el-form-item>
    <el-form-item v-if="course || !source" required :label="course ? '课程与班期' : '成交商品'">
      <el-select
        v-model="form.item"
        value-key="key"
        remote
        filterable
        :remote-method="lookup"
        :loading="searching"
        :placeholder="course ? '搜索课程、班期或地点' : '搜索商品名称'"
        no-data-text="暂无可选项目"
        @change="setItem"
      >
        <el-option v-for="o in items" :key="o.key" :label="o.label" :value="o" />
      </el-select>
    </el-form-item>
    <div v-if="!searching && !items.length && source" class="ops-box ops-warn">
      {{ course ? '暂无可登记的班期' : '商品已下架，无法登记' }}
    </div>
    <el-form-item v-if="course && form.item" label="名额">
      <el-radio-group v-model="form.counted">
        <el-radio :value="false" :disabled="!form.item.available">新增报名（余 {{ form.item.remaining }}）</el-radio>
        <el-radio v-if="form.item.unmatched" :value="true">补全原有名单（待补 {{ form.item.unmatched }}）</el-radio>
      </el-radio-group>
    </el-form-item>
    <template v-if="!source">
      <el-form-item v-if="can('business:customer:list')" label="关联小程序用户">
        <el-select
          v-model="form.member"
          value-key="id"
          clearable
          filterable
          remote
          :remote-method="findUsers"
          :loading="finding"
          no-data-text="未找到用户"
          placeholder="可用姓名、单位或手机号查找"
          @change="resetContact"
        >
          <el-option
            v-for="u in users"
            :key="u.id"
            :label="[u.realName || u.nickname, u.phone, u.company, 'ID ' + u.id].filter(Boolean).join(' · ')"
            :value="u"
          />
        </el-select>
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
      <el-form-item label="收款时间">
        <el-date-picker
          type="datetime"
          :editable="false"
          v-model="form.receivedAt"
          value-format="YYYY-MM-DD HH:mm:ss"
          placeholder="默认当前时间"
          :disabled-date="futureDay"
        />
      </el-form-item>
    </div>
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
import { list, money, send, type Member, type RecordRow } from '@/api/business'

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
  available?: number
  unmatched?: number
}
const emit = defineEmits<{ saved: [id: number] }>()
const open = ref(false),
  saving = ref(false),
  searching = ref(false),
  finding = ref(false)
const source = ref<RecordRow>()
const items = ref<Choice[]>([]),
  users = ref<Member[]>([])
const blank = (type: string) => ({
  type,
  counted: false,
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
const price = computed(() => {
  const o = form.value.item
  return o?.priceFen ? money(o.priceFen) : o?.priceLabel
})
function futureDay(day: Date) {
  const [y, m, d] = nowBJ().slice(0, 10).split('-').map(Number)
  return day > new Date(y, m - 1, d)
}
let itemSeq = 0,
  userSeq = 0,
  requestKey = ''
async function lookup(keyword = '') {
  const seq = ++itemSeq
  searching.value = true
  try {
    const res: AjaxResult<Choice[]> = await request({
      url: '/admin/order/manual/options',
      params: { type: form.value.type, keyword, itemId: source.value?.itemId }
    })
    if (seq !== itemSeq) return
    items.value = (res.data || []).map((o) => ({
      ...o,
      key: o.scheduleId || o.itemId,
      label: course.value
        ? [o.name, o.scheduleName, o.startDate, o.startTime?.slice(0, 5), o.available ? '' : '仅补名单']
            .filter(Boolean)
            .join(' · ')
        : o.name
    }))
    if (source.value && !course.value) form.value.item = items.value[0]
  } finally {
    if (seq === itemSeq) searching.value = false
  }
}
function setItem() {
  form.value.counted = !!form.value.item?.unmatched && !form.value.item?.available
}
function changeType() {
  form.value.item = undefined
  form.value.counted = false
  form.value.amount = ''
  items.value = []
  lookup()
}
async function findUsers(keyword: string) {
  const seq = ++userSeq
  users.value = []
  finding.value = !!keyword.trim()
  if (!finding.value) return
  try {
    const res = await list<Member>('customer', { keyword: keyword.trim(), status: '1', pageNum: 1, pageSize: 20 })
    if (seq === userSeq) users.value = res.rows
  } finally {
    if (seq === userSeq) finding.value = false
  }
}
function resetContact() {
  form.value.name = form.value.member?.realName || ''
  form.value.phone = form.value.member?.phone || ''
}
async function start(row?: RecordRow) {
  if (saving.value) return
  source.value = row
  form.value = blank(row?.kind || 'course')
  users.value = []
  items.value = []
  ++userSeq
  finding.value = false
  requestKey = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
  if (row && !course.value) {
    const seq = itemSeq + 1
    await lookup()
    if (seq !== itemSeq) return
    if (!form.value.item) return invalid('商品已下架，无法登记')
  } else lookup()
  open.value = true
}
async function save() {
  if (saving.value) return
  const f = form.value,
    o = f.item
  if (!o) return invalid(course.value ? '请选择班期' : '请选择在售商品')
  if (course.value && (f.counted ? !o.unmatched : !o.available)) return invalid('请选择可用名额')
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
  ++userSeq
  ++itemSeq
  open.value = false
})
defineExpose({ start })
</script>

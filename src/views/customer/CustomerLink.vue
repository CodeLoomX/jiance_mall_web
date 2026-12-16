<template>
  <EditorPanel
    v-model="open"
    :title="source ? '合并至微信用户' : target ? '关联已有单据' : '关联客户'"
    :busy="saving"
    :value="form"
    :save-label="source ? '确认合并' : form.create ? '建档并关联' : '确认关联'"
    @save="save"
  >
    <div class="ops-box">
      <h3>{{ source ? '线下客户 #' + source.id : target ? '客户 #' + target.id : record?.itemName }}</h3>
      {{ name }} · {{ phone }}
    </div>
    <UnlinkedRecords v-if="target" v-model="record" :member-id="target.id" />
    <el-form-item v-else required :label="source ? '微信用户' : '客户档案'">
      <el-radio-group v-if="!source && can('business:customer:add')" v-model="form.create" class="link-choice">
        <el-radio-button :value="false">选择已有客户</el-radio-button>
        <el-radio-button :value="true">用访客资料建档</el-radio-button>
      </el-radio-group>
      <CustomerPicker v-if="!form.create" v-model="form.member" :wechat="!!source" :name="name" existing-only />
    </el-form-item>
    <el-form-item required label="核实依据">
      <el-input
        v-model.trim="form.reason"
        type="textarea"
        maxlength="200"
        :rows="2"
        placeholder="填写核实方式或凭证编号"
      />
    </el-form-item>
    <div v-if="source" class="ops-warn">合并后，线下档案的全部订单和申请会出现在该微信用户的个人中心，原档案归档。</div>
    <div v-else-if="record?.linkedOrder || record?.sourceInquiryId" class="ops-muted">
      本次同时关联原申请和成交订单。
    </div>
  </EditorPanel>
</template>
<script setup lang="ts">
import { ref, computed, onDeactivated } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { can, confirmAction, invalid } from '@/components/Operations/workspace'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import { send, type RecordRow, type Member } from '@/api/business'
import UnlinkedRecords from './UnlinkedRecords.vue'
import CustomerPicker from './CustomerPicker.vue'
const emit = defineEmits<{ saved: [memberId: number, section: 'orders' | 'inquiries'] }>()
const open = ref(false),
  saving = ref(false),
  source = ref<Member>(),
  target = ref<Member>(),
  record = ref<RecordRow>()
const form = ref<{ member?: Member; reason: string; create: boolean }>({ reason: '', create: false })
const name = computed(() => source.value?.realName || target.value?.realName || record.value?.name || '')
const phone = computed(() => source.value?.phone || target.value?.phone || record.value?.phone || '')
function start(row: Member | RecordRow) {
  if (saving.value) return
  target.value = undefined
  source.value = 'customerSource' in row ? row : undefined
  record.value = 'customerSource' in row ? undefined : row
  form.value = { reason: '', create: false }
  open.value = true
}
function choose(member: Member) {
  if (saving.value) return
  source.value = undefined
  target.value = member
  record.value = undefined
  form.value = { member, reason: '', create: false }
  open.value = true
}
async function save() {
  const user = form.value.member,
    from = source.value,
    row = record.value
  if (saving.value) return
  if (!from && !row) return invalid('请选择需要关联的单据')
  if (!form.value.reason) return invalid('请填写核实依据')
  const path = 'customer/link/' + (row?.orderNo ? 'order' : 'inquiry') + '/' + row?.id
  if (form.value.create && row) {
    saving.value = true
    try {
      const res = await send<{ id: number }>(path + '/create', { text: form.value.reason })
      open.value = false
      ElMessage.success('已建档并关联')
      emit('saved', res.data!.id, row.orderNo ? 'orders' : 'inquiries')
    } finally {
      saving.value = false
    }
    return
  }
  if (!user) return invalid('请选择客户')
  if (!user.realName || !user.phone || user.realName !== name.value) return invalid('请核对客户姓名和手机资料')
  if (
    user.customerSource === 'wechat' &&
    !(await confirmAction(
      '请确认已核实身份，相关记录将对微信用户 ' + user.realName + ' #' + user.id + ' 可见。',
      from ? '确认合并' : '确认关联'
    ))
  )
    return
  saving.value = true
  try {
    await send(from ? 'customer/' + from.id + '/merge' : path, {
      memberId: user.id,
      profileVersion: user.profileVersion,
      sourceVersion: from?.profileVersion,
      reason: form.value.reason
    })
    open.value = false
    ElMessage.success(from ? '已合并客户档案' : '已关联客户')
    emit('saved', user.id, row && !row.orderNo ? 'inquiries' : 'orders')
  } finally {
    saving.value = false
  }
}
onDeactivated(() => {
  open.value = false
})
defineExpose({ start, choose })
</script>
<style scoped>
.link-choice {
  margin-bottom: 10px;
}
</style>

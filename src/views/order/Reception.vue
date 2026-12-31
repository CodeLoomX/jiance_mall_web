<template>
  <div v-if="active && can('business:scope:visit', 'business:order:visit')" class="ops-actions reception">
    <el-button v-if="confirmed" type="primary" :loading="busy" @click="arrive">登记到访</el-button>
    <el-button :type="confirmed ? 'default' : 'primary'" :disabled="busy" @click="start(false)">{{
      confirmed ? '调整接待' : '确认接待'
    }}</el-button>
    <el-button :disabled="busy" @click="start(true)">取消预约</el-button>
  </div>
  <EditorPanel
    v-model="open"
    :title="cancel ? '取消预约' : confirmed ? '调整接待' : '确认接待'"
    :value="form"
    :busy="busy"
    :save-label="cancel ? '确认取消' : '保存安排'"
    @save="save"
  >
    <div class="ops-box">{{ row.name }} · 申请到访 {{ row.visitDate }}</div>
    <template v-if="!cancel">
      <div class="appointment-fields">
        <el-form-item label="接待日期" required>
          <el-date-picker v-model="form.day" type="date" :editable="false" :disabled-date="pastDay"
            value-format="YYYY-MM-DD" placeholder="选择接待日期" />
        </el-form-item>
        <el-form-item label="接待时刻" required>
          <el-time-picker v-model="form.clock" :editable="true" value-format="HH:mm" format="HH:mm" placeholder="选择或输入时刻" />
        </el-form-item>
      </div>
      <el-form-item label="接待地址" required
        ><el-input v-model.trim="form.receptionAddress" maxlength="255" placeholder="具体地址、楼层和房间"
      /></el-form-item>
      <el-form-item label="接待说明（客户可见）">
        <el-input v-model.trim="form.receptionNote" type="textarea" :rows="2" maxlength="300" />
      </el-form-item>
    </template>
    <el-form-item :label="cancel ? '取消原因（内部）' : '内部备注'" :required="cancel">
      <el-input v-model.trim="form.note" type="textarea" :rows="2" maxlength="400" />
    </el-form-item>
  </EditorPanel>
</template>
<script setup lang="ts">
import { ref, computed } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { can, invalid, nowBJ, pastDay, confirmAction } from '@/components/Operations/workspace'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import { send, type RecordRow } from '@/api/business'
const props = defineProps<{ row: RecordRow }>()
const emit = defineEmits<{ saved: [] }>()
const open = ref(false),
  cancel = ref(false),
  busy = ref(false)
const confirmed = computed(() => props.row.status === 'confirmed')
const active = computed(() => confirmed.value || props.row.status === 'pending')
function blank() {
  return {
    day: props.row.receptionTime?.slice(0,10) || props.row.visitDate || '',
    clock: props.row.receptionTime?.slice(11,16) || '',
    receptionAddress: props.row.receptionAddress || '',
    receptionNote: props.row.receptionNote || '',
    note: ''
  }
}
const form = ref(blank())
function start(stop: boolean) {
  cancel.value = stop
  form.value = blank()
  open.value = true
}
async function arrive() {
  if (await confirmAction('确认 ' + props.row.name + ' 已到访？', '登记到访')) await submit('arrived')
}
function save() {
  const f = form.value
  if (cancel.value) {
    if (!f.note) return invalid('请填写取消原因')
    return submit('cancelled')
  }
  if (!f.day) return invalid('请选择接待日期')
  if (!f.clock) return invalid('请选择接待时刻')
  if (f.day + ' ' + f.clock + ':00' <= nowBJ()) return invalid('请选择未来的接待时间')
  if (!f.receptionAddress) return invalid('请填写接待地址')
  return submit('confirmed')
}
async function submit(status: string) {
  if (busy.value) return
  busy.value = true
  try {
    await send('inquiry/' + props.row.id + '/visit', {
      receptionTime: status === 'confirmed' ? form.value.day + ' ' + form.value.clock + ':00' : props.row.receptionTime,
      receptionAddress: form.value.receptionAddress,
      receptionNote: form.value.receptionNote,
      note: status === 'arrived' ? '' : form.value.note,
      status,
      visitVersion: props.row.visitVersion
    })
    open.value = false
    ElMessage.success(status === 'arrived' ? '已登记到访' : status === 'cancelled' ? '已取消预约' : '已保存接待安排')
    emit('saved')
  } finally {
    busy.value = false
  }
}
</script>
<style scoped>
.appointment-fields { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,1fr); gap: 0 16px; }
.appointment-fields :deep(.el-date-editor.el-input) { width: 100%; }
@media (max-width: 540px) { .appointment-fields { grid-template-columns: 1fr; } }
.reception {
  flex-wrap: wrap;
}
</style>

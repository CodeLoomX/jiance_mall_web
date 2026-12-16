<template>
  <EditorPanel
    v-model="open"
    :value="form"
    :busy="saving"
    :title="form.id ? '编辑客户 · ' + title : '新增线下客户'"
    @save="save"
  >
    <div v-if="form.offline" class="ops-grid">
      <el-form-item required label="姓名">
        <el-input v-model.trim="form.realName" maxlength="50" placeholder="客户姓名" />
      </el-form-item>
      <el-form-item required label="联系电话">
        <el-input
          v-if="!form.id || can(prefix + 'phone')"
          v-model.trim="form.phone"
          maxlength="11"
          :placeholder="masked || '11 位手机号'"
          inputmode="tel"
        />
        <span v-else>{{ masked }}</span>
      </el-form-item>
    </div>
    <el-form-item label="公司或单位"><el-input v-model.trim="form.company" clearable maxlength="120" /></el-form-item>
    <el-form-item label="客户标签">
      <el-select
        v-model="form.tags"
        multiple
        filterable
        allow-create
        default-first-option
        placeholder="选择或输入标签，回车添加"
        :multiple-limit="8"
      >
        <el-option v-for="tag in choices" :key="tag" :label="tag" :value="tag" />
      </el-select>
    </el-form-item>
    <el-form-item v-if="can(prefix + 'remark')" label="内部备注">
      <el-input v-model.trim="form.remark" type="textarea" :rows="3" maxlength="500" />
    </el-form-item>
  </EditorPanel>
</template>
<script setup lang="ts">
import { computed, onDeactivated, ref } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import { can, invalid } from '@/components/Operations/workspace'
import { send, type Member } from '@/api/business'
const props = defineProps<{ tags?: string[] }>()
const emit = defineEmits<{ saved: [member?: Member] }>()
const prefix = 'business:customer:'
const open = ref(false),
  saving = ref(false),
  title = ref(''),
  masked = ref('')
const choices = computed(() => [...new Set([...(props.tags || []), '企业客户', '工会职工', '学员', '重点跟进'])])
const values = (row?: Member) => ({
  id: row?.id,
  profileVersion: row?.profileVersion,
  offline: !row || row.customerSource === 'offline',
  realName: row?.realName || '',
  phone: '',
  company: row?.company || '',
  tags: [...(row?.tags || [])],
  remark: row?.remark || ''
})
const form = ref(values())
function start(row?: Member) {
  if (saving.value) return
  form.value = values(row)
  masked.value = row?.phone || ''
  title.value = row?.realName || row?.nickname || '#' + row?.id
  open.value = true
}
async function save() {
  if (saving.value) return
  const f = form.value
  if (f.offline && !f.realName) return invalid('请填写姓名')
  if (f.offline && (!f.id || f.phone) && !/^1[3-9]\d{9}$/.test(f.phone)) return invalid('请填写正确的 11 位手机号')
  const tags = [...new Set(f.tags.map((t) => t.trim()))]
  if (tags.some((t) => !t || t.length > 20)) return invalid('标签需为 1 至 20 个字符')
  saving.value = true
  try {
    const res = await send<Member>(
      f.id ? 'customer/' + f.id : 'customer',
      {
        realName: f.offline ? f.realName : undefined,
        phone: f.offline && f.phone ? f.phone : undefined,
        company: f.company,
        tags,
        profileVersion: f.profileVersion,
        remark: can(prefix + 'remark') ? f.remark : undefined
      },
      f.id ? 'put' : 'post'
    )
    open.value = false
    ElMessage.success(f.id ? '已保存' : '已建立客户档案')
    emit('saved', res.data)
  } finally {
    saving.value = false
  }
}
onDeactivated(() => {
  open.value = false
})
defineExpose({ start })
</script>

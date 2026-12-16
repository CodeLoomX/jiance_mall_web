<template>
  <el-form-item :label="company ? '公司默认客服' : '联系顾问'" :required="company">
    <el-select
      v-model="selection"
      filterable
      :loading="loading"
      :placeholder="company ? '请选择联系方式' : '跟随公司默认客服'"
      @visible-change="refresh"
    >
      <el-option v-if="!company" :value="0" label="跟随公司默认客服" />
      <el-option
        v-for="item in contacts"
        :key="item.id"
        :value="item.id!"
        :label="item.name + (item.isCompany ? '（公司默认）' : '')"
      >
        {{ item.name }} · {{ item.phone || item.wechat || '微信二维码' }}
      </el-option>
    </el-select>
    <div class="ops-muted contact-summary">
      <span v-if="selected"
        >{{ !company && !value ? '跟随 ' : '' }}{{ selected.name }} ·
        {{ [selected.phone, selected.wechat, selected.qrcodeUrl && '微信二维码'].filter(Boolean).join(' · ') }}</span
      >
      <span v-else-if="!loading">{{
        failed
          ? '加载失败，请重新展开下拉框'
          : value
            ? '原联系方式已失效，请重新选择'
            : '请在「内容展示 → 联系方式」维护客服，并在公司介绍中选定默认客服'
      }}</span>
    </div>
  </el-form-item>
</template>
<script setup lang="ts">
import { ref, computed, onMounted, onActivated, onDeactivated } from '@vue/runtime-core'
import { detail, type Contact } from '@/api/business'
const props = defineProps<{ company?: boolean }>()
const value = defineModel<number>()
// 0 只用于下拉框，业务数据中空引用表示跟随公司。
const selection = computed({
  get: () => value.value ?? (props.company ? undefined : 0),
  set: (id: number | undefined) => {
    value.value = id || undefined
  }
})
const contacts = ref<Contact[]>([])
const selected = computed(() =>
  contacts.value.find((c) => (value.value ? c.id === value.value : !props.company && c.isCompany))
)
const loading = ref(false)
const failed = ref(false)
async function refresh(visible = true) {
  if (!visible || loading.value) return
  loading.value = true
  try {
    contacts.value = await detail<Contact[]>('contact/options')
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
onMounted(refresh)
let returning = false
onDeactivated(() => {
  returning = true
})
onActivated(() => {
  if (returning) {
    returning = false
    refresh()
  }
})
</script>
<style scoped>
.contact-summary {
  margin-top: 7px;
  overflow-wrap: anywhere;
}
</style>

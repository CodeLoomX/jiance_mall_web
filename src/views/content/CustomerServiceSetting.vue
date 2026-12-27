<template>
  <section class="ops-sheet service" aria-label="微信客服">
    <div class="service-main">
      <el-icon class="service-icon" :size="22"><ChatDotRound /></el-icon>
      <strong>微信客服</strong>
      <el-button v-if="failed" link type="primary" @click="load">重新加载</el-button>
      <el-switch
        v-else
        :model-value="enabled"
        aria-label="小程序微信客服入口"
        :loading="loading || saving"
        :disabled="!editable || loading || saving"
        @change="toggle"
      />
    </div>
    <div class="accounts" aria-live="polite">
      <span v-if="accountError" class="warning">{{ accountError }}</span>
      <span v-else-if="accounts" :class="{ warning: !accounts.bound }">
        {{ accounts.total ? '已绑定 ' + accounts.bound + ' / ' + accounts.total + ' 人' : '暂无客服账号' }}
      </span>
      <el-button link type="primary" :loading="checking" @click="checkAccounts">
        {{ accounts || accountError ? '重新查询' : '查询绑定' }}
      </el-button>
    </div>
    <div class="service-links">
      <a href="https://mp.weixin.qq.com/" target="_blank" rel="noopener noreferrer">
        公众平台绑定 <el-icon><TopRight /></el-icon>
      </a>
      <a href="https://mpkf.weixin.qq.com/" target="_blank" rel="noopener noreferrer">
        客服工作台 <el-icon><TopRight /></el-icon>
      </a>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onActivated, onDeactivated, onMounted, ref } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { ChatDotRound, TopRight } from '@element-plus/icons-vue'
import { getCustomerService, saveCustomerService, getServiceAccounts, type ServiceAccounts } from '@/api/content/customerService'

const props = defineProps<{ editable: boolean }>()
const enabled = ref(false)
const loading = ref(false)
const failed = ref(false)
const saving = ref(false)
const checking = ref(false)
const accounts = ref<ServiceAccounts>()
const accountError = ref('')

async function load() {
  if (loading.value || saving.value) return
  failed.value = false
  loading.value = true
  try {
    const { data } = await getCustomerService()
    if (typeof data?.enabled !== 'boolean') throw new Error()
    enabled.value = data.enabled
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

async function toggle(value: boolean | number | string) {
  if (!props.editable || saving.value || loading.value || typeof value !== 'boolean') return
  saving.value = true
  try {
    await saveCustomerService(value)
    enabled.value = value
    ElMessage.success(value ? '已开启小程序客服入口' : '已关闭小程序客服入口')
  } catch {
    // 网络超时也可能已保存，重新读取服务端状态。
    saving.value = false
    await load()
  } finally {
    saving.value = false
  }
}

async function checkAccounts() {
  if (checking.value) return
  checking.value = true
  accountError.value = ''
  accounts.value = undefined
  try {
    const { data } = await getServiceAccounts()
    if (!data) throw new Error('暂时无法查询客服账号')
    accounts.value = data
  } catch (error) {
    accountError.value = error instanceof Error ? error.message : '暂时无法查询客服账号'
  } finally {
    checking.value = false
  }
}

onMounted(load)
let returning = false
onDeactivated(() => { returning = true })
onActivated(() => {
  if (!returning) return
  returning = false
  accounts.value = undefined
  accountError.value = ''
  load()
})
</script>

<style scoped>
.service, .service-main, .accounts, .service-links, a {
  display: flex;
  align-items: center;
}
.service {
  flex-wrap: wrap;
  padding: 14px 22px;
  margin-bottom: 16px;
  gap: 10px 26px;
  font-size: 14px;
}
.service-main, .accounts { gap: 10px; }
.service-main strong { font-size: 16px; margin-right: 4px; }
.service-icon { color: #08a961; }
.accounts { flex-wrap: wrap; color: var(--el-text-color-secondary); }
.warning { color: var(--el-color-warning-dark-2); }
.service-links { margin-left: auto; gap: 20px; flex-wrap: wrap; }
a { gap: 3px; color: var(--el-text-color-regular); }
a:hover { color: var(--el-color-primary); }
@container (max-width: 650px) {
  .service-links { width: 100%; }
}
</style>

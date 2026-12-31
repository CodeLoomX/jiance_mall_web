<template>
  <button
    v-if="failed || summary?.total"
    type="button"
    class="order-reminder"
    :title="hint"
    aria-live="polite"
    @click="openOrders"
  >
    {{ failed ? '提醒未更新' : '订单待联系' }}
    <span v-if="summary?.total">{{ summary.total }}</span>
  </button>
</template>

<script setup lang="ts">
import { useDocumentVisibility, useEventBus, useIdle, useIntervalFn } from '@vueuse/core'
import { computed, onScopeDispose, ref, watch } from '@vue/runtime-core'
import { ElNotification } from 'element-plus'
import { useRouter } from 'vue-router'
import request from '@/utils/request'
import type { AjaxResult } from '@/types/api/common'

interface Reminder {
  total: number
  latestId: number
  dueCount: number
  mockCount: number
}

const router = useRouter()
const reminders = useEventBus<'refresh' | 'open'>('order:contacts')
const summary = ref<Reminder>()
const failed = ref(false)
const hint = computed(() => {
  if (failed.value) return '提醒刷新失败，点击查看待联系订单'
  const value = summary.value
  if (!value) return ''
  return ['查看待联系订单', value.dueCount && ('回访到期 ' + value.dueCount + ' 笔'),
    value.mockCount && ('模拟订单 ' + value.mockCount + ' 笔')].filter(Boolean).join(' · ')
})

function openOrders() {
  const target = { path: '/business/order', query: { section: 'order', contact: '1' } }
  // 已在同一路由时，清除操作员临时追加的筛选并回到第一页。
  if (router.currentRoute.value.fullPath === router.resolve(target).fullPath) reminders.emit('open')
  else router.push(target)
}

// 页面闲置时停止请求，避免用后台轮询持续续签登录状态。
const { idle } = useIdle(10 * 60 * 1000)
const visibility = useDocumentVisibility()
const active = computed(() => !idle.value && visibility.value === 'visible')
let revision = 0
let newest = 0
let notice: ReturnType<typeof ElNotification> | undefined

async function refresh() {
  if (!active.value) return
  const id = ++revision
  try {
    const reply: AjaxResult<Reminder> = await request({
      url: '/admin/order/contact-reminder', method: 'get', showError: false
    })
    if (id !== revision || !active.value || !reply.data) return
    const next = reply.data
    const last = summary.value
    failed.value = false
    summary.value = next
    // 登录时仅显示积压数，新单或回访到期才弹一次。相同数量下仍能识别新订单。
    if (last && (next.latestId > newest || next.dueCount > last.dueCount)) {
      notice?.close()
      notice = ElNotification({
        title: next.latestId > newest ? (next.total === next.mockCount ? '新增模拟订单' : '新增订单') : '回访到期',
        message: next.total + ' 笔订单待联系，点击查看',
        type: 'warning',
        onClick: openOrders
      })
    } else if (!next.total) notice?.close()
    newest = Math.max(newest, next.latestId)
  } catch {
    if (id === revision) failed.value = true
  }
}

useIntervalFn(refresh, 30000)
watch(active, value => { if (value) refresh() }, { immediate: true })
reminders.on(event => { if (event === 'refresh') refresh() })
onScopeDispose(() => {
  revision++
  notice?.close()
})
</script>

<style scoped>
.order-reminder {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  background: var(--el-color-warning-light-9);
  color: var(--el-text-color-primary);
  margin-right: 8px;
  padding: 6px 9px;
  border: 0;
  border-radius: 6px;
  font-size: 13px;
  line-height: 18px;
  cursor: pointer;
  white-space: nowrap;
}
.order-reminder:hover { background: var(--el-color-warning-light-8); }
.order-reminder span {
  background: var(--el-color-danger);
  color: white;
  min-width: 18px;
  padding: 0 5px;
  border-radius: 12px;
  font-weight: 600;
}
</style>

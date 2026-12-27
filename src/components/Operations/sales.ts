import { ElMessageBox } from 'element-plus'
import { onActivated, onMounted, ref } from '@vue/runtime-core'
import request from '@/utils/request'
import type { AjaxResult } from '@/types/api/common'
import { detail, money } from '@/api/business'
import { confirmAction } from './workspace'

type Kind = 'course' | 'product'
// 本地模拟支付需要同时打开服务和项目开关，项目设置独立保留。
export function usePaymentMode() {
  const mockPayment = ref<boolean>()
  let pending = false
  async function refresh() {
    if (pending) return
    pending = true
    try {
      const result: AjaxResult<{ mockPayment: boolean }> = await request({
        url: '/miniapp/auth/options', method: 'get', headers: { isToken: false }, showError: false
      })
      mockPayment.value = result.data?.mockPayment
    } catch {
      mockPayment.value = undefined
    } finally {
      pending = false
    }
  }
  onMounted(refresh)
  onActivated(refresh)
  return { mockPayment, purchaseMode: (enabled?: boolean) => purchaseLabel(enabled, mockPayment.value) }
}

function purchaseLabel(enabled?: boolean, mockPayment?: boolean) {
  if (!enabled) return '联系顾问'
  if (mockPayment === undefined) return '支付状态待确认'
  return mockPayment ? '模拟支付' : '联系顾问（支付未开放）'
}

interface Impact {
  pending: number
  banners: number
}

async function impact(kind: Kind, id: number, hide: boolean) {
  const data = await detail<Impact>(kind + '/' + id + '/impact')
  const facts: string[] = []
  if (hide && data.banners) facts.push(data.banners + ' 张轮播图将隐藏')
  if (data.pending) facts.push(data.pending + ' 笔已付订单仍需办理')
  return facts.length ? ' ' + facts.join('，') + '。' : ''
}

export async function toggleSale(
  kind: Kind,
  row: { id?: number; status?: string; name: string; priceFen?: number; unit?: string; onlinePayEnabled?: boolean },
  mockPayment?: boolean
) {
  if (row.status === '1') {
    return confirmAction('下架“' + row.name + '”并停止新订单？' + (await impact(kind, row.id!, true)), '下架')
  }
  const mode = purchaseLabel(row.onlinePayEnabled, mockPayment)
  const amount = row.onlinePayEnabled && mockPayment ? ' ' + money(row.priceFen) + (row.unit ? ' / ' + row.unit : '') : ''
  return confirmAction('确认上架“' + row.name + '”？' + mode + amount, '上架')
}

export async function paymentChange(kind: Kind, id: number, enabled: boolean) {
  const title = enabled ? '开启项目支付开关' : '关闭项目支付开关'
  const message = '变更原因' + (enabled ? '' : await impact(kind, id, false))
  const result = await ElMessageBox.prompt(message, title, {
    inputType: 'textarea',
    inputValidator: (s: string) => (!!s?.trim() && s.length <= 300) || '请填写 300 字以内的原因',
    confirmButtonText: '保存',
    cancelButtonText: '取消'
  }).catch(() => null)
  return result?.value.trim()
}

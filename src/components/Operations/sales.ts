import { ElMessageBox } from 'element-plus'
import { detail, money } from '@/api/business'
import { confirmAction } from './workspace'

type Kind = 'course' | 'product'
interface Impact {
  pending: number
  schedules: number
  banners: number
}

async function impact(kind: Kind, id: number, hide: boolean) {
  const data = await detail<Impact>(kind + '/' + id + '/impact')
  const facts: string[] = []
  if (hide && data.schedules) facts.push(data.schedules + ' 个班期将停止新报名')
  if (hide && data.banners) facts.push(data.banners + ' 张轮播图将隐藏')
  if (data.pending) facts.push(data.pending + ' 笔已付订单仍需办理')
  return facts.length ? ' ' + facts.join('，') + '。' : ''
}

export async function toggleSale(
  kind: Kind,
  row: { id?: number; status?: string; name: string; priceFen?: number; unit?: string; onlinePayEnabled?: boolean }
) {
  if (row.status === '1') {
    return confirmAction('下架“' + row.name + '”并停止新订单？' + (await impact(kind, row.id!, true)), '下架')
  }
  const terms = row.onlinePayEnabled ? money(row.priceFen) + (row.unit ? ' / ' + row.unit : '') : '联系顾问'
  return confirmAction(
    '上架“' + row.name + '”？购买方式为' + (row.onlinePayEnabled ? '在线支付，金额 ' : '') + terms + '。',
    '上架'
  )
}

export async function paymentChange(kind: Kind, id: number, enabled: boolean) {
  const title = enabled ? '开启在线支付' : '改为联系顾问'
  const message = '变更原因' + (enabled ? '' : await impact(kind, id, false))
  const result = await ElMessageBox.prompt(message, title, {
    inputType: 'textarea',
    inputValidator: (s: string) => (!!s?.trim() && s.length <= 300) || '请填写 300 字以内的原因',
    confirmButtonText: '保存',
    cancelButtonText: '取消'
  }).catch(() => null)
  return result?.value.trim()
}

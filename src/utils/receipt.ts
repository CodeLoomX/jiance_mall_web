import type { RecordRow } from '@/api/business'

export const money = (fen?: number | null) =>
  fen == null
    ? '—'
    : '¥' +
      (fen / 100).toLocaleString('zh-CN', { minimumFractionDigits: fen % 100 === 0 ? 0 : 2, maximumFractionDigits: 2 })

export const unrecordedLabel = '金额未登记'

export function orderAmount(row: Pick<RecordRow, 'payStatus' | 'payMethod' | 'paidFen' | 'amountFen'>) {
  if (row.payStatus === 'unrecorded' || (row.payMethod === 'offline' && row.paidFen == null && row.amountFen == null))
    return unrecordedLabel
  return money(row.paidFen ?? row.amountFen)
}

type OrderState = Pick<RecordRow, 'payMethod' | 'payStatus' | 'orderStatus' | 'historical'>

export function canFulfill(row: OrderState) {
  return row.payStatus === 'paid' || (row.payMethod === 'offline' && row.payStatus === 'unrecorded')
}

export function offlineActions(row?: OrderState) {
  const valid = row?.payMethod === 'offline' && canFulfill(row) &&
    ['pending_schedule', 'pending_confirm', 'scheduled', 'pending_delivery', 'completed'].includes(row.orderStatus)
  const pending = valid && row.orderStatus !== 'completed'
  return {
    addAmount: valid && row.payStatus === 'unrecorded',
    refund: pending && row.payStatus === 'paid',
    voidOrder: pending || (valid && !!row.historical)
  }
}

type ReceiptInput = { amount: string; receivedAt?: string | null }
type Receipt = { amountFen?: number; receivedAt?: string } | { error: string }

// 金额空缺时不提交金额和时间，以免将登记时间当成收款时间。
export function parseReceipt(input: ReceiptInput, historical: boolean, now: string, required = false): Receipt {
  const amount = input.amount.trim()
  if (!amount) return required ? { error: '请填写实收金额' } : {}
  const amountFen = Math.round(Number(amount) * 100)
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(amount) || amountFen <= 0 || amountFen > 2147483647)
    return { error: '请填写有效的实收金额，最多两位小数' }
  if (historical && !input.receivedAt) return { error: '请选择原收款时间' }
  if (input.receivedAt && input.receivedAt > now) return { error: '收款时间不能晚于现在' }
  return input.receivedAt ? { amountFen, receivedAt: input.receivedAt } : { amountFen }
}

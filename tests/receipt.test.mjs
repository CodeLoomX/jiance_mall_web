import test from 'node:test'
import assert from 'node:assert/strict'
import { canFulfill, money, offlineActions, orderAmount, parseReceipt } from '../src/utils/receipt.ts'

const now = '2026-12-23 12:00:00'
const receivedAt = '2026-12-22 13:14:15'
const order = { payMethod: 'offline', payStatus: 'unrecorded', orderStatus: 'pending_schedule' }

test('线下登记与历史补录都允许金额留空，清空金额后不提交残留收款时间', () => {
  for (const historical of [false, true]) {
    assert.deepEqual(parseReceipt({ amount: '' }, historical, now), {})
    assert.deepEqual(parseReceipt({ amount: '  ', receivedAt }, historical, now), {})
    assert.ok(parseReceipt({ amount: '' }, historical, now, true).error)
  }
})

test('仅允许有效正金额，按分精确提交；普通登记可省时间，历史订单补录必须提供原收款时间', () => {
  for (const amount of ['0', '0.00', '-1', '1.999', '1e2', '1.', '21474836.48', 'abc']) {
    assert.ok(parseReceipt({ amount }, false, now).error, amount)
  }
  for (const required of [false, true]) {
    assert.deepEqual(parseReceipt({ amount: '0.29' }, false, now, required), { amountFen: 29 })
    assert.deepEqual(parseReceipt({ amount: '21474836.47' }, false, now, required), { amountFen: 2147483647 })
    assert.deepEqual(parseReceipt({ amount: ' 42.5 ', receivedAt }, true, now, required), { amountFen: 4250, receivedAt })
    assert.ok(parseReceipt({ amount: '1' }, true, now, required).error)
    assert.ok(parseReceipt({ amount: '1', receivedAt: '2026-12-24 08:00:00' }, false, now, required).error)
  }
})

test('未登记金额不显示零元或项目标价，已登记金额与累计实收正常显示', () => {
  assert.equal(orderAmount(order), '金额未登记')
  assert.equal(orderAmount({ ...order, amountFen: 19900, paidFen: 0 }), '金额未登记')
  assert.equal(orderAmount({ ...order, payStatus: 'voided', paidFen: null }), '金额未登记')
  assert.equal(orderAmount({ ...order, payStatus: 'paid', paidFen: 8901 }), '¥89.01')
  assert.equal(money(0), '¥0')
})

test('未登记的进行中订单仍能跟进和履约，可补录或撤销，登记实收后才可退款', () => {
  for (const orderStatus of ['pending_schedule', 'pending_confirm', 'pending_delivery', 'scheduled']) {
    const row = { ...order, orderStatus }
    assert.equal(canFulfill(row), true)
    assert.deepEqual(offlineActions(row), { addAmount: true, refund: false, voidOrder: true })
    assert.deepEqual(offlineActions({ ...row, payStatus: 'paid' }), { addAmount: false, refund: true, voidOrder: true })
  }
})

test('完成后仍可补录金额，只有历史完成单允许撤销，结束订单与模拟支付不开放线下操作', () => {
  const completed = { ...order, orderStatus: 'completed' }
  assert.deepEqual(offlineActions(completed), { addAmount: true, refund: false, voidOrder: false })
  assert.deepEqual(offlineActions({ ...completed, historical: 1 }), { addAmount: true, refund: false, voidOrder: true })
  for (const payStatus of ['refunding', 'refunded', 'voided']) {
    assert.equal(canFulfill({ ...order, payStatus }), false)
    assert.deepEqual(offlineActions({ ...order, payStatus }), { addAmount: false, refund: false, voidOrder: false })
  }
  assert.deepEqual(offlineActions({ ...order, payMethod: 'mock', payStatus: 'paid' }), {
    addAmount: false, refund: false, voidOrder: false
  })
})

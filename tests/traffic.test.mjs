import assert from 'node:assert/strict'
import test from 'node:test'
import { outsideTrafficWindow, trafficRange, useIpDisclosure, useTraffic } from '../src/views/customer/traffic.ts'

const query = { from: '2026-12-27', to: '2026-12-27', kind: 'all' }
const ip = '203.0.113.14'
const masked = '203.0.113.*'
const response = {
  rows: [{ id: 1, ip: masked }, { id: 2, ip: masked }],
  total: 2,
  summary: { visitors: 2, memberVisitors: 1, guestVisitors: 1, sessions: 2 }
}

test('统计周期包含今日，按北京时间的自然日处理跨年、闰年和可选日期边界', () => {
  assert.deepEqual(trafficRange('2026-12-27', 1), ['2026-12-27', '2026-12-27'])
  assert.deepEqual(trafficRange('2027-01-06', 7), ['2026-12-31', '2027-01-06'])
  assert.deepEqual(trafficRange('2024-03-01', 30), ['2024-02-01', '2024-03-01'])
  const disabled = (month, day) => outsideTrafficWindow(new Date(2024, month - 1, day), '2024-03-01')
  assert.equal(disabled(1, 31), true)
  assert.equal(disabled(2, 1), false)
  assert.equal(disabled(3, 1), false)
  assert.equal(disabled(3, 2), true)
})

test('客户详情只能显示当前选中的 IP，异步响应、关闭抽屉或权限失败不会恢复原文', async () => {
  const requests = []
  const state = useIpDisclosure(() => new Promise((resolve, reject) => requests.push({ resolve, reject })))
  const first = state.toggleIp(12)
  const second = state.toggleIp(16)
  requests[1].resolve(ip)
  await second
  requests[0].resolve('203.0.113.13')
  await first
  assert.deepEqual(state.disclosure.value, { id: 16, ip })
  await state.toggleIp(16)
  assert.equal(state.disclosure.value, undefined)
  const pending = state.toggleIp(12)
  state.conceal()
  requests[2].resolve(ip)
  await pending
  assert.equal(state.disclosure.value, undefined)
  const denied = state.toggleIp(12)
  requests[3].reject(new Error('403'))
  await denied
  assert.equal(state.disclosure.value, undefined)
})

test('明细切换身份或分页时不保留 IP 原文，汇总仍用区间总数', async () => {
  const requests = []
  let lookups = 0
  const state = useTraffic(async params => {
    requests.push(params)
    return params.kind === 'all' ? response : { ...response, rows: [response.rows[1]], total: 1 }
  }, async () => { lookups++; return ip })
  await state.load(query)
  assert.equal(lookups, 0)
  await state.toggleIp(1)
  assert.equal(state.disclosure.value.ip, ip)
  assert.equal(response.rows[0].ip, masked)
  await state.load({ ...query, kind: 'guest' })
  assert.equal(state.disclosure.value, undefined)
  assert.equal(state.result.value.summary.visitors, 2)
  assert.equal(state.result.value.total, 1)
  assert.deepEqual(requests.at(-1), { ...query, kind: 'guest', pageNum: 1, pageSize: 10 })
  await state.toggleIp(1)
  assert.equal(lookups, 1)
  await state.toggleIp(2)
  state.page.value = 2
  await state.load(query)
  assert.equal(state.disclosure.value, undefined)
  assert.equal(requests.at(-2).pageNum, 2)
  assert.equal(requests.at(-1).pageNum, 1)
  assert.equal(state.page.value, 1)
})

test('快速切换筛选条件和关闭页面时丢弃过期响应', async () => {
  const pending = []
  const state = useTraffic(() => new Promise(resolve => pending.push(resolve)), async () => ip)
  const first = state.load(query)
  const second = state.load({ ...query, kind: 'member' })
  pending[1]({ ...response, rows: [], total: 0 })
  await second
  pending[0](response)
  await first
  assert.equal(state.result.value.total, 0)
  const closed = state.load(query)
  state.clear()
  pending[2](response)
  await closed
  assert.equal(state.result.value, undefined)
  assert.equal(state.loading.value, false)
})

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plan, dates, validate, infer, suggested, calendarCells, ordered } from '../src/views/course/planner.ts'
import { aggregate, yuan } from '../src/views/dashboard/revenue.ts'

const full = [{start:'09:00',end:'17:00'}]
const split = [{start:'09:00',end:'12:00'}, {start:'13:30',end:'17:00'}]

test('1 天班只需要一个日期，保留旧班原有开课时间', () => {
  assert.deepEqual(suggested('2027-01-16','14:30:00',1),[{date:'2027-01-16', start:'14:30', end:'17:00'}])
})
test('工作日自动跳过周末，连续班不跳过周末，周末班自动对齐首日', () => {
  assert.deepEqual(dates(plan('2027-01-15',2,full,'work')),['2027-01-15','2027-01-18'])
  assert.deepEqual(dates(plan('2027-01-15',2,full,'daily')),['2027-01-15','2027-01-16'])
  assert.deepEqual(dates(plan('2027-01-15',3,full,'weekend')),['2027-01-16','2027-01-17','2027-01-23'])
})
test('每周固定课和自选周二周四可跨年，每天可分两段', () => {
  assert.deepEqual(dates(plan('2026-12-31',2,full,'weekly')),['2026-12-31','2027-01-07'])
  const rows = plan('2026-12-31',4,split,'custom',[1,3])
  assert.deepEqual(dates(rows),['2026-12-31','2027-01-05','2027-01-07','2027-01-12'])
  assert.equal(rows.length,8)
  assert.equal(infer(rows).regular,true)
  rows.at(-1).end='16:30'
  assert.equal(infer(rows).regular,false)
  assert.match(validate(rows,5),/至少需要 5/)
})
test('按日期和时间排序，重叠时段不能保存，前后相邻允许', () => {
  const rows = plan('2027-01-16',1,split,'daily')
  rows[1].start='12:00'
  assert.equal(validate(ordered(rows.toReversed()),1),'')
  rows[1].start='11:59'
  assert.match(validate(rows,1),/重叠/)
  assert.deepEqual(plan('2027-01-01',184,split,'daily'),[])
  assert.deepEqual(plan('2027-01-01',3,full,'custom',[]),[])
  assert.ok(calendarCells('2028-02').includes('2028-02-29'))
})
test('实际收入、跨月退款、模拟金额各自汇总，客户数不随模拟开关变化', () => {
  const report = {year:2024,today:'2024-03-31',customers:[{dayKey:'2024-02-29',additions:4,wechat:3}],
    cash:[
      {dayKey:'2024-01-06',simulated:0,bizType:'course',receipts:250050,orders:1,refunds:0},
      {dayKey:'2024-02-02',simulated:0,bizType:'course',receipts:0,orders:0,refunds:250050},
      {dayKey:'2024-02-29',simulated:0,bizType:'product',receipts:50000,orders:1,refunds:0},
      {dayKey:'2024-02-23',simulated:1,bizType:'course',receipts:19900,orders:1,refunds:0},
      {dayKey:'2024-04-01',simulated:0,bizType:'course',receipts:1000000,orders:1,refunds:0}
    ]}
  const real = aggregate(report,2,false), mock = aggregate(report,2,true)
  assert.equal(real.annual.net,50000)
  assert.equal(real.annual.orders,2)
  assert.equal(real.days.length,29)
  assert.equal(real.days.at(-1).product,50000)
  assert.equal(real.monthly.offline,1)
  assert.equal(yuan(real.monthly.net),'−¥2,000.50')
  assert.equal(mock.annual.net,19900)
  assert.equal(mock.monthly.additions,real.monthly.additions)
})

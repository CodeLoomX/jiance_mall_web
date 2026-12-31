export interface CashEntry {
  dayKey: string
  simulated: number
  bizType: 'course' | 'product'
  orders: number
  receipts: number
  refunds: number
}
export interface RevenueReport {
  year: number
  today: string
  canSimulate: boolean
  cash: CashEntry[]
  customers: { dayKey: string; additions: number; wechat: number }[]
}
function empty() {
  return { course: 0, product: 0, receipts: 0, refunds: 0, net: 0, orders: 0, additions: 0, wechat: 0, offline: 0 }
}
export type Bucket = ReturnType<typeof empty>

export function aggregate(report: RevenueReport, month: number, mock: boolean) {
  const { year, today } = report
  const months = Array.from({ length: 12 }, empty)
  const days = Array.from({ length: new Date(Date.UTC(year, month, 0)).getUTCDate() }, empty)
  const annual = empty()
  const monthly = months[month - 1]
  function add(date: string, apply: (b: Bucket) => void) {
    const [y, m, d] = date.split('-').map(Number)
    if (y !== year || date > today) return
    apply(annual)
    apply(months[m - 1])
    if (m === month) apply(days[d - 1])
  }
  for (const cash of report.cash) {
    if (Boolean(Number(cash.simulated)) !== mock) continue
    add(cash.dayKey, b => {
      b[cash.bizType] += Number(cash.receipts)
      b.receipts += Number(cash.receipts)
      b.refunds += Number(cash.refunds)
      b.net = b.receipts - b.refunds
      b.orders += Number(cash.orders)
    })
  }
  for (const c of report.customers) {
    add(c.dayKey, b => {
      b.additions += Number(c.additions)
      b.wechat += Number(c.wechat)
      b.offline = b.additions - b.wechat
    })
  }
  return { annual, monthly, months, days }
}

export function yuan(fen: number) {
  return (fen < 0 ? '−' : '') + '¥' + (Math.abs(fen) / 100).toLocaleString('zh-CN', {
    minimumFractionDigits: fen % 100 ? 2 : 0, maximumFractionDigits: 2
  })
}

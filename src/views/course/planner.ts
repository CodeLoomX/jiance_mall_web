import type { Lesson } from '@/types/api/course'

export type Slot = Pick<Lesson, 'start' | 'end'>
export type Rule = 'work' | 'weekend' | 'daily' | 'weekly' | 'custom'
export const rules: { key: Rule; label: string }[] = [
  { key:'work', label:'工作日' }, { key:'weekend', label:'周六日' }, { key:'daily', label:'连续每天' },
  { key:'weekly', label:'每周一次' }, { key:'custom', label:'自选星期' }
]
export const weekdays = ['一','二','三','四','五','六','日']
export const weekday = (iso: string) => (new Date(iso).getUTCDay() + 6) % 7
export const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * 86400000).toISOString().slice(0,10)
export const dates = (rows: Lesson[]) => [...new Set(rows.map(row=>row.date))].sort()
export const ordered = (rows: Lesson[]) => [...rows].sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start))
export const standard = (date:string): Rule => date && weekday(date) >= 5 ? 'weekend' : 'work'

export function suggested(date: string, time: string | undefined, count: number) {
  const start = time?.slice(0,5) || '09:00'
  const end = start<'17:00' ? '17:00' : start<'21:00' ? '21:00' : '23:59'
  return plan(date,count,[{start,end}],standard(date))
}

export function plan(first: string, count: number, slots: Slot[], rule: Rule, custom: number[] = []): Lesson[] {
  if (!first || !count || count > 366 || !slots.length || count * slots.length > 366) return []
  const allowed = rule === 'custom' ? custom : rule === 'weekend' ? [5,6] : rule === 'work' ? [0,1,2,3,4]
    : rule === 'weekly' ? [weekday(first)] : [0,1,2,3,4,5,6]
  if (!allowed.some(d=>Number.isInteger(d) && d>=0 && d<7)) return []
  const result: Lesson[] = []
  for (let date=first; result.length < count*slots.length; date=shift(date,1)) {
    if (count === 1 || allowed.includes(weekday(date))) {
      for (const slot of slots) result.push({date,start:slot.start,end:slot.end})
    }
  }
  return result
}

export function infer(rows: Lesson[]) {
  const days = dates(rows)
  const first = days[0] || ''
  const slots = rows.filter(r=>r.date===first).map(({start,end})=>({ start,end }))
  const custom = [...new Set(days.map(weekday))].sort()
  const match = rules.find(r => {
    const generated = plan(first,days.length,slots,r.key,custom)
    return generated.length === rows.length && rows.every((x,i) =>
      x.date===generated[i].date && x.start===generated[i].start && x.end===generated[i].end)
  })
  return {rule:days.length<=1 ? standard(first) : match?.key || 'custom', custom, slots, regular:Boolean(match)}
}

export function validate(rows:Lesson[], minimum:number) {
  if (rows.length>366) return '最多安排 366 个时段，请减少上课天数或时段'
  if (dates(rows).length<minimum) return '这门课至少需要 '+minimum+' 个上课日，当前已选 '+dates(rows).length+' 天'
  for (const [i,x] of rows.entries()) {
    if (!x.date || !x.start || !x.end || x.end <= x.start) return (x.date || '第 '+(i+1)+' 个时段')+' 的结束时间须晚于开始时间'
    if (i && x.date+x.start < rows[i-1].date+rows[i-1].end) return x.date+' 的上课时段重叠，请调整时间'
  }
  return ''
}

export function calendarCells(yearMonth: string) {
  const first = yearMonth+'-01'
  const start = shift(first,-weekday(first))
  const next = new Date(first)
  next.setUTCMonth(next.getUTCMonth()+1)
  const length = Math.ceil((next.getTime()-Date.parse(start))/86400000/7)*7
  return Array.from({length},(_,i)=>shift(start,i))
}

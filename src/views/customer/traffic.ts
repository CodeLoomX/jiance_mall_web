import { ref, shallowRef } from '@vue/runtime-core'
import type { TrafficPage, TrafficQuery, customerTraffic, trafficIp } from '@/api/business'

// today 由 nowBJ 提供，避免浏览器所在时区改变日期范围。
export function trafficRange(today: string, days: number): [string, string] {
  const first = new Date(today + 'T00:00:00Z')
  first.setUTCDate(first.getUTCDate() - days + 1)
  return [first.toISOString().slice(0, 10), today]
}

export function outsideTrafficWindow(day: Date, today: string) {
  const [first] = trafficRange(today, 30)
  const value = new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())).toISOString().slice(0, 10)
  return value < first || value > today
}

export function useIpDisclosure(fetchIp: typeof trafficIp) {
  // 原文仅保存在当前选中行的临时状态中，不回写列表，也不缓存到客户档案。
  const disclosure = shallowRef<{ id: number; ip?: string }>()
  function conceal() {
    disclosure.value = undefined
  }
  async function toggleIp(id: number) {
    if (disclosure.value?.id === id) return conceal()
    const pending = { id }
    disclosure.value = pending
    try {
      const ip = await fetchIp(id)
      if (disclosure.value === pending && ip) disclosure.value = { id, ip }
    } catch {
      // 由请求拦截器提示权限或过期错误。
    } finally {
      if (disclosure.value === pending) conceal()
    }
  }
  return { disclosure, conceal, toggleIp }
}

export function useTraffic(fetchPage: typeof customerTraffic, fetchIp: typeof trafficIp) {
  const result = shallowRef<TrafficPage>()
  const loading = ref(false)
  const failed = ref(false)
  const page = ref(1)
  const size = ref(10)
  let sequence = 0
  const { disclosure, toggleIp: inspect, conceal } = useIpDisclosure(fetchIp)

  function toggleIp(id: number) {
    if (!loading.value && result.value?.rows.some(row => row.id === id && row.ip)) return inspect(id)
  }
  function clear() {
    sequence++
    conceal()
    result.value = undefined
    failed.value = false
    loading.value = false
    page.value = 1
  }
  async function load(query: TrafficQuery) {
    const current = ++sequence
    conceal()
    failed.value = false
    loading.value = true
    try {
      const data = await fetchPage({ ...query, pageNum: page.value, pageSize: size.value })
      if (current !== sequence) return
      const lastPage = Math.max(1, Math.ceil(data.total / size.value))
      if (page.value > lastPage) {
        page.value = lastPage
        await load(query)
        return
      }
      result.value = data
    } catch {
      if (current === sequence) {
        result.value = undefined
        failed.value = true
      }
    } finally {
      if (current === sequence) loading.value = false
    }
  }
  return { result, loading, failed, page, size, disclosure, conceal, toggleIp, clear, load }
}

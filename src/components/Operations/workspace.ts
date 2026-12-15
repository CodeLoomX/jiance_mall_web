import { ref, shallowRef, onMounted, onActivated, onDeactivated } from '@vue/runtime-core'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { checkPermi } from '@/utils/permission'
import type { PageDomain, TableDataInfo } from '@/types/api/common'
import './workspace.scss'

export type Direction = 'top' | 'up' | 'down'
export const can = (...permissions: string[]) => permissions.every((p) => checkPermi([p]))
export const invalid = (reason: string) => {
  ElMessage.warning(reason)
  return false
}
export async function confirmAction(message: string, action: string) {
  return ElMessageBox.confirm(message, '请确认', {
    confirmButtonText: action,
    cancelButtonText: '取消',
    type: 'warning'
  }).then(
    () => true,
    () => false
  )
}
export function protectChanges(changed: () => boolean) {
  const leave = async () => !changed() || (await confirmAction('还有未保存的修改，确定放弃吗？', '放弃修改'))
  onBeforeRouteLeave(leave)
  return leave
}

// 表单中的日期均按北京时间提交，字符串精度与后端一致。
export function nowBJ() {
  return new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 19).replace('T', ' ')
}
export function pastDay(date: Date) {
  const [y, m, d] = nowBJ().slice(0, 10).split('-').map(Number)
  return date < new Date(y, m - 1, d)
}
export function useWorkspace<T, Q extends PageDomain>(
  fetchRows: (query: Q) => Promise<TableDataInfo<T>>,
  defaults: () => Q,
  options?: () => Promise<void>
) {
  const query = ref(defaults()) as import('@vue/runtime-core').Ref<Q>
  const rows = shallowRef<T[]>([])
  const page = ref(1),
    size = ref(10),
    total = ref(0)
  const loading = ref(false),
    busy = ref(false),
    sorting = ref(false),
    failed = ref(false)
  // 抽屉挂在 body 上。离开缓存页或连续编辑多条记录时，只有当前请求能打开它。
  const route = useRoute()
  const path = route.path
  const open = ref(false)
  let editVersion = 0
  function beginEdit() {
    const version = ++editVersion
    return () => route.path === path && editVersion === version
  }
  let request = 0
  async function load() {
    const id = ++request
    loading.value = true
    try {
      const result = await fetchRows({ ...query.value, pageNum: page.value, pageSize: size.value })
      if (request !== id) return
      failed.value = false
      total.value = Number(result.total)
      const last = Math.max(1, Math.ceil(total.value / size.value))
      if (page.value > last) {
        page.value = last
        await load()
        return
      }
      rows.value = result.rows
    } catch {
      if (id === request) failed.value = true
    } finally {
      if (id === request) loading.value = false
    }
  }
  async function refresh() {
    await Promise.all([load(), options?.().catch(() => ElMessage.warning('选项加载失败，请刷新页面重试'))])
  }
  function search() {
    page.value = 1
    return load()
  }
  function reset() {
    query.value = defaults()
    return search()
  }
  let prior: { query: Q; page: number } | undefined
  async function sortMode() {
    if (sorting.value && prior) {
      query.value = prior.query
      page.value = prior.page
      prior = undefined
    } else {
      prior = { query: query.value, page: page.value }
      query.value = defaults()
      page.value = 1
    }
    sorting.value = !sorting.value
    await load()
  }
  async function run(fn: () => Promise<unknown>, success = '已保存') {
    if (busy.value) return
    busy.value = true
    try {
      const result = await fn()
      if (result === false) return
      if (success) ElMessage.success(success)
      await refresh()
    } finally {
      busy.value = false
    }
  }
  async function remove(label: string, fn: () => Promise<unknown>) {
    if (await confirmAction('确定删除“' + label + '”吗？', '删除')) await run(fn, '已删除')
  }
  function move(i: number, dir: Direction, fn: () => Promise<unknown>) {
    const to = dir === 'top' ? 0 : (page.value - 1) * size.value + i + (dir === 'up' ? -1 : 1)
    return run(async () => {
      await fn()
      page.value = Math.floor(to / size.value) + 1
    }, '')
  }
  let reenter = false
  onMounted(refresh)
  onDeactivated(() => {
    editVersion++
    open.value = false
    reenter = true
  })
  onActivated(() => {
    if (reenter) {
      reenter = false
      refresh()
    }
  })
  return {
    query,
    open,
    beginEdit,
    rows,
    page,
    size,
    total,
    loading,
    busy,
    sorting,
    failed,
    load,
    refresh,
    search,
    reset,
    sortMode,
    run,
    remove,
    move
  }
}

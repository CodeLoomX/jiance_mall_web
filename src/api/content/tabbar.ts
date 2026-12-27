import request from '@/utils/request'
import type { AjaxResult } from '@/types/api/common'

export interface TabbarConfig {
  course: boolean
  mall: boolean
  academy: boolean
}

const url = '/admin/content/tabbar'

export function getTabbar(): Promise<AjaxResult<TabbarConfig>> {
  return request({ url, method: 'get' })
}

export function saveTabbar(data: TabbarConfig): Promise<AjaxResult> {
  return request({ url, method: 'put', data })
}

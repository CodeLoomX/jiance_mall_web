import request from '@/utils/request'
import type { AjaxResult } from '@/types/api/common'

export type ServiceAccounts = { total: number; bound: number }
const url = '/admin/content/customer-service'

export function getCustomerService(): Promise<AjaxResult<{ enabled: boolean }>> {
  return request({ url, method: 'get', showError: false })
}

export function saveCustomerService(enabled: boolean): Promise<AjaxResult> {
  return request({ url, method: 'put', data: { enabled } })
}

export function getServiceAccounts(): Promise<AjaxResult<ServiceAccounts>> {
  return request({ url: url + '/accounts', method: 'get', showError: false, timeout: 15000 })
}

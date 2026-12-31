import request from '@/utils/request'
import type { AjaxResult, PageDomain, TableDataInfo } from '@/types/api/common'
import { unrecordedLabel } from '@/utils/receipt'
export { money, orderAmount } from '@/utils/receipt'

export interface Filters extends PageDomain {
  keyword?: string
  openid?: string
  archived?: boolean
  status?: string
  type?: string
  pay?: string
  category?: string
  recommended?: string
  from?: string
  to?: string
  due?: string
  actor?: string
  memberId?: string
  itemId?: string
  tag?: string
  method?: string
  preference?: string
  reply?: string
  scheduleId?: string
  todo?: string
  contact?: string
  source?: string
  consult?: string
  queue?: string
  unassigned?: string
  unlinked?: string
  historical?: string
}
export interface Contact {
  id?: number
  version?: number
  name: string
  phone?: string
  wechat?: string
  qrcodeUrl?: string
  isCompany?: number
  courses?: number
  products?: number
}
export interface Product {
  id?: number
  version?: number
  category: string
  name: string
  iconUrl?: string
  iconType?: string
  intro?: string
  content?: string
  tags?: string
  homeTag?: string
  subLabel?: string
  specs: { name: string; value: string }[]
  status: string
  onlinePayEnabled: boolean
  priceLabel?: string
  priceFen?: number
  unit?: string
  deliveryDesc?: string
  contactId?: number
  isHomeRecommend: number
  shortcut?: number
  sortOrder: number
  updateTime?: string
}
export interface EventRow {
  id: number
  action: string
  detail: string
  actor: string
  createTime: string
  nextTime?: string
}
export interface RecordRow {
  id: number
  name: string
  phone: string
  itemName: string
  memberId?: number
  customerArchived?: boolean
  kind?: string
  bizType?: string
  orderNo?: string
  linkedOrder?: { id: number; orderNo: string }
  sourceInquiryId?: number
  itemId?: number
  buyerRemark?: string
  preference?: string
  reply?: string
  contactBy?: string
  lessons?: import('@/types/api/course').Lesson[]
  journey?: { reply?: string; revision: number; reason?: string; preference?: string; contactBy?: string; contactedAt?: string; subscribed?: boolean }
  notices?: { title: string; content: string; createdAt: string; delivery: string; wxResult?: string; revision: number }[]
  amountFen?: number | null
  paidFen?: number | null
  payStatus: string
  payMethod: string
  orderStatus: string
  contactTask?: 'first_contact' | 'callback'
  courseId?: number
  scheduleId?: number
  assignedAt?: string
  scheduleName?: string
  location?: string
  startDate?: string
  startTime?: string
  current?: { scheduleName: string; version: number; future: boolean; startDate: string; startTime: string; location: string }
  status: string
  detail?: string
  deliveryNote?: string
  snapshot?: { trainingDays?: number; counted?: boolean; specs?: Product['specs']; unit?: string; deliveryDesc?: string }
  visitDate?: string
  receptionTime?: string
  receptionAddress?: string
  receptionNote?: string
  visitVersion?: number
  historical?: number | boolean
  createTime: string
  payTime?: string
  refundTime?: string
  actor?: string
  nextTime?: string
  events: EventRow[]
}
export interface Member {
  customerSource: 'wechat' | 'offline'
  id: number
  nickname: string
  realName: string
  phone: string
  gender: string
  avatarUrl: string
  appid: string
  openid?: string
  status: string
  online: boolean
  createTime: string
  updateTime: string
  lastLoginTime: string
  lastActiveTime: string
  loginCount?: number
  accessCount?: number
  lastAccessTime?: string
  lastAccessIp?: string
  lastLoginIp?: string
  lastLoginIpId?: number | null
  lastAccessIpId?: number | null
  remark: string
  phoneSource: string
  company: string
  tags: string[]
  profileVersion: number
  totalSpentFen: number
  mockSpentFen: number
  registrationCount: number
  mockRegistrationCount: number
  inquiryCount: number
  visitCount: number
  orderCount: number
}
export interface TrafficRow {
  id: number
  visitorNo: string
  memberId?: number
  memberName?: string
  kind: 'member' | 'guest'
  entryPage: string
  ip?: string
  startedAt: string
  lastSeenAt: string
}
export interface TrafficPage extends TableDataInfo<TrafficRow> {
  summary: { visitors: number; guestVisitors: number; memberVisitors: number; sessions: number }
}
export interface TrafficQuery extends PageDomain {
  from: string
  to: string
  kind: TrafficRow['kind'] | 'all'
}
export function customerTraffic(params: TrafficQuery): Promise<TrafficPage> {
  return request({ url: '/admin/customer/traffic', method: 'get', params })
}
export async function trafficIp(id: number) {
  const result = await send<{ ip: string }>('customer/traffic/' + id + '/ip')
  return result.data?.ip
}
export function list<T>(
  area: string,
  params: Filters
): Promise<TableDataInfo<T> & { categories?: string[]; tags?: string[] }> {
  return request({ url: '/admin/' + area + '/list', method: 'get', params })
}
export async function detail<T>(path: string): Promise<T> {
  const result: AjaxResult<T> = await request({ url: '/admin/' + path, method: 'get' })
  return result.data!
}
export async function uploadImage(file: File): Promise<string> {
  const body = new FormData()
  body.append('file', file)
  const result: { fileName: string } = await request({
    url: '/common/upload',
    method: 'post',
    data: body,
    headers: { 'Content-Type': 'multipart/form-data', repeatSubmit: false }
  })
  return result.fileName
}
export function send<T = void>(path: string, data?: unknown, method = 'post'): Promise<AjaxResult<T>> {
  return request({ url: '/admin/' + path, method, data, headers: { repeatSubmit: false } })
}
export const states: Record<string, string> = {
  offline: '线下登记',
  unrecorded: unrecordedLabel,
  mock: '模拟支付',
  wx_pay: '微信支付',
  voided: '已撤销',
  pending_schedule: '待排班',
  pending_confirm: '待确认',
  scheduled: '已排班',
  pending_delivery: '待交付',
  completed: '已完成',
  refunded: '已退款',
  paid: '已支付',
  refunding: '退款审核中',
  closed: '已结束',
  pending: '待跟进',
  visit_pending: '待确认',
  confirmed: '已确认',
  arrived: '已到访',
  cancelled: '已取消',
  contacted: '已联系',
  first_contact: '待联系',
  callback: '待回访',
  order: '交易订单',
  inquiry: '联系申请',
  course: '课程',
  product: '商品',
  visit: '到访预约'
}

export function recordStatus(row: RecordRow) {
  if (row.kind === 'visit' && row.status === 'pending') return states.visit_pending
  if (row.payStatus === 'unrecorded') return states[row.orderStatus] || states.unrecorded
  return states[row.orderNo ? row.payStatus : row.status]
}
export function customerLabel(row: Member) {
  return [
    row.realName || row.nickname,
    row.phone,
    row.company,
    row.customerSource === 'offline' ? '线下' : '微信',
    '#' + row.id
  ]
    .filter(Boolean)
    .join(' · ')
}

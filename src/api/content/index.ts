import request from '@/utils/request'
import type { AjaxResult, TableDataInfo } from '@/types/api/common'
import type {
  BannerQueryParams,
  CmsBanner,
  CmsNotice,
  CmsNoticeCategory,
  IntroConfigVO,
  IntroSavePayload,
  NoticeQueryParams
} from '@/types/api/content'

// ==================== 滚动栏管理 ====================

export function listBanners(query: BannerQueryParams): Promise<TableDataInfo<CmsBanner>> {
  return request({
    url: '/admin/content/banner/list',
    method: 'get',
    params: query
  })
}

export function getBanner(id: number): Promise<AjaxResult<CmsBanner>> {
  return request({
    url: '/admin/content/banner/' + id,
    method: 'get'
  })
}

export function addBanner(data: CmsBanner): Promise<AjaxResult> {
  return request({
    url: '/admin/content/banner',
    method: 'post',
    data
  })
}

export function updateBanner(data: CmsBanner): Promise<AjaxResult> {
  return request({
    url: '/admin/content/banner',
    method: 'put',
    data
  })
}

export function changeBannerStatus(id: number, status: string): Promise<AjaxResult> {
  return request({
    url: '/admin/content/banner/' + id + '/status',
    method: 'put',
    data: { status }
  })
}

export function delBanner(ids: number | number[]): Promise<AjaxResult> {
  return request({
    url: '/admin/content/banner/' + ids,
    method: 'delete'
  })
}

// ==================== 介绍管理 ====================

export function getIntroConfig<T = Record<string, any>>(key: string): Promise<AjaxResult<IntroConfigVO<T>>> {
  return request({
    url: '/admin/content/intro/' + key,
    method: 'get'
  })
}

export function saveIntroConfig<T = Record<string, any>>(key: string, data: IntroSavePayload<T>): Promise<AjaxResult> {
  return request({
    url: '/admin/content/intro/' + key,
    method: 'put',
    data
  })
}

// ==================== 公告管理 ====================

export function listNotices(query: NoticeQueryParams): Promise<TableDataInfo<CmsNotice>> {
  return request({
    url: '/admin/content/notice/list',
    method: 'get',
    params: query
  })
}

export function getNotice(id: number): Promise<AjaxResult<CmsNotice>> {
  return request({
    url: '/admin/content/notice/' + id,
    method: 'get'
  })
}

export function addNotice(data: CmsNotice): Promise<AjaxResult> {
  return request({
    url: '/admin/content/notice',
    method: 'post',
    data
  })
}

export function updateNotice(data: CmsNotice): Promise<AjaxResult> {
  return request({
    url: '/admin/content/notice',
    method: 'put',
    data
  })
}

export function changeNoticeStatus(id: number, status: string): Promise<AjaxResult> {
  return request({
    url: '/admin/content/notice/' + id + '/status',
    method: 'put',
    data: { status }
  })
}

export function delNotice(ids: number | number[]): Promise<AjaxResult> {
  return request({
    url: '/admin/content/notice/' + ids,
    method: 'delete'
  })
}

export function contentStats(kind: 'banner' | 'notice'): Promise<AjaxResult<Record<string, any>>> {
  return request({ url: '/admin/content/' + kind + '/stats', method: 'get' })
}
export function bannerTargets(): Promise<AjaxResult<import('@/types/api/content').BannerTarget[]>> {
  return request({ url: '/admin/content/banner/targets', method: 'get' })
}
export function moveBanner(id: number, direction: 'top' | 'up' | 'down'): Promise<AjaxResult> {
  return request({ url: '/admin/content/banner/' + id + '/move', method: 'put', data: { direction } })
}

// ==================== 公告分类管理 ====================

export function listNoticeCategories(): Promise<AjaxResult<CmsNoticeCategory[]>> {
  return request({ url: '/admin/content/notice/categories', method: 'get' })
}

export function addNoticeCategory(data: { code?: string; name: string; status?: string }): Promise<AjaxResult> {
  return request({ url: '/admin/content/notice/categories', method: 'post', data })
}

export function updateNoticeCategory(
  code: string,
  data: { name: string; status?: string }
): Promise<AjaxResult> {
  return request({
    url: '/admin/content/notice/categories/' + encodeURIComponent(code),
    method: 'put',
    data
  })
}

export function moveNoticeCategory(code: string, direction: 'top' | 'up' | 'down'): Promise<AjaxResult> {
  return request({
    url: '/admin/content/notice/categories/' + encodeURIComponent(code) + '/move',
    method: 'put',
    data: { direction }
  })
}

export function delNoticeCategory(code: string): Promise<AjaxResult> {
  return request({
    url: '/admin/content/notice/categories/' + encodeURIComponent(code),
    method: 'delete'
  })
}

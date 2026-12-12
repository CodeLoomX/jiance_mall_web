import request from '@/utils/request'
import type { AjaxResult, TableDataInfo } from '@/types/api/common'
import type {
  BannerQueryParams,
  CmsBanner,
  CmsNotice,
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

export function saveIntroConfig<T = Record<string, any>>(
  key: string,
  data: IntroSavePayload<T>
): Promise<AjaxResult> {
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

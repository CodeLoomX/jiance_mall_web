import type { BaseEntity, PageDomain } from '../common'

/** 轮播图分页查询参数 */
export interface BannerQueryParams extends PageDomain {
  title?: string
  jumpType?: string
  status?: string
}

/** 轮播图实体 */
export interface CmsBanner extends BaseEntity {
  id?: number
  title: string
  subtitle?: string
  badgeText?: string
  invalidReason?: string
  targetLabel?: string
  imageUrl: string
  themeStyle?: string
  jumpType: string
  jumpTarget?: string
  sortOrder?: number
  status?: string
}

/** 企业简介与联系我们 JSON 结构 */
export interface CompanyProfileContent {
  contactId?: number
  stockCode?: string
  website?: string
  hotline?: string
  wechat?: string
  qrcodeUrl?: string
  address?: string
  logoUrl?: string
  serviceHours?: ServiceSlot[]
  images?: string[]
  workHours?: string
  summary?: string
  tags?: string[]
}

/** 南京工匠学院介绍 JSON 结构 */
export interface CraftsmanAcademyContent {
  awardTitle?: string
  supportLevel?: string
  plannedCourseCount?: number
  storageQuotaGb?: number
  coverUrl?: string
  images?: string[]
  advantages?: Advantage[]
  directions?: string[]
  overview?: string
}

/** 介绍配置 VO */
export interface IntroConfigVO<T = Record<string, any>> {
  configKey: string
  title: string
  content: T
  updateTime?: string
}

/** 介绍配置保存入参 */
export interface IntroSavePayload<T = Record<string, any>> {
  title: string
  content: T
}

/** 公告分页查询参数 */
export interface NoticeQueryParams extends PageDomain {
  title?: string
  category?: string
  status?: string
  phase?: string
  isTop?: number
}

/** 公告实体 */
export interface CmsNotice extends BaseEntity {
  id?: number
  title: string
  category: string
  categoryName?: string
  summary?: string
  content: string
  phase?: string
  isTop?: number
  publishMode?: string
  publishTime?: string
  expireTime?: string
  status?: string
}

/** 公告分类实体 */
export interface CmsNoticeCategory extends BaseEntity {
  code?: string
  name: string
  sortOrder?: number
  status?: string
  noticeCount?: number
}

export interface ServiceSlot {
  day: number
  start: string
  end: string
}
export interface Advantage {
  title: string
  description: string
}
export interface BannerTarget {
  kind: string
  target: string
  label: string
}

import type { BaseEntity, PageDomain } from '../common'

/** 认证课程查询参数 */
export interface CourseQueryParams extends PageDomain {
  onlinePayEnabled?: boolean
  name?: string
  category?: string
  status?: string
  isHomeRecommend?: number
}

/** 认证课程实体（金额以分为单位） */
export interface BizCourse extends BaseEntity {
  contactId?: number
  onlinePayEnabled?: boolean
  version?: number
  id?: number
  name: string
  shortTitle?: string
  category: string
  categoryName?: string
  categoryIcon?: string
  totalHours?: number
  trainingDays?: number
  teachingMode?: string
  classType?: string
  priceFen: number
  hoursDesc?: string
  audience?: string
  deliveryDesc?: string
  coverUrl?: string
  intro?: string
  isHomeRecommend?: number
  sortOrder?: number
  status?: string
}

/** 开班计划查询参数 */
export interface ScheduleQueryParams extends PageDomain {
  courseId?: number
  unmatchedOnly?: boolean
  month?: string
  scheduleName?: string
  enrollStatus?: string
  location?: string
}

/** 开班计划实体 */
export interface Lesson { date: string; start: string; end: string }

export interface BizCourseSchedule extends BaseEntity {
  lessons?: Lesson[]
  id?: number
  courseId?: number
  courseName?: string
  courseCategory?: string
  scheduleName: string
  startDate: string
  startTime?: string
  deadline?: string
  enrollmentOpen?: boolean
  historical?: boolean
  mixed?: boolean
  unavailableReason?: string
  location: string
  capacity: number
  enrolledCount?: number
  mockCount?: number
  enrollStatus?: 'open' | 'nearly_full' | 'full' | 'closed' | string
  version?: number
}

/** 班期已报名学员名单项 */
export interface ScheduleStudentVO {
  reply?: string
  itemName: string
  orderId: number
  memberId?: number
  payMethod: string
  payStatus?: string
  orderNo: string
  studentName: string
  studentPhone: string
  orderStatus: string
  buyerRemark?: string
  createTime?: string
  payTime?: string
}

export interface CourseCategory {
  code?: string
  name: string
  iconUrl?: string
  sortOrder?: number
  status: string
  shortcut?: number
  courseCount?: number
}

import request from '@/utils/request'
import type { AjaxResult, TableDataInfo } from '@/types/api/common'
import type {
  CourseCategory,
  BizCourse,
  BizCourseSchedule,
  CourseQueryParams,
  ScheduleQueryParams,
  ScheduleStudentVO
} from '@/types/api/course'

// ==================== 认证课程管理 ====================

export function listCourses(query: CourseQueryParams): Promise<TableDataInfo<BizCourse>> {
  return request({
    url: '/admin/course/list',
    method: 'get',
    params: query
  })
}

export function listCourseOptions(): Promise<AjaxResult<BizCourse[]>> {
  return request({
    url: '/admin/course/options',
    method: 'get'
  })
}

export function getCourse(id: number): Promise<AjaxResult<BizCourse>> {
  return request({
    url: '/admin/course/' + id,
    method: 'get'
  })
}

export function addCourse(data: BizCourse): Promise<AjaxResult> {
  return request({
    url: '/admin/course',
    method: 'post',
    data
  })
}

export function updateCourse(data: BizCourse): Promise<AjaxResult> {
  return request({
    url: '/admin/course',
    method: 'put',
    data
  })
}

export function changeCourseStatus(id: number, status: string, version?: number): Promise<AjaxResult> {
  return request({
    url: '/admin/course/' + id + '/status',
    method: 'put',
    data: { status, version }
  })
}

export function delCourse(ids: number | number[]): Promise<AjaxResult> {
  return request({
    url: '/admin/course/' + ids,
    method: 'delete'
  })
}

// ==================== 开班计划管理 ====================

export function listSchedules(query: ScheduleQueryParams): Promise<TableDataInfo<BizCourseSchedule>> {
  return request({
    url: '/admin/course/schedule/list',
    method: 'get',
    params: query
  })
}

export function getSchedule(id: number): Promise<AjaxResult<BizCourseSchedule>> {
  return request({
    url: '/admin/course/schedule/' + id,
    method: 'get'
  })
}

type Roster = AjaxResult<ScheduleStudentVO[]> &
  Pick<BizCourseSchedule, 'courseId' | 'scheduleName' | 'enrollStatus' | 'unavailableReason'> & {
    registered: number
    unmatched: number
  }

export function listScheduleStudents(id: number): Promise<Roster> {
  return request({
    url: '/admin/course/schedule/' + id + '/students',
    method: 'get'
  })
}

export function addSchedule(data: BizCourseSchedule): Promise<AjaxResult> {
  return request({
    url: '/admin/course/schedule',
    method: 'post',
    data
  })
}

export function updateSchedule(data: BizCourseSchedule): Promise<AjaxResult> {
  return request({
    url: '/admin/course/schedule',
    method: 'put',
    data
  })
}

export function delSchedule(ids: number | number[]): Promise<AjaxResult> {
  return request({
    url: '/admin/course/schedule/' + ids,
    method: 'delete'
  })
}

const categoryPath = '/admin/course/category'
export function listCategories(params: { pageNum: number; pageSize: number }): Promise<TableDataInfo<CourseCategory>> {
  return request({ url: categoryPath + '/list', method: 'get', params })
}
export function categoryOptions(): Promise<AjaxResult<CourseCategory[]>> {
  return request({ url: categoryPath + '/options', method: 'get' })
}
export function saveCategory(data: CourseCategory): Promise<AjaxResult> {
  return request({ url: categoryPath + (data.code ? '/' + data.code : ''), method: data.code ? 'put' : 'post', data })
}
export function removeCategory(code: string): Promise<AjaxResult> {
  return request({ url: categoryPath + '/' + code, method: 'delete' })
}
export function moveCategory(code: string, direction: 'top' | 'up' | 'down'): Promise<AjaxResult> {
  return request({ url: categoryPath + '/' + encodeURIComponent(code) + '/move', method: 'put', data: { direction } })
}
export function moveCourse(id: number, direction: 'top' | 'up' | 'down'): Promise<AjaxResult> {
  return request({ url: '/admin/course/' + id + '/move', method: 'put', data: { direction } })
}
export function roomConflicts(data: Pick<BizCourseSchedule, 'id' | 'location' | 'lessons'>): Promise<AjaxResult<string[]>> {
  return request({ url: '/admin/course/schedule/conflicts', method: 'post', data })
}

export function scheduleConflicts(params: {
  id?: number
  date: string
  location: string
}): Promise<AjaxResult<string[]>> {
  return request({ url: '/admin/course/schedule/conflicts', method: 'get', params })
}

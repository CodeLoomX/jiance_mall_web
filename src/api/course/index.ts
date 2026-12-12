import request from '@/utils/request'
import type { AjaxResult, TableDataInfo } from '@/types/api/common'
import type {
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

export function changeCourseStatus(id: number, status: string): Promise<AjaxResult> {
  return request({
    url: '/admin/course/' + id + '/status',
    method: 'put',
    data: { status }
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

export function listScheduleStudents(id: number): Promise<AjaxResult<ScheduleStudentVO[]>> {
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

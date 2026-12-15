<template>
  <div class="ops-page">
    <Workspace
      title="认证类别管理"
      :columns="['认证类别', '课程数', '首页快捷入口', '状态']"
      :widths="['', '17%', '21%', '14%']"
      action-width="192px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      :sortable="can(permission + 'edit') && (total > 1 || sorting || !!filtered)"
      :sorting="sorting"
      sort-label="类别"
      @sort="sortMode"
      @load="load"
      @search="search"
      @reset="clearFilters"
    >
      <template #actions>
        <el-button v-if="can(permission + 'add')" type="primary" icon="Plus" @click="edit()">新增类别</el-button>
      </template>
      <template #filters>
        <el-input v-model.trim="query.name" placeholder="搜索类别名称" clearable @clear="search" />
        <el-select v-model="query.status" placeholder="全部状态" clearable @change="search">
          <el-option label="启用" value="1" /><el-option label="停用" value="0" />
        </el-select>
      </template>
      <tr v-for="(row, i) in rows" :key="row.code">
        <td>
          <div class="ops-record">
            <el-image
              v-if="row.iconUrl"
              :src="media(row.iconUrl)"
              fit="contain"
              class="ops-thumb"
              :preview-src-list="[media(row.iconUrl)]"
              preview-teleported
            />
            <span class="ops-name">{{ row.name }}</span>
          </div>
        </td>
        <td data-label="课程数">
          <el-button
            v-if="can('business:course:list')"
            link
            type="primary"
            @click="router.push({ path: '/business/course', query: { category: row.code } })"
            >{{ row.courseCount || 0 }} 门</el-button
          >
          <template v-else>{{ row.courseCount || 0 }} 门</template>
        </td>
        <td data-label="首页快捷入口">{{ row.shortcut ? '位置 ' + row.shortcut : '—' }}</td>
        <td data-label="状态">
          <span class="ops-status" :class="{ live: row.status === '1' }">{{
            row.status === '1' ? '启用' : '停用'
          }}</span>
        </td>
        <td>
          <RowOrder
            v-if="sorting"
            :first="page === 1 && i === 0"
            :last="(page - 1) * size + Number(i) + 1 === total"
            @move="(d: Direction) => move(Number(i), d, () => moveCategory(row.code!, d))"
          />
          <div v-else class="ops-actions">
            <el-button v-if="editable" link type="primary" @click="edit(row)">编辑</el-button>
            <el-button v-if="editable" link @click="toggle(row)">{{
              row.status === '1' ? '停用' : '启用'
            }}</el-button>
            <el-dropdown v-if="can(permission + 'remove')" trigger="click">
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown
                ><el-dropdown-menu>
                  <el-dropdown-item v-if="can(permission + 'remove')" @click="drop(row)">删除</el-dropdown-item>
                </el-dropdown-menu></template
              >
            </el-dropdown>
          </div>
        </td>
      </tr>
    </Workspace>
    <EditorPanel
      v-model="open"
      :value="form"
      :busy="busy"
      :title="form.code ? '编辑类别' : '新增类别'"
      @save="submit"
      :width="490"
    >
      <el-form-item label="类别名称" required><el-input v-model="form.name" maxlength="60" clearable /></el-form-item>
      <el-form-item label="类别图标"><Photo v-model="form.iconUrl" /></el-form-item>
      <el-form-item label="状态"
        ><el-radio-group v-model="form.status" @change="clearSlot">
          <el-radio value="1">启用</el-radio><el-radio value="0">停用</el-radio>
        </el-radio-group></el-form-item
      >
      <el-form-item v-if="form.status === '1'" label="首页快捷入口">
        <el-select v-model="form.shortcut" clearable placeholder="不展示">
          <el-option
            v-for="n in [1, 2]"
            :key="n"
            :value="n"
            :disabled="!!owner(n)"
            :label="'位置 ' + n + (owner(n) ? ' · ' + owner(n)?.name + ' 已使用' : '')"
          />
        </el-select>
      </el-form-item>
    </EditorPanel>
  </div>
</template>
<script setup lang="ts" name="Category">
import { ref, computed } from '@vue/runtime-core'
import { categoryOptions, saveCategory, moveCategory, removeCategory } from '@/api/course'
import type { CourseCategory } from '@/types/api/course'
import type { PageDomain } from '@/types/api/common'
import Workspace from '@/components/Operations/Workspace.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import type { Direction } from '@/components/Operations/workspace'
import RowOrder from '@/components/Operations/RowOrder.vue'
import Photo from '@/components/Operations/Photo.vue'
import { media } from '@/components/Operations/media'
import { can, confirmAction, invalid, useWorkspace } from '@/components/Operations/workspace'
const permission = 'business:course:category:'
const editable = can(permission + 'edit')
const router = useRouter()
const all = ref<CourseCategory[]>([])
const form = ref<CourseCategory>({ name: '', status: '1' })
type Filter = PageDomain & { name?: string; status?: string }
async function list(q: Filter) {
  const res = await categoryOptions()
  all.value = res.data || []
  const data = all.value.filter(
    (r) => (!q.name || r.name.toLowerCase().includes(q.name.toLowerCase())) && (!q.status || r.status === q.status)
  )
  const start = (q.pageNum! - 1) * q.pageSize!
  return { code: 200, msg: '', rows: data.slice(start, start + q.pageSize!), total: data.length }
}
const {
  query,
  open,
  beginEdit,
  rows,
  page,
  size,
  total,
  loading,
  busy,
  failed,
  load,
  search,
  reset: clearFilters,
  run,
  remove,
  move,
  sorting,
  sortMode
} = useWorkspace(list, (): Filter => ({}))
const filtered = computed(() => query.value.name || query.value.status)
function clearSlot(v: unknown) {
  if (v === '0') form.value.shortcut = undefined
}
const owner = (n: number) => all.value.find((k) => k.shortcut === n && k.code !== form.value.code)
function edit(row?: CourseCategory) {
  const current = beginEdit()
  if (!current()) return
  form.value = row ? { ...row, sortOrder: undefined } : { name: '', status: '1' }
  open.value = true
}
function submit() {
  const { name, code } = form.value
  if (!name.trim()) return invalid('请填写类别名称')
  if (all.value.some((c) => c.code !== code && c.name.toLowerCase() === name.trim().toLowerCase()))
    return invalid('该类别已存在')
  return run(async () => {
    await saveCategory({ ...form.value, name: name.trim() })
    open.value = false
  })
}
async function toggle(row: CourseCategory) {
  const off = row.status === '1'
  if (
    off &&
    !(await confirmAction('停用“' + row.name + '”' + (row.shortcut ? '并移除首页快捷入口' : '') + '？', '停用'))
  )
    return
  return run(
    () => saveCategory({ ...row, sortOrder: undefined, status: off ? '0' : '1', shortcut: undefined }),
    off ? '已停用' : '已启用'
  )
}
function drop(row: CourseCategory) {
  if (row.courseCount) return invalid('请先迁移该类别下的课程')
  if (row.shortcut) return invalid('请先移除首页快捷入口')
  return remove(row.name, () => removeCategory(row.code!))
}
</script>

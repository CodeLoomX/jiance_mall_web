<template>
  <div class="ops-page">
    <Workspace
      title="首页公告"
      :columns="['公告标题', '分类', '发布时间', '截止时间', '状态']"
      :widths="['', '14%', '17%', '17%', '11%']"
      action-width="192px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      @load="load"
      @search="search"
      @reset="clearFilters"
    >
      <template #actions>
        <el-button v-if="can(permission + 'edit')" @click="categoriesOpen = true">管理分类</el-button>
        <el-button v-if="can(permission + 'add')" type="primary" icon="Plus" @click="edit()">新增公告</el-button>
      </template>
      <template #filters>
        <el-input v-model.trim="query.title" placeholder="搜索公告标题" clearable @clear="search" />
        <el-select v-model="query.category" clearable placeholder="全部分类" @change="search">
          <el-option v-for="c in categories" :key="c.code" :value="c.code!" :label="c.name" />
        </el-select>
        <el-select v-model="query.phase" clearable placeholder="全部状态" @change="search">
          <el-option v-for="(v, k) in phases" :key="k" :value="k" :label="v" />
        </el-select>
        <el-checkbox v-model="query.isTop" :true-value="1" :false-value="0" @change="filterTop">仅置顶</el-checkbox>
      </template>
      <tr v-for="row in rows" :key="row.id">
        <td>
          <span class="ops-name"><span v-if="row.isTop" class="pinned">置顶</span>{{ row.title }}</span>
        </td>
        <td data-label="分类">{{ row.categoryName }}</td>
        <td data-label="发布时间">{{ row.publishTime?.slice(0, 16) || '—' }}</td>
        <td data-label="截止时间">{{ row.expireTime?.slice(0, 16) || '长期有效' }}</td>
        <td data-label="状态">
          <span class="ops-status" :class="{ live: row.phase === 'active', wait: row.phase === 'pending' }">{{
            phases[row.phase || 'draft']
          }}</span>
        </td>
        <td>
          <div class="ops-actions">
            <el-button v-if="editable" link type="primary" @click="edit(row)">编辑</el-button>
            <el-button
              v-if="can(permission + 'edit') && (row.phase !== 'expired' || editable)"
              link
              @click="toggle(row)"
              >{{ row.phase === 'expired' ? '重新发布' : row.phase === 'draft' ? '发布' : '撤回' }}</el-button
            >
            <el-dropdown v-if="can(permission + 'remove') || can(permission + 'query')" trigger="click">
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown
                ><el-dropdown-menu>
                  <el-dropdown-item v-if="can(permission + 'query')" @click="preview = row">预览</el-dropdown-item>
                  <el-dropdown-item
                    v-if="can(permission + 'remove')"
                    @click="remove(row.title, () => delNotice(row.id!))"
                    >删除</el-dropdown-item
                  >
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
      :title="form.id ? '编辑公告' : '新增公告'"
      :save-label="saveLabel"
      @save="submit"
      :width="660"
    >
      <el-form-item label="公告标题" required
        ><el-input v-model="form.title" maxlength="150" clearable
      /></el-form-item>
      <div class="ops-grid">
        <el-form-item label="公告分类" required
          ><el-select v-model="form.category" placeholder="请选择分类">
            <el-option
              v-for="c in categories"
              :key="c.code"
              :value="c.code!"
              :disabled="c.status !== '1'"
              :label="c.name + (c.status !== '1' ? '（停用）' : '')"
            /> </el-select
        ></el-form-item>
        <el-form-item label="展示顺序"
          ><el-checkbox v-model="form.isTop" :true-value="1" :false-value="0">置顶</el-checkbox></el-form-item
        >
      </div>
      <el-form-item label="正文" required>
        <MarkdownEditor v-model="form.content" :rows="6" />
      </el-form-item>
      <el-form-item label="摘要"
        ><el-input v-model="form.summary" type="textarea" :rows="2" maxlength="300"
      /></el-form-item>
      <el-form-item label="发布方式">
        <el-radio-group v-model="form.publishMode">
          <el-radio v-if="form.phase === 'active'" value="keep">保留发布时间</el-radio>
          <el-radio value="draft">草稿</el-radio><el-radio value="now">立即发布</el-radio
          ><el-radio value="scheduled">定时发布</el-radio>
        </el-radio-group>
      </el-form-item>
      <div class="ops-grid">
        <el-form-item v-if="form.publishMode === 'scheduled'" label="发布时间" required>
          <el-date-picker
            v-model="form.publishTime"
            type="datetime"
            :disabled-date="pastDay"
            :editable="false"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm"
            placeholder="选择发布时间"
          />
        </el-form-item>
        <el-form-item label="截止时间"
          ><el-date-picker
            v-model="form.expireTime"
            type="datetime"
            :disabled-date="pastDay"
            :editable="false"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm"
            placeholder="长期有效"
            clearable
        /></el-form-item>
      </div>
      <template #footer><el-button @click="preview = form">预览</el-button></template>
    </EditorPanel>
    <el-dialog
      :model-value="!!preview"
      width="min(92vw,410px)"
      title="公告预览"
      append-to-body
      @close="preview = null"
    >
      <article v-if="preview" class="preview">
        <h2>{{ preview.title || '公告标题' }}</h2>
        <div class="ops-muted">{{ categoryName(preview.category) }} {{ preview.publishTime?.slice(0, 16) }}</div>
        <MarkdownPreview class="notice-body" :source="preview.content || preview.summary" />
      </article>
    </el-dialog>
    <el-drawer
      v-model="categoriesOpen"
      class="ops ops-panel"
      title="管理公告分类"
      size="min(540px,100vw)"
      append-to-body
      :before-close="dismissCategories"
      @closed="resetCategory"
    >
      <div v-loading="busy">
        <div class="ops-line">
          <el-input v-model="cat.name" maxlength="40" placeholder="分类名称" clearable @keyup.enter="saveCat" />
          <el-button v-if="cat.code" @click="resetCategory">取消</el-button>
          <el-button type="primary" @click="saveCat">{{ cat.code ? '保存' : '添加' }}</el-button>
        </div>
        <div class="cat" v-for="(c, i) in categories" :key="c.code">
          <div class="ops-between">
            <h3>{{ c.name }}</h3>
            <span class="ops-muted">{{ c.noticeCount || 0 }} 条公告 · {{ c.status === '1' ? '启用' : '停用' }}</span>
          </div>
          <div class="ops-between">
            <RowOrder
              :first="!i"
              :last="i === categories.length - 1"
              @move="(d: Direction) => run(() => moveNoticeCategory(c.code!, d), '')"
            />
            <div class="ops-actions">
              <el-button link type="primary" @click="cat = { ...c }">改名</el-button>
              <el-button link @click="toggleCat(c)">{{ c.status === '1' ? '停用' : '启用' }}</el-button>
              <el-button link :disabled="!!c.noticeCount" @click="remove(c.name, () => delNoticeCategory(c.code!))"
                >删除</el-button
              >
            </div>
          </div>
        </div>
      </div>
    </el-drawer>
  </div>
</template>
<script setup lang="ts" name="ContentNotice">
import { ref, computed, onDeactivated } from '@vue/runtime-core'
import {
  listNotices,
  listNoticeCategories,
  getNotice,
  addNotice,
  updateNotice,
  delNotice,
  changeNoticeStatus,
  addNoticeCategory,
  updateNoticeCategory,
  moveNoticeCategory,
  delNoticeCategory
} from '@/api/content'
import type { CmsNotice, CmsNoticeCategory, NoticeQueryParams } from '@/types/api/content'
import type { Direction } from '@/components/Operations/workspace'
import RowOrder from '@/components/Operations/RowOrder.vue'
import Workspace from '@/components/Operations/Workspace.vue'
import MarkdownPreview from '@/components/Operations/MarkdownPreview.vue'
import MarkdownEditor from '@/components/Operations/MarkdownEditor.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'

import { can, confirmAction, invalid, useWorkspace, nowBJ, pastDay, protectChanges } from '@/components/Operations/workspace'
const permission = 'business:content:notice:'
const editable = can(permission + 'edit', permission + 'query')
const phases: Record<string, string> = { draft: '草稿', active: '已发布', pending: '待发布', expired: '已过期' }
const categories = ref<CmsNoticeCategory[]>([])
const preview = ref<CmsNotice | null>(null)
const categoryName = (key: string) => categories.value.find((c) => c.code === key)?.name
const categoriesOpen = ref(false)
onDeactivated(() => {
  preview.value = null
  categoriesOpen.value = false
})
async function options() {
  categories.value = (await listNoticeCategories()).data || []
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
  remove
} = useWorkspace(listNotices, (): NoticeQueryParams => ({}), options)
function filterTop(v: unknown) {
  if (!v) query.value.isTop = undefined
  search()
}
const cat = ref<CmsNoticeCategory>({ name: '' })
const leaveCategories = protectChanges(() => {
  const original = cat.value.code ? categoryName(cat.value.code) : ''
  return categoriesOpen.value && cat.value.name.trim() !== (original || '')
})
async function dismissCategories(done: () => void) {
  if (!busy.value && (await leaveCategories())) done()
}
function resetCategory() {
  cat.value = { name: '' }
}
function saveCat() {
  const name = cat.value.name.trim()
  if (!name) return invalid('请填写分类名称')
  const { code, status } = cat.value
  return run(async () => {
    await (code ? updateNoticeCategory(code, { name, status }) : addNoticeCategory({ name, status: '1' }))
    resetCategory()
  })
}
async function toggleCat(c: CmsNoticeCategory) {
  if (c.status === '1' && !(await confirmAction('停用后不能在此分类发布公告，已发布的公告会继续展示。', '停用')))
    return
  return run(async () => {
    await updateNoticeCategory(c.code!, { name: c.name, status: c.status === '1' ? '0' : '1' })
    resetCategory()
  })
}
const blank = (): CmsNotice => ({ title: '', content: '', category: '', status: '0', isTop: 0, publishMode: 'draft' })
const form = ref(blank())
const saveLabel = computed(() =>
  form.value.publishMode === 'draft'
    ? '保存草稿'
    : form.value.publishMode === 'now'
      ? '发布'
      : form.value.publishMode === 'scheduled'
        ? '定时发布'
        : '保存'
)
async function edit(row?: CmsNotice, republish = false) {
  const current = beginEdit()
  const f = row ? (await getNotice(row.id!)).data : undefined
  if (!current() || (row && !f)) return
  if (f) {
    f.publishMode = f.phase === 'active' ? 'keep' : f.phase === 'pending' ? 'scheduled' : republish ? 'now' : 'draft'
    if (republish || f.phase === 'expired') f.expireTime = undefined
    form.value = f
  } else form.value = blank()
  open.value = true
}
function submit() {
  const f = { ...form.value }
  if (!f.title.trim() || !f.content.trim() || !f.category) return invalid('请填写公告标题、分类和正文')
  f.status = f.publishMode === 'draft' ? '0' : '1'
  if (f.status === '1' && !categories.value.some((c) => c.code === f.category && c.status === '1'))
    return invalid('请选择启用中的公告分类')
  if (f.publishMode === 'scheduled') {
    if (!f.publishTime || f.publishTime <= nowBJ()) return invalid('请选择未来的发布时间')
  } else if (f.publishMode !== 'keep') f.publishTime = undefined
  if (
    f.status === '1' &&
    f.expireTime &&
    (f.expireTime <= nowBJ() || (f.publishTime && f.expireTime <= f.publishTime))
  )
    return invalid('请重新选择截止时间，须晚于当前时间和发布时间')
  return run(async () => {
    await (f.id ? updateNotice : addNotice)(f)
    open.value = false
  })
}
async function toggle(row: CmsNotice) {
  if (row.phase === 'expired' || (row.phase === 'draft' && row.expireTime && row.expireTime <= nowBJ())) {
    if (!editable) return invalid('原截止时间已过，请联系有编辑权限的人员更新公告')
    return edit(row, true)
  }
  const draft = row.phase === 'draft',
    verb = draft ? '立即发布' : '撤回'
  if (await confirmAction(verb + '“' + row.title + '”？', verb))
    return run(() => changeNoticeStatus(row.id!, draft ? '1' : '0'), draft ? '已发布' : '已撤回')
}
</script>
<style scoped>
.preview {
  max-height: 62vh;
  overflow: auto;
  overflow-wrap: anywhere;
}
.preview h2 {
  font-size: 19px;
  margin: 0 0 12px;
  color: var(--el-text-color-primary);
}
.notice-body {
  margin-top: 14px;
  line-height: 1.8;
  font-size: 15px;
}
.pinned {
  color: #225dc4;
  margin-right: 9px;
  font-size: 13px;
}
.cat {
  border-top: 1px solid var(--rule);
  padding: 16px 0;
}
.cat .ops-between + .ops-between {
  margin-top: 10px;
}
</style>

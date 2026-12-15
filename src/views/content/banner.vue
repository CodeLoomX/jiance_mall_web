<template>
  <div class="ops-page">
    <Workspace
      title="滚动栏管理"
      :columns="['滚动图', '点击后前往', '状态']"
      :widths="['', '29%', '15%']"
      action-width="208px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      :sortable="can(permission + 'edit') && (total > 1 || sorting || !!filtered)"
      :sorting="sorting"
      sort-label="滚动图"
      @sort="sortMode"
      @load="load"
      @search="search"
      @reset="clearFilters"
    >
      <template #actions>
        <el-button v-if="can(permission + 'add')" type="primary" icon="Plus" @click="edit()">新增滚动图</el-button>
      </template>
      <template #filters>
        <el-input placeholder="搜索标题" v-model.trim="query.title" clearable @clear="search" />
        <el-select v-model="query.jumpType" clearable placeholder="全部去向" @change="search"
          ><el-option v-for="(label, key) in types" :key="key" :label="label" :value="key"
        /></el-select>
        <el-select v-model="query.status" clearable placeholder="全部状态" @change="search"
          ><el-option value="1" label="启用" /><el-option value="0" label="停用"
        /></el-select>
      </template>
      <tr v-for="(row, i) in rows" :key="row.id">
        <td>
          <div class="ops-record">
            <el-image
              class="ops-thumb banner"
              :src="media(row.imageUrl)"
              :fit="row.imageUrl === '/profile/banner/academy.jpg' ? 'contain' : 'cover'"
              :preview-src-list="[media(row.imageUrl)]"
              preview-teleported
            />
            <span class="ops-name">{{ row.title || '纯图片' }}</span>
          </div>
        </td>
        <td data-label="点击后前往">
          {{ types[row.jumpType] || '旧版链接'
          }}<small v-if="targeted(row.jumpType) && row.targetLabel">{{ row.targetLabel }}</small>
          <small v-if="row.invalidReason" class="ops-warn">{{ row.invalidReason }}</small>
        </td>
        <td data-label="状态">
          <span
            class="ops-status"
            :class="{
              live: !row.invalidReason && row.status === '1',
              wait: !!row.invalidReason && row.status === '1'
            }"
            >{{ row.status === '0' ? '停用' : row.invalidReason ? '未展示' : '启用' }}</span
          >
        </td>
        <td>
          <RowOrder
            v-if="sorting"
            :first="page === 1 && i === 0"
            :last="(page - 1) * size + Number(i) + 1 === total"
            @move="(d: Direction) => move(Number(i), d, () => moveBanner(row.id!, d))"
          />
          <div class="ops-actions" v-else>
            <el-button link v-if="editable" type="primary" @click="edit(row)">编辑</el-button>
            <el-button
              link
              v-if="can(permission + 'edit')"
              :disabled="row.status !== '1' && !!row.invalidReason"
              @click="toggle(row)"
              >{{ row.status === '1' ? '停用' : '启用' }}</el-button
            >
            <el-dropdown v-if="can(permission + 'remove')" trigger="click">
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown
                ><el-dropdown-menu>
                  <el-dropdown-item
                    v-if="can(permission + 'remove')"
                    @click="remove(row.title || '这张滚动图', () => delBanner(row.id!))"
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
      :title="form.id ? '编辑滚动图' : '新增滚动图'"
      :value="form"
      :busy="busy"
      @save="submit"
    >
      <div class="ops-line banner-media">
        <el-form-item required label="图片"><Photo v-model="form.imageUrl" /></el-form-item>
        <div v-if="form.imageUrl" class="slide" :class="form.themeStyle" aria-label="滚动图预览">
          <img
            :src="media(form.imageUrl)"
            :class="{ emblem: form.imageUrl === '/profile/banner/academy.jpg' }"
            alt=""
          />
          <div v-if="form.title || form.badgeText || form.subtitle" class="copy">
            <span v-if="form.badgeText">{{ form.badgeText }}</span>
            <strong v-if="form.title">{{ form.title }}</strong>
            <span v-if="form.subtitle">{{ form.subtitle }}</span>
            <b>{{ cta[form.jumpType] || '查看详情' }} ›</b>
          </div>
        </div>
      </div>
      <div class="ops-grid">
        <el-form-item required label="点击后前往">
          <el-select v-model="form.jumpType" @change="form.jumpTarget = ''">
            <el-option
              v-for="(label, key) in types"
              :key="key"
              :value="key"
              :label="label"
              :disabled="!availableTarget(key)"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="targeted(form.jumpType)" required :label="types[form.jumpType]">
          <el-select v-model="form.jumpTarget" filterable placeholder="请选择">
            <el-option v-for="item in choices" :key="item.target" :label="item.label" :value="item.target" />
          </el-select>
        </el-form-item>
      </div>
      <el-form-item label="主标题"
        ><el-input v-model="form.title" maxlength="100" clearable placeholder="图片已含文字时可留空"
      /></el-form-item>
      <el-form-item label="副标题"><el-input v-model="form.subtitle" maxlength="200" clearable /></el-form-item>
      <div class="ops-grid">
        <el-form-item label="角标"><el-input v-model="form.badgeText" maxlength="60" clearable /></el-form-item>
        <el-form-item label="主题色"
          ><el-select v-model="form.themeStyle"
            ><el-option v-for="(name, key) in themes" :key="key" :value="key" :label="name" /></el-select
        ></el-form-item>
      </div>
      <el-form-item label="状态"
        ><el-radio-group v-model="form.status"
          ><el-radio value="1">启用</el-radio><el-radio value="0">停用</el-radio></el-radio-group
        ></el-form-item
      >
    </EditorPanel>
  </div>
</template>
<script setup lang="ts" name="Banner">
import { ref, computed } from '@vue/runtime-core'
import {
  listBanners,
  bannerTargets,
  getBanner,
  addBanner,
  updateBanner,
  delBanner,
  moveBanner,
  changeBannerStatus
} from '@/api/content'
import type { CmsBanner, BannerTarget, BannerQueryParams } from '@/types/api/content'
import Workspace from '@/components/Operations/Workspace.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import type { Direction } from '@/components/Operations/workspace'
import RowOrder from '@/components/Operations/RowOrder.vue'
import Photo from '@/components/Operations/Photo.vue'
import { media } from '@/components/Operations/media'
import { can, confirmAction, invalid, useWorkspace } from '@/components/Operations/workspace'
const permission = 'business:content:banner:'
const editable = can(permission + 'edit', permission + 'query')
const types: Record<string, string> = {
  company_intro: '公司介绍',
  craftsman_intro: '学院介绍',
  course_tab: '全部课程',
  course_category: '认证类别',
  course_detail: '课程详情',
  notice_detail: '公告详情',
  product_detail: '商品详情',
  product_tab: '产品商城'
}
const cta: Record<string, string> = {
  company_intro: '了解企业',
  craftsman_intro: '学院详情',
  course_tab: '浏览课程',
  course_category: '查看课程',
  course_detail: '查看课程',
  notice_detail: '阅读公告',
  product_detail: '查看商品',
  product_tab: '进入商城'
}
const themes = { blue: '蓝色', indigo: '靛蓝', teal: '青绿', red: '红色' }
const targeted = (type: string) => ['course_category', 'course_detail', 'product_detail', 'notice_detail'].includes(type)
const targets = ref<BannerTarget[]>([])
const blank = (): CmsBanner => ({
  title: '',
  imageUrl: '',
  jumpType: '',
  jumpTarget: '',
  themeStyle: 'blue',
  status: '0'
})
const form = ref(blank())
const availableTarget = (key: string) => targets.value.some((t) => t.kind === key)
const choices = computed(() => targets.value.filter((t) => t.kind === form.value.jumpType))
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
} = useWorkspace(listBanners, (): BannerQueryParams => ({}))
const filtered = computed(() => query.value.title || query.value.status || query.value.jumpType)
async function edit(row?: CmsBanner) {
  const current = beginEdit()
  const [options, detail] = await Promise.all([bannerTargets(), row ? getBanner(row.id!) : undefined])
  if (!current() || (row && !detail?.data)) return
  targets.value = options.data || []
  form.value = detail?.data ? { ...detail.data, sortOrder: undefined } : blank()
  if (!choices.value.some((t) => t.target === form.value.jumpTarget)) form.value.jumpTarget = ''
  open.value = true
}
function submit() {
  const f = form.value
  if (!f.imageUrl) return invalid('请上传滚动图')
  if (!choices.value.some((t) => t.target === (f.jumpTarget || ''))) return invalid('请选择有效的跳转页面')
  return run(async () => {
    await (f.id ? updateBanner : addBanner)(f)
    open.value = false
  })
}
async function toggle(row: CmsBanner) {
  const off = row.status === '1'
  if (off && !(await confirmAction('停用后将从首页移除这张滚动图。', '停用'))) return
  return run(() => changeBannerStatus(row.id!, off ? '0' : '1'), off ? '已停用' : '已启用')
}
</script>

<style scoped>
.banner-media {
  flex-wrap: wrap;
}
.banner-media .el-form-item {
  min-width: 105px;
}
.slide {
  --shade: #123f81ed;
  background: #204475;
  color: white;
  position: relative;
  width: min(100%, 350px);
  height: 134px;
  border-radius: 11px;
  overflow: hidden;
}
.slide.red {
  --shade: #882431ed;
}
.slide.teal {
  --shade: #105b58ed;
}
.slide.indigo {
  --shade: #333672ed;
}
.slide img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.slide .emblem {
  width: 64px;
  height: 64px;
  inset: 35px 18px auto auto;
}
.copy {
  position: absolute;
  inset: 0;
  background: linear-gradient(95deg, var(--shade), transparent);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  padding: 10px 26% 14px 16px;
}
.copy > * {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 12px;
}
.copy strong {
  font-size: 17px;
}
.copy b {
  border-radius: 14px;
  padding: 2px 12px;
  background: #fff;
  color: #1f426b;
  align-self: flex-start;
  margin-top: 3px;
}
</style>

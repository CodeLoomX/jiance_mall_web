<template>
  <section class="gallery" v-loading="busy">
    <div class="gallery-tools">
      <el-input
        v-model.trim="keyword"
        placeholder="搜索图片名称"
        clearable
        maxlength="100"
        prefix-icon="Search"
        @keyup.enter.prevent="search"
        @clear="search"
      />
      <el-button @click="search">查询</el-button>
      <el-radio-group v-if="manage" v-model="archived" @change="search">
        <el-radio-button :value="false">图库</el-radio-button>
        <el-radio-button :value="true">已归档</el-radio-button>
      </el-radio-group>
      <el-button
        v-if="!archived && (!manage || editable)"
        type="primary"
        icon="Upload"
        :loading="uploading"
        @click="input?.click()"
        >上传新图</el-button
      >
      <input
        ref="input"
        type="file"
        accept=".png,.jpg,.jpeg,.gif,.bmp"
        hidden
        :multiple="manage || limit > 1"
        @change="upload"
      />
    </div>
    <div v-if="failed" class="ops-empty">图库加载失败 <el-button @click="load">重试</el-button></div>
    <div v-else-if="!rows.length && !busy" class="ops-empty">
      {{ keyword ? '没有符合条件的图片' : archived ? '暂无归档图片' : '暂无图片，上传后可在各页面复用' }}
    </div>
    <div v-else class="image-grid">
      <article v-for="row in rows" :key="row.id" :class="{ picked: selected.includes(row.url) }">
        <button
          class="tile"
          type="button"
          :aria-label="(manage ? '预览' : '选择') + row.name"
          :aria-pressed="manage ? undefined : selected.includes(row.url)"
          @click="manage ? (preview = row.url) : choose(row.url)"
        >
          <el-image :src="media(row.url)" fit="contain" loading="lazy"
            ><template #error>图片无法加载</template></el-image
          >
          <span v-if="!manage && selected.includes(row.url)" class="check">{{ selected.indexOf(row.url) + 1 }}</span>
          <span class="filename" :title="row.name">{{ row.name }}</span>
        </button>
        <div class="meta">
          <span>{{ row.bytes ? Math.ceil(row.bytes / 1024) + ' KB' : '已有素材' }}</span>
          <el-button v-if="!manage" link type="primary" @click="preview = row.url">预览</el-button>
          <template v-else-if="editable">
            <el-button link type="primary" @click="rename(row)">改名</el-button>
            <el-button link @click="archive(row)">{{ archived ? '恢复' : '归档' }}</el-button>
          </template>
        </div>
      </article>
    </div>
    <footer class="ops-pages">
      <span>共 {{ total }} 张</span>
      <el-pagination
        v-model:current-page="page"
        :page-size="pageSize"
        :pager-count="5"
        :total="total"
        layout="prev,pager,next"
        @current-change="load"
      />
    </footer>
    <el-image-viewer v-if="preview" :url-list="[media(preview)]" teleported @close="preview = ''" />
  </section>
</template>
<script setup lang="ts">
import { ref, onActivated, onDeactivated } from '@vue/runtime-core'
import { ElMessage, ElMessageBox } from 'element-plus'
import { list, send, uploadImage } from '@/api/business'
import { media } from './media'
import { can, confirmAction, invalid } from './workspace'
const props = withDefaults(defineProps<{ manage?: boolean; limit?: number }>(), { limit: 1 })
const selected = defineModel<string[]>({ default: () => [] })
const uploading = defineModel<boolean>('uploading', { default: false })
const editable = can('business:gallery:edit')
type Picture = { id: number; url: string; name: string; bytes?: number }
const rows = ref<Picture[]>([])
const pageSize = props.manage ? 24 : 12
const page = ref(1),
  total = ref(0),
  keyword = ref(''),
  archived = ref(false),
  preview = ref('')
const input = ref<HTMLInputElement>(),
  busy = ref(false),
  failed = ref(false)
let version = 0
async function load() {
  const current = ++version
  busy.value = true
  try {
    const result = await list<Picture>('gallery', {
      keyword: keyword.value,
      archived: archived.value,
      pageNum: page.value,
      pageSize
    })
    if (current !== version) return
    failed.value = false
    total.value = Number(result.total)
    rows.value = result.rows
  } catch {
    if (current === version) failed.value = true
  } finally {
    if (current === version) busy.value = false
  }
}
function search() {
  page.value = 1
  return load()
}
function choose(url: string) {
  if (selected.value.includes(url)) selected.value = selected.value.filter((v: string) => v !== url)
  else if (props.limit === 1) selected.value = [url]
  else if (selected.value.length < props.limit) selected.value = [...selected.value, url]
  else invalid('最多选择 ' + props.limit + ' 张图片，请先取消已选图片')
}
async function upload() {
  const files = Array.from(input.value?.files || [])
  if (!files.length || uploading.value) return
  input.value!.value = ''
  if (!props.manage && props.limit > 1 && selected.value.length + files.length > props.limit)
    return invalid('本次还可选择 ' + (props.limit - selected.value.length) + ' 张，请调整后重试')
  if (files.some((f) => !/[.](png|jpe?g|gif|bmp)$/i.test(f.name) || f.size > 5 * 1024 * 1024 || !f.size))
    return invalid('请选择 5 MB 以内的 PNG、JPG、GIF 或 BMP 图片')
  uploading.value = true
  let count = 0
  try {
    for (const file of files) {
      const url = await uploadImage(file)
      count++
      if (!props.manage) choose(url)
    }
    ElMessage.success('已加入图库 ' + count + ' 张')
  } catch {
    if (count) ElMessage.warning('已上传 ' + count + ' 张，剩余图片请重新上传')
  } finally {
    uploading.value = false
    if (count) {
      keyword.value = ''
      archived.value = false
      await search()
    }
  }
}
async function rename(row: Picture) {
  const result = await ElMessageBox.prompt('图片名称', '重命名', {
    inputValue: row.name,
    inputValidator: (v: string) => (v?.trim().length > 0 && v.length <= 255) || '请输入 1 至 255 个字符'
  }).catch(() => null)
  if (!result) return
  await send('gallery/' + row.id, { name: result.value.trim() }, 'put')
  await load()
}
async function archive(row: Picture) {
  if (
    !archived.value &&
    !(await confirmAction('归档后选图窗口将隐藏「' + row.name + '」，已使用这张图片的页面仍可正常显示。', '归档'))
  )
    return
  await send('gallery/' + row.id, { archived: !archived.value }, 'put')
  if (rows.value.length === 1 && page.value > 1) page.value--
  await load()
}
let refreshOnReturn = false
onDeactivated(() => {
  refreshOnReturn = true
})
onActivated(() => {
  if (refreshOnReturn) {
    refreshOnReturn = false
    load()
  }
})
load()
</script>
<style scoped>
.gallery-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 18px;
}
.gallery-tools .el-input {
  flex: 1;
  min-width: 140px;
  max-width: 300px;
}
.gallery-tools .el-button--primary {
  margin-left: auto;
}
.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(148px, 100%), 1fr));
  gap: 14px;
}
article {
  min-width: 0;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--rule);
  background: var(--el-bg-color);
  transition: border-color 0.15s;
}
article:hover {
  border-color: var(--el-color-primary-light-3);
}
article.picked {
  border-color: var(--el-color-primary);
  box-shadow: 0 0 0 1px var(--el-color-primary);
}
.tile {
  position: relative;
  display: block;
  text-align: left;
  width: 100%;
  padding: 0;
  border: 0;
  color: inherit;
  background: transparent;
  cursor: pointer;
  font: inherit;
}
.tile:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: -3px;
}
.tile .el-image {
  width: 100%;
  height: 108px;
  background: var(--el-fill-color-light);
  display: grid;
  place-items: center;
  color: var(--muted);
}
.tile .el-image :deep(img) {
  max-height: 108px;
}
.filename {
  display: block;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  margin: 9px 10px 0;
  font-weight: 500;
}
.check {
  position: absolute;
  right: 8px;
  top: 8px;
  border-radius: 50%;
  background: var(--el-color-primary);
  color: white;
  line-height: 22px;
  width: 22px;
  text-align: center;
}
.meta {
  display: flex;
  align-items: center;
  margin: 0 9px 5px;
  gap: 5px;
  color: var(--muted);
  font-size: 12px;
  min-height: 30px;
}
.meta span {
  margin-right: auto;
}
.meta .el-button {
  font-size: 13px;
}
.ops-pages {
  padding: 18px 0 0;
}
@media (max-width: 600px) {
  .image-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }
  .gallery-tools .el-button--primary {
    margin-left: 0;
  }
  .meta {
    gap: 2px;
    flex-wrap: wrap;
  }
}
</style>

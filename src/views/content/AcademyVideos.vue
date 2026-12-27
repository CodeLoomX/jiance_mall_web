<template>
  <section class="academy-videos">
    <header class="actions">
      <el-button v-if="editable" type="primary" @click="edit('upload')">上传视频</el-button>
      <el-button :loading="loading" @click="load()">刷新</el-button>
    </header>
    <el-alert v-if="listError" :title="listError" type="error" :closable="false" show-icon />
    <el-table v-else :data="rows" v-loading="loading && !rows.length" row-key="id" empty-text="暂无宣传视频">
      <el-table-column prop="title" label="视频名称" min-width="180" />
      <el-table-column label="发布状态" width="110">
        <template #default="{ row }">
          <el-tag :type="row.published ? 'success' : 'info'">{{ row.published ? '已发布' : '未发布' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="待发布文件" min-width="170">
        <template #default="{ row }">
          <span>{{ statusLabels[row.pendingStatus] || '—' }}</span>
          <p v-if="row.errorMsg" class="failure">{{ row.errorMsg }}</p>
        </template>
      </el-table-column>
      <el-table-column label="操作" min-width="320">
        <template #default="{ row }">
          <div class="row-actions">
            <el-button v-if="row.activeAssetId" link type="primary" @click="preview(row, row.activeAssetId)">预览当前</el-button>
            <el-button v-if="row.pendingStatus === 'READY'" link type="primary" @click="preview(row, row.pendingAssetId)">预览待发布</el-button>
            <template v-if="editable">
              <el-button v-if="row.pendingStatus === 'READY'" link type="primary" :disabled="busy"
                @click="publish(row, row.pendingAssetId)">{{ row.published ? '发布新版' : '发布' }}</el-button>
              <el-button v-if="!row.published && row.activeAssetId" link type="primary" :disabled="busy"
                @click="publish(row, row.activeAssetId)">重新上架</el-button>
              <el-button v-if="row.published" link type="danger" :disabled="busy" @click="unpublish(row)">下架</el-button>
              <el-button v-if="row.pendingStatus === 'FAILED'" link type="primary" :disabled="busy" @click="retry(row)">重试处理</el-button>
              <el-button link :disabled="busy" @click="edit('rename', row)">改名</el-button>
              <el-button link :disabled="busy || processing(row)" @click="edit('replace', row)">更换视频</el-button>
            </template>
          </div>
        </template>
      </el-table-column>
    </el-table>
    <pagination v-show="total > page.pageSize" :total="total" v-model:page="page.pageNum"
      v-model:limit="page.pageSize" @pagination="load()" />

    <el-dialog v-model="formOpen" :title="formTitle" width="min(460px, 94vw)" destroy-on-close
      :close-on-click-modal="!saving" :close-on-press-escape="!saving" :show-close="!saving">
      <el-form v-if="formOpen" label-position="top" @submit.prevent="save">
        <el-form-item v-if="mode !== 'replace'" label="视频名称" required>
          <el-input v-model="title" maxlength="100" :disabled="saving" />
        </el-form-item>
        <el-form-item v-if="mode !== 'rename'" label="视频文件" required>
          <input type="file" aria-label="视频文件" accept=".mp4,.mov,video/mp4,video/quicktime"
            :disabled="saving" @change="selectFile" />
        </el-form-item>
        <el-progress v-if="saving && mode !== 'rename'" :percentage="progress" />
        <el-alert v-if="formError" :title="formError" type="error" :closable="false" show-icon />
      </el-form>
      <template #footer>
        <el-button :disabled="saving" @click="formOpen = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="save">{{ mode === 'rename' ? '保存' : '上传' }}</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="previewOpen" :title="previewTitle" width="min(720px, 94vw)" destroy-on-close>
      <video v-if="previewOpen" class="preview-player" :src="previewUrl" controls playsinline preload="metadata"
        @error="previewError = '预览失败，请关闭后重新打开'" />
      <el-alert v-if="previewError" :title="previewError" type="error" :closable="false" show-icon />
    </el-dialog>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref } from '@vue/runtime-core'
import { ElMessage, ElMessageBox } from 'element-plus'
import auth from '@/plugins/auth'
import request from '@/utils/request'
import type { AjaxResult, TableDataInfo } from '@/types/api/common'

type Status = 'QUEUED' | 'PROCESSING' | 'READY' | 'FAILED'
type Mode = 'upload' | 'replace' | 'rename'
interface VideoRow {
  id: string
  title: string
  published: boolean
  activeAssetId: string | null
  pendingAssetId: string | null
  pendingStatus: Status | null
  errorMsg: string | null
}

const api = '/admin/content/academy-video'
const editable = auth.hasPermi('business:content:academy:edit')
const statusLabels: Record<Status, string> = { QUEUED: '等待处理', PROCESSING: '正在切片', READY: '可预览和发布', FAILED: '处理失败' }
const page = reactive({ pageNum: 1, pageSize: 10 })
const rows = ref<VideoRow[]>([])
const total = ref(0)
const loading = ref(false)
const listError = ref('')
const busy = ref(false)
const formOpen = ref(false)
const mode = ref<Mode>('upload')
const title = ref('')
const target = ref<VideoRow>()
const chosen = ref<File>()
const formError = ref('')
const saving = ref(false)
const progress = ref(0)
const formTitle = computed(() => ({ upload: '上传宣传视频', replace: '更换视频', rename: '修改视频名称' })[mode.value])
const previewOpen = ref(false)
const previewTitle = ref('')
const previewUrl = ref('')
const previewError = ref('')
const processing = (row: VideoRow) => row.pendingStatus === 'QUEUED' || row.pendingStatus === 'PROCESSING'

let timer: ReturnType<typeof setInterval>
let listRequest = 0
let previewRequest = 0
onMounted(() => {
  load()
  timer = setInterval(() => {
    if (!loading.value && rows.value.some(processing)) load(true)
  }, 3000)
})
onUnmounted(() => clearInterval(timer))

async function load(quiet = false) {
  const current = ++listRequest
  loading.value = true
  try {
    const reply: TableDataInfo<VideoRow> = await request({
      url: api + '/list', method: 'get', params: { ...page }, showError: false
    })
    if (current !== listRequest) return
    rows.value = reply.rows
    total.value = reply.total
    listError.value = ''
  } catch {
    if (current === listRequest && !quiet) listError.value = '宣传视频读取失败，请刷新重试'
  } finally {
    if (current === listRequest) loading.value = false
  }
}

function edit(action: Mode, row?: VideoRow) {
  mode.value = action
  target.value = row
  title.value = row?.title ?? ''
  chosen.value = undefined
  formError.value = ''
  progress.value = 0
  formOpen.value = true
}

function selectFile(event: Event) {
  chosen.value = (event.target as HTMLInputElement).files?.[0]
  formError.value = ''
}

async function save() {
  if (saving.value) return
  if (mode.value !== 'replace' && !title.value.trim()) {
    formError.value = '请输入视频名称'
    return
  }
  const file = chosen.value
  if (mode.value !== 'rename' && (!file || !/\.(mp4|mov)$/i.test(file.name) || !file.size)) {
    formError.value = '请选择有效的 MP4 或 MOV 视频'
    return
  }
  saving.value = true
  formError.value = ''
  progress.value = 0
  try {
    if (mode.value === 'rename') {
      await request({ url: api + '/' + target.value!.id + '/title', method: 'put',
        data: { title: title.value.trim() }, showError: false })
    } else {
      await request({ url: api + '/upload', method: 'post', data: file,
        params: mode.value === 'replace' ? { id: target.value!.id } : { title: title.value.trim() },
        headers: { 'Content-Type': 'application/octet-stream', repeatSubmit: false },
        timeout: 1200000, showError: false,
        onUploadProgress: (event: { loaded: number; total?: number }) => {
          if (event.total) progress.value = Math.round(100 * event.loaded / event.total)
        } })
    }
    if (mode.value === 'upload') page.pageNum = 1
    ElMessage.success(mode.value === 'rename' ? '名称已保存' : '上传完成，等待视频处理')
    formOpen.value = false
    await load()
  } catch (error) {
    formError.value = error instanceof Error ? error.message : '保存失败，请重试'
  } finally {
    saving.value = false
  }
}

async function change(row: VideoRow, operation: string, method: 'post' | 'put', message: string) {
  if (busy.value) return
  busy.value = true
  try {
    await request({ url: api + '/' + row.id + '/' + operation, method })
    ElMessage.success(message)
    await load()
  } catch {
    await load(true)
  } finally {
    busy.value = false
  }
}

const publish = (row: VideoRow, assetId: string) => change(row, 'publish/' + assetId, 'put', '已发布')
const retry = (row: VideoRow) => change(row, 'retry/' + row.pendingAssetId, 'post', '已重新加入处理队列')
async function unpublish(row: VideoRow) {
  try { await ElMessageBox.confirm('确定下架这条宣传视频？', '下架视频', { type: 'warning' }) } catch { return }
  await change(row, 'unpublish', 'put', '已下架')
}

async function preview(row: VideoRow, assetId: string) {
  const current = ++previewRequest
  try {
    const reply: AjaxResult<{ url: string }> = await request({ url: api + '/' + row.id + '/preview/' + assetId, method: 'post' })
    if (current !== previewRequest || !reply.data?.url) return
    previewTitle.value = row.title
    previewUrl.value = (import.meta.env.VITE_APP_BASE_API || '').replace(/\/$/, '') + reply.data.url
    previewError.value = ''
    previewOpen.value = true
  } catch { /* 请求拦截器展示错误 */ }
}
</script>

<style scoped>
.academy-videos { background: var(--el-bg-color); padding: 16px; }
.actions { display: flex; gap: 8px; margin-bottom: 12px; }
.actions :deep(.el-button), .row-actions :deep(.el-button) { margin-left: 0; }
.row-actions { display: flex; flex-wrap: wrap; gap: 4px 12px; }
.failure { margin: 4px 0 0; color: var(--el-color-danger); }
.preview-player { width: 100%; max-height: 60vh; background: #141820; }
</style>

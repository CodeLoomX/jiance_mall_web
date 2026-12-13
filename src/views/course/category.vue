<template>
  <div class="app-container business-page">
    <div class="panel-card" v-loading="loading">
      <div class="panel-header">
        <div>
          <div class="panel-title">认证类别管理</div>
          <div class="panel-sub">
            使用「上移 / 下移 / 置顶」调整展示先后，系统自动维护连续序号 1, 2, 3… 避免序号冲突
          </div>
        </div>
        <el-button
          v-hasPermi="['business:course:category:add']"
          type="primary"
          icon="Plus"
          class="brand-primary-btn"
          @click="edit()"
        >
          新增类别
        </el-button>
      </div>

      <el-table :data="rows" class="modern-table">
        <el-table-column label="展示顺序" width="180">
          <template #default="{ row, $index }">
            <div class="order-cell">
              <span class="sort-badge">{{ (query.pageNum - 1) * query.pageSize + $index + 1 }}</span>
              <div class="order-btns" v-hasPermi="['business:course:category:edit']">
                <el-tooltip content="上移一位" placement="top">
                  <el-button
                    link
                    type="primary"
                    icon="Top"
                    :disabled="moving || isFirst($index)"
                    @click="move(row, 'up')"
                  />
                </el-tooltip>
                <el-tooltip content="下移一位" placement="top">
                  <el-button
                    link
                    type="primary"
                    icon="Bottom"
                    :disabled="moving || isLast($index)"
                    @click="move(row, 'down')"
                  />
                </el-tooltip>
                <el-button
                  v-if="!isFirst($index)"
                  link
                  type="primary"
                  size="small"
                  :disabled="moving"
                  @click="move(row, 'top')"
                >
                  置顶
                </el-button>
              </div>
            </div>
          </template>
        </el-table-column>

        <el-table-column prop="name" label="类别名称" min-width="150">
          <template #default="{ row }">
            <span class="cat-name">{{ row.name }}</span>
          </template>
        </el-table-column>

        <el-table-column prop="code" label="固定编码" min-width="156">
          <template #default="{ row }">
            <code class="code-chip">{{ row.code }}</code>
          </template>
        </el-table-column>

        <el-table-column prop="courseCount" label="关联课程数" width="120">
          <template #default="{ row }">
            <span>{{ row.courseCount ?? 0 }} 门</span>
          </template>
        </el-table-column>

        <el-table-column label="首页快捷位" width="140">
          <template #default="{ row }">
            <el-tag v-if="row.shortcut" type="primary" effect="light" size="small">
              快捷位 {{ row.shortcut }}
            </el-tag>
            <span v-else class="text-muted">未分配</span>
          </template>
        </el-table-column>

        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === '1' ? 'success' : 'info'" size="small">
              {{ row.status === '1' ? '启用' : '停用' }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button v-hasPermi="['business:course:category:edit']" link type="primary" @click="edit(row)">
              编辑
            </el-button>
            <el-button v-hasPermi="['business:course:category:remove']" link type="danger" @click="remove(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="panel-footer">
        <span class="record-count">共 {{ total }} 个类别</span>
        <pagination
          v-show="total > query.pageSize"
          :total="total"
          v-model:page="query.pageNum"
          v-model:limit="query.pageSize"
          @pagination="load"
        />
      </div>
    </div>

    <el-dialog v-model="open" :title="form.code ? '编辑认证类别' : '新增认证类别'" width="500px" append-to-body>
      <el-form :model="form" label-width="108px">
        <el-form-item label="类别名称" required>
          <el-input v-model.trim="form.name" maxlength="60" placeholder="例如：华为认证 / 思科认证" show-word-limit />
        </el-form-item>
        <el-form-item label="唯一编码">
          <span class="code-hint">{{ form.code || '保存后自动生成固定编码，后续改名不影响已关联课程' }}</span>
        </el-form-item>
        <el-form-item label="类别图标">
          <div v-if="form.iconUrl?.startsWith('/static/')" class="builtin-icon-box">
            <span>当前使用小程序内置图标（{{ form.iconUrl }}）</span>
            <el-button link type="primary" @click="form.iconUrl = ''">重新上传</el-button>
          </div>
          <image-upload v-else v-model="form.iconUrl" :limit="1" :is-show-tip="false" />
        </el-form-item>
        <el-form-item label="首页快捷位">
          <el-select v-model="form.shortcut" placeholder="不占用首页快捷入口" clearable style="width: 100%">
            <el-option
              v-for="i in 2"
              :key="i"
              :value="i"
              :disabled="isShortcutTaken(i)"
              :label="shortcutOptionLabel(i)"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="启用状态">
          <el-switch v-model="form.status" active-value="1" inactive-value="0" active-text="启用" inactive-text="停用" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="open = false">取 消</el-button>
        <el-button type="primary" class="brand-primary-btn" :loading="saving" :disabled="!form.name" @click="save">
          保 存
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="CourseCategoryManage">
import { listCategories, moveCategory, removeCategory, saveCategory } from '@/api/course'
import type { CourseCategory } from '@/types/api/course'
import { ElMessage, ElMessageBox } from 'element-plus'

const query = reactive({ pageNum: 1, pageSize: 20 })
const total = ref(0)
const rows = ref<CourseCategory[]>([])
const loading = ref(false)
const saving = ref(false)
const moving = ref(false)
const open = ref(false)

const initial = (): CourseCategory => ({ name: '', status: '1', iconUrl: '' })
const form = ref<CourseCategory>(initial())

function isFirst(index: number) {
  return query.pageNum === 1 && index === 0
}

function isLast(index: number) {
  return (query.pageNum - 1) * query.pageSize + index >= total.value - 1
}

function shortcutHolder(slot: number) {
  return rows.value.find((r) => r.shortcut === slot && r.code !== form.value.code)
}

function isShortcutTaken(slot: number) {
  return !!shortcutHolder(slot)
}

function shortcutOptionLabel(slot: number) {
  const holder = shortcutHolder(slot)
  return holder ? `首页第 ${slot} 快捷位（已由「${holder.name}」占用）` : `首页第 ${slot} 快捷位`
}

async function load() {
  loading.value = true
  try {
    const res = await listCategories(query)
    rows.value = res.rows || []
    total.value = res.total || 0
  } finally {
    loading.value = false
  }
}

function edit(row?: CourseCategory) {
  form.value = row ? { ...row, sortOrder: undefined } : initial()
  open.value = true
}

async function move(row: CourseCategory, direction: 'top' | 'up' | 'down') {
  if (!row.code || moving.value) return
  moving.value = true
  try {
    await moveCategory(row.code, direction)
    ElMessage.success('顺序已更新')
    await load()
  } finally {
    moving.value = false
  }
}

async function save() {
  saving.value = true
  try {
    const payload: CourseCategory = {
      code: form.value.code,
      name: form.value.name,
      iconUrl: form.value.iconUrl,
      status: form.value.status,
      shortcut: form.value.status === '0' ? undefined : form.value.shortcut
    }
    await saveCategory(payload)
    ElMessage.success('类别已保存')
    open.value = false
    await load()
  } finally {
    saving.value = false
  }
}

async function remove(row: CourseCategory) {
  await ElMessageBox.confirm(`确认删除认证类别“${row.name}”吗？`, '删除认证类别')
  await removeCategory(row.code!)
  ElMessage.success('类别已删除')
  await load()
}

onMounted(load)
</script>

<style scoped lang="scss">
.business-page {
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  padding: 18px 20px;
}

.panel-card {
  background: #ffffff;
  border: 1px solid #eaedf2;
  border-radius: 10px;
  padding: 18px 20px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.02);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 14px;
}

.panel-title {
  font-size: 15px;
  font-weight: 600;
  color: #1d2129;
}

.panel-sub {
  margin-top: 3px;
  font-size: 12px;
  color: #86909c;
}

.brand-primary-btn {
  --el-button-bg-color: #1677ff;
  --el-button-border-color: #1677ff;
  --el-button-hover-bg-color: #4096ff;
  --el-button-hover-border-color: #4096ff;
  --el-button-active-bg-color: #0958d9;
  border-radius: 6px;
  font-weight: 500;
}

.modern-table {
  :deep(.el-table__header-wrapper th) {
    background: #fafbfc;
    color: #86909c;
    font-weight: 500;
    font-size: 12px;
    padding: 10px 0;
    border-bottom: 1px solid #eef0f4;
  }

  :deep(.el-table__row td) {
    padding: 13px 0;
    border-bottom: 1px solid #f2f3f5;
  }
}

.order-cell {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.sort-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: #f2f4f8;
  color: #4e5969;
  font-size: 12px;
  font-weight: 600;
}

.order-btns {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.cat-name {
  font-weight: 600;
  color: #1d2129;
}

.code-chip {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  padding: 2px 8px;
  border-radius: 4px;
  color: #475569;
}

.code-hint {
  font-size: 12.5px;
  color: #64748b;
}

.builtin-icon-box {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #475569;
}

.text-muted {
  color: #a9b2be;
  font-size: 12.5px;
}

.panel-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
}

.record-count {
  font-size: 12px;
  color: #86909c;
}
</style>

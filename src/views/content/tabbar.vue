<template>
  <main class="ops tabbar">
    <header class="ops-header">
      <SectionLinks title="底部导航" />
      <div v-if="editable" class="ops-actions">
        <el-button v-if="dirty" :disabled="saving" @click="discard">撤销修改</el-button>
        <el-button type="primary" :disabled="!dirty || loading" :loading="saving" @click="save">保存修改</el-button>
      </div>
    </header>
    <div v-if="!readable" class="ops-sheet ops-empty">暂无查看底部导航的权限</div>
    <div v-else-if="failed" class="ops-sheet ops-empty">
      读取底部导航失败 <el-button :loading="loading" @click="load">重新加载</el-button>
    </div>
    <div v-else v-loading="loading" class="ops-sheet layout">
      <section class="ops-group">
        <h2>导航入口</h2>
        <div v-for="item in entries" :key="item.name" class="entry">
          <img :src="item.icon" alt="" />
          <span>{{ item.name }}</span>
          <div v-if="item.key" class="control">
            <span class="ops-muted">{{ form[item.key] ? '显示' : '隐藏' }}</span>
            <el-switch
              v-model="form[item.key]"
              :aria-label="'显示' + item.name"
              :disabled="!editable || loading || saving"
            />
          </div>
          <span v-else class="ops-muted">固定显示</span>
        </div>
      </section>
      <aside class="ops-group">
        <h2>小程序预览</h2>
        <div class="preview" aria-label="底部导航预览" aria-live="polite">
          <div v-for="item in visibleEntries" :key="item.name">
            <img :src="item.selectedIcon || item.icon" alt="" />
            <span>{{ item.name }}</span>
          </div>
        </div>
      </aside>
    </div>
  </main>
</template>

<script setup lang="ts" name="Tabbar">
import SectionLinks from '@/components/Operations/SectionLinks.vue'
import { computed, onActivated, onDeactivated, onMounted, ref } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import { can, protectChanges } from '@/components/Operations/workspace'
import { getTabbar, saveTabbar, type TabbarConfig } from '@/api/content/tabbar'
import home from '@/assets/operations/tabbar/home.png'
import homeSelected from '@/assets/operations/tabbar/home-selected.png'
import course from '@/assets/operations/tabbar/course.png'
import mall from '@/assets/operations/tabbar/mall.png'
import academy from '@/assets/operations/tabbar/academy.png'
import mine from '@/assets/operations/tabbar/mine.png'

const entries: { name: string; icon: string; selectedIcon?: string; key?: keyof TabbarConfig }[] = [
  { name: '首页', icon: home, selectedIcon: homeSelected },
  { name: '认证课程', icon: course, key: 'course' },
  { name: '产品商城', icon: mall, key: 'mall' },
  { name: '工匠学院', icon: academy, key: 'academy' },
  { name: '我的', icon: mine }
]
const readable = can('business:content:tabbar:query')
const editable = readable && can('business:content:tabbar:edit')
const loading = ref(false)
const saving = ref(false)
const failed = ref(false)
const form = ref<TabbarConfig>({ course: true, mall: true, academy: true })
const saved = ref<TabbarConfig>()
const visibleEntries = computed(() => entries.filter(({ key }) => !key || form.value[key]))
const dirty = computed(() => !!saved.value && entries.some(({ key }) => key && form.value[key] !== saved.value?.[key]))
protectChanges(() => dirty.value)

async function load() {
  if (!readable || loading.value) return
  loading.value = true
  try {
    const { data } = await getTabbar()
    if (!data || entries.some(({ key }) => key && typeof data[key] !== 'boolean')) {
      throw new Error('导航设置不完整')
    }
    saved.value = { course: data.course, mall: data.mall, academy: data.academy }
    discard()
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

function discard() {
  if (saved.value) form.value = { ...saved.value }
}

async function save() {
  if (!editable || loading.value || saving.value || !dirty.value) return
  saving.value = true
  try {
    const settings = { ...form.value }
    await saveTabbar(settings)
    saved.value = settings
    ElMessage.success('底部导航已保存')
  } finally {
    saving.value = false
  }
}

onMounted(load)
let reenter = false
onDeactivated(() => {
  discard()
  reenter = true
})
onActivated(() => {
  if (reenter) {
    reenter = false
    load()
  }
})
</script>

<style scoped>
main.tabbar {
  max-width: 1060px;
}
.layout {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.layout .ops-group {
  min-width: 0;
  padding-bottom: 20px;
}
.entry {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 54px;
}
.entry + .entry {
  border-top: 1px solid var(--rule);
}
.entry img {
  width: 21px;
  height: 21px;
}
.entry > :last-child {
  margin-left: auto;
}
.control {
  display: flex;
  align-items: center;
  gap: 10px;
}
.layout aside.ops-group {
  background: var(--el-fill-color-lighter);
  border-top: 0;
  border-left: 1px solid var(--rule);
}
.preview {
  display: flex;
  background: white;
  border: 1px solid var(--rule);
  border-radius: 10px;
  color: #7c8594;
  padding: 10px 0;
  font-size: 12px;
  line-height: 1.4;
}
.preview > div {
  display: grid;
  flex: 1;
  justify-items: center;
  gap: 4px;
}
.preview > div:first-child {
  color: #1677ff;
}
.preview img {
  width: 24px;
  height: 24px;
}
@container (max-width: 740px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .layout aside.ops-group {
    border-left: 0;
    border-top: 1px solid var(--rule);
  }
}
</style>

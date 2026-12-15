<template>
  <main class="ops profile">
    <header class="ops-header">
      <h1>{{ company ? '公司介绍' : '学院介绍' }}</h1>
      <div v-if="editable" class="ops-actions">
        <el-button v-if="dirty" :disabled="saving" @click="discard">撤销修改</el-button>
        <el-button type="primary" :loading="saving" :disabled="!dirty || loading" @click="save">保存修改</el-button>
      </div>
    </header>
    <div v-if="failed" class="ops-sheet ops-empty">读取失败 <el-button @click="load">重新加载</el-button></div>
    <el-form
      v-else
      v-loading="loading"
      label-position="top"
      class="profile-layout"
      :disabled="!editable || saving || loading"
      @submit.prevent
    >
      <div class="ops-sheet">
        <section class="ops-group">
          <h2>基本信息</h2>
          <el-form-item :label="company ? '公司名称' : '学院名称'" required
            ><el-input v-model="title" maxlength="100"
          /></el-form-item>
          <div class="ops-grid" v-if="company">
            <el-form-item label="股票代码"
              ><el-input v-model="data.stockCode" maxlength="40" clearable
            /></el-form-item>
            <el-form-item label="公司官网" :error="websiteError"
              ><el-input v-model.trim="data.website" maxlength="250" clearable
            /></el-form-item>
          </div>
          <div class="ops-grid" v-else>
            <el-form-item label="授牌资质"
              ><el-input v-model="data.awardTitle" maxlength="150" clearable
            /></el-form-item>
            <el-form-item label="扶持项目"
              ><el-input v-model="data.supportLevel" maxlength="200" clearable
            /></el-form-item>
          </div>
          <el-form-item v-if="company" label="公司简介"
            ><el-input
              type="textarea"
              :autosize="{ minRows: 5, maxRows: 14 }"
              v-model="data.summary"
              maxlength="10000"
          /></el-form-item>
          <el-form-item v-else label="学院简介"
            ><el-input
              type="textarea"
              :autosize="{ minRows: 5, maxRows: 14 }"
              v-model="data.overview"
              maxlength="10000"
          /></el-form-item>
          <el-form-item v-if="company" label="业务标签">
            <el-input-tag
              v-model="data.tags"
              :max="30"
              maxlength="80"
              placeholder="输入后按回车添加"
              draggable
              add-on-blur
            />
          </el-form-item>
          <template v-else>
            <el-form-item label="培训方向"
              ><el-input-tag
                v-model="data.directions"
                :max="30"
                maxlength="80"
                placeholder="输入后按回车添加"
                draggable
                add-on-blur
            /></el-form-item>
            <el-form-item label="规划课程数"
              ><el-input-number v-model="data.plannedCourseCount" :min="0" :precision="0" controls-position="right"
            /></el-form-item>
          </template>
        </section>
        <section class="ops-group">
          <h2>图片</h2>
          <div class="ops-line">
            <el-form-item v-if="company" label="公司标志"><Photo v-model="data.logoUrl" /></el-form-item>
            <el-form-item v-else label="学院封面"><Photo v-model="data.coverUrl" /></el-form-item>
            <el-form-item label="介绍配图"
              ><image-upload v-model="images" :limit="12" :is-show-tip="false"
            /></el-form-item>
          </div>
        </section>
      </div>
      <div class="ops-sheet" v-if="company">
        <section class="ops-group">
          <h2>联系方式</h2>
          <div class="ops-grid">
            <el-form-item label="咨询热线" :error="phoneError">
              <el-input v-model.trim="data.hotline" maxlength="30" clearable placeholder="手机、区号座机或服务号" />
            </el-form-item>
            <el-form-item label="微信号"
              ><el-input v-model.trim="data.wechat" maxlength="60" clearable
            /></el-form-item>
          </div>
          <el-form-item label="联系地址"><el-input v-model="data.address" maxlength="300" clearable /></el-form-item>
          <el-form-item label="微信二维码"><Photo v-model="data.qrcodeUrl" /></el-form-item>
        </section>
        <section class="ops-group">
          <div class="ops-between">
            <h2>接待时间</h2>
            <el-button link type="primary" icon="Plus" @click="addPeriod">{{
              legacy ? '重新设置' : '添加时段'
            }}</el-button>
          </div>
          <p v-if="legacy" class="ops-summary">{{ data.workHours }}</p>
          <p v-else-if="!periods.length" class="ops-summary">未设置接待时间</p>
          <div v-for="(period, i) in periods" :key="i" class="ops-box">
            <el-checkbox-group v-model="period.days" class="days">
              <el-checkbox-button v-for="(day, index) in days" :key="day" :value="Number(index) + 1">{{
                day
              }}</el-checkbox-button>
            </el-checkbox-group>
            <div class="ops-line time-row">
              <el-time-picker
                v-model="period.start"
                :editable="false"
                format="HH:mm"
                value-format="HH:mm"
                placeholder="开始时间"
              />
              <span>至</span>
              <el-time-picker
                v-model="period.end"
                :editable="false"
                format="HH:mm"
                value-format="HH:mm"
                placeholder="结束时间"
              />
              <el-button link icon="Delete" aria-label="删除时段" @click="periods.splice(i, 1)" />
            </div>
          </div>
          <p v-if="timeError" class="ops-warn">{{ timeError }}</p>
        </section>
      </div>
      <div class="ops-sheet" v-else>
        <section class="ops-group">
          <div class="ops-between">
            <h2>学院优势</h2>
            <el-button
              link
              type="primary"
              icon="Plus"
              :disabled="advantages.length >= 30"
              @click="advantages.push({ title: '', description: '' })"
              >添加优势</el-button
            >
          </div>
          <div class="ops-box" v-for="(item, i) in advantages" :key="i">
            <div class="ops-line">
              <el-input v-model="item.title" maxlength="100" placeholder="标题（选填）" />
              <el-button link icon="Top" :disabled="!i" aria-label="上移" @click="up(i)" />
              <el-button link icon="Delete" aria-label="移除该项" @click="advantages.splice(i, 1)" />
            </div>
            <el-input
              v-model="item.description"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 6 }"
              maxlength="500"
              placeholder="优势说明"
            />
          </div>
        </section>
      </div>
    </el-form>
  </main>
</template>
<script setup lang="ts">
import { ref, computed, onMounted, onDeactivated, onActivated } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import Photo from '@/components/Operations/Photo.vue'
import { getIntroConfig, saveIntroConfig } from '@/api/content'
import type { Advantage, CompanyProfileContent, CraftsmanAcademyContent, ServiceSlot } from '@/types/api/content'
import { can, invalid, protectChanges, confirmAction } from '@/components/Operations/workspace'
const props = defineProps<{ kind: 'company_profile' | 'craftsman_academy' }>()
const company = props.kind === 'company_profile'
const editable = can(company ? 'business:content:intro:edit' : 'business:content:academy:edit')
type Profile = CompanyProfileContent & CraftsmanAcademyContent
type Period = { days: number[]; start: string; end: string }
const days = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const periods = ref<Period[]>([]),
  advantages = ref<Advantage[]>([])
const data = ref<Profile>({}),
  legacy = ref(false),
  title = ref('')
const loading = ref(false),
  saving = ref(false),
  failed = ref(false)
const images = computed({
  get: () => data.value.images?.join(',') || '',
  set: (val: string) => {
    data.value.images = val ? val.split(',') : []
  }
})
const snapshot = () => JSON.stringify([title.value, data.value, periods.value, advantages.value, legacy.value])
const saved = ref('')
const dirty = computed(() => !!saved.value && saved.value !== snapshot())
protectChanges(() => dirty.value)
async function discard() {
  if (await confirmAction('撤销本页未保存的修改？', '撤销修改')) {
    const [t, d, p, a, l] = JSON.parse(saved.value)
    title.value = t
    data.value = d
    periods.value = p
    advantages.value = a
    legacy.value = l
  }
}
async function load() {
  loading.value = true
  try {
    const res = (await getIntroConfig<Profile>(props.kind)).data!
    data.value = res.content || {}
    title.value = res.title
    legacy.value = !data.value.serviceHours && !!data.value.workHours
    const grouped: Period[] = []
    for (const { day, start, end } of data.value.serviceHours || []) {
      const existing = grouped.find((r) => r.start === start && r.end === end)
      if (existing) existing.days.push(day)
      else grouped.push({ days: [day], start, end })
    }
    periods.value = grouped
    advantages.value = (data.value.advantages || []).map((a) =>
      typeof a === 'string' ? { title: '', description: a } : { ...a }
    )
    saved.value = snapshot()
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)
let reloadOnReturn = false
onDeactivated(() => {
  // 离开前已经通过放弃修改确认，缓存页不再保留未保存草稿。
  saved.value = ''
  reloadOnReturn = true
})
onActivated(() => {
  if (reloadOnReturn) {
    reloadOnReturn = false
    load()
  }
})
function up(i: number) {
  advantages.value.splice(i - 1, 0, advantages.value.splice(i, 1)[0])
}
function addPeriod() {
  legacy.value = false
  periods.value.push({ days: periods.value.length ? [] : [1, 2, 3, 4, 5], start: '09:00', end: '18:00' })
}
const phoneError = computed(() => {
  const n = data.value.hotline || ''
  if (
    n &&
    (!/^[0-9 ()（）-]+$/.test(n) ||
      !/^(1[3-9]\d{9}|0(?:10|2\d)\d{8}|0[3-9]\d{9,10}|[48]00\d{7})$/.test(n.replace(/[ ()（）-]/g, '')))
  )
    return '请输入手机号、含区号座机或 400/800 号码'
  return ''
})
const websiteError = computed(() =>
  data.value.website &&
  !/^(https?:\/\/)?([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}(\/[^\s]*)?$/i.test(data.value.website)
    ? '请填写正确的官网域名'
    : ''
)
const slots = computed<ServiceSlot[]>(() =>
  periods.value.flatMap((p) => p.days.map((day) => ({ day, start: p.start, end: p.end })))
)
const timeError = computed(() => {
  if (periods.value.some((p) => !p.days.length)) return '请为每个时段选择接待星期'
  if (periods.value.some((p) => !p.start || !p.end || p.start >= p.end)) return '开始时间须早于结束时间'
  for (const [i, p] of slots.value.entries()) {
    if (slots.value.slice(0, i).some((s) => p.day === s.day && p.start < s.end && p.end > s.start))
      return days[p.day - 1] + '的接待时段重叠，请调整'
  }
  return ''
})
async function save() {
  if (saving.value || !dirty.value) return
  if (!title.value.trim()) return invalid('请填写名称')
  const content = { ...data.value }
  if (company) {
    const error = phoneError.value || websiteError.value || timeError.value
    if (error) return invalid(error)
    if (![content.hotline, content.wechat, content.website, content.qrcodeUrl].some((v) => v?.trim()))
      return invalid('请至少保留一种联系方式')
    if (!legacy.value) content.serviceHours = slots.value
  } else {
    if (advantages.value.some((a) => !a.description?.trim())) return invalid('请填写优势说明或移除空白项')
    content.advantages = advantages.value
    content.plannedCourseCount ??= 0
  }
  saving.value = true
  try {
    await saveIntroConfig(props.kind, { title: title.value, content })
    ElMessage.success('已保存')
    saved.value = snapshot()
    await load()
  } finally {
    saving.value = false
  }
}
</script>
<style scoped>
.profile {
  max-width: 1410px;
}
.profile .ops-header {
  position: sticky;
  top: 0;
  z-index: 5;
  background: var(--el-bg-color);
  padding: 10px 0;
  margin-top: -10px;
  margin-bottom: 10px;
}
.profile-layout .ops-sheet {
  min-width: 0;
}
.profile-layout {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: start;
  gap: 20px;
}
.ops-between {
  margin-bottom: 16px;
}
.ops-between h2 {
  margin: 0;
}
.days {
  display: flex;
  flex-wrap: wrap;
  row-gap: 6px;
}
.days :deep(.el-checkbox-button) {
  flex: auto;
}
.days :deep(.el-checkbox-button__inner) {
  padding: 9px 5px;
  width: 100%;
}
.time-row {
  margin: 14px 0 0;
}
.time-row span {
  flex: none;
}
.ops-box .ops-line {
  margin-bottom: 9px;
}
.ops-warn {
  margin: 0 0 16px;
}
@container (max-width:950px) {
  .profile-layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
@container (max-width:510px) {
  .ops-grid {
    grid-template-columns: 1fr;
  }
  .ops-line {
    flex-wrap: wrap;
  }
  .time-row {
    gap: 5px;
  }
  .time-row :deep(.el-date-editor) {
    flex: 1 1 90px;
  }
}
</style>

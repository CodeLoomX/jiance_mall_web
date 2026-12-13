<template>
  <div class="app-container content-page">
    <!-- 卡片 1：企业简介与「联系我们」配置 -->
    <div class="panel-card mb-18" v-loading="busy.company">
      <el-alert v-if="failed.company" type="error" :closable="false" class="mb-14">
        企业配置加载失败 <el-button link type="danger" @click="loadCompany">点击重试</el-button>
      </el-alert>

      <div class="card-header">
        <div class="card-header-left">
          <div class="card-title-row">
            <span class="card-title">企业简介与「联系我们」配置</span>
            <span v-if="companyUpdateTime" class="update-pill">
              最近保存：{{ parseTime(companyUpdateTime) }}
            </span>
          </div>
          <div class="card-hint">
            保存后实时同步小程序「企业简介」、「我的 → 联系我们」、课程与学院详情页底部的咨询卡片
          </div>
        </div>
        <div class="card-header-actions">
          <el-button
            type="primary"
            icon="Check"
            class="brand-primary-btn"
            :loading="savingCompany"
            :disabled="failed.company"
            @click="saveCompany"
            v-hasPermi="['business:content:intro:edit']"
          >
            保存企业配置
          </el-button>
        </div>
      </div>

      <el-form
        :disabled="!canEdit || failed.company || savingCompany"
        :model="companyForm"
        label-position="top"
        class="grouped-form"
      >
        <!-- 分区 1：基础品牌信息 + 品牌视觉 -->
        <el-row :gutter="20" class="section-grid">
          <el-col :xs="24" :lg="15">
            <div class="sub-block h-full">
              <div class="sub-block__head">
                <span class="sub-block__dot" />
                <span class="sub-block__title">品牌标识与概况正文</span>
                <span class="sub-block__desc">展示在小程序「企业简介」顶部名片与公司概况区</span>
              </div>

              <el-row :gutter="16">
                <el-col :xs="24" :sm="15">
                  <el-form-item label="企业主名称" required>
                    <el-input v-model="companyForm.title" placeholder="例如：建策科技" maxlength="100" show-word-limit />
                  </el-form-item>
                </el-col>
                <el-col :xs="24" :sm="9">
                  <el-form-item label="证券 / 挂牌代码（选填）">
                    <el-input v-model="companyForm.content.stockCode" placeholder="例如：830868" maxlength="40" />
                  </el-form-item>
                </el-col>
              </el-row>

              <el-form-item label="资质与核心业务标签（输入后按回车添加）">
                <el-input-tag
                  v-model="companyForm.content.tags"
                  placeholder="例如：H3C授权培训中心、红帽认证培训伙伴（回车添加）"
                />
              </el-form-item>

              <el-form-item label="企业简介正文" class="mb-0">
                <el-input
                  v-model="companyForm.content.summary"
                  type="textarea"
                  :rows="4"
                  maxlength="2000"
                  show-word-limit
                  placeholder="请输入面向学员与政企客户展示的企业简介正文（支持换行分段）"
                />
              </el-form-item>
            </div>
          </el-col>

          <el-col :xs="24" :lg="9">
            <div class="sub-block h-full">
              <div class="sub-block__head">
                <span class="sub-block__dot is-indigo" />
                <span class="sub-block__title">品牌 Logo 与客服二维码</span>
                <span class="sub-block__desc">未上传时小程序端自动隐藏对应图片框</span>
              </div>

              <div class="media-pair">
                <div class="media-slot">
                  <div class="media-slot__label">企业品牌 Logo</div>
                  <div class="media-slot__sub">用于企业简介页头徽标卡片</div>
                  <image-upload
                    v-model="companyForm.content.logoUrl"
                    :disabled="!canEdit"
                    :limit="1"
                    :is-show-tip="false"
                  />
                </div>
                <div class="media-slot">
                  <div class="media-slot__label">客服微信二维码</div>
                  <div class="media-slot__sub">支持学员长按识别或放大保存</div>
                  <image-upload
                    v-model="companyForm.content.qrcodeUrl"
                    :disabled="!canEdit"
                    :limit="1"
                    :is-show-tip="false"
                  />
                </div>
              </div>
              <div class="upload-footnote">支持 PNG / JPG / JPEG，单张不超过 5MB</div>
            </div>
          </el-col>
        </el-row>

        <!-- 分区 2：对外联系方式（四选一保底） -->
        <div class="sub-block">
          <div class="sub-block__head">
            <span class="sub-block__dot is-teal" />
            <span class="sub-block__title">对外联系渠道与实训地址</span>
            <span class="sub-block__desc">热线、微信、官网、二维码至少保留一项有效联系方式</span>
          </div>

          <el-row :gutter="18">
            <el-col :xs="24" :sm="8">
              <el-form-item label="咨询热线（支持手机 / 区号座机 / 400）" :error="phoneError">
                <el-input
                  v-model.trim="companyForm.content.hotline"
                  maxlength="30"
                  placeholder="例如：025-86208368 或 400-820-8820"
                  clearable
                />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="8">
              <el-form-item label="客服微信号（小程序点击一键复制）">
                <el-input
                  v-model.trim="companyForm.content.wechat"
                  maxlength="60"
                  placeholder="例如：jiance_edu01"
                  clearable
                />
              </el-form-item>
            </el-col>
            <el-col :xs="24" :sm="8">
              <el-form-item label="官方网站域名" :error="websiteError">
                <el-input
                  v-model.trim="companyForm.content.website"
                  maxlength="250"
                  placeholder="例如：www.jiancenj.com"
                  clearable
                />
              </el-form-item>
            </el-col>
          </el-row>

          <el-form-item label="线下实训中心地址" class="mb-0">
            <el-input
              v-model="companyForm.content.address"
              maxlength="300"
              placeholder="例如：南京市雨花台区软件大道180号建策实训中心"
              clearable
            />
          </el-form-item>
        </div>

        <!-- 分区 3：接待时间与实景配图 -->
        <el-row :gutter="20" class="section-grid mb-0">
          <el-col :xs="24" :lg="14">
            <div class="sub-block h-full mb-0">
              <div class="sub-block__head">
                <span class="sub-block__dot is-amber" />
                <span class="sub-block__title">接待时间配置（北京时间）</span>
                <span class="sub-block__desc">未勾选的星期默认休息，同一天可添加上/下午多段</span>
              </div>

              <el-form-item :error="hoursError" class="mb-0">
                <div class="hours-box">
                  <el-alert v-if="legacy" type="warning" :closable="false" class="mb-10">
                    历史文本时段「{{ companyForm.content.workHours }}」待转换为结构化星期时段
                    <el-button link type="primary" @click="legacy = false">立即重新配置</el-button>
                  </el-alert>
                  <template v-else>
                    <div v-if="!periods.length" class="empty-periods">
                      暂未配置接待时段（小程序将隐藏接待时间行）
                    </div>
                    <div v-for="(period, i) in periods" :key="i" class="period-card">
                      <div class="period-card__days">
                        <span class="period-card__index">时段 {{ Number(i) + 1 }}</span>
                        <el-checkbox-group v-model="period.days" size="small">
                          <el-checkbox-button
                            v-for="(day, d) in weekdays"
                            :key="d"
                            :value="Number(d) + 1"
                          >
                            {{ day }}
                          </el-checkbox-button>
                        </el-checkbox-group>
                      </div>
                      <div class="period-card__time">
                        <el-time-picker
                          v-model="period.start"
                          value-format="HH:mm"
                          format="HH:mm"
                          placeholder="开始"
                          style="width: 112px"
                        />
                        <span class="time-sep">至</span>
                        <el-time-picker
                          v-model="period.end"
                          value-format="HH:mm"
                          format="HH:mm"
                          placeholder="结束"
                          style="width: 112px"
                        />
                        <div class="period-card__ops">
                          <el-button
                            link
                            type="primary"
                            @click="periods.splice(Number(i) + 1, 0, { ...period, days: [...period.days] })"
                          >
                            复制
                          </el-button>
                          <el-button link type="danger" @click="periods.splice(i, 1)">移除</el-button>
                        </div>
                      </div>
                    </div>
                    <div class="period-toolbar">
                      <el-button
                        plain
                        size="small"
                        icon="Plus"
                        @click="periods.push({ days: [1, 2, 3, 4, 5], start: '09:00', end: '18:00' })"
                      >
                        添加接待时段
                      </el-button>
                      <span v-if="formattedWorkHours" class="hours-preview-tip">
                        生成展示文案：{{ formattedWorkHours.replace(/\n/g, '；') }}
                      </span>
                    </div>
                  </template>
                </div>
              </el-form-item>
            </div>
          </el-col>

          <el-col :xs="24" :lg="10">
            <div class="sub-block h-full mb-0">
              <div class="sub-block__head">
                <span class="sub-block__dot" />
                <span class="sub-block__title">实训环境与荣誉配图（选填）</span>
                <span class="sub-block__desc">最多 12 张，可拖拽调整展示先后顺序</span>
              </div>
              <image-upload v-model="companyImages" :disabled="!canEdit" :drag="true" :limit="12" />
            </div>
          </el-col>
        </el-row>
      </el-form>
    </div>

    <!-- 卡片 2：学院介绍配置 -->
    <div class="panel-card" v-loading="busy.academy">
      <el-alert v-if="failed.academy" type="error" :closable="false" class="mb-14">
        学院配置加载失败 <el-button link type="danger" @click="loadAcademy">点击重试</el-button>
      </el-alert>
      <div class="card-header">
        <div class="card-header-left">
          <div class="card-title-row">
            <span class="card-title">{{ academyForm.title || '工匠学院' }} · 学院介绍配置</span>
          </div>
          <div class="card-hint">展示在小程序「工匠学院」频道头卡与「学院介绍」详情页</div>
        </div>
        <div class="card-header-actions">
          <el-button
            type="primary"
            plain
            icon="Edit"
            :disabled="failed.academy"
            @click="openAcademyDialog"
            v-hasPermi="['business:content:intro:edit']"
          >
            编辑学院完整图文
          </el-button>
        </div>
      </div>

      <el-row :gutter="16" class="academy-metrics">
        <el-col :xs="24" :sm="8">
          <div class="metric-box">
            <div class="metric-label">授牌资质</div>
            <div class="metric-value metric-value--navy">{{ academyForm.content.awardTitle || '未配置' }}</div>
          </div>
        </el-col>
        <el-col :xs="24" :sm="8">
          <div class="metric-box">
            <div class="metric-label">扶持级别</div>
            <div class="metric-value metric-value--gold">{{ academyForm.content.supportLevel || '未配置' }}</div>
          </div>
        </el-col>
        <el-col :xs="24" :sm="8">
          <div class="metric-box">
            <div class="metric-label">规划课程规模</div>
            <div class="metric-value">{{ academyForm.content.plannedCourseCount ?? 0 }} 门</div>
          </div>
        </el-col>
      </el-row>

      <div class="academy-overview-box">
        <div class="academy-overview-label">学院概况正文</div>
        <div class="academy-overview">
          {{ academyForm.content.overview || '暂无学院图文概况，请点击右上角「编辑学院完整图文」完善。' }}
        </div>
      </div>

      <div v-if="academyAdvantagePreview.length" class="academy-adv-preview">
        <div v-for="(adv, idx) in academyAdvantagePreview" :key="idx" class="academy-adv-chip">
          <strong v-if="adv.title">{{ adv.title }}：</strong>
          <span>{{ adv.description }}</span>
        </div>
      </div>

      <div v-if="academyForm.content.directions?.length" class="academy-tags-row">
        <span class="tag-group-label">重点赋能方向：</span>
        <span v-for="item in academyForm.content.directions" :key="'dir-' + item" class="soft-pill">{{ item }}</span>
      </div>
    </div>

    <!-- 编辑学院完整图文弹窗 -->
    <el-dialog title="编辑学院完整图文" v-model="academyDialogOpen" width="720px" append-to-body>
      <el-form ref="academyFormRef" :model="academyDraft" label-position="top" class="grouped-form">
        <el-row :gutter="16">
          <el-col :span="14">
            <el-form-item label="学院主名称" required>
              <el-input v-model="academyDraft.title" placeholder="例如：南京工匠学院" maxlength="100" show-word-limit />
            </el-form-item>
          </el-col>
          <el-col :span="10">
            <el-form-item label="规划课程数量（门）">
              <el-input-number
                v-model="academyDraft.content.plannedCourseCount"
                :precision="0"
                :min="0"
                :max="1000"
                controls-position="right"
                style="width: 100%"
              />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="授牌资质（选填，留空在小程序自动隐藏）">
              <el-input v-model="academyDraft.content.awardTitle" placeholder="例如：南京市总工会授牌资质" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="扶持级别（选填，留空在小程序自动隐藏）">
              <el-input v-model="academyDraft.content.supportLevel" placeholder="例如：江苏省重点扶持名额" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="学院图文概况正文">
          <el-input
            v-model="academyDraft.content.overview"
            type="textarea"
            :rows="4"
            placeholder="请输入面向工会领导与企业职工展示的学院详细介绍（频道卡片自动截取前 100 字摘要）"
          />
        </el-form-item>

        <el-form-item label="重点赋能方向（输入后按回车添加标签）">
          <el-input-tag v-model="academyDraft.content.directions" placeholder="例如：网络运维、Linux 系统（回车添加）" />
        </el-form-item>

        <el-form-item label="授牌资质与核心优势">
          <div class="adv-editor">
            <div v-for="(adv, i) in advantages" :key="i" class="adv-row">
              <span class="adv-index">{{ Number(i) + 1 }}</span>
              <el-input
                v-model="adv.title"
                placeholder="优势短标题（选填）"
                maxlength="100"
                style="width: 170px; flex-shrink: 0"
              />
              <el-input v-model="adv.description" placeholder="请输入优势具体说明" maxlength="500" />
              <el-button link type="danger" @click="advantages.splice(i, 1)">删除</el-button>
            </div>
            <el-button plain size="small" icon="Plus" @click="advantages.push({ title: '', description: '' })">
              添加一条核心优势
            </el-button>
          </div>
        </el-form-item>

        <el-row :gutter="18">
          <el-col :span="8">
            <el-form-item label="学院顶部横幅封面">
              <image-upload v-model="academyDraft.content.coverUrl" :limit="1" :is-show-tip="false" />
            </el-form-item>
          </el-col>
          <el-col :span="16">
            <el-form-item label="学院展示配图（最多 12 张，可拖拽排序）">
              <image-upload v-model="academyImages" :drag="true" :limit="12" :is-show-tip="false" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="academyDialogOpen = false">取 消</el-button>
        <el-button type="primary" class="brand-primary-btn" :loading="savingAcademy" @click="saveAcademy">
          保存学院配置
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="ContentIntro">
import { getIntroConfig, saveIntroConfig } from '@/api/content'
import { checkPermi } from '@/utils/permission'
import type { Advantage, CompanyProfileContent, CraftsmanAcademyContent, ServiceSlot } from '@/types/api/content'

const { proxy } = getCurrentInstance() as any

const canEdit = computed(() => checkPermi(['business:content:intro:edit']))
const busy = reactive({ company: false, academy: false })
const failed = reactive({ company: false, academy: false })
type Period = { days: number[]; start: string; end: string }
const periods = ref<Period[]>([])
const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
const legacy = ref(false)
const companyImages = ref('')
const academyImages = ref('')
const images = (value: string) => value.split(',').filter(Boolean)

const savingCompany = ref(false)
const savingAcademy = ref(false)
const academyDialogOpen = ref(false)
const companyUpdateTime = ref('')

const createDefaultCompany = (): CompanyProfileContent => ({
  stockCode: '',
  website: '',
  hotline: '',
  wechat: '',
  qrcodeUrl: '',
  address: '',
  workHours: '',
  summary: '',
  tags: []
})

const createDefaultAcademy = (): CraftsmanAcademyContent => ({
  awardTitle: '',
  supportLevel: '',
  plannedCourseCount: 0,
  advantages: [],
  directions: [],
  overview: ''
})

const companyForm = reactive<{ title: string; content: CompanyProfileContent }>({
  title: '',
  content: createDefaultCompany()
})

const academyForm = reactive<{ title: string; content: CraftsmanAcademyContent }>({
  title: '',
  content: createDefaultAcademy()
})

const academyDraft = reactive<{ title: string; content: CraftsmanAcademyContent }>({
  title: '',
  content: createDefaultAcademy()
})

const advantages = computed(() => academyDraft.content.advantages!)

const academyAdvantagePreview = computed(() =>
  (academyForm.content.advantages || []).map((v: Advantage | string) =>
    typeof v === 'string' ? { title: '', description: v } : v
  )
)

const slots = computed<ServiceSlot[]>(() =>
  periods.value.flatMap((p: Period) => p.days.map((day: number) => ({ day, start: p.start, end: p.end })))
)

const formattedWorkHours = computed(() => {
  if (legacy.value) return companyForm.content.workHours || ''
  const byDay = new Map<number, string[]>()
  const sorted = [...slots.value].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
  for (const s of sorted) {
    if (!s.start || !s.end) continue
    const arr = byDay.get(s.day) || []
    arr.push(`${s.start}-${s.end}`)
    byDay.set(s.day, arr)
  }
  const entries = Array.from(byDay.entries()).map(([d, list]) => [d, list.join('、')] as const)
  const lines: string[] = []
  let i = 0
  while (i < entries.length) {
    const startDay = entries[i][0]
    let endDay = startDay
    const timeStr = entries[i][1]
    while (i + 1 < entries.length && entries[i + 1][0] === endDay + 1 && entries[i + 1][1] === timeStr) {
      i++
      endDay = entries[i][0]
    }
    const label =
      startDay === endDay
        ? weekdays[startDay - 1]
        : endDay === startDay + 1
          ? `${weekdays[startDay - 1]}、${weekdays[endDay - 1]}`
          : `${weekdays[startDay - 1]}至${weekdays[endDay - 1]}`
    lines.push(`${label} ${timeStr}`)
    i++
  }
  return lines.join('\n')
})

const hoursError = computed(() => {
  if (legacy.value) return ''
  if (periods.value.some((p: Period) => !p.days.length || !p.start || !p.end || p.start >= p.end))
    return '请勾选接待星期，且开始时间须早于结束时间'
  const sorted = [...slots.value].sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
  const conflict = sorted.find((p, i) => i && p.day === sorted[i - 1].day && p.start < sorted[i - 1].end)
  return conflict ? weekdays[conflict.day - 1] + '时段存在重复或重叠' : ''
})

const phoneError = computed(() => {
  const tel = companyForm.content.hotline || ''
  return tel &&
    (!/^[0-9 ()（）-]+$/.test(tel) ||
      !/^(1[3-9]\d{9}|0(10|2\d)\d{8}|0[3-9]\d{2}\d{7,8}|[48]00\d{7})$/.test(tel.replace(/[ ()（）-]/g, '')))
    ? '请填写单个手机号、含区号座机或 400/800 号码'
    : ''
})

const websiteError = computed(() => {
  const url = companyForm.content.website?.trim()
  return url && !/^(https?:\/\/)?([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}(\/[^\s]*)?$/i.test(url)
    ? '域名格式有误，例如 www.jiancenj.com'
    : ''
})

async function loadCompany() {
  busy.company = true
  try {
    const { data } = await getIntroConfig<CompanyProfileContent>('company_profile')
    if (!data) throw Error()
    companyForm.title = data.title
    companyForm.content = { ...createDefaultCompany(), ...data.content }
    companyImages.value = (data.content.images || []).join(',')
    companyUpdateTime.value = data.updateTime || ''
    legacy.value = !data.content.serviceHours && !!data.content.workHours
    periods.value = []
    for (const slot of data.content.serviceHours || []) {
      const group = periods.value.find((p: Period) => p.start === slot.start && p.end === slot.end)
      if (group) group.days.push(slot.day)
      else periods.value.push({ days: [slot.day], start: slot.start, end: slot.end })
    }
    failed.company = false
  } catch {
    failed.company = true
  } finally {
    busy.company = false
  }
}

async function loadAcademy() {
  busy.academy = true
  try {
    const { data } = await getIntroConfig<CraftsmanAcademyContent>('craftsman_academy')
    if (!data) throw Error()
    academyForm.title = data.title
    academyForm.content = { ...createDefaultAcademy(), ...data.content }
    failed.academy = false
  } catch {
    failed.academy = true
  } finally {
    busy.academy = false
  }
}

async function saveCompany() {
  if (!companyForm.title.trim()) {
    proxy.$modal.msgWarning('企业名称不能为空')
    return
  }
  const issue = phoneError.value || hoursError.value || websiteError.value
  if (issue) return proxy.$modal.msgWarning(issue)
  const c = companyForm.content
  if (![c.hotline, c.wechat, c.website, c.qrcodeUrl].some((v) => v?.trim()))
    return proxy.$modal.msgWarning('至少保留一种联系方式（热线、微信、官网或二维码）')
  savingCompany.value = true
  try {
    await saveIntroConfig('company_profile', {
      title: companyForm.title,
      content: {
        ...companyForm.content,
        serviceHours: legacy.value ? undefined : slots.value,
        images: images(companyImages.value)
      }
    })
    proxy.$modal.msgSuccess('企业简介与联系配置已保存')
    await loadCompany()
  } finally {
    savingCompany.value = false
  }
}

function openAcademyDialog() {
  academyDraft.title = academyForm.title
  academyDraft.content = {
    ...createDefaultAcademy(),
    ...academyForm.content,
    plannedCourseCount: academyForm.content.plannedCourseCount ?? 0,
    advantages: (academyForm.content.advantages || []).map((v: Advantage | string) =>
      typeof v === 'string' ? { title: '', description: v } : { ...v }
    ),
    directions: [...(academyForm.content.directions || [])]
  }
  academyImages.value = (academyForm.content.images || []).join(',')
  academyDialogOpen.value = true
}

async function saveAcademy() {
  if (!academyDraft.title.trim()) {
    proxy.$modal.msgWarning('学院名称不能为空')
    return
  }
  savingAcademy.value = true
  try {
    await saveIntroConfig('craftsman_academy', {
      title: academyDraft.title,
      content: {
        ...academyDraft.content,
        plannedCourseCount: academyDraft.content.plannedCourseCount ?? 0,
        images: images(academyImages.value)
      }
    })
    proxy.$modal.msgSuccess('工匠学院图文配置已保存')
    academyDialogOpen.value = false
    await loadAcademy()
  } finally {
    savingAcademy.value = false
  }
}

onMounted(() => {
  loadCompany()
  loadAcademy()
})
</script>

<style scoped lang="scss">
.content-page {
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  padding: 20px 22px 28px;
}

.mb-0 {
  margin-bottom: 0 !important;
}

.mb-10 {
  margin-bottom: 10px;
}

.mb-14 {
  margin-bottom: 14px;
}

.mb-18 {
  margin-bottom: 18px;
}

.h-full {
  height: 100%;
}

.panel-card {
  background: #ffffff;
  border: 1px solid #e6eaf0;
  border-radius: 12px;
  padding: 22px 24px;
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.03);
}

.card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  padding-bottom: 16px;
  margin-bottom: 18px;
  border-bottom: 1px solid #eef1f6;
}

.card-title-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.card-title {
  font-size: 16px;
  font-weight: 700;
  color: #1d2129;
}

.update-pill {
  font-size: 12px;
  color: #64748b;
  background: #f1f5f9;
  padding: 2px 10px;
  border-radius: 999px;
}

.card-hint {
  margin-top: 5px;
  font-size: 12.5px;
  color: #86909c;
}

.card-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.section-grid {
  margin-bottom: 16px;
  row-gap: 16px;
}

.sub-block {
  background: #f8fafc;
  border: 1px solid #ebeef5;
  border-radius: 10px;
  padding: 16px 18px;
  margin-bottom: 16px;
  box-sizing: border-box;

  &__head {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 14px;
  }

  &__dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #1677ff;

    &.is-indigo {
      background: #4f46e5;
    }

    &.is-teal {
      background: #0d9488;
    }

    &.is-amber {
      background: #d97706;
    }
  }

  &__title {
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
  }

  &__desc {
    font-size: 12px;
    color: #94a3b8;
  }
}

.grouped-form {
  :deep(.el-form-item) {
    margin-bottom: 14px;
  }

  :deep(.el-form-item__label) {
    font-size: 12.5px;
    font-weight: 500;
    color: #475569;
    padding-bottom: 5px;
    line-height: 1.35;
  }

  :deep(.el-input__wrapper),
  :deep(.el-textarea__inner) {
    background-color: #ffffff;
    border-radius: 6px;
  }
}

.media-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.media-slot {
  background: #ffffff;
  border: 1px dashed #dbe2ee;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;

  &__label {
    font-size: 13px;
    font-weight: 600;
    color: #1e293b;
  }

  &__sub {
    font-size: 11.5px;
    color: #94a3b8;
    margin: 3px 0 10px;
  }
}

.upload-footnote {
  margin-top: 10px;
  font-size: 12px;
  color: #94a3b8;
  text-align: center;
}

.hours-box {
  width: 100%;
}

.empty-periods {
  padding: 14px;
  background: #ffffff;
  border: 1px dashed #dbe2ee;
  border-radius: 8px;
  color: #94a3b8;
  font-size: 12.5px;
  margin-bottom: 10px;
}

.period-card {
  background: #ffffff;
  border: 1px solid #e5e9f2;
  border-radius: 8px;
  padding: 12px 14px;
  margin-bottom: 10px;

  &__days {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 10px;
    margin-bottom: 10px;
  }

  &__index {
    font-size: 12px;
    font-weight: 600;
    color: #1677ff;
    background: #eff6ff;
    padding: 2px 8px;
    border-radius: 4px;
  }

  &__time {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  &__ops {
    margin-left: auto;
    display: inline-flex;
    gap: 6px;
  }
}

.time-sep {
  color: #64748b;
  font-size: 12.5px;
}

.period-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 4px;
}

.hours-preview-tip {
  font-size: 12px;
  color: #64748b;
}

.form-footer-bar {
  margin-top: 18px;
  padding-top: 16px;
  border-top: 1px solid #eef1f6;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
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

.academy-metrics {
  margin-bottom: 16px;
}

.metric-box {
  background: #f8fafc;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 14px 16px;
}

.metric-label {
  font-size: 12px;
  color: #86909c;
  margin-bottom: 5px;
}

.metric-value {
  font-size: 14.5px;
  font-weight: 600;
  color: #1d2129;

  &--navy {
    color: #1e3a8a;
  }

  &--gold {
    color: #b45309;
  }
}

.academy-overview-box {
  background: #f8fafc;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 14px 16px;
}

.academy-overview-label {
  font-size: 12px;
  font-weight: 600;
  color: #64748b;
  margin-bottom: 6px;
}

.academy-overview {
  font-size: 13.5px;
  line-height: 1.75;
  color: #334155;
  white-space: pre-line;
}

.academy-adv-preview {
  margin-top: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}

.academy-adv-chip {
  background: #ffffff;
  border: 1px solid #ebeef5;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12.5px;
  color: #475569;
  line-height: 1.5;

  strong {
    color: #1e293b;
  }
}

.academy-tags-row {
  margin-top: 14px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-group-label {
  font-size: 12.5px;
  color: #64748b;
}

.soft-pill {
  padding: 3px 12px;
  border-radius: 999px;
  background: #eff6ff;
  color: #1677ff;
  font-size: 12px;
  font-weight: 500;
}

.adv-editor {
  width: 100%;
}

.adv-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.adv-index {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #eff6ff;
  color: #1677ff;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* ==================== 小程序高保真预览样式 ==================== */
.sim-sec-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;

  .bar {
    width: 3px;
    height: 12px;
    border-radius: 2px;
    background: #60a5fa;
  }

  &.is-light {
    color: #1d2129;

    .bar {
      background: #1677ff;
    }
  }
}

.sim-company {
  &__hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 6px 0 14px;
  }

  &__logo-card {
    width: 160px;
    height: 70px;
    padding: 8px 12px;
    border-radius: 12px;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 6px 16px rgba(22, 119, 255, 0.25);

    img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
  }

  &__name {
    margin-top: 10px;
    font-size: 15px;
    font-weight: 700;
    color: #ffffff;
  }

  &__stock {
    margin-top: 3px;
    font-size: 11.5px;
    color: #7ab8ff;
  }

  &__summary {
    font-size: 12px;
    line-height: 1.65;
    color: #cbd5e1;
    white-space: pre-wrap;
  }

  &__tags {
    margin-top: 10px;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  &__tag {
    padding: 2px 8px;
    border-radius: 999px;
    background: rgba(96, 165, 250, 0.14);
    border: 1px solid rgba(96, 165, 250, 0.28);
    color: #93c5fd;
    font-size: 10.5px;
  }
}

.sim-dark-card {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 10px;
}

.sim-white-card {
  background: #ffffff;
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 10px;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.04);
}

.sim-full-img {
  display: block;
  width: 100%;
  border-radius: 10px;
  margin-bottom: 10px;
  object-fit: cover;
}

.sim-contact-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-bottom: 1px solid #f2f4f7;
  font-size: 11.5px;

  &:last-child {
    border-bottom: none;
  }

  .k {
    width: 54px;
    flex-shrink: 0;
    color: #86909c;
  }

  .v {
    flex: 1;
    color: #1e293b;
    word-break: break-all;

    &.pre {
      white-space: pre-line;
    }

    &.is-blue {
      color: #1677ff;
      font-weight: 600;
    }

    &.is-accent {
      color: #7ab8ff;
      font-weight: 600;
    }
  }

  .pill {
    flex-shrink: 0;
    padding: 2px 9px;
    border-radius: 999px;
    font-size: 10px;
    font-weight: 600;
    background: rgba(96, 165, 250, 0.14);
    border: 1px solid rgba(96, 165, 250, 0.3);
    color: #93c5fd;

    &.is-primary {
      background: #1677ff;
      border-color: #3b82f6;
      color: #ffffff;
    }

    &.is-light {
      background: #f2f6ff;
      border-color: #dbe8ff;
      color: #1677ff;
    }

    &.is-light-primary {
      background: #1677ff;
      border-color: #1677ff;
      color: #ffffff;
    }
  }

  &.is-dark {
    border-bottom-color: rgba(148, 163, 184, 0.14);

    .k {
      color: #94a3b8;
    }

    .v {
      color: #e2e8f0;

      &.is-accent {
        color: #7ab8ff;
      }
    }
  }
}

.sim-contact-qr {
  margin-top: 10px;
  padding: 10px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px dashed #dbe2ee;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  font-size: 10.5px;
  color: #94a3b8;

  &.is-dark {
    background: rgba(15, 23, 42, 0.55);
    border-color: rgba(148, 163, 184, 0.25);
  }

  img {
    width: 104px;
    height: 104px;
    object-fit: contain;
    border-radius: 8px;
    background: #ffffff;
    padding: 4px;
  }
}

.sim-academy {
  &__hero {
    position: relative;
    overflow: hidden;
    border-radius: 12px;
    padding: 18px 14px 14px;
    background: linear-gradient(145deg, #131c36 0%, #1d2b53 56%, #283b6e 100%);
    color: #ffffff;
    margin-bottom: 10px;
  }

  &__cover {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.45;
  }

  &__mask {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(16, 24, 52, 0.52) 0%, rgba(16, 24, 52, 0.82) 100%);
  }

  &__hero-body {
    position: relative;
    z-index: 2;
    text-align: center;
  }

  &__title {
    font-size: 17px;
    font-weight: 800;
    letter-spacing: 1px;
  }

  &__badge {
    margin-top: 5px;
    font-size: 11.5px;
    color: #f8d878;
  }

  &__overview {
    font-size: 12px;
    line-height: 1.7;
    color: #4e5969;
    white-space: pre-wrap;
  }

  &__adv-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  &__adv-item {
    background: #f7f8fa;
    border: 1px solid #eef0f4;
    border-radius: 8px;
    padding: 9px;

    .dot {
      display: block;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #d99b26;
      margin-bottom: 5px;
    }

    .t {
      font-size: 12px;
      font-weight: 700;
      color: #1d2129;
      margin-bottom: 3px;
    }

    .d {
      font-size: 10.5px;
      line-height: 1.45;
      color: #64748b;
    }
  }

  &__dirs {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;

    .chip {
      padding: 3px 10px;
      border-radius: 999px;
      background: #e6f4ff;
      color: #1677ff;
      font-size: 11px;
      font-weight: 500;
    }
  }
}
</style>

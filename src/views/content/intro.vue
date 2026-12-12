<template>
  <div class="app-container content-page" v-loading="loading">
    <!-- 卡片 1：企业简介与「联系我们」配置（对齐设计稿 第 9 页，紧凑一屏同览） -->
    <div class="panel-card mb-14">
      <div class="card-header">
        <span class="card-title">企业简介与「联系我们」配置</span>
        <span class="card-hint">保存后实时同步小程序企业简介与「我的」联系卡片</span>
      </div>

      <el-form ref="companyFormRef" :model="companyForm" label-position="top" class="stacked-form">
        <el-row :gutter="18">
          <el-col :xs="24" :md="12">
            <el-form-item label="企业名称" required>
              <el-input v-model="companyForm.title" placeholder="例如：建策科技" maxlength="100" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item label="官网地址">
              <el-input v-model="companyForm.content.website" placeholder="例如：www.jiancenj.com" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="18">
          <el-col :xs="24" :md="12">
            <el-form-item label="咨询热线">
              <el-input v-model="companyForm.content.hotline" placeholder="例如：025-86208368" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item label="客服微信号">
              <el-input v-model="companyForm.content.wechat" placeholder="例如：jiance_edu01" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="18">
          <el-col :xs="24" :md="12">
            <el-form-item label="接待时间">
              <el-input v-model="companyForm.content.workHours" placeholder="例如：周一至周日 09:00 - 18:30" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="12">
            <el-form-item label="实训中心地址">
              <el-input v-model="companyForm.content.address" placeholder="例如：南京市雨花台区软件大道180号建策实训中心" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-row :gutter="18">
          <el-col :xs="24" :md="8">
            <el-form-item label="证券代码">
              <el-input v-model="companyForm.content.stockCode" placeholder="例如：830868" />
            </el-form-item>
          </el-col>
          <el-col :xs="24" :md="16">
            <el-form-item label="客服微信二维码地址（选填）">
              <div class="qrcode-inline">
                <el-input
                  v-model="companyForm.content.qrcodeUrl"
                  placeholder="粘贴二维码图片 URL 或点击右侧上传"
                  clearable
                />
                <el-button plain size="small" @click="qrcodeDialogOpen = true">上传图片</el-button>
              </div>
            </el-form-item>
          </el-col>
        </el-row>

        <el-form-item label="企业简介文案">
          <el-input
            v-model="companyForm.content.summary"
            type="textarea"
            :rows="2"
            placeholder="请输入企业简介正文"
          />
        </el-form-item>

        <div class="form-actions">
          <el-button
            type="primary"
            class="brand-primary-btn"
            :loading="savingCompany"
            @click="saveCompany"
            v-hasPermi="['business:content:intro:edit']"
          >保存企业简介与联系配置</el-button>
          <span v-if="companyUpdateTime" class="update-hint">
            最近更新：{{ parseTime(companyUpdateTime) }}
          </span>
        </div>
      </el-form>
    </div>

    <!-- 卡片 2：南京工匠学院静态介绍页配置（对齐设计稿 第 9 页） -->
    <div class="panel-card">
      <div class="card-header">
        <span class="card-title">南京工匠学院静态介绍页配置</span>
        <el-button
          plain
          size="small"
          class="subtle-btn"
          @click="openAcademyDialog"
          v-hasPermi="['business:content:intro:edit']"
        >编辑学院完整图文</el-button>
      </div>

      <el-row :gutter="14" class="academy-metrics">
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
            <div class="metric-label">首批规划课程</div>
            <div class="metric-value">
              {{ academyForm.content.plannedCourseCount || 20 }} 门（单视频约 500MB）
            </div>
          </div>
        </el-col>
      </el-row>

      <div class="academy-overview">
        {{ academyForm.content.overview || '暂无学院图文概况，请点击右上角「编辑学院完整图文」完善。' }}
      </div>

      <div v-if="academyForm.content.directions?.length" class="academy-tags-row">
        <span class="tag-group-label">赋能方向：</span>
        <span
          v-for="item in academyForm.content.directions"
          :key="'dir-' + item"
          class="soft-pill"
        >{{ item }}</span>
      </div>
    </div>

    <!-- 客服微信二维码上传弹窗 -->
    <el-dialog title="上传客服微信二维码" v-model="qrcodeDialogOpen" width="440px" append-to-body>
      <image-upload v-model="companyForm.content.qrcodeUrl" :limit="1" :file-size="3" />
      <template #footer>
        <el-button type="primary" class="brand-primary-btn" @click="qrcodeDialogOpen = false">完 成</el-button>
      </template>
    </el-dialog>

    <!-- 编辑学院完整图文弹窗 -->
    <el-dialog title="编辑南京工匠学院完整图文" v-model="academyDialogOpen" width="660px" append-to-body>
      <el-form ref="academyFormRef" :model="academyDraft" label-width="110px">
        <el-form-item label="学院名称" required>
          <el-input v-model="academyDraft.title" placeholder="例如：南京工匠学院" maxlength="100" />
        </el-form-item>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="授牌资质">
              <el-input v-model="academyDraft.content.awardTitle" placeholder="例如：南京市总工会授牌资质" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="扶持级别">
              <el-input v-model="academyDraft.content.supportLevel" placeholder="例如：江苏省重点扶持名额" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="规划课程数">
              <el-input-number v-model="academyDraft.content.plannedCourseCount" :min="1" :max="1000" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="存储配额(GB)">
              <el-input-number v-model="academyDraft.content.storageQuotaGb" :min="1" :max="2000" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="核心优势">
          <el-input-tag v-model="academyDraft.content.advantages" placeholder="输入核心优势后按回车添加" />
        </el-form-item>
        <el-form-item label="赋能方向">
          <el-input-tag v-model="academyDraft.content.directions" placeholder="输入赋能方向后按回车添加" />
        </el-form-item>
        <el-form-item label="学院图文概况">
          <el-input
            v-model="academyDraft.content.overview"
            type="textarea"
            :rows="5"
            placeholder="请输入面向工会领导与企业职工展示的学院详细介绍"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="academyDialogOpen = false">取 消</el-button>
        <el-button type="primary" class="brand-primary-btn" :loading="savingAcademy" @click="saveAcademy">保存学院配置</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts" name="ContentIntro">
import { getIntroConfig, saveIntroConfig } from '@/api/content'
import type { CompanyProfileContent, CraftsmanAcademyContent } from '@/types/api/content'

const { proxy } = getCurrentInstance() as any

const loading = ref(false)
const savingCompany = ref(false)
const savingAcademy = ref(false)
const academyDialogOpen = ref(false)
const qrcodeDialogOpen = ref(false)
const companyUpdateTime = ref('')
const academyUpdateTime = ref('')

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
  plannedCourseCount: 20,
  storageQuotaGb: 20,
  advantages: [],
  directions: [],
  overview: ''
})

const companyForm = reactive<{ title: string; content: CompanyProfileContent }>({
  title: '建策科技',
  content: createDefaultCompany()
})

const academyForm = reactive<{ title: string; content: CraftsmanAcademyContent }>({
  title: '南京工匠学院',
  content: createDefaultAcademy()
})

const academyDraft = reactive<{ title: string; content: CraftsmanAcademyContent }>({
  title: '南京工匠学院',
  content: createDefaultAcademy()
})

async function loadAllIntros() {
  loading.value = true
  try {
    const [companyRes, academyRes] = await Promise.all([
      getIntroConfig<CompanyProfileContent>('company_profile'),
      getIntroConfig<CraftsmanAcademyContent>('craftsman_academy')
    ])
    if (companyRes.data) {
      companyForm.title = companyRes.data.title || '建策科技'
      companyForm.content = {
        ...createDefaultCompany(),
        ...(companyRes.data.content || {})
      }
      companyUpdateTime.value = companyRes.data.updateTime || ''
    }
    if (academyRes.data) {
      academyForm.title = academyRes.data.title || '南京工匠学院'
      academyForm.content = {
        ...createDefaultAcademy(),
        ...(academyRes.data.content || {})
      }
      academyUpdateTime.value = academyRes.data.updateTime || ''
    }
  } finally {
    loading.value = false
  }
}

async function saveCompany() {
  if (!companyForm.title.trim()) {
    proxy.$modal.msgWarning('企业名称不能为空')
    return
  }
  savingCompany.value = true
  try {
    await saveIntroConfig('company_profile', {
      title: companyForm.title,
      content: companyForm.content
    })
    proxy.$modal.msgSuccess('企业简介与联系配置已保存')
    await loadAllIntros()
  } finally {
    savingCompany.value = false
  }
}

function openAcademyDialog() {
  academyDraft.title = academyForm.title
  academyDraft.content = {
    ...createDefaultAcademy(),
    ...academyForm.content,
    advantages: [...(academyForm.content.advantages || [])],
    directions: [...(academyForm.content.directions || [])]
  }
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
      content: academyDraft.content
    })
    proxy.$modal.msgSuccess('工匠学院图文配置已保存')
    academyDialogOpen.value = false
    await loadAllIntros()
  } finally {
    savingAcademy.value = false
  }
}

onMounted(loadAllIntros)
</script>

<style scoped lang="scss">
.content-page {
  background: #f5f7fa;
  min-height: calc(100vh - 84px);
  padding: 18px 20px;
}

.mb-14 {
  margin-bottom: 14px;
}

.panel-card {
  background: #ffffff;
  border: 1px solid #eaedf2;
  border-radius: 10px;
  padding: 18px 22px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.02);
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: #1d2129;
}

.card-hint {
  font-size: 12px;
  color: #86909c;
}

.stacked-form {
  :deep(.el-form-item) {
    margin-bottom: 12px;
  }

  :deep(.el-form-item__label) {
    font-size: 12px;
    color: #86909c;
    padding-bottom: 4px;
    line-height: 1.3;
  }

  :deep(.el-input__wrapper),
  :deep(.el-textarea__inner) {
    background-color: #fafbfc;
    box-shadow: 0 0 0 1px #e5e8ef inset;
    border-radius: 6px;
    color: #1d2129;

    &:hover {
      box-shadow: 0 0 0 1px #cbd5e1 inset;
    }

    &.is-focus,
    &:focus {
      background-color: #ffffff;
      box-shadow: 0 0 0 1px #1677ff inset;
    }
  }
}

.qrcode-inline {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-actions {
  display: flex;
  align-items: center;
  gap: 14px;
  margin-top: 4px;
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

.subtle-btn {
  border-color: #e5e8ef;
  color: #4e5969;
  border-radius: 6px;

  &:hover {
    color: #1677ff;
    border-color: #bfdbfe;
    background: #eff6ff;
  }
}

.update-hint {
  font-size: 12px;
  color: #a9b2be;
}

.academy-metrics {
  margin-bottom: 14px;
}

.metric-box {
  background: #f7f8fa;
  border: 1px solid #eef0f4;
  border-radius: 8px;
  padding: 12px 15px;
}

.metric-label {
  font-size: 12px;
  color: #86909c;
  margin-bottom: 4px;
}

.metric-value {
  font-size: 14px;
  font-weight: 600;
  color: #1d2129;

  &--navy {
    color: #1e3a8a;
  }

  &--gold {
    color: #925b14;
  }
}

.academy-overview {
  font-size: 13px;
  line-height: 1.75;
  color: #4e5969;
  white-space: pre-line;
}

.academy-tags-row {
  margin-top: 12px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.tag-group-label {
  font-size: 12px;
  color: #86909c;
}

.soft-pill {
  padding: 2px 10px;
  border-radius: 999px;
  background: #f0f6ff;
  color: #1677ff;
  font-size: 12px;
}
</style>

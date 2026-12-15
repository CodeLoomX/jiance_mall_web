<template>
  <div class="ops-page">
    <Workspace
      title="小程序用户"
      :columns="['用户', '姓名 / 手机', '公司或单位 / 标签', '累计消费', '报名 / 咨询', '状态 / 最近登录', '备注']"
      :widths="['', '13%', '17%', '11%', '10%', '14%', '10%']"
      action-width="155px"
      v-model:page="page"
      v-model:size="size"
      :total="total"
      :loading="loading"
      :busy="busy"
      :failed="failed"
      @search="search"
      @load="load"
      @reset="clear"
    >
      <template #actions>
        <el-button v-if="can(prefix + 'export')" icon="Download" @click="exportCustomers">导出</el-button>
        <el-button icon="Refresh" @click="load">刷新</el-button>
      </template>
      <template #filters>
        <el-input v-model.trim="query.keyword" placeholder="ID、姓名、昵称、电话、单位" clearable @clear="search" />
        <el-select v-model="query.tag" filterable clearable placeholder="客户标签" @change="search">
          <el-option v-for="tag in knownTags" :key="tag" :label="tag" :value="tag" />
        </el-select>
        <el-select v-model="query.status" clearable placeholder="账号状态" @change="search">
          <el-option label="正常" value="1" /><el-option label="已拉黑" value="0" />
        </el-select>
        <el-date-picker
          v-model="dates"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="注册起始日期"
          end-placeholder="注册截止日期"
          :editable="false"
          @change="search"
        />
      </template>
      <tr v-for="row in rows" :key="row.id">
        <td>
          <div class="ops-record">
            <el-avatar :src="media(row.avatarUrl)" :size="38">{{ (row.nickname || '微').slice(0, 1) }}</el-avatar>
            <div>
              <div class="ops-name">{{ row.nickname || '微信用户' }}</div>
              <small>ID {{ row.id }}</small>
            </div>
          </div>
        </td>
        <td data-label="联系方式">
          {{ row.realName || '—' }}<small>{{ row.phone }}</small>
        </td>
        <td data-label="单位与标签">
          <div class="remark">{{ row.company || '—' }}</div>
          <div v-if="row.tags.length" class="tags">
            <el-tag
              v-for="t in displayTags(row.tags)"
              :key="t"
              size="small"
              :type="t === query.tag ? 'primary' : 'info'"
              >{{ t }}</el-tag
            >
            <span v-if="row.tags.length > 2">+{{ row.tags.length - 2 }}</span>
          </div>
        </td>
        <td data-label="累计消费">{{ money(row.totalSpentFen) }}</td>
        <td data-label="报名 / 咨询">{{ row.registrationCount }} / {{ row.inquiryCount }}</td>
        <td data-label="状态 / 最近登录">
          <span class="ops-status" :class="{ live: row.online }">{{
            row.status === '0' ? '已拉黑' : row.online ? '在线' : '离线'
          }}</span>
          <small>{{ row.lastLoginTime?.slice(0, 16) }}</small>
        </td>
        <td data-label="备注">
          <div class="remark">{{ row.remark || '—' }}</div>
        </td>
        <td>
          <div class="ops-actions">
            <el-button link type="primary" v-if="can(prefix + 'query')" @click="show(row)">详情</el-button>
            <el-button link v-if="can(prefix + 'edit')" @click="edit(row)">编辑</el-button>
            <el-button link v-else-if="can(prefix + 'remark')" @click="change(row, 'remark')">备注</el-button>
            <el-dropdown v-if="can(prefix + 'block') || can(prefix + 'remove')" trigger="click">
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown
                ><el-dropdown-menu>
                  <el-dropdown-item
                    v-if="can(prefix + 'block')"
                    @click="change(row, row.status === '0' ? 'unblock' : 'block')"
                    >{{ row.status === '0' ? '解除拉黑' : '拉黑' }}</el-dropdown-item
                  >
                  <el-dropdown-item v-if="can(prefix + 'remove')" @click="change(row, 'remove')">删除</el-dropdown-item>
                </el-dropdown-menu></template
              >
            </el-dropdown>
          </div>
        </td>
      </tr>
    </Workspace>
    <EditorPanel v-model="editing" :value="form" :busy="busy" :title="'编辑客户 · ' + label" @save="save">
      <el-form-item label="公司或单位"><el-input v-model.trim="form.company" clearable maxlength="120" /></el-form-item>
      <el-form-item label="客户标签">
        <el-select
          v-model="form.tags"
          multiple
          filterable
          allow-create
          default-first-option
          placeholder="选择或输入标签，回车添加"
          :multiple-limit="8"
        >
          <el-option v-for="tag in choices" :key="tag" :label="tag" :value="tag" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="can(prefix + 'remark')" label="内部备注">
        <el-input v-model.trim="form.remark" type="textarea" :rows="3" maxlength="500" />
      </el-form-item>
    </EditorPanel>
    <el-drawer
      class="ops ops-panel"
      title="用户详情"
      size="min(100vw,610px)"
      v-model="open"
      append-to-body
      destroy-on-close
    >
      <template v-if="current">
        <div class="ops-record">
          <el-avatar :src="media(current.avatarUrl)" :size="48">{{ (current.nickname || '微').slice(0, 1) }}</el-avatar>
          <div>
            <h2>{{ current.nickname || '微信用户' }}</h2>
            ID {{ current.id }} · {{ current.status === '0' ? '已拉黑' : current.online ? '在线' : '离线' }}
          </div>
        </div>
        <div class="stats">
          <div>
            累计消费<strong>{{ money(current.totalSpentFen) }}</strong>
          </div>
          <div>
            报名次数<strong>{{ current.registrationCount }}</strong>
          </div>
          <div>
            咨询次数<strong>{{ current.inquiryCount }}</strong>
          </div>
          <div>
            到访预约<strong>{{ current.visitCount }}</strong>
          </div>
        </div>
        <div class="ops-muted" v-if="current.mockSpentFen">
          模拟消费 {{ money(current.mockSpentFen) }} · 模拟报名 {{ current.mockRegistrationCount }} 次
        </div>
        <dl>
          <dt>公司或单位</dt>
          <dd>{{ current.company || '—' }}</dd>
          <dt>客户标签</dt>
          <dd class="tags">
            <el-tag v-for="t in current.tags" :key="t" type="info">{{ t }}</el-tag>
            <span v-if="!current.tags.length">—</span>
          </dd>
          <dt>姓名</dt>
          <dd>{{ current.realName || '—' }}</dd>
          <dt>联系电话</dt>
          <dd>
            {{ current.phone || '—' }}
            <el-button v-if="can(prefix + 'phone') && current.phone?.includes('*')" link type="primary" @click="phone"
              >查看</el-button
            >
          </dd>
          <template v-if="current.remark">
            <dt>备注</dt>
            <dd>{{ current.remark }}</dd>
          </template>
        </dl>
        <details class="account-info">
          <summary>账号与登录信息</summary>
          <dl>
            <dt v-if="current.phone">号码来源</dt>
            <dd v-if="current.phone">{{ current.phoneSource === 'wechat' ? '微信授权' : '本人填写' }}</dd>
            <dt>性别</dt>
            <dd>{{ current.gender || '未设置' }}</dd>
            <dt>小程序</dt>
            <dd>{{ current.appid === 'local-demo' ? '本机演示' : current.appid }}</dd>
            <dt>注册时间</dt>
            <dd>{{ current.createTime }}</dd>
            <dt>更新时间</dt>
            <dd>{{ current.updateTime }}</dd>
            <dt>最近登录</dt>
            <dd>{{ current.lastLoginTime }}</dd>
          </dl>
        </details>
        <el-tabs v-model="tab">
          <el-tab-pane name="orders" :label="'交易订单（' + current.orderCount + '）'" />
          <el-tab-pane name="inquiries" :label="'联系申请（' + (current.inquiryCount + current.visitCount) + '）'" />
          <el-tab-pane name="events" label="操作日志" v-if="can(prefix + 'log')" />
        </el-tabs>
        <HistoryRecords v-if="open" :member-id="current.id" :kind="tab" :revision="revision" />
      </template>
    </el-drawer>
  </div>
</template>
<script setup lang="ts" name="Customer">
import { ref, computed, onDeactivated } from '@vue/runtime-core'
import { ElMessageBox } from 'element-plus'
import Workspace from '@/components/Operations/Workspace.vue'
import EditorPanel from '@/components/Operations/EditorPanel.vue'
import HistoryRecords from './HistoryRecords.vue'
import { download } from '@/utils/request'
import { can, invalid, useWorkspace } from '@/components/Operations/workspace'
import { media } from '@/components/Operations/media'
import { list, detail, send, money, type Member, type Filters } from '@/api/business'
const prefix = 'business:customer:'
const dates = ref<string[]>([])
const tab = ref('orders'),
  current = ref<Member>(),
  revision = ref(0)
const knownTags = ref<string[]>([])
const editing = ref(false),
  label = ref('')
const form = ref({ id: 0, profileVersion: 0, company: '', tags: [] as string[], remark: '' })
const choices = computed(() => [...new Set([...knownTags.value, '企业客户', '工会职工', '学员', '重点跟进'])])
const filters = (q: Filters) => ({ ...q, from: dates.value?.[0], to: dates.value?.[1] })
const { query, open, beginEdit, rows, page, size, total, loading, busy, failed, load, search, reset, run } =
  useWorkspace(
    async (q: Filters) => {
      const res = await list<Member>('customer', filters(q))
      knownTags.value = res.tags || []
      return res
    },
    (): Filters => ({})
  )
const exportCustomers = () =>
  download('/admin/customer/export', filters(query.value), '客户档案.xlsx', { timeout: 120000 })
function displayTags(tags: string[]) {
  const chosen = query.value.tag
  if (chosen && tags.includes(chosen)) return [chosen, ...tags.filter((t) => t !== chosen)].slice(0, 2)
  return tags.slice(0, 2)
}
function edit(user: Member) {
  label.value = user.realName || user.nickname || '用户 ' + user.id
  form.value = {
    id: user.id,
    company: user.company || '',
    profileVersion: user.profileVersion,
    tags: [...user.tags],
    remark: user.remark || ''
  }
  editing.value = true
}
function save() {
  const tags = [...new Set(form.value.tags.map((t) => t.trim()))]
  if (tags.some((t) => !t || t.length > 20)) return invalid('标签需为 1 至 20 个字符')
  const data = form.value
  return run(async () => {
    await send(
      'customer/' + data.id,
      {
        company: data.company,
        tags,
        profileVersion: data.profileVersion,
        remark: can(prefix + 'remark') ? data.remark : undefined
      },
      'put'
    )
    editing.value = false
  })
}
onDeactivated(() => {
  editing.value = false
})
function clear() {
  dates.value = []
  reset()
}
async function show(row: Member) {
  const check = beginEdit()
  const path = 'customer/' + row.id
  const user = await detail<Member>(path)
  if (!check()) return
  current.value = user
  tab.value = 'orders'
  open.value = true
}
async function phone() {
  const user = current.value!
  const result = await send<{ phone: string }>('customer/' + user.id + '/phone')
  if (result.data) user.phone = result.data.phone
  revision.value++
}
async function change(row: Member, action: 'remark' | 'block' | 'unblock' | 'remove') {
  const label = { remark: '备注', block: '拉黑', unblock: '解除拉黑', remove: '删除' }[action]
  const remark = action === 'remark'
  const res = await ElMessageBox.prompt(
    remark ? '内部备注' : label + '原因',
    label + ' · ' + (row.realName || row.nickname || '用户 ' + row.id),
    {
      inputValue: remark ? row.remark || '' : '',
      inputType: 'textarea',
      confirmButtonText: remark ? '保存' : label,
      cancelButtonText: '取消',
      inputValidator: (v: string) => (remark || v?.trim() ? (v?.length > 500 ? '最多 500 字' : true) : '请填写原因')
    }
  ).catch(() => null)
  if (!res) return
  return run(() => send('customer/' + row.id + '/' + action, { text: res.value || '' }))
}
</script>
<style scoped>
dl {
  display: grid;
  grid-template-columns: 82px 1fr;
  gap: 12px;
  margin: 20px 0;
  align-items: baseline;
}
.account-info {
  margin-bottom: 12px;
}
.account-info summary {
  cursor: pointer;
  color: var(--el-color-primary);
  padding-block: 4px;
}
.account-info dl {
  margin: 8px 0 16px;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
dt {
  color: var(--muted);
}
.tags {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
td .tags {
  margin-top: 4px;
}
.tags .el-tag {
  max-width: 100%;
  height: auto;
  white-space: normal;
  overflow-wrap: anywhere;
  padding-block: 4px;
}
.stats {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr 1fr;
  gap: 12px;
  margin: 20px 0 10px;
  padding: 16px;
  border: 1px solid var(--rule);
  border-radius: 9px;
  font-size: 13px;
  color: var(--muted);
}
.stats strong {
  display: block;
  font-size: 18px;
  color: var(--ink);
  overflow-wrap: anywhere;
}
@media (max-width: 540px) {
  .stats {
    grid-template-columns: 1fr 1fr;
  }
}
.remark {
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>

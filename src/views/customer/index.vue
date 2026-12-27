<template>
  <div class="ops-page">
    <Workspace
      title="客户档案"
      :columns="['客户', '联系电话', '单位 / 标签', '累计实收', '近 30 天访问', '状态 / 累计登录']"
      :widths="['', '12%', '14%', '14%', '14%', '15%']"
      action-width="158px"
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
        <el-button v-if="can(prefix + 'add')" type="primary" icon="Plus" @click="editor?.start()">新增客户</el-button>
        <el-button v-if="maySeeTraffic" icon="DataAnalysis" type="primary" plain @click="trafficOpen = true"
          >访问统计</el-button
        >
        <el-button v-if="can(prefix + 'export')" icon="Download" @click="exportCustomers">导出</el-button>
        <el-button icon="Refresh" @click="load">刷新</el-button>
      </template>
      <template #filters>
        <el-input v-model.trim="query.keyword" placeholder="ID、姓名、昵称、电话、单位" clearable @clear="search" />
        <el-input
          v-if="can(prefix + 'openid')"
          v-model.trim="query.openid"
          maxlength="128"
          clearable
          placeholder="微信 OpenID 精确查询"
          @clear="search"
        />
        <el-select class="ledger-select" v-model="query.source" clearable placeholder="客户来源" @change="search">
          <el-option label="微信用户" value="wechat" /><el-option label="线下建档" value="offline" />
        </el-select>
        <el-select
          class="ledger-select"
          v-model="query.tag"
          filterable
          clearable
          placeholder="客户标签"
          @change="search"
        >
          <el-option v-for="tag in knownTags" :key="tag" :label="tag" :value="tag" />
        </el-select>
        <el-select class="ledger-select" v-model="query.status" clearable placeholder="账号状态" @change="search">
          <el-option label="正常" value="1" /><el-option label="已拉黑" value="0" />
        </el-select>
        <el-date-picker
          v-model="dates"
          type="daterange"
          value-format="YYYY-MM-DD"
          range-separator="至"
          start-placeholder="建档开始"
          end-placeholder="建档结束"
          :editable="false"
          @change="search"
        />
      </template>
      <tr v-for="row in rows" :key="row.id">
        <td>
          <div class="ops-record">
            <el-avatar :src="media(row.avatarUrl)" :size="38">{{ title(row).slice(0, 1) }}</el-avatar>
            <div>
              <div class="ops-name">{{ row.realName || row.nickname || '微信用户' }}</div>
              <small>ID {{ row.id }}</small>
              <el-tooltip v-if="row.openid" :content="row.openid" placement="top">
                <button class="openid" type="button" aria-label="复制微信 OpenID" @click="copyId(row.openid)">
                  OpenID ·
                  {{ row.openid.length > 12 ? row.openid.slice(0, 4) + '…' + row.openid.slice(-6) : row.openid }}
                </button>
              </el-tooltip>
            </div>
          </div>
        </td>
        <td data-label="联系方式">
          {{ row.phone || '—' }}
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
        <td data-label="累计实收">
          {{ money(row.totalSpentFen) }}
          <small>报名 {{ row.registrationCount }} · 咨询 {{ row.inquiryCount }}</small>
        </td>
        <td data-label="近 30 天访问">
          <template v-if="!offline(row) && row.accessCount != null">
            {{ row.accessCount }} 次
            <small v-if="row.lastAccessTime" title="最近访问">{{ row.lastAccessTime.slice(0, 16) }}</small>
            <small v-if="row.lastAccessIp" title="最近访问 IP">{{ row.lastAccessIp }}</small>
          </template>
          <template v-else>—</template>
        </td>
        <td data-label="状态 / 累计登录">
          <template v-if="offline(row)">
            线下建档<small>{{ row.createTime?.slice(0, 16) }}</small>
          </template>
          <template v-else>
            <span class="ops-status" :class="{ live: row.online }">{{
              row.status === '0' ? '已拉黑' : row.online ? '微信在线' : '微信离线'
            }}</span>
            <span v-if="row.loginCount != null"> · {{ row.loginCount }} 次</span>
            <small v-if="row.lastLoginTime" title="最近登录">{{ row.lastLoginTime.slice(0, 16) }}</small>
            <small v-if="row.lastLoginIp" title="最近登录 IP">{{ row.lastLoginIp }}</small>
          </template>
        </td>
        <td>
          <div class="ops-actions">
            <el-button link type="primary" v-if="can(prefix + 'query')" @click="show(row)">详情</el-button>
            <el-button link v-if="can(prefix + 'edit')" @click="editor?.start(row)">编辑</el-button>
            <el-button link v-else-if="can(prefix + 'remark')" @click="change(row, 'remark')">备注</el-button>
            <el-dropdown
              v-if="
                (mayOrder && row.status === '1') ||
                (!offline(row) && can(prefix + 'block')) ||
                can(prefix + 'remove') ||
                (offline(row) && mayMerge)
              "
              trigger="click"
            >
              <el-button link aria-label="更多操作" icon="MoreFilled" />
              <template #dropdown
                ><el-dropdown-menu>
                  <el-dropdown-item
                    v-if="mayOrder && row.status === '1'"
                    @click="manual?.start(undefined, { customer: row })"
                    >补录</el-dropdown-item
                  >
                  <el-dropdown-item v-if="offline(row) && mayMerge" @click="link?.start(row)"
                    >合并至微信用户</el-dropdown-item
                  >
                  <el-dropdown-item
                    v-if="!offline(row) && can(prefix + 'block')"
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
    <TrafficDrawer v-if="maySeeTraffic" v-model="trafficOpen" />
    <CustomerEditor ref="editor" :tags="knownTags" @saved="saved" />
    <CustomerLink ref="link" @saved="merged" />
    <ManualOrder ref="manual" @saved="orderSaved" />
    <el-drawer
      class="ops ops-panel"
      title="客户档案"
      size="min(100vw,610px)"
      v-model="open"
      append-to-body
      destroy-on-close
    >
      <template v-if="current">
        <div class="ops-record">
          <el-avatar :src="media(current.avatarUrl)" :size="48">{{ title(current).slice(0, 1) }}</el-avatar>
          <div>
            <h2>{{ title(current) }}</h2>
            ID {{ current.id }} ·
            {{ offline(current) ? '线下建档' : current.status === '0' ? '已拉黑' : current.online ? '在线' : '离线' }}
          </div>
        </div>
        <div class="ops-actions customer-actions" v-if="current.status === '1'">
          <el-button
            v-if="can('business:order:manual', 'business:scope:course')"
            type="primary"
            @click="manual?.start(undefined, { customer: current, type: 'course' })"
            >登记课程报名</el-button
          >
          <el-button
            v-if="can('business:order:manual', 'business:scope:product')"
            @click="manual?.start(undefined, { customer: current, type: 'product' })"
            >登记商品成交</el-button
          >
          <el-button
            v-if="
              current.realName && current.phone && can(prefix + 'link', 'business:order:list', 'business:order:query')
            "
            @click="link?.choose(current)"
            >关联已有单据</el-button
          >
          <el-button v-if="offline(current) && mayMerge" @click="link?.start(current)">合并至微信用户</el-button>
        </div>
        <div class="stats">
          <div>
            累计实收<strong>{{ money(current.totalSpentFen) }}</strong>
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
          <template v-if="current.openid">
            <dt>微信 OpenID</dt>
            <dd class="identity">
              {{ current.openid }} <el-button link type="primary" @click="copyId(current.openid)">复制</el-button>
            </dd>
          </template>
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
        <details v-if="!offline(current)" class="account-info" @toggle="conceal">
          <summary>账号与访问记录</summary>
          <dl>
            <dt>累计登录</dt>
            <dd>{{ current.loginCount == null ? '—' : current.loginCount + ' 次' }}</dd>
            <dt>最近登录</dt>
            <dd>{{ current.lastLoginTime || '—' }}</dd>
            <dt>登录 IP</dt>
            <dd>
              <AccessIp :masked="current.lastLoginIp" :record-id="current.lastLoginIpId" :disclosure="disclosure" @toggle="toggleIp" />
            </dd>
            <dt>近 30 天访问</dt>
            <dd>{{ current.accessCount == null ? '—' : current.accessCount + ' 次' }}</dd>
            <dt>最近访问</dt>
            <dd>{{ current.lastAccessTime || '—' }}</dd>
            <dt>访问 IP</dt>
            <dd>
              <AccessIp :masked="current.lastAccessIp" :record-id="current.lastAccessIpId" :disclosure="disclosure" @toggle="toggleIp" />
            </dd>
            <dt>最近活跃</dt>
            <dd>{{ current.lastActiveTime || '—' }}</dd>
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
import { computed, ref, watch } from '@vue/runtime-core'
import { useRoute } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { useClipboard } from '@vueuse/core'
import Workspace from '@/components/Operations/Workspace.vue'
import CustomerEditor from './CustomerEditor.vue'
import CustomerLink from './CustomerLink.vue'
import ManualOrder from '../order/ManualOrder.vue'
import HistoryRecords from './HistoryRecords.vue'
import TrafficDrawer from './TrafficDrawer.vue'
import AccessIp from './AccessIp.vue'
import { useIpDisclosure } from './traffic'
import { download } from '@/utils/request'
import { can, useWorkspace } from '@/components/Operations/workspace'
import { media } from '@/components/Operations/media'
import { list, detail, send, money, trafficIp, type Member, type Filters } from '@/api/business'
const prefix = 'business:customer:'
const maySeeTraffic = computed(() => can(prefix + 'list', prefix + 'log'))
const trafficOpen = ref(false)
const { disclosure, toggleIp, conceal } = useIpDisclosure(trafficIp)
const { copy } = useClipboard({ legacy: true })
async function copyId(value: string) {
  try {
    await copy(value)
    ElMessage.success('已复制微信 OpenID')
  } catch {
    ElMessage.warning('请选中 OpenID 手动复制')
  }
}
const dates = ref<string[]>([])
const tab = ref('orders'),
  current = ref<Member>(),
  revision = ref(0)
const knownTags = ref<string[]>([])
const editor = ref<InstanceType<typeof CustomerEditor>>()
const link = ref<InstanceType<typeof CustomerLink>>()
const manual = ref<InstanceType<typeof ManualOrder>>()
const mayOrder = can('business:order:manual') && (can('business:scope:course') || can('business:scope:product'))
const mayMerge = can(
  prefix + 'merge',
  prefix + 'query',
  'business:scope:course',
  'business:scope:product',
  'business:scope:visit'
)
const offline = (row: Member) => row.customerSource === 'offline'
const title = (row: Member) => row.nickname || row.realName || '微信用户'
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
watch([open, current, trafficOpen], conceal, { flush: 'sync' })
function displayTags(tags: string[]) {
  const chosen = query.value.tag
  if (chosen && tags.includes(chosen)) return [chosen, ...tags.filter((t) => t !== chosen)].slice(0, 2)
  return tags.slice(0, 2)
}
async function saved(customer?: Member) {
  if (customer?.id) {
    dates.value = []
    await reset()
    if (can(prefix + 'query')) await show(customer)
  } else await load()
}
async function merged(id: number, section: 'orders' | 'inquiries') {
  if (current.value?.id === id && open.value) return refreshHistory(section)
  open.value = false
  await load()
  if (can(prefix + 'query')) await show({ id })
}
function orderSaved() {
  return refreshHistory('orders')
}
async function refreshHistory(section: 'orders' | 'inquiries') {
  const active = current.value
  await load()
  if (open.value && active && current.value === active) {
    await show(active, section)
    revision.value++
  }
}
function clear() {
  dates.value = []
  reset()
}
async function show(row: Pick<Member, 'id'>, section: 'orders' | 'inquiries' = 'orders') {
  const check = beginEdit()
  const path = 'customer/' + row.id
  const user = await detail<Member>(path)
  if (!check()) return
  current.value = user
  tab.value = section
  open.value = true
}
const route = useRoute()
watch(
  () => route.fullPath,
  () => {
    trafficOpen.value = false
    if (route.path !== '/trade/customer') return
    beginEdit()
    open.value = false
    const id = Number(route.query.id)
    if (can(prefix + 'query') && Number.isSafeInteger(id) && id > 0) show({ id })
  },
  { immediate: true }
)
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
.ops-record .el-avatar {
  flex: none;
  background: #e8f0fd;
  color: #275699;
}
.ops-record > div {
  min-width: 0;
}
.identity {
  user-select: all;
}
.ops-record .openid {
  padding: 0;
  background: none;
  border: 0;
  cursor: copy;
  font-size: 12px;
  color: var(--muted);
  text-align: left;
  overflow-wrap: anywhere;
}
.ops-record .openid:hover {
  color: var(--el-color-primary);
}
.ops-record .ops-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
@media (min-width: 701px) {
  .ops-filters > .ledger-select {
    width: clamp(110px, 11%, 148px);
  }
}
@container (min-width:981px) {
  .ops-table td:last-child .ops-actions {
    gap: 11px;
  }
  .ops-record {
    gap: 10px;
  }
}

.customer-actions {
  margin-top: 16px;
  flex-wrap: wrap;
}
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

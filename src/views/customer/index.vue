<template>
  <div class="ops-page">
    <Workspace
      title="小程序用户"
      :columns="['用户', '姓名 / 手机', '账号状态', '最近登录', '注册时间', '备注']"
      :widths="['', '16%', '11%', '15%', '15%', '13%']"
      action-width="160px"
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
      <template #actions><el-button icon="Refresh" @click="load">刷新</el-button></template>
      <template #filters>
        <el-input v-model.trim="query.keyword" placeholder="用户 ID、昵称、姓名或电话" clearable @clear="search" />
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
        <td data-label="状态">
          <span class="ops-status" :class="{ live: row.online }">{{
            row.status === '0' ? '已拉黑' : row.online ? '在线' : '离线'
          }}</span>
        </td>
        <td data-label="最近登录">{{ row.lastLoginTime?.slice(0, 16) }}</td>
        <td data-label="注册时间">{{ row.createTime?.slice(0, 16) }}</td>
        <td data-label="备注">
          <div class="remark">{{ row.remark || '—' }}</div>
        </td>
        <td>
          <div class="ops-actions">
            <el-button link type="primary" v-if="can(prefix + 'query')" @click="show(row)">详情</el-button>
            <el-button link v-if="can(prefix + 'remark')" @click="change(row, 'remark')">备注</el-button>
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
        <dl>
          <dt>姓名</dt>
          <dd>{{ current.realName || '—' }}</dd>
          <dt>联系电话</dt>
          <dd>
            {{ current.phone || '—' }}
            <el-button v-if="can(prefix + 'phone') && current.phone?.includes('*')" link type="primary" @click="phone"
              >查看</el-button
            >
          </dd>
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
          <dt>备注</dt>
          <dd>{{ current.remark || '—' }}</dd>
        </dl>
        <el-tabs v-model="tab">
          <el-tab-pane name="orders" label="交易订单">
            <div v-for="item in current.orders" :key="item.orderNo" class="line">
              <div>
                {{ item.itemName }} · {{ states[item.payStatus] }}<small>{{ item.orderNo }}</small>
              </div>
              {{ item.createTime.slice(0, 10) }}
            </div>
            <el-empty v-if="!current.orders.length" :image-size="60" description="暂无订单" />
          </el-tab-pane>
          <el-tab-pane name="inquiries" label="联系申请">
            <div v-for="item in current.inquiries" :key="item.id" class="line">
              <div>{{ item.itemName }} · {{ states[item.status] }}</div>
              {{ item.createTime.slice(0, 10) }}
            </div>
            <el-empty v-if="!current.inquiries.length" :image-size="60" description="暂无申请" />
          </el-tab-pane>
          <el-tab-pane name="log" label="操作日志" v-if="can(prefix + 'log')">
            <div v-for="(event, i) in history" :key="i" class="line">
              <div>
                {{ event.action }} · {{ event.actor }}<small>{{ event.detail }}</small>
              </div>
              {{ event.createTime }}
            </div>
          </el-tab-pane>
        </el-tabs>
      </template>
    </el-drawer>
  </div>
</template>
<script setup lang="ts" name="Customer">
import { ref } from '@vue/runtime-core'
import { ElMessageBox } from 'element-plus'
import Workspace from '@/components/Operations/Workspace.vue'
import { can, useWorkspace } from '@/components/Operations/workspace'
import { media } from '@/components/Operations/media'
import { list, detail, send, states, type Member, type EventRow, type Filters } from '@/api/business'
const prefix = 'business:customer:'
const dates = ref<string[]>([])
const tab = ref('orders'),
  current = ref<Member>(),
  history = ref<EventRow[]>([])
const { query, open, beginEdit, rows, page, size, total, loading, busy, failed, load, search, reset, run } =
  useWorkspace(
    (q: Filters) => list<Member>('customer', { ...q, from: dates.value?.[0], to: dates.value?.[1] }),
    (): Filters => ({})
  )
function clear() {
  dates.value = []
  reset()
}
async function show(row: Member) {
  const check = beginEdit()
  const path = 'customer/' + row.id
  const [user, events] = await Promise.all([
    detail<Member>(path),
    can(prefix + 'log') ? detail<EventRow[]>(path + '/events') : []
  ])
  if (!check()) return
  current.value = user
  history.value = events
  tab.value = 'orders'
  open.value = true
}
async function phone() {
  const user = current.value!
  const result = await send<{ phone: string }>('customer/' + user.id + '/phone')
  if (result.data) user.phone = result.data.phone
  if (can(prefix + 'log')) history.value = await detail<EventRow[]>('customer/' + user.id + '/events')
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
dd {
  margin: 0;
  overflow-wrap: anywhere;
}
dt,
.line small {
  color: var(--muted);
}
.line {
  display: flex;
  justify-content: space-between;
  padding: 12px 0;
  gap: 12px;
  border-bottom: 1px solid var(--rule);
}
.line small {
  display: block;
  overflow-wrap: anywhere;
  margin-top: 3px;
  font-size: 13px;
}
.remark {
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
</style>

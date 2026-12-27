<template>
  <div class="unlinked">
    <el-input
      clearable
      v-model.trim="keyword"
      placeholder="订单号、课程、班期或商品"
      @clear="load(1)"
      @keydown.enter.prevent="load(1)"
    >
      <template #append><el-button icon="Search" aria-label="查询单据" @click="load(1)" /></template>
    </el-input>
    <div v-loading="loading" class="results">
      <button
        v-for="row in rows"
        :key="key(row)"
        type="button"
        :class="{ chosen: key(selected) === key(row) }"
        @click="selected = row"
      >
        <div>
          <strong>{{ row.itemName }}</strong>
          <span>{{ row.orderNo ? orderAmount(row) : '申请' }} · {{ recordStatus(row) }}</span>
        </div>
        <div>{{ row.scheduleName || (row.orderNo ? states[row.bizType!] + '订单' : states[row.kind!]) }} · {{ row.createTime }}</div>
        <div v-if="row.orderNo">{{ row.orderNo }}</div>
      </button>
      <el-empty
        v-if="!loading && !rows.length"
        :image-size="54"
        :description="failed ? '加载失败，请重新查询' : '没有同名同号的未关联记录'"
      />
      <el-pagination
        v-if="total > 5"
        small
        :total="total"
        :page-size="5"
        :current-page="page"
        layout="prev,pager,next"
        @current-change="load"
      />
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref, onMounted } from '@vue/runtime-core'
import { orderAmount, recordStatus, states, type RecordRow } from '@/api/business'
import type { TableDataInfo } from '@/types/api/common'
import request from '@/utils/request'
const props = defineProps<{ memberId: number }>()
const selected = defineModel<RecordRow | undefined>()
const page = ref(1),
  total = ref(0),
  keyword = ref(''),
  loading = ref(false),
  failed = ref(false)
const rows = ref<RecordRow[]>([])
const key = (row?: RecordRow) => row?.orderNo || row?.id
let seq = 0
async function load(n: number) {
  const id = ++seq
  selected.value = undefined
  rows.value = []
  total.value = 0
  loading.value = true
  failed.value = false
  try {
    const data: TableDataInfo<RecordRow> = await request({
      url: '/admin/customer/' + props.memberId + '/unlinked',
      params: { keyword: keyword.value, pageNum: n, pageSize: 5 }
    })
    if (id !== seq) return
    rows.value = data.rows
    page.value = n
    total.value = Number(data.total)
  } catch {
    if (id === seq) failed.value = true
  } finally {
    if (id === seq) loading.value = false
  }
}
onMounted(() => load(1))
</script>
<style scoped>
.unlinked {
  margin-bottom: 18px;
}
.results {
  min-height: 100px;
  margin-top: 12px;
  display: grid;
  gap: 8px;
}
.results button {
  background: var(--el-bg-color);
  color: var(--muted);
  display: grid;
  gap: 5px;
  cursor: pointer;
  text-align: left;
  font: inherit;
  font-size: 13px;
  border: 1px solid var(--rule);
  padding: 12px 16px;
  border-radius: 8px;
  overflow-wrap: anywhere;
}
.results button.chosen,
.results button:hover {
  background: var(--el-color-primary-light-9);
  border-color: var(--el-color-primary);
}
.results button div:first-child {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  color: var(--ink);
  font-size: 14px;
  flex-wrap: wrap;
}
.results button strong {
  font-weight: 600;
}
</style>

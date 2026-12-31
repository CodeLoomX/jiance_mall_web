<template>
  <main class="ops">
    <header class="ops-header">
      <SectionLinks :title="title" />
      <div class="ops-actions">
        <el-button
          v-if="sortable"
          :disabled="busy || loading"
          @click="emit('sort')"
          :icon="sorting ? 'Check' : 'Sort'"
          >{{ sorting ? '完成排序' : '调整顺序' }}</el-button
        >
        <slot v-if="!sorting" name="actions" />
      </div>
    </header>
    <slot name="before-table" />
    <slot v-if="$slots.calendar" name="calendar" />
    <section v-else class="ops-sheet" v-loading="loading || busy">
      <div v-if="sorting" class="ops-filters">全部{{ sortLabel }} · 移动后自动保存</div>
      <form v-else-if="$slots.filters" class="ops-filters" @submit.prevent="emit('search')">
        <slot name="filters" />
        <div class="ops-actions">
          <el-button native-type="submit" icon="Search">查询</el-button>
          <el-button text @click="emit('reset')">重置</el-button>
        </div>
      </form>
      <div v-if="failed" class="ops-empty">加载失败 <el-button @click="emit('load')">重试</el-button></div>
      <template v-else>
        <table class="ops-table">
          <thead>
            <tr>
              <th v-for="(head, i) in columns" :key="head" :class="{ 'ops-money': head === amountColumn }" :style="{ width: widths?.[i] }">{{ head }}</th>
              <th class="ops-last" :style="{ width: sorting ? '168px' : actionWidth }">
                {{ sorting ? '调整顺序' : '操作' }}
              </th>
            </tr>
          </thead>
          <tbody>
            <slot />
          </tbody>
        </table>
        <div v-if="!total && !loading" class="ops-empty">{{ empty || '暂无记录' }}</div>
        <footer class="ops-pages">
          <span>共 {{ total }} 条</span>
          <el-pagination
            v-model:current-page="page"
            v-model:page-size="size"
            :total="total"
            layout="sizes,prev,pager,next"
            :pager-count="5"
            :page-sizes="[10, 20, 50]"
            @change="emit('load')"
          />
        </footer>
      </template>
    </section>
  </main>
</template>
<script setup lang="ts">
import SectionLinks from '@/components/Operations/SectionLinks.vue'
defineProps<{
  title: string
  columns: string[]
  widths?: string[]
  amountColumn?: string
  actionWidth?: string
  total: number
  loading: boolean
  busy: boolean
  failed: boolean
  sortable?: boolean
  sorting?: boolean
  sortLabel?: string
  empty?: string
}>()
const page = defineModel<number>('page', { required: true })
const size = defineModel<number>('size', { required: true })
const emit = defineEmits(['load', 'search', 'reset', 'sort'])
</script>

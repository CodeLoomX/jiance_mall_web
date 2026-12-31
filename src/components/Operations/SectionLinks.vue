<template>
  <nav v-if="links.length > 1" class="ops-links" aria-label="关联页面">
    <router-link v-for="[path, name] in links" :key="path" :to="path">{{ name }}</router-link>
  </nav>
  <h1 v-else>{{ title }}</h1>
</template>
<script setup lang="ts">
import { computed } from '@vue/runtime-core'
import { useRoute, useRouter } from 'vue-router'
defineProps<{ title: string }>()
const groups = [
  [['/business/course', '课程管理'], ['/business/category', '课程分类']],
  [['/trade/inquiry', '咨询跟进'], ['/trade/contact', '顾问客服']],
  [['/content/banner', '首页轮播'], ['/content/notice', '首页公告'], ['/content/tabbar', '底部导航']],
  [['/content/intro', '公司介绍'], ['/content/academy', '学院介绍']]
]
const route = useRoute()
const router = useRouter()
const links = computed(() => {
  const group = groups.find(g => g.some(([path]) => path === route.path)) || []
  return group.filter(([path]) => router.resolve(path).matched.some(r => r.path === path))
})
</script>
<style scoped>
.ops-links { display:flex; flex-wrap:wrap; align-items:center; gap:8px 20px }
.ops-links a { font-size:var(--ops-section); line-height:24px; color:var(--muted); padding:6px 0; border-bottom:2px solid transparent }
.ops-links a:hover { color:var(--el-color-primary) }
.ops-links .router-link-active { font-weight:600; color:var(--ink); border-bottom-color:var(--el-color-primary) }
</style>

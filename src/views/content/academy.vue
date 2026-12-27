<template>
  <el-tabs class="academy-tabs" v-model="section">
    <el-tab-pane label="学院介绍" name="intro" lazy><ProfileEditor kind="craftsman_academy" /></el-tab-pane>
    <el-tab-pane label="宣传视频" name="videos" lazy><AcademyVideos /></el-tab-pane>
  </el-tabs>
</template>
<script setup lang="ts" name="Academy">
import { ref } from '@vue/runtime-core'
import ProfileEditor from './ProfileEditor.vue'
import AcademyVideos from './AcademyVideos.vue'

const section = ref('intro')
</script>
<style scoped>
.academy-tabs { padding: 12px 20px; }
</style>

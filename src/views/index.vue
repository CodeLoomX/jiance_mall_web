<template>
  <div class="app-container">
    <el-card shadow="never">
      <template #header>
        <h2 class="home-title">{{ title }}</h2>
      </template>
      <p>通过导航进入用户、角色、菜单和系统配置。</p>
    </el-card>
  </div>
</template>

<script setup lang="ts" name="Index">
const title = import.meta.env.VITE_APP_TITLE
</script>

<style scoped>
.home-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}
</style>

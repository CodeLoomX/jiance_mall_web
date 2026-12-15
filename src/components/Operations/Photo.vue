<template>
  <div v-if="builtin(value)" class="ops-actions">
    <el-image
      :src="media(value)"
      fit="contain"
      class="ops-preset"
      :preview-src-list="[media(value)]"
      preview-teleported
    />
    <el-button text @click="value = ''">移除</el-button>
  </div>
  <image-upload v-else v-model="value" :limit="1" :is-show-tip="false" />
</template>
<script setup lang="ts">
import { builtin, media } from './media'
const value = defineModel<string>()
</script>

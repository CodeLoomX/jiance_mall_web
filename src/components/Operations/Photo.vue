<template>
  <div class="photos">
    <div v-for="(url, i) in images" :key="url + i" class="photo">
      <el-image
        :src="media(url)"
        fit="contain"
        :preview-src-list="images.map(media)"
        :initial-index="i"
        preview-teleported
      />
      <el-button v-if="!disabled" class="remove" circle icon="Close" aria-label="移除图片" @click="remove(i)" />
    </div>
    <el-button v-if="!disabled" class="pick" @click="picker?.open(images)">
      <el-icon><Plus /></el-icon>{{ images.length ? (limit === 1 ? '更换图片' : '选择图片') : '上传图片' }}
    </el-button>
    <GalleryDialog ref="picker" :limit="limit" @select="save" />
  </div>
</template>
<script setup lang="ts">
import { ref, computed } from '@vue/runtime-core'
import { useFormDisabled } from 'element-plus'
import { media } from './media'
import GalleryDialog from './GalleryDialog.vue'
const props = withDefaults(defineProps<{ limit?: number }>(), { limit: 1 })
const value = defineModel<string | string[]>()
const disabled = useFormDisabled()
const picker = ref<InstanceType<typeof GalleryDialog>>()
const images = computed<string[]>(() => (Array.isArray(value.value) ? value.value : value.value ? [value.value] : []))
function remove(i: number) {
  save(images.value.filter((_, index) => index !== i))
}
function save(urls: string[]) {
  value.value = props.limit === 1 ? urls[0] || '' : [...urls]
}
</script>
<style scoped>
.photos {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.photo,
.pick {
  position: relative;
  width: 90px;
  height: 78px;
  border-radius: 8px;
  border: 1px solid var(--rule);
}
.photo .el-image {
  width: 100%;
  height: 100%;
  border-radius: 7px;
}
.pick {
  border-style: dashed;
  border-color: var(--el-border-color-darker);
  color: var(--muted);
  background: var(--el-fill-color-lighter);
}
.pick :deep(span) {
  display: grid;
  justify-items: center;
  gap: 6px;
  font-size: 13px;
}
.pick .el-icon {
  font-size: 20px;
}
.photo .remove {
  position: absolute;
  top: -6px;
  right: -6px;
  min-height: 22px;
  width: 22px;
  height: 22px;
  padding: 1px;
}
</style>

<template>
  <el-dialog
    v-if="visible"
    v-model="visible"
    title="选择图片"
    class="ops photo-dialog"
    append-to-body
    width="min(850px,96vw)"
    top="5vh"
    :show-close="!uploading"
    :close-on-click-modal="false"
    :close-on-press-escape="!uploading"
  >
    <GalleryBrowser v-model="pending" v-model:uploading="uploading" :limit="limit" />
    <template #footer>
      <div class="ops-between">
        <span class="ops-muted">已选 {{ pending.length }} / {{ limit }} 张</span>
        <div class="ops-actions">
          <el-button :disabled="uploading" @click="visible = false">取消</el-button>
          <el-button type="primary" :disabled="uploading || !pending.length" @click="useSelection"
            >使用所选图片</el-button
          >
        </div>
      </div>
    </template>
  </el-dialog>
</template>
<script setup lang="ts">
import { ref, onDeactivated } from '@vue/runtime-core'
import GalleryBrowser from './GalleryBrowser.vue'
withDefaults(defineProps<{ limit?: number }>(), { limit: 1 })
const emit = defineEmits<{ select: [urls: string[]] }>()
const visible = ref(false),
  uploading = ref(false),
  pending = ref<string[]>([])
function open(initial: string[] = []) {
  pending.value = [...initial]
  visible.value = true
}
function useSelection() {
  visible.value = false
  emit('select', pending.value)
}
onDeactivated(() => {
  visible.value = false
})
defineExpose({ open })
</script>
<style>
.photo-dialog .el-dialog__body {
  max-height: calc(90vh - 136px);
  overflow-y: auto;
  padding: 3px;
}
</style>

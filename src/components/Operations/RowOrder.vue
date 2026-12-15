<template>
  <div class="ops-actions">
    <el-button :disabled="first" link type="primary" @click="emit('move', 'top')">移到首位</el-button>
    <el-button :disabled="first" link icon="Top" aria-label="上移" title="上移" @click="emit('move', 'up')" />
    <el-button :disabled="last" link icon="Bottom" aria-label="下移" title="下移" @click="emit('move', 'down')" />
  </div>
</template>
<script setup lang="ts">
import type { Direction } from './workspace'
defineProps<{ first: boolean; last: boolean }>()
const emit = defineEmits<{ move: [direction: Direction] }>()
</script>

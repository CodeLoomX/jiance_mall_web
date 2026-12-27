<template>
  <div class="md-body">
    <div v-for="(line, i) in lines" :key="i" class="md-line" :class="line.type">
      <span v-if="line.marker" class="marker">{{ line.marker }}</span>
      <span class="copy"><span v-for="(span, j) in line.spans" :key="j" :class="{ bold: span.bold }">{{ span.text }}</span></span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from '@vue/runtime-core'
import { markdownLines } from '@/utils/markdown'

const props = defineProps<{ source?: string }>()
const lines = computed(() => markdownLines(props.source))
</script>

<style scoped>
.md-body { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.72; }
.md-line { min-height: 1em; display: flex; }
.copy { flex: 1; min-width: 0; }
.heading, .bold { font-weight: 700; }
.heading { font-size: 1.14em; margin: .65em 0 .25em; }
.heading:first-child { margin-top: 0; }
.marker { margin-right: .55em; font-weight: 600; }
.quote { border-left: 3px solid #82a9ec; padding-left: .8em; margin: .35em 0; }
</style>

<template>
  <div>
    <svg-icon icon-class="question" @click="goto" />
  </div>
</template>

<script setup lang="ts">
const url = ref<string>('https://github.com/CodeLoomX/jiance_mall_backend#readme')

function goto(): void {
  window.open(url.value)
}
</script>
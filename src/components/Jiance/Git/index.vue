<template>
  <div>
    <svg-icon icon-class="github" @click="goto" />
  </div>
</template>

<script setup lang="ts">
const url = ref<string>('https://github.com/CodeLoomX/jiance_mall_web')

function goto(): void {
  window.open(url.value)
}
</script>

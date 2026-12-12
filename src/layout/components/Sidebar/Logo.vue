<template>
  <router-link
    to="/"
    class="sidebar-logo-link"
    :class="{ 'is-collapsed': collapse }"
    :aria-label="title"
    :title="collapse ? title : undefined"
  >
    <span v-if="collapse" class="sidebar-brand-mark" aria-hidden="true">建</span>
    <img v-else :src="logo" alt="" class="sidebar-brand-image" :class="{ 'is-inverted': useWhiteLogo }" />
  </router-link>
</template>

<script setup lang="ts">
import logo from '@/assets/logo/jiance.png'
import useSettingsStore from '@/store/modules/settings'

defineProps<{ collapse: boolean }>()

const title = import.meta.env.VITE_APP_TITLE
const settingsStore = useSettingsStore()
const useWhiteLogo = computed(() => {
  const darkSidebar = settingsStore.navType !== 3 && settingsStore.sideTheme === 'theme-dark'
  return settingsStore.isDark || darkSidebar
})
</script>

<style lang="scss" scoped>
.sidebar-logo-link {
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--sidebar-brand-height, 50px);
  padding: 0 14px;
  box-sizing: border-box;
}

#app .sidebar-container .sidebar-logo-link {
  display: flex;
  border-bottom: 1px solid rgba(111, 132, 158, 0.22);
}

.sidebar-logo-link.is-collapsed {
  padding: 0;
}

.sidebar-brand-image {
  display: block;
  width: var(--sidebar-brand-width, 106px);
  height: calc(var(--sidebar-brand-height, 50px) - 10px);
  object-fit: contain;

  &.is-inverted {
    filter: brightness(0) invert(1);
  }
}

.sidebar-brand-mark {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 4px;
  background-color: #e6edf5;
  color: #244a6f;
  font-size: 16px;
  font-weight: 600;
  line-height: 1;
}
</style>

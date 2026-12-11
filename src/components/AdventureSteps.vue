<script setup lang="ts">
import { useI18n } from 'vue-i18n'
defineProps<{ step: number }>()
const { t } = useI18n()
</script>
<template>
  <div class="steps">
    <span
      v-for="(key, i) in ['pick', 'team', 'battle']"
      :key="key"
      :aria-current="step === i ? 'step' : undefined"
      >{{ i < step ? '✓' : i + 1 }} {{ t(key) }}</span
    >
  </div>
</template>
<style scoped>
.steps {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 6px;
  font:
    bold 14px Outfit,
    Cairo,
    sans-serif;
}
span {
  padding: 5px;
  border-radius: 10px;
}
[aria-current] {
  background: var(--sun);
}
</style>

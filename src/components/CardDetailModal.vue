<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Card } from '../types'
import CardArt from './CardArt.vue'
defineProps<{ card: Card; playable?: boolean; reason?: string }>()
defineEmits<{ close: []; play: [] }>()
const { t } = useI18n()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>
<template>
  <dialog
    ref="dialog"
    :aria-label="card.name"
    @cancel.prevent="$emit('close')"
    @click.self="$emit('close')"
  >
    <article class="panel" :class="card.element">
      <div class="details">
        <div class="art"><CardArt :card="card" /></div>
        <h2>{{ card.name }}</h2>
        <strong v-if="card.hp"
          >{{
            card.stage && ['V', 'VMAX'].includes(card.stage) ? card.stage : t(card.stage || 'basic')
          }}
          · ♥ {{ card.currentHp ?? card.hp }} / {{ card.hp }} HP</strong
        >
        <p v-if="card.evolvesFrom && !reason">{{ t('needs', { name: card.evolvesFrom }) }}</p>
        <p v-if="card.type === 'energy'">+1 {{ t('energy') }}</p>
        <p v-if="card.description">{{ card.description }}</p>
        <p v-if="card.ability">
          <b>{{ card.ability.name }}</b> {{ card.ability.description }}
        </p>
        <p v-for="status in card.statusEffects" :key="status">{{ t(status) }}</p>
        <div class="move" v-for="move in card.attacks" :key="move.name">
          <b>⚡{{ move.energyCost }} · {{ move.name }} · {{ move.damage }}</b>
          <p>{{ move.description }}</p>
          <span v-if="move.effect"
            >{{ t(move.effect) }} {{ Math.round((move.effectChance ?? 1) * 100) }}%</span
          >
        </div>
        <p v-if="card.weakness">{{ t('weak') }} · {{ t('elements.' + card.weakness) }} ×2</p>
        <p v-if="card.resistance">{{ t('resist') }} · {{ t('elements.' + card.resistance) }} −20</p>
      </div>
      <strong v-if="reason">{{ reason }}</strong>
      <footer>
        <button autofocus @click="$emit('close')">{{ t('back') }}</button>
        <button class="play" v-if="playable" :disabled="!!reason" @click="$emit('play')">
          {{ t('play') }}
        </button>
      </footer>
    </article>
  </dialog>
</template>
<style scoped>
dialog {
  border: none;
  background: none;
  width: min(94vw, 420px);
  color: var(--ink);
  padding: 0;
  max-height: 92dvh;
  border-radius: 28px;
}
dialog::backdrop {
  background: #142c50a8;
}
article {
  display: flex;
  flex-direction: column;
  max-height: 92dvh;
  gap: 8px;
  text-align: center;
  box-shadow: none;
}
.details {
  overflow: auto;
  overscroll-behavior: contain;
  display: grid;
  gap: 8px;
  grid-template-columns: minmax(0, 1fr);
  overflow-wrap: anywhere;
}
.art {
  border-radius: 20px;
  background: radial-gradient(white, var(--tone, #bce6ff));
}
.art > * {
  width: 100%;
  height: min(25dvh, 200px);
  object-fit: contain;
}
.move {
  background: #e2f2ff;
  padding: 10px;
  border-radius: 14px;
}
footer {
  display: flex;
  gap: 12px;
  flex: none;
  padding: 10px 0;
  background: var(--paper);
}
.play {
  flex: 1;
}
.play:enabled {
  background: #68e09c;
}
</style>

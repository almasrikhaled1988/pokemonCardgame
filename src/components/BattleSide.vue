<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Card, Player } from '../types'
import { useGameStore } from '../stores/gameStore'
import CardArt from './CardArt.vue'
import AdventureIcon from './AdventureIcon.vue'
const props = defineProps<{ side: Player; own: boolean; evolution: Card | null }>()
defineEmits<{ inspect: [card: Card]; evolve: [card: Card] }>()
const store = useGameStore()
const { t } = useI18n()
const hp = computed(() =>
  Math.max(
    0,
    (100 * (props.side.active?.currentHp ?? props.side.active?.hp ?? 0)) / (props.side.active?.hp || 1),
  ),
)
const hit = computed(() =>
  store.activeVfx?.target === 'player' + props.side.id ? store.activeVfx : null,
)
const damage = computed(() => store.damageNumbers.filter((d) => d.target === 'player' + props.side.id))
function target(c: Card) {
  return props.own && !!props.evolution && props.evolution.evolvesFrom === c.name
}
</script>
<template>
  <section class="side" :class="{ own, hit: !!hit }" :data-player="'player' + side.id">
    <div class="identity">
      <AdventureIcon :name="side.element || 'cards'" /><b>{{ side.name }}</b>
      <div class="stars" :aria-label="t('score') + ' ' + side.score">
        <span v-for="i in 3" :key="i" :class="{ earned: i <= side.score }">★</span>
      </div>
      <span class="energy" :key="side.energyZone.length">⚡{{ side.energyZone.length }}</span>
    </div>
    <button
      v-if="side.active"
      class="fighter"
      :class="{ target: target(side.active) }"
      :disabled="!!evolution && !target(side.active)"
      @click="evolution ? $emit('evolve', side.active) : $emit('inspect', side.active)"
    >
      <Transition name="swap"
        ><span class="portrait" :key="side.active.uniqueId || side.active.name"
          ><CardArt :card="side.active" /></span
      ></Transition>
      <span class="stats">
        {{ side.active.name }}
        <small>♥ {{ side.active.currentHp ?? side.active.hp }} / {{ side.active.hp }} HP</small>
        <span class="track"
          ><i
            :style="{
              width: hp + '%',
              background: hp > 60 ? 'var(--green)' : hp > 30 ? 'var(--sun)' : 'var(--red)',
            }"
        /></span>
        <small v-for="status in side.active.statusEffects" :key="status">{{ t(status) }}</small>
      </span>
    </button>
    <div class="empty" v-else>{{ t('noActivePokemon') }}</div>
    <div class="bench" :aria-label="t('bench')">
      <template v-for="n in 3" :key="n">
        <button
          v-if="side.bank[n - 1]"
          :class="{ target: target(side.bank[n - 1]!) }"
          :disabled="!!evolution && !target(side.bank[n - 1]!)"
          @click="evolution ? $emit('evolve', side.bank[n - 1]!) : $emit('inspect', side.bank[n - 1]!)"
        >
          <CardArt :card="side.bank[n - 1]!" /><small>{{ side.bank[n - 1]?.currentHp }} HP</small>
        </button>
        <span v-else>+</span>
      </template>
    </div>
    <strong v-for="d in damage" :key="d.id" class="damage" :class="d.type"
      >{{ d.type === 'heal' ? '+' : '−' }}{{ d.value }}</strong
    >
  </section>
</template>
<style scoped>
.side {
  display: grid;
  grid-template-columns: 1fr auto;
  grid-template-areas: 'name bench' 'main bench';
  gap: 4px 12px;
  align-items: center;
  position: relative;
  padding: 6px 12px 10px;
  border-radius: 26px;
  background: #ffffffbb;
  border: 2px solid white;
  box-shadow: 0 4px #20335438;
}
.own {
  background: #fffcefec;
}
.identity {
  grid-area: name;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.identity svg {
  width: 30px;
}
.stars {
  font-size: 22px;
  color: #cad3e2;
  -webkit-text-stroke: 1px var(--ink);
}
.stars span {
  display: inline-block;
}
.earned {
  color: var(--sun);
  animation: collect 0.5s;
}
.energy {
  margin-inline-start: auto;
  background: var(--ink);
  color: white;
  padding: 2px 8px;
  border-radius: 14px;
  font-weight: bold;
  animation: charge 0.4s;
}
.fighter,
.empty {
  grid-area: main;
  background: none;
  border: none;
  box-shadow: none;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: space-evenly;
  gap: 6px;
  position: relative;
  min-height: 84px;
}
.fighter:before {
  content: '';
  position: absolute;
  bottom: 2px;
  inset-inline-start: 0;
  width: 46%;
  height: 24%;
  background: #82d968;
  border: 3px solid #c5f78e;
  border-radius: 50%;
  box-shadow: 0 5px #459966;
}
.portrait {
  width: 45%;
  height: clamp(84px, 13dvh, 174px);
  object-fit: contain;
  filter: drop-shadow(0 5px 3px #29452738);
}
.portrait > * {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.stats {
  flex: 1;
  overflow-wrap: anywhere;
  display: grid;
  gap: 4px;
  font-size: clamp(16px, 3vw, 23px);
}
small {
  font-size: 14px;
  font-weight: 700;
}
.track {
  border: 2px solid var(--ink);
  border-radius: 8px;
  overflow: hidden;
  background: white;
}
.track i {
  display: block;
  height: 10px;
  transition: width 0.4s;
}
.bench {
  grid-area: bench;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bench > * {
  width: 52px;
  height: 48px;
  display: grid;
  place-items: center;
  padding: 0;
  border-radius: 13px;
  border: 2px dashed #557190;
  background: #ffffff75;
  font-weight: bold;
}
.bench button {
  border: 2px solid var(--ink);
  background: white;
  grid-template-rows: 30px auto;
}
.bench img,
.bench svg {
  height: 30px;
  width: 100%;
  object-fit: contain;
}
.bench small {
  font-size: 12px;
  line-height: 1;
}
.target {
  outline: 4px solid var(--plum);
}
.damage {
  position: absolute;
  top: 47%;
  inset-inline-start: 28%;
  z-index: 3;
  pointer-events: none;
}
.damage {
  font-size: clamp(26px, 7vw, 38px);
  color: #b41441;
  paint-order: stroke fill;
  -webkit-text-stroke: 4px white;
  animation: rise 0.44s both;
}
.damage:not(.heal) {
  animation-delay: var(--impact);
}
.heal {
  color: #057441;
}
.hit .portrait {
  animation: shake 0.26s var(--impact);
}
@keyframes shake {
  33% {
    transform: translateX(-5px);
  }
  66% {
    transform: translateX(5px);
  }
}
@keyframes rise {
  0% {
    opacity: 0;
    transform: scale(0.6);
  }
  15%,
  55% {
    opacity: 1;
  }
  to {
    transform: translateY(-38px);
    opacity: 0;
  }
}
@keyframes collect {
  from {
    transform: translateY(60px) scale(2);
  }
}
@keyframes charge {
  from {
    transform: translate(-20px, 36px) scale(1.25);
  }
}
.swap-enter-active {
  animation: arrive 0.4s;
}
.swap-leave-active {
  position: absolute;
  left: 0;
  animation: fade 0.34s forwards;
}
@keyframes arrive {
  from {
    transform: translateY(24px) scale(0.6);
    opacity: 0.2;
  }
  50% {
    filter: drop-shadow(0 0 15px gold);
  }
}
@keyframes fade {
  to {
    transform: scale(0.3);
    opacity: 0;
  }
}
@media (min-width: 720px) {
  .bench > * {
    width: 100px;
    height: 60px;
  }
  .bench button {
    grid-template-rows: 40px auto;
  }
  .bench img,
  .bench svg {
    height: 40px;
  }
  .side {
    padding: 10px 24px;
  }
  .portrait {
    height: clamp(132px, 17dvh, 205px);
  }
}
@media (max-width: 360px) {
  .side {
    padding-inline: 6px;
    gap: 4px;
  }
  .identity svg {
    display: none;
  }
  .identity {
    font-size: 14px;
  }
  .stars {
    font-size: 18px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .damage {
    animation: none !important;
  }
}
</style>

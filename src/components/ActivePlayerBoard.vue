<script setup lang="ts">
import { computed, ref, watch, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import AttackEffect from './AttackEffect.vue'
import { IMPACT_MS } from '../services/battleTiming'
import type { Card, Player, ElementType } from '../types'
import { useUIStore } from '../stores/uiStore'
import { attackBlocked, battleHint, playBlock } from '../utils/battleHints'
import BattleSide from './BattleSide.vue'
import AdventureIcon from './AdventureIcon.vue'
import CardDetailModal from './CardDetailModal.vue'
import CardArt from './CardArt.vue'

const props = defineProps<{
  effect?: { type: ElementType | 'neutral'; target: string; timestamp: number }
  player: Player
  opponent: Player
  turnNumber: number
  pendingEvolution: Card | null
  waiting: boolean
  muted: boolean
}>()
const emit = defineEmits<{
  playCard: [card: Card]
  attack: [index: number]
  endTurn: []
  evolve: [target: Card]
  cancelEvolution: []
  mute: []
}>()
const { t } = useI18n()
const ui = useUIStore()
const preview = ref<{ card: Card; hand: boolean } | null>(null)
const drag = ref<Card | null>(null)
const counts = ref(false)
const submitted = ref<string>()
watch(
  () => props.player.hand.map((card) => card.uniqueId),
  () => (submitted.value = undefined),
)
const hint = computed(() => battleHint(props.player, props.opponent))
const locked = computed(() => props.waiting || !!props.pendingEvolution)
const reason = computed(() => {
  if (!preview.value?.hand) return ''
  const card = preview.value.card
  const key = playBlock(card, props.player, props.opponent)
  return key ? t(key, { name: card.evolvesFrom || '' }) : ''
})
function inspect(card: Card, hand = false) {
  ui.hideTooltip()
  if (hand && locked.value) return
  preview.value = { card, hand }
}
function confirm() {
  const item = preview.value
  if (!item?.hand || reason.value || locked.value) return
  preview.value = null
  const card = props.player.hand.find((c) => c.uniqueId === item.card.uniqueId)
  if (card && card.uniqueId !== submitted.value) {
    submitted.value = card.uniqueId
    emit('playCard', card)
  }
}
function startDrag(card: Card) {
  drag.value = card
  ui.hideTooltip()
}
function drop() {
  if (drag.value) inspect(drag.value, true)
  drag.value = null
}
function hover(e: MouseEvent, card: Card) {
  if (window.matchMedia('(hover:hover) and (min-width:960px)').matches && !preview.value && !drag.value)
    ui.showTooltip(card, Math.min(e.clientX, window.innerWidth - 245), Math.max(0, e.clientY - 360))
}
watch(
  () => [props.effect, props.turnNumber, props.waiting, props.player.id, props.pendingEvolution],
  () => {
    preview.value = null
    submitted.value = undefined
    drag.value = null
    ui.hideTooltip()
  },
)
onUnmounted(() => ui.hideTooltip())
</script>
<template>
  <main class="arena" :style="{ '--impact': IMPACT_MS + 'ms' }">
    <AttackEffect v-if="effect" :key="effect.timestamp" :element="effect.type" :target="effect.target" />
    <header>
      <button @click="$emit('mute')" :aria-label="t(muted ? 'unmute' : 'mute')">
        <AdventureIcon :name="muted ? 'mute' : 'sound'" />
      </button>
      <b>{{ t('turn') }} {{ turnNumber }}</b>
      <button :inert="!!effect" :aria-expanded="counts" @click="counts = !counts">
        {{ t('resources') }} {{ counts ? '−' : '+' }}
      </button>
    </header>
    <section v-if="counts" class="counts">
      <p v-for="p in [opponent, player]" :key="p.id">
        <b>{{ p.name }}</b> · {{ t('deck') }} {{ p.deck.length }} · {{ t('prizes') }}
        {{ p.prizeCards.length }} · {{ t('pile') }} {{ p.discardPile.length }} · {{ t('cards') }}
        {{ p.hand.length }}
      </p>
    </section>
    <div class="play-area" :inert="!!effect">
      <BattleSide
        :key="opponent.id"
        :side="opponent"
        :own="false"
        :evolution="pendingEvolution"
        @inspect="inspect"
      />
      <div class="prompt" role="status">
        <template v-if="waiting">{{ opponent.isBot ? t('thinking') : t('wait') }}</template>
        <template v-else-if="pendingEvolution"
          >{{ t('selectEvolution') }} {{ pendingEvolution.name }}
          <button @click="$emit('cancelEvolution')">{{ t('cancel') }}</button></template
        >
        <template v-else
          ><b>{{ t('yourTurn') }}</b> · {{ t(hint.key, { n: hint.n ?? 0 }) }}</template
        >
      </div>
      <div @dragover.prevent @drop.prevent="drop" :class="{ dropping: drag }">
        <BattleSide
          :key="player.id"
          :side="player"
          own
          :evolution="pendingEvolution"
          @inspect="inspect"
          @evolve="!waiting && $emit('evolve', $event)"
        />
      </div>
      <div class="moves">
        <button
          v-for="(atk, i) in player.active?.attacks"
          :key="i"
          :disabled="locked || player.energyZone.length < atk.energyCost || attackBlocked(player)"
          @click="$emit('attack', i)"
        >
          {{ atk.name }} <small>⚡{{ atk.energyCost }} · {{ atk.damage }}</small>
        </button>
      </div>
      <section class="hand">
        <div class="row">
          <div>
            <b>{{ t('yourHand') }} ({{ player.hand.length }})</b><small>{{ t('inspect') }}</small>
          </div>
          <button class="end" :disabled="locked" @click="$emit('endTurn')">{{ t('endTurn') }} →</button>
        </div>
        <div class="hand-row">
          <button
            v-for="card in player.hand"
            :key="card.uniqueId"
            class="cozy-card"
            :class="[
              card.element,
              { suggested: !locked && hint.type === card.type && !playBlock(card, player, opponent) },
            ]"
            :draggable="!locked"
            :disabled="locked || (!!submitted && card.uniqueId === submitted)"
            @dragstart="startDrag(card)"
            @dragend="drag = null"
            @mouseenter="hover($event, card)"
            @mouseleave="ui.hideTooltip()"
            @click="inspect(card, true)"
            @contextmenu.prevent="inspect(card, true)"
          >
            <CardArt :card="card" />{{ card.name }}<small v-if="card.hp">♥ {{ card.hp }}</small>
          </button>
        </div>
      </section>
    </div>
    <CardDetailModal
      v-if="preview"
      :card="preview.card"
      :playable="preview.hand"
      :reason="reason"
      @close="preview = null"
      @play="confirm"
    />
  </main>
</template>
<style scoped>
.play-area {
  display: contents;
}
.arena {
  position: relative;
  margin: auto;
  max-width: 950px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
  padding: max(8px, env(safe-area-inset-top)) 10px max(10px, env(safe-area-inset-bottom));
  min-height: 100vh;
  min-height: 100dvh;
  align-content: center;
}
header,
.row,
.moves {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
header {
  background: #ffffffad;
  border-radius: 20px;
}
header button {
  padding: 3px 8px;
}
.prompt,
.counts {
  background: var(--ink);
  color: white;
  text-align: center;
  border-radius: 16px;
  padding: 8px;
  font-size: 16px;
}
.prompt b {
  color: var(--sun);
}
.prompt button {
  color: var(--ink);
}
.dropping {
  outline: 4px dashed var(--plum);
  border-radius: 26px;
}
.moves:empty {
  display: none;
}
.moves {
  align-items: stretch;
}
.moves button:enabled {
  background: var(--sun);
}
.moves button {
  flex: 1;
  padding: 4px;
  overflow-wrap: anywhere;
  min-width: 0;
}
small {
  display: block;
  font-size: 14px;
}
.hand {
  background: var(--paper);
  border: var(--line);
  border-radius: 22px;
  padding: 8px;
  min-width: 0;
}
.row {
  padding: 0 6px;
}
.end {
  background: #e5ddff;
  padding: 6px 10px;
}
.hand-row {
  display: flex;
  gap: 10px;
  padding: 12px 6px 8px;
  overflow-x: auto;
  scroll-snap-type: x proximity;
}
.cozy-card {
  flex: 0 0 clamp(104px, 17vw, 144px);
  background: linear-gradient(white, var(--tone, #bde6ff));
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  font-size: 14px;
  padding: 4px;
  scroll-snap-align: start;
  overflow-wrap: anywhere;
}
.cozy-card:disabled {
  opacity: 0.78;
}
.cozy-card img,
.cozy-card svg {
  height: clamp(54px, 8vh, 100px);
  width: 100%;
  object-fit: contain;
}
.suggested {
  outline: 4px solid #ffc123;
}
@media (min-width: 720px) {
  .arena {
    gap: 14px;
  }
  .moves button,
  .prompt {
    font-size: 19px;
  }
  .cozy-card {
    font-size: 16px;
  }
}
@media (max-height: 700px) {
  .arena {
    gap: 8px;
    align-content: start;
  }
}
</style>

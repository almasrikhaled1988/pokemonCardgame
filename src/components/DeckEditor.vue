<template>
  <main class="deck-editor" :class="element">
    <header>
      <AdventureSteps :step="1" />
      <div class="row">
        <div>
          <h2>{{ t('build') }}</h2>
          <strong>{{ playerLabel }} · {{ t('elements.' + element) }}</strong>
        </div>
        <b>{{ selectedCount }} / {{ maxSelection }}</b>
      </div>
      <div class="meter">
        <i v-for="n in maxSelection" :key="n" :class="{ filled: n <= selectedCount }" />
      </div>
      <div class="row">
        <button class="action-btn ghost" @click="clearSelection" :disabled="!selectedCount">
          {{ t('clear') }}
        </button>
        <button class="action-btn" @click="suggestDeck">✦ {{ t('suggest') }}</button>
      </div>
      <nav>
        <button
          v-for="f in filters"
          :key="f.value"
          :aria-pressed="activeFilter === f.value"
          @click="setFilter(f.value)"
        >
          {{ f.value === 'V' ? f.label : t(f.value) }} <span>({{ filterCount(f.value) }})</span>
        </button>
      </nav>
    </header>
    <section class="pokemon-grid">
      <article
        v-for="pokemon in filteredPokemon"
        :key="pokemon.id"
        :class="{ selected: isSelected(pokemon) }"
      >
        <button
          class="poke-card"
          :disabled="isLocked(pokemon)"
          :aria-pressed="isSelected(pokemon)"
          @click="togglePokemon(pokemon)"
        >
          <span
            >{{ isSelected(pokemon) ? '✓ ' : '' }}{{ stageLabel(pokemon.stage) }} · ♥
            {{ pokemon.hp }}</span
          >
          <CardArt :card="pokemon" />
          {{ pokemon.name }}
        </button>
        <button class="info" :aria-label="t('info') + ' ' + pokemon.name" @click="detail = pokemon">
          ⓘ
        </button>
      </article>
    </section>
    <footer>
      <div class="tray">
        <button
          v-for="(slot, i) in traySlots"
          :key="i"
          :disabled="!slot"
          :class="{ warn: hasEvoWarningForSlot(i) }"
          @click="removeAtIndex(i)"
        >
          <template v-if="slot"><CardArt :card="slot" /><span>×</span></template
          ><template v-else>{{ i + 1 }}</template>
        </button>
      </div>
      <p v-if="evoWarning">⚠ {{ evoWarning }}</p>
      <button class="confirm-btn" :disabled="selectedCount !== maxSelection" @click="handleConfirm">
        {{
          selectedCount === maxSelection
            ? t('confirmDeck')
            : t('more', { n: maxSelection - selectedCount })
        }}
      </button>
    </footer>
    <CardDetailModal v-if="detail" :card="detail" @close="detail = null" />
  </main>
</template>
<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { POKEMON_DATA, POKEMON_V_DATA } from '../data/cards'
import AdventureSteps from './AdventureSteps.vue'
import CardArt from './CardArt.vue'
import CardDetailModal from './CardDetailModal.vue'
import { soundService } from '../services/soundService'
import type { Card, ElementType } from '../types'

const detail = ref<Card | null>(null)
const { t } = useI18n()

const props = defineProps<{
  playerNum: number
  playerLabel: string
  element: ElementType
}>()

const emit = defineEmits<{
  (e: 'confirm', selection: Card[]): void
}>()

const maxSelection = 12
const selectedPokemon = ref<Card[]>([])
const activeFilter = ref<'all' | 'basic' | 'stage1' | 'stage2' | 'V'>('all')

const filters = [
  { value: 'all' as const, label: 'All' },
  { value: 'basic' as const, label: 'Basic' },
  { value: 'stage1' as const, label: 'Stage 1' },
  { value: 'stage2' as const, label: 'Stage 2' },
  { value: 'V' as const, label: 'V / VMAX' },
]

const availablePokemon = computed<Card[]>(() => {
  const regular = POKEMON_DATA[props.element] || []
  const vCards = POKEMON_V_DATA[props.element] || []
  return [...regular, ...vCards].map((card) => ({ ...card, type: 'pokemon' }))
})

const filteredPokemon = computed<Card[]>(() => {
  if (activeFilter.value === 'all') return availablePokemon.value
  if (activeFilter.value === 'V')
    return availablePokemon.value.filter((p) => p.stage === 'V' || p.stage === 'VMAX')
  return availablePokemon.value.filter((p) => (p.stage || 'basic') === activeFilter.value)
})

function filterCount(filter: typeof activeFilter.value): number {
  if (filter === 'all') return availablePokemon.value.length
  if (filter === 'V')
    return availablePokemon.value.filter((p) => p.stage === 'V' || p.stage === 'VMAX').length
  return availablePokemon.value.filter((p) => (p.stage || 'basic') === filter).length
}

function setFilter(value: typeof activeFilter.value) {
  if (activeFilter.value === value) return
  activeFilter.value = value
  soundService.play('hover')
}

const selectedCount = computed(() => selectedPokemon.value.length)

const selectedNames = computed(() => new Set(selectedPokemon.value.map((p) => p.name)))

const traySlots = computed<(Card | null)[]>(() => {
  const arr: (Card | null)[] = []
  for (let i = 0; i < maxSelection; i++) {
    arr.push(selectedPokemon.value[i] || null)
  }
  return arr
})

function isSelected(pokemon: Card) {
  return selectedPokemon.value.some((p) => p.id === pokemon.id)
}

function isLocked(pokemon: Card) {
  // Locked when deck is full and this isn't already selected
  return !isSelected(pokemon) && selectedCount.value >= maxSelection
}

function togglePokemon(pokemon: Card) {
  const index = selectedPokemon.value.findIndex((p) => p.id === pokemon.id)
  if (index >= 0) {
    selectedPokemon.value.splice(index, 1)
    soundService.play('click')
  } else if (selectedCount.value < maxSelection) {
    selectedPokemon.value.push(pokemon)
    soundService.play('select')
  } else {
    soundService.play('error')
  }
}

function removeAtIndex(index: number) {
  selectedPokemon.value.splice(index, 1)
  soundService.play('click')
}

function clearSelection() {
  selectedPokemon.value = []
  soundService.play('click')
}

// Suggest a balanced deck: ~6 basics, 4 stage 1s, 2 stage 2s if available
function suggestDeck() {
  const all = availablePokemon.value
  const basics = all.filter((p) => (p.stage || 'basic') === 'basic')
  const stage1s = all.filter((p) => p.stage === 'stage1')
  const stage2s = all.filter((p) => p.stage === 'stage2')

  const shuffle = <T,>(arr: T[]): T[] => [...arr].sort(() => Math.random() - 0.5)

  const target = { basic: 6, stage1: 4, stage2: 2 }

  // Track what's been picked, prioritise evolution chains
  const picked: Card[] = []
  const pickedNames = new Set<string>()

  // Pick stage 2s first (rare), and ensure their basics + stage1s are present
  for (const s2 of shuffle(stage2s).slice(0, target.stage2)) {
    if (picked.length >= maxSelection) break
    const stage1 = stage1s.find((s1) => s1.name === s2.evolvesFrom)
    const basic = stage1 ? basics.find((b) => b.name === stage1.evolvesFrom) : undefined
    if (basic && stage1 && !pickedNames.has(basic.name)) {
      picked.push(basic)
      pickedNames.add(basic.name)
    }
    if (stage1 && !pickedNames.has(stage1.name)) {
      picked.push(stage1)
      pickedNames.add(stage1.name)
    }
    if (!pickedNames.has(s2.name)) {
      picked.push(s2)
      pickedNames.add(s2.name)
    }
  }

  // Fill stage 1s — prefer ones whose basic is already picked or available
  for (const s1 of shuffle(stage1s)) {
    if (picked.filter((p) => p.stage === 'stage1').length >= target.stage1) break
    if (picked.length >= maxSelection) break
    if (pickedNames.has(s1.name)) continue
    const basic = basics.find((b) => b.name === s1.evolvesFrom)
    if (basic && !pickedNames.has(basic.name) && picked.length + 2 <= maxSelection) {
      picked.push(basic)
      pickedNames.add(basic.name)
    }
    picked.push(s1)
    pickedNames.add(s1.name)
  }

  // Fill remaining slots with random basics
  for (const b of shuffle(basics)) {
    if (picked.length >= maxSelection) break
    if (pickedNames.has(b.name)) continue
    picked.push(b)
    pickedNames.add(b.name)
  }

  // If still short (small pool), fill with anything left
  for (const p of shuffle(all)) {
    if (picked.length >= maxSelection) break
    if (pickedNames.has(p.name)) continue
    picked.push(p)
    pickedNames.add(p.name)
  }

  selectedPokemon.value = picked.slice(0, maxSelection)
  soundService.play('evolve')
}

// Detect evolution chain warnings (e.g., picking a Stage 2 without its basic/stage1)
const evoWarning = computed<string | null>(() => {
  const issues: string[] = []
  for (const p of selectedPokemon.value) {
    if (p.stage === 'stage1' && p.evolvesFrom && !selectedNames.value.has(p.evolvesFrom)) {
      issues.push(p.name + ' ' + t('needs', { name: p.evolvesFrom }))
    } else if (p.stage === 'stage2' && p.evolvesFrom) {
      const stage1 = availablePokemon.value.find((c) => c.name === p.evolvesFrom)
      if (!selectedNames.value.has(p.evolvesFrom)) {
        issues.push(p.name + ' ' + t('needs', { name: p.evolvesFrom }))
      } else if (stage1?.evolvesFrom && !selectedNames.value.has(stage1.evolvesFrom)) {
        issues.push(p.name + ' ' + t('needs', { name: stage1.evolvesFrom }))
      }
    }
  }
  if (issues.length === 0) return null
  return issues.slice(0, 2).join(' · ')
})

function hasEvoWarningForSlot(index: number) {
  const p = selectedPokemon.value[index]
  if (!p) return false
  if (p.stage === 'stage1' && p.evolvesFrom && !selectedNames.value.has(p.evolvesFrom)) return true
  if (p.stage === 'stage2' && p.evolvesFrom && !selectedNames.value.has(p.evolvesFrom)) return true
  return false
}

function stageLabel(stage: string | undefined) {
  if (!stage || stage === 'basic') return t('basic')
  if (stage === 'stage1') return t('stage1')
  if (stage === 'stage2') return t('stage2')
  if (stage === 'V') return '⭐ V'
  if (stage === 'VMAX') return '⭐ VMAX'
  return stage
}

function handleConfirm() {
  if (selectedCount.value === maxSelection) {
    soundService.play('start')
    emit('confirm', [...selectedPokemon.value])
  } else {
    soundService.play('error')
  }
}
</script>

<style scoped>
.deck-editor {
  max-width: 1120px;
  margin: auto;
  padding: 8px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}
header,
footer {
  background: var(--paper);
  border: var(--line);
  border-radius: 22px;
  padding: 10px;
  display: grid;
  gap: 8px;
  grid-template-columns: minmax(0, 1fr);
}
header {
  padding-top: max(8px, env(safe-area-inset-top));
}
.row,
nav,
.tray,
.meter {
  display: flex;
  gap: 8px;
  align-items: center;
}
.row {
  justify-content: space-between;
}
.row b {
  font-size: 20px;
  white-space: nowrap;
}
.row button:last-child {
  flex: 1;
}
.meter {
  gap: 3px;
}
i {
  background: #dce4ec;
  flex: 1;
  height: 9px;
  border-radius: 3px;
}
.filled {
  background: #159a62;
}
nav,
.tray {
  overflow-x: auto;
  padding: 4px 3px 6px;
}
nav button {
  flex: none;
  white-space: nowrap;
  font-size: 14px;
  padding: 6px 10px;
}
nav [aria-pressed='true'] {
  background: var(--ink);
  color: white;
}
.pokemon-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 10px;
  padding: 5px;
}
article {
  position: relative;
  scroll-margin-block-end: 185px;
}
.poke-card {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  height: 100%;
  padding: 8px 4px;
  overflow-wrap: anywhere;
  background: linear-gradient(160deg, white, var(--tone) 150%);
  box-shadow:
    inset 0 0 0 5px white,
    0 4px var(--ink);
}
.poke-card span {
  font-size: 14px;
}
.poke-card > *:last-child {
  width: 100%;
  height: 120px;
  object-fit: contain;
  filter: drop-shadow(0 5px 3px #20335430);
}
.selected .poke-card {
  outline: 4px solid #129c59;
  animation: pop 0.25s;
}
.info {
  position: absolute;
  inset-inline-end: 2px;
  top: 31px;
  background: radial-gradient(white 43%, transparent 46%);
  border: none;
  box-shadow: none;
  padding: 0;
  font-size: 22px;
}
footer {
  position: sticky;
  bottom: 0;
  box-shadow: 0 -6px 18px #20335444;
  z-index: 1;
  padding-bottom: max(12px, env(safe-area-inset-bottom));
}
footer p {
  font-size: 14px;
}
.tray button {
  position: relative;
  padding: 0;
  flex: 0 0 52px;
}
.tray img,
.tray svg {
  width: 40px;
  height: 40px;
}
.tray span {
  position: absolute;
  top: -3px;
  right: 1px;
  background: white;
  border-radius: 50%;
}
.warn {
  background: #ffc78e;
}
.confirm-btn:enabled {
  animation: pop 0.32s;
}
@media (min-width: 500px) {
  .pokemon-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (min-width: 720px) {
  .pokemon-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .tray,
  nav {
    justify-content: safe center;
  }
}
@media (min-width: 980px) {
  .pokemon-grid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
  }
}
@media (max-width: 499px) {
  nav button span {
    display: none;
  }
  nav button {
    padding: 4px 6px;
  }
  nav {
    gap: 5px;
  }
}
@media (max-height: 500px) {
  footer {
    position: static;
  }
}
</style>

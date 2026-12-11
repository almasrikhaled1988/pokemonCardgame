<template>
  <div class="game-container">
    <main v-if="gameStore.gamePhase === 'setup'" class="screen">
      <section v-if="!choosing && !isOnline" class="home">
        <select class="language" v-model="locale" :aria-label="t('language')">
          <option value="en">English</option>
          <option value="de">Deutsch</option>
          <option value="ar">العربية</option>
        </select>
        <button class="sound" @click="toggleMute" :aria-label="t(isMuted ? 'unmute' : 'mute')">
          <AdventureIcon :name="isMuted ? 'mute' : 'sound'" />
        </button>
        <div class="brand">
          <AdventureIcon name="cards" />
          <h1>{{ t('title') }}</h1>
        </div>
        <div v-if="hasSave" class="resume">
          <button @click="resumeGame">▶ {{ t('resume') }}</button>
          <button @click="discardSave" :aria-label="t('discard')">×</button>
        </div>
        <button
          v-for="mode in modes"
          :key="mode"
          class="mode-tab"
          :class="mode"
          @click="mode === 'online' ? handleOnlineMode() : handleSetMode(mode)"
        >
          <AdventureIcon :name="mode" /><span
            >{{ t(mode) }}<small>{{ t(mode + 'Hint') }}</small></span
          ><b>›</b>
        </button>
      </section>
      <section v-else class="panel picker">
        <AdventureSteps :step="0" />
        <h1>{{ t('chooseElement') }}</h1>
        <strong>{{
          isOnline
            ? t('online')
            : gameStore.gameMode === 'single'
              ? localSelectionStep === 1
                ? t('you')
                : t('bot')
              : t('player' + localSelectionStep)
        }}</strong>
        <div class="element-grid">
          <button
            v-for="element in elements"
            :key="element"
            class="element-card"
            :class="[element, { selected: picked === element }]"
            :aria-pressed="picked === element"
            @click="isOnline ? selectOnlineElement(element) : selectElement(localSelectionStep, element)"
          >
            <AdventureIcon :name="element" />{{ t('elements.' + element)
            }}<span v-if="picked === element">✓</span>
          </button>
        </div>
        <div v-if="gameStore.gameMode === 'single' && localSelectionStep === 2" class="difficulty">
          <button
            v-for="level in difficulties"
            :key="level"
            :aria-pressed="gameStore.botDifficulty === level"
            @click="setDifficulty(level)"
          >
            {{ t(level) }}
          </button>
        </div>
        <button
          v-if="!isOnline && localSelectionStep === 1"
          class="primary nextpick"
          :disabled="!picked"
          @click="advanceToPlayer2Selection"
        >
          {{ t(gameStore.gameMode === 'single' ? 'botPick' : 'pass') }} →
        </button>
        <button
          v-else
          class="start-btn-cozy"
          :disabled="!picked || (isOnline && !opponentOnlineElement)"
          @click="goToDeckBuilding"
        >
          {{ t(isOnline && picked && !opponentOnlineElement ? 'waiting' : 'build') }}
        </button>
        <button v-if="!isOnline" @click="back">{{ t('back') }}</button>
      </section>
    </main>
    <!-- Multiplayer Lobby -->
    <div v-else-if="gameStore.gamePhase === 'lobby'" class="lobby-view">
      <MultiplayerLobby @proceed="handleLobbyProceed" @back="handleLobbyBack" />
    </div>

    <!-- Deck Building Phase -->
    <div v-else-if="gameStore.gamePhase === 'deckBuilding'" class="deck-building-view">
      <!-- Online mode: only build your own deck -->
      <template v-if="isOnline">
        <DeckEditor
          v-if="!myDeckConfirmed"
          :player-num="isHost ? 1 : 2"
          :player-label="t('you')"
          :element="isHost ? player1Element! : player2Element!"
          @confirm="handleOnlineDeckConfirm"
        />
        <div v-if="myDeckConfirmed" class="waiting-for-opponent">
          <div class="wait-spinner"></div>
          <span>{{ t('waiting') }}</span>
        </div>
      </template>
      <!-- Local / Single -->
      <template v-else>
        <div v-if="buildingStep === 1">
          <DeckEditor
            :player-num="1"
            :player-label="t('player1')"
            :element="player1Element!"
            @confirm="handleDeckConfirm(1, $event)"
          />
        </div>
        <div v-else-if="buildingStep === 2">
          <DeckEditor
            :player-num="2"
            :player-label="t('player2')"
            :element="player2Element!"
            @confirm="handleDeckConfirm(2, $event)"
          />
        </div>
      </template>
    </div>

    <!-- Game Board -->
    <div v-else-if="gameStore.gamePhase === 'playing' || replay" class="game-view">
      <!-- Mulligan banner -->
      <div v-if="replay ? replay.mulligan : canShowMulligan" :inert="!!replay" class="mulligan-banner">
        <span class="mb-icon">🔄</span>
        <span class="mb-text">
          <strong>{{ t('noBasic') }}</strong>
        </span>
        <button class="mb-btn" @click="handleMulligan">{{ t('redraw') }}</button>
      </div>

      <!-- Active Player's Full Board -->
      <ActivePlayerBoard
        :player="replay?.player ?? displayMyPlayer"
        :effect="replay?.effect"
        :pending-evolution="gameStore.pendingEvolution"
        :opponent="replay?.opponent ?? displayOpponent"
        :turn-number="replay?.turn ?? gameStore.turnNumber"
        :waiting="replay?.waiting ?? (isBotThinking || !isMyTurn)"
        :muted="isMuted"
        @mute="toggleMute"
        @play-card="handlePlayCard"
        @attack="handleAttack"
        @evolve="handleEvolution"
        @cancel-evolution="handleCancelEvolution"
        @end-turn="handleEndTurn"
      />
    </div>

    <!-- Game Over Screen -->
    <div v-else class="screen">
      <section class="panel results pop">
        <div v-if="!lost" class="confetti"><i v-for="n in 25" :key="n" :style="{ '--n': n }" /></div>
        <AdventureIcon :name="lost ? 'single' : 'cup'" />
        <h1>{{ t(lost ? 'effort' : gameStore.gameMode === 'local' ? 'gameOver' : 'victory') }}</h1>
        <div class="final-score">
          <div v-for="player in [gameStore.player1, gameStore.player2]" :key="player.id">
            <b>{{ player.name }}</b>
            <p>
              {{ '★'.repeat(Math.min(3, player.score)) }}{{ '☆'.repeat(Math.max(0, 3 - player.score)) }}
              {{ player.score }}
            </p>
          </div>
        </div>
        <p class="winner-text">{{ t('wins', { winner }) }}</p>

        <!-- Online mode: rematch flow -->
        <template v-if="isOnline && mpStore.isOnline">
          <div v-if="mpStore.rematchPending" class="rematch-section">
            <p class="rematch-info">{{ t('invite') }}</p>
            <button class="btn btn-primary" @click="handleAcceptRematch">{{ t('rematch') }}</button>
            <button class="btn btn-secondary" @click="resetGame">{{ t('leave') }}</button>
          </div>
          <div v-else-if="mpStore.rematchRequested" class="rematch-section">
            <div class="waiting-indicator">
              <div class="wait-spinner"></div>
              <span>{{ t('waiting') }}</span>
            </div>
            <button class="btn btn-secondary" @click="resetGame">{{ t('leave') }}</button>
          </div>
          <div v-else class="rematch-section">
            <button class="btn btn-primary" @click="handleRequestRematch">{{ t('rematch') }}</button>
            <button class="btn btn-secondary" @click="resetGame">{{ t('leave') }}</button>
          </div>
        </template>

        <!-- Local/single mode: simple play again -->
        <template v-else>
          <button class="btn btn-primary" @click="resetGame">
            {{ t(lost ? 'retry' : 'playAgain') }}
          </button>
        </template>
      </section>
    </div>
    <CardTooltip />
  </div>
</template>
<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGameStore } from './stores/gameStore'
import { useMultiplayerStore } from './stores/multiplayerStore'
import { playBotTurn } from './services/botLogic'
import { peerService } from './services/peerService'
import ActivePlayerBoard from './components/ActivePlayerBoard.vue'
import DeckEditor from './components/DeckEditor.vue'
import CardTooltip from './components/CardTooltip.vue'
import MultiplayerLobby from './components/MultiplayerLobby.vue'
import type { ElementType, Card, Player } from './types'
import AdventureIcon from './components/AdventureIcon.vue'
import AdventureSteps from './components/AdventureSteps.vue'
import { IMPACT_MS } from './services/battleTiming'
import { soundService } from './services/soundService'

const { t, locale } = useI18n({ useScope: 'global' })
const gameStore = useGameStore()
const mpStore = useMultiplayerStore()
const isMuted = ref(soundService.isMuted())
const myDeckConfirmed = ref(false)

function toggleMute() {
  isMuted.value = soundService.toggleMute()
}

// Local state
const player1Element = ref<ElementType | null>(null)
const player2Element = ref<ElementType | null>(null)
const buildingStep = ref(1)
const localSelectionStep = ref(1) // For local 2P: 1 = P1 picks, 2 = P2 picks

const elements: ElementType[] = ['fire', 'water', 'grass', 'electric', 'psychic', 'fighting']

const difficulties = ['easy', 'medium', 'hard'] as const
const modes = ['single', 'local', 'online'] as const
const choosing = ref(false)
const picked = computed(() =>
  isOnline.value
    ? myOnlineElement.value
    : localSelectionStep.value === 1
      ? player1Element.value
      : player2Element.value,
)
const lost = computed(
  () =>
    gameStore.gameMode !== 'local' &&
    winner.value !== (isOnline.value ? gameStore.myPlayer.name : gameStore.player1.name),
)
function back() {
  if (localSelectionStep.value === 2 && gameStore.gameMode === 'single') localSelectionStep.value = 1
  else choosing.value = false
}

function setDifficulty(level: 'easy' | 'medium' | 'hard') {
  gameStore.setBotDifficulty(level)
  soundService.play('click')
}

// Mulligan: only show on turn 1, only for player 1, and only if they can mulligan
const canShowMulligan = computed(() => {
  if (gameStore.gamePhase !== 'playing') return false
  if (!gameStore.isMyTurn || gameStore.turnNumber !== 1) return false
  if (gameStore.currentTurn !== 1) return false
  return gameStore.canMulligan(gameStore.player1)
})

function handleMulligan() {
  soundService.play('click')
  gameStore.performMulligan(1)
  if (isOnline.value && isHost.value) mpStore.broadcastState()
}

watch([() => gameStore.gamePhase, buildingStep, localSelectionStep], () => window.scrollTo(0, 0), {
  flush: 'post',
})
const isOnline = computed(() => gameStore.gameMode === 'online')
const isHost = computed(() => mpStore.isHost)
const isMyTurn = computed(() => gameStore.isMyTurn)
const isBotThinking = computed(() => gameStore.currentTurn === 2 && gameStore.player2.isBot)

const winner = computed(() => gameStore.winner || 'Unknown')

// In online mode, always show "my" board, not "current turn" board
const displayMyPlayer = computed(() => {
  if (isOnline.value) return gameStore.myPlayer
  if (gameStore.gameMode === 'single') return gameStore.player1
  return gameStore.currentPlayer
})
const displayOpponent = computed(() => {
  if (isOnline.value) return gameStore.remotePlayer
  if (gameStore.gameMode === 'single') return gameStore.player2
  return gameStore.opponent
})

// Hold only the visible board during flight. Game rules, saves and networking
// resolve immediately, even when a knockout ends the match or rotates local play.
function snapshot(p: Player) {
  return { ...p, active: p.active && { ...p.active }, hand: [...p.hand], bank: [...p.bank] }
}
const replay = ref<{
  player: Player
  opponent: Player
  turn: number
  mulligan: boolean
  waiting: boolean
  effect: NonNullable<typeof gameStore.activeVfx>
}>()
watch(
  () => gameStore.activeVfx,
  (effect, _, onCleanup) => {
    replay.value = undefined
    if (!effect || gameStore.gamePhase !== 'playing') return
    if (isOnline.value && isHost.value) peerService.send({ type: 'VFX_TRIGGER', payload: { ...effect } })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    replay.value = {
      player: snapshot(displayMyPlayer.value),
      opponent: snapshot(displayOpponent.value),
      turn: gameStore.turnNumber,
      mulligan: canShowMulligan.value,
      waiting: isBotThinking.value || !isMyTurn.value,
      effect,
    }
    const target =
      effect.target === 'player' + replay.value.player.id ? replay.value.player : replay.value.opponent
    const timer = setTimeout(() => {
      if (target.active)
        target.active.currentHp = Math.max(
          0,
          (target.active.currentHp ?? target.active.hp ?? 0) - effect.damage,
        )
    }, IMPACT_MS)
    onCleanup(() => clearTimeout(timer))
  },
  { flush: 'sync' },
)

// --- Mode & Setup ---
function handleOnlineMode() {
  soundService.play('click')
  gameStore.setGameMode('online')
  gameStore.gamePhase = 'lobby'
}

function handleSetMode(mode: 'single' | 'local') {
  soundService.play('click')
  choosing.value = true
  gameStore.setGameMode(mode)
  // Reset element selections when switching modes
  player1Element.value = null
  player2Element.value = null
  localSelectionStep.value = 1
}

function handleLobbyProceed() {
  // Host moves to setup and tells guest to do the same
  gameStore.gamePhase = 'setup'
  peerService.send({ type: 'DECK_PHASE', payload: { hostElement: '' } })
}

function handleLobbyBack() {
  choosing.value = false
  gameStore.setGameMode('local')
  gameStore.gamePhase = 'setup'
  localSelectionStep.value = 1
}

// Online element picking
const myOnlineElement = computed(() => {
  return isHost.value ? player1Element.value : player2Element.value
})
const opponentOnlineElement = computed(() => {
  if (isHost.value) return mpStore.guestElement
  return mpStore.hostElement
})

function selectOnlineElement(element: ElementType) {
  soundService.play('select')
  if (isHost.value) {
    player1Element.value = element
    gameStore.setPlayerElement(1, element)
    // Notify guest of host's element
    peerService.send({ type: 'HOST_READY', payload: { element } })
  } else {
    player2Element.value = element
    gameStore.setPlayerElement(2, element)
    // Send to host
    peerService.send({ type: 'SELECT_ELEMENT', payload: { element } })
  }
}

function selectElement(playerNum: number, element: ElementType) {
  soundService.play('select')
  if (playerNum === 1) {
    player1Element.value = element
    gameStore.setPlayerElement(1, element)
  } else {
    if (isOnline.value && mpStore.isGuest) {
      // Guest sends element choice to host
      player2Element.value = element
      peerService.send({ type: 'SELECT_ELEMENT', payload: { element } })
    } else {
      player2Element.value = element
      gameStore.setPlayerElement(2, element)
    }
  }
}

function goToDeckBuilding() {
  if (isOnline.value) {
    // Online mode: need myOnlineElement AND opponentOnlineElement
    if (!myOnlineElement.value || !opponentOnlineElement.value) return
    // Set both elements properly
    if (isHost.value) {
      player1Element.value = myOnlineElement.value
      player2Element.value = opponentOnlineElement.value
    }
    gameStore.gamePhase = 'deckBuilding'
    if (isHost.value) {
      peerService.send({ type: 'DECK_PHASE', payload: { phase: 'deckBuilding' } })
    }
  } else {
    if (!player1Element.value || !player2Element.value) return
    gameStore.gamePhase = 'deckBuilding'
    buildingStep.value = 1
  }
}

function handleDeckConfirm(playerNum: number, selection: Card[]) {
  gameStore.setCustomDeck(playerNum, selection)
  if (playerNum === 1) {
    if (gameStore.gameMode === 'single') {
      gameStore.setCustomDeck(2, [])
      handleStartGame()
    } else {
      buildingStep.value = 2
    }
  } else {
    handleStartGame()
  }
}

function handleOnlineDeckConfirm(selection: Card[]) {
  myDeckConfirmed.value = true
  if (isHost.value) {
    gameStore.setCustomDeck(1, selection)
    mpStore.hostConfirmDeck()
  } else {
    peerService.send({
      type: 'CONFIRM_DECK',
      payload: { pokemon: JSON.parse(JSON.stringify(selection)) },
    })
  }
}

function handleStartGame() {
  if (!player1Element.value || !player2Element.value) return
  gameStore.startGame()
}

// --- Game Actions (with online forwarding) ---
function handlePlayCard(card: Card) {
  if (isOnline.value && !isMyTurn.value) return
  if (isOnline.value && mpStore.isGuest) {
    // Evolution cards: handle the "pick a target" UI locally on the guest,
    // then send the completed EVOLVE message with both IDs
    if (
      card.type === 'pokemon' &&
      (card.stage === 'stage1' || card.stage === 'stage2' || card.stage === 'VMAX')
    ) {
      // Max 2 evolutions per turn
      if (gameStore.player2.evolutionsThisTurn >= 2) {
        gameStore.logs.unshift(
          `[T${gameStore.turnNumber}] Already evolved 2 times this turn! (max 2 per turn)`,
        )
        soundService.play('error')
        return
      }
      // Check if there's a valid target on the guest's board
      const allBoard = [gameStore.player2.active, ...gameStore.player2.bank].filter(Boolean)
      const validTargets = allBoard.filter((b) => b?.name === card.evolvesFrom)
      if (validTargets.length === 0) {
        gameStore.logs.unshift(
          `[T${gameStore.turnNumber}] Can't evolve! No ${card.evolvesFrom} on the board.`,
        )
        soundService.play('error')
        return
      }
      // If only one valid target, auto-evolve (send directly to host)
      if (validTargets.length === 1) {
        peerService.send({
          type: 'EVOLVE',
          payload: { evolverUniqueId: card.uniqueId!, targetUniqueId: validTargets[0]!.uniqueId! },
        })
        gameStore.player2.evolutionsThisTurn++
        return
      }
      // Multiple targets — let the player pick
      gameStore.pendingEvolution = card
      return
    }
    peerService.send({ type: 'PLAY_CARD', payload: { cardUniqueId: card.uniqueId! } })
    return
  }
  gameStore.playCardFromHand(card)
  if (isOnline.value && isHost.value) mpStore.broadcastState()
}

function handleAttack(index: number) {
  if (isOnline.value && !isMyTurn.value) return
  if (isOnline.value && mpStore.isGuest) {
    peerService.send({ type: 'ATTACK', payload: { attackIndex: index } })
    return
  }
  gameStore.attack(index)
  if (isOnline.value && isHost.value) mpStore.broadcastState()
}

function handleEvolution(target: Card) {
  if (isOnline.value && !isMyTurn.value) return
  if (isOnline.value && mpStore.isGuest) {
    const evolver = gameStore.pendingEvolution
    if (evolver) {
      peerService.send({
        type: 'EVOLVE',
        payload: { evolverUniqueId: evolver.uniqueId!, targetUniqueId: target.uniqueId! },
      })
      // Increment local evolution counter so the 2-per-turn limit works client-side
      gameStore.player2.evolutionsThisTurn++
      // Clear local pending evolution after sending
      gameStore.pendingEvolution = null
    }
    return
  }
  gameStore.evolvePokemon(target)
  if (isOnline.value && isHost.value) mpStore.broadcastState()
}

function handleCancelEvolution() {
  gameStore.cancelEvolution()
}

function handleEndTurn() {
  if (isOnline.value && !isMyTurn.value) return
  if (isOnline.value && mpStore.isGuest) {
    peerService.send({ type: 'END_TURN', payload: {} })
    return
  }
  gameStore.endTurn()
  if (isOnline.value && isHost.value) mpStore.broadcastState()
}

function resetGame() {
  mpStore.disconnect()
  player1Element.value = null
  player2Element.value = null
  myDeckConfirmed.value = false
  localSelectionStep.value = 1
  location.reload()
}

function handleRequestRematch() {
  mpStore.requestRematch()
}

function handleAcceptRematch() {
  mpStore.acceptRematch()
  // Reset local UI state for rematch
  player1Element.value = null
  player2Element.value = null
  myDeckConfirmed.value = false
}

// Watch for rematch reset (when remote side accepts our request)
watch(
  () => gameStore.gamePhase,
  (newPhase, oldPhase) => {
    if (oldPhase === 'ended' && newPhase === 'setup' && isOnline.value) {
      // Rematch was accepted, reset local UI
      player1Element.value = null
      player2Element.value = null
      myDeckConfirmed.value = false
    }
  },
)

function advanceToPlayer2Selection() {
  localSelectionStep.value = 2
}

// Watch for bot turn
watch(
  () => [gameStore.currentTurn, gameStore.gamePhase],
  async ([turn, phase]) => {
    if (phase === 'playing' && turn === 2 && gameStore.player2.isBot && !gameStore.winner) {
      try {
        await playBotTurn(gameStore)
      } catch (e) {
        console.error('Bot turn error:', e)
      }
    }
  },
  { immediate: true },
)

// ===== Persistence =====
const hasSave = ref(gameStore.hasSavedGame())

// Auto-save on every game state change
watch(
  () => [
    gameStore.gamePhase,
    gameStore.turnNumber,
    gameStore.currentTurn,
    gameStore.player1.hand.length,
    gameStore.player1.bank.length,
    gameStore.player1.deck.length,
    gameStore.player2.hand.length,
    gameStore.player2.deck.length,
    gameStore.player1.score,
    gameStore.player2.score,
  ],
  () => {
    if (gameStore.gamePhase === 'playing' && gameStore.gameMode !== 'online') {
      gameStore.saveGame()
    }
    if (gameStore.gamePhase === 'ended') {
      gameStore.clearSavedGame()
    }
  },
)

// Persist settings (difficulty)
watch(
  () => gameStore.botDifficulty,
  (val) => {
    gameStore.saveSettings({ difficulty: val })
  },
)

// Persist mute state
watch(isMuted, (val) => {
  gameStore.saveSettings({ muted: val })
})

// Restore mute on load
const savedSettings = gameStore.loadSettings()
if (savedSettings.locale === 'ar' || savedSettings.locale === 'de' || savedSettings.locale === 'en') {
  locale.value = savedSettings.locale
}
watch(locale, (value) => gameStore.saveSettings({ locale: value }))
if (savedSettings.muted) {
  if (!soundService.isMuted()) soundService.toggleMute()
  isMuted.value = true
}

function resumeGame() {
  soundService.play('start')
  if (gameStore.loadGame()) {
    hasSave.value = false
  }
}

function discardSave() {
  soundService.play('click')
  gameStore.clearSavedGame()
  hasSave.value = false
}
</script>

<style scoped>
.screen .home {
  width: min(90%, 400px);
  gap: clamp(14px, 2.4vh, 24px);
}
.language {
  position: absolute;
  inset-inline-start: 14px;
  top: max(12px, env(safe-area-inset-top));
  border: var(--line);
  background: var(--paper);
  color: var(--ink);
  font:
    bold 16px Outfit,
    Cairo,
    sans-serif;
  min-height: 48px;
  border-radius: 18px;
  padding-inline: 10px;
  box-shadow: 0 3px var(--ink);
}
.sound {
  position: absolute;
  inset-inline-end: 14px;
  top: max(12px, env(safe-area-inset-top));
  padding: 4px;
  border-radius: 50%;
}
.brand {
  padding: 48px 0 12px;
}
.brand svg,
.results svg {
  width: clamp(88px, 16vh, 160px);
  filter: drop-shadow(0 6px 0 #20335438);
}
.brand h1 {
  font-size: clamp(36px, 11vw, 56px);
  line-height: 1;
  text-wrap: balance;
  letter-spacing: 0;
  word-spacing: 0.06em;
  color: var(--sun);
  paint-order: stroke fill;
  -webkit-text-stroke: 7px var(--ink);
  text-shadow:
    0 6px var(--ink),
    0 9px #fff;
  transform: rotate(-4deg);
}
.mode-tab {
  display: flex;
  align-items: center;
  text-align: start;
  gap: 14px;
  padding: 10px 18px;
  font-size: clamp(19px, 5.5vw, 25px);
  border-radius: 24px;
  box-shadow:
    inset 0 5px #fff5,
    var(--shadow);
}
.mode-tab svg {
  width: clamp(50px, 8vh, 76px);
}
.mode-tab b {
  margin-inline-start: auto;
  font-size: 34px;
}
.mode-tab small {
  display: block;
  font:
    600 14px Inter,
    Cairo,
    sans-serif;
}
.single {
  background: var(--sun);
}
.local {
  background: #96ec99;
}
.online {
  background: #c6b0ff;
}
.resume,
.difficulty {
  display: flex;
  gap: 8px;
}
.resume button:first-child,
.difficulty button {
  flex: 1;
}
.difficulty button {
  padding: 6px;
  font-size: 14px;
}
.difficulty [aria-pressed='true'] {
  color: white;
  background: #6645a4;
}
.element-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px 8px;
}
.element-card {
  display: grid;
  justify-items: center;
  position: relative;
  background: linear-gradient(155deg, #fff9, transparent), var(--tone);
  padding: 10px 2px;
  font-size: clamp(14px, 3vw, 18px);
}
.element-card svg {
  width: min(17vw, 80px);
}
.selected {
  animation: pop 0.25s;
  outline: 3px solid var(--plum);
}
.selected span {
  position: absolute;
  top: -8px;
  right: -5px;
  color: white;
  background: var(--ink);
  border-radius: 50%;
  width: 26px;
  height: 26px;
}
.waiting-for-opponent,
.rematch-section,
.results {
  display: grid;
  gap: 12px;
  text-align: center;
}
.final-score {
  display: flex;
  justify-content: space-evenly;
  font-size: 20px;
}
.final-score p {
  color: #694893;
  font-weight: bold;
}
.results svg {
  margin: auto;
}
.waiting-for-opponent,
.mulligan-banner {
  padding: 14px;
  background: var(--paper);
}
.mulligan-banner {
  display: flex;
  align-items: center;
  gap: 8px;
}
.confetti {
  position: fixed;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.confetti i {
  position: absolute;
  left: calc(var(--n) * 3.9%);
  top: -24px;
  width: 10px;
  height: 20px;
  background: hsl(calc(var(--n) * 65deg) 90% 60%);
  animation: rain 1.6s calc(mod(var(--n), 6) * 0.1s) ease-in forwards;
}
@keyframes rain {
  to {
    transform: translateY(110vh) rotate(600deg);
  }
}
</style>

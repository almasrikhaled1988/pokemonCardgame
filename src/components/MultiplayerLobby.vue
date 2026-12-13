<template>
  <div class="lobby-screen screen">
    <div class="lobby-card panel">
      <h1 class="lobby-title"><AdventureIcon name="online" /> {{ t('lobby') }}</h1>

      <!-- Lobby connection status -->
      <div class="lobby-status" :class="{ connected: lobbyConnected, disconnected: !lobbyConnected }">
        <span class="ls-dot"></span>
        <span>{{ lobbyConnected ? t('onlineReady') : t('connecting') }}</span>
      </div>

      <!-- Available Rooms List -->
      <div v-if="!multiplayerStore.playerRole" class="rooms-section">
        <div class="rooms-header">
          <h2 class="rooms-title">{{ t('rooms') }}</h2>
          <button class="btn-refresh" @click="refreshRooms" :aria-label="t('refresh')">↻</button>
        </div>

        <div v-if="rooms.length === 0" class="no-rooms">
          <span>{{ t('empty') }}</span>
        </div>

        <div v-else class="rooms-list">
          <div
            v-for="room in rooms"
            :key="room.code"
            class="room-item"
            @click="handleJoinFromLobby(room.code)"
          >
            <div class="room-host">
              <span class="room-host-icon">👤</span>
              <span class="room-host-name">{{ room.hostName }}</span>
            </div>
            <div class="room-meta">
              <span class="room-code-mini">{{ room.code }}</span>
              <span class="room-time">{{ formatTime(room.createdAt) }}</span>
            </div>
            <button class="btn-join-room">{{ t('join') }}</button>
          </div>
        </div>

        <!-- Actions: Create Room or Manual Join -->
        <div class="lobby-actions">
          <button class="btn-create-room" @click="handleCreateRoom">
            <AdventureIcon name="cards" /> {{ t('create') }}
          </button>
          <button class="btn-manual-join" @click="showManualJoin = true" v-if="!showManualJoin">
            <AdventureIcon name="local" /> {{ t('join') }}
          </button>
        </div>

        <!-- Manual code join fallback -->
        <div v-if="showManualJoin" class="join-input-section">
          <div class="input-wrapper">
            <input
              v-model="joinCode"
              type="text"
              :placeholder="t('code')"
              dir="ltr"
              class="room-input"
              maxlength="8"
              @keyup.enter="handleManualJoin"
              autofocus
            />
            <button class="btn-join" @click="handleManualJoin" :disabled="!joinCode.trim()">
              {{ t('join') }}
            </button>
          </div>
          <button class="btn-back-small" @click="showManualJoin = false">{{ t('cancel') }}</button>
        </div>
      </div>

      <!-- Host: Waiting for guest -->
      <div v-if="multiplayerStore.isHost && !multiplayerStore.isOnline" class="waiting-section">
        <div class="room-code-display">
          <span class="code-label">{{ t('code') }}</span>
          <button class="code-value" dir="ltr" @click="copyCode">{{ multiplayerStore.roomCode }}</button>
          <span class="code-copy-hint">{{ copied ? t('copied') : t('copy') }}</span>
        </div>
        <div class="waiting-indicator">
          <div class="spinner"></div>
          <span>{{ t('waiting') }}</span>
        </div>
        <button class="btn-cancel" @click="handleCancelRoom">{{ t('cancel') }}</button>
      </div>

      <!-- Host: Guest connected -->
      <div v-if="multiplayerStore.isHost && multiplayerStore.isOnline" class="connected-section">
        <div class="connected-badge">
          <AdventureIcon :name="multiplayerStore.isHost ? 'local' : 'single'" />
          <span class="status-dot connected"></span>
          <span>{{ multiplayerStore.opponentName || 'Player 2' }} · {{ t('onlineReady') }}</span>
        </div>
        <button class="btn-start-match" @click="$emit('proceed')">
          {{ t('chooseElement') }}
        </button>
      </div>

      <!-- Guest: Connected, waiting -->
      <div v-if="multiplayerStore.isGuest && multiplayerStore.isOnline" class="connected-section">
        <div class="connected-badge">
          <AdventureIcon :name="multiplayerStore.isHost ? 'local' : 'single'" />
          <span class="status-dot connected"></span>
          <span>{{ t('onlineReady') }}</span>
        </div>
        <div class="waiting-indicator">
          <div class="spinner"></div>
          <span>{{ t('waiting') }}</span>
        </div>
      </div>

      <!-- Connecting state -->
      <div v-if="multiplayerStore.connectionStatus === 'connecting'" class="connecting-section">
        <div class="spinner large"></div>
        <span>{{ t('connecting') }}</span>
      </div>

      <!-- Error state -->
      <div v-if="multiplayerStore.connectionStatus === 'error'" class="error-section">
        <span class="error-icon">❌</span>
        <span class="error-text">{{ multiplayerStore.errorMessage || 'Connection failed' }}</span>
        <button class="btn-retry" @click="handleRetry">{{ t('retry') }}</button>
      </div>

      <!-- Back button -->
      <button class="btn-back" @click="handleBack">
        {{ t('back') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import AdventureIcon from './AdventureIcon.vue'
import { ref, onMounted, onUnmounted } from 'vue'
import { useMultiplayerStore } from '../stores/multiplayerStore'
import { lobbyService, type LobbyRoom } from '../services/lobbyService'

const { t } = useI18n()
const multiplayerStore = useMultiplayerStore()

const emit = defineEmits<{
  (e: 'proceed'): void
  (e: 'back'): void
}>()

const showManualJoin = ref(false)
const joinCode = ref('')
const copied = ref(false)
const rooms = ref<LobbyRoom[]>([])
const lobbyConnected = ref(false)

// Determine the lobby WebSocket URL based on current location
function getLobbyUrl(): string {
  const loc = window.location
  // In production (HTTPS): use wss:// via /ws path (nginx proxies to lobby server)
  if (loc.protocol === 'https:') {
    return `wss://${loc.host}/ws`
  }
  // In development (HTTP): connect directly to lobby server on port 3002
  return `ws://${loc.hostname}:3002`
}

onMounted(() => {
  lobbyService.onRoomList = (list) => {
    console.log('[MultiplayerLobby] Received room list:', list.length, 'rooms')
    rooms.value = list
  }
  lobbyService.onConnected = () => {
    lobbyConnected.value = true
  }
  lobbyService.onDisconnected = () => {
    lobbyConnected.value = false
  }
  lobbyService.onGuestJoining = () => {
    // The PeerJS connection handles the actual connection notification
    // This is just an early heads-up from the lobby
  }
  lobbyService.onJoinSuccess = async (data) => {
    console.log('[MultiplayerLobby] Join success, connecting to PeerJS room:', data.code)
    // Guest received the room code from lobby — now connect via PeerJS
    await multiplayerStore.joinRoom(data.code)
  }
  lobbyService.onError = (message) => {
    console.error('[Lobby] Error:', message)
  }

  // Connect if not already connected
  if (!lobbyService.isConnected) {
    lobbyService.connect(getLobbyUrl())
  } else {
    lobbyConnected.value = true
  }
})

onUnmounted(() => {
  // Don't disconnect lobby on unmount — let it stay for the session
  // lobbyService.disconnect()
})

async function handleCreateRoom() {
  // Make sure lobby is connected
  if (!lobbyService.isConnected) {
    lobbyService.connect(getLobbyUrl())
    // Wait briefly for connection
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  // Create PeerJS room first
  await multiplayerStore.createRoom()
  // Then register it in the lobby so other players can see it (use the PeerJS room code)
  if (multiplayerStore.roomCode) {
    console.log(
      '[MultiplayerLobby] Registering room in lobby:',
      multiplayerStore.roomCode,
      'connected:',
      lobbyService.isConnected,
    )
    lobbyService.createRoom('Player 1', multiplayerStore.roomCode)
  } else {
    console.error('[MultiplayerLobby] No room code after createRoom!')
  }
}

async function handleJoinFromLobby(code: string) {
  // Tell the lobby we're joining (removes room from list)
  lobbyService.joinRoom(code, 'Player 2')
  // The actual PeerJS connection happens in onJoinSuccess callback
}

async function handleManualJoin() {
  if (!joinCode.value.trim()) return
  await multiplayerStore.joinRoom(joinCode.value.trim())
}

function handleCancelRoom() {
  lobbyService.cancelRoom()
  multiplayerStore.disconnect()
}

function copyCode() {
  if (multiplayerStore.roomCode) {
    navigator.clipboard.writeText(multiplayerStore.roomCode)
    copied.value = true
    setTimeout(() => {
      copied.value = false
    }, 2000)
  }
}

function refreshRooms() {
  // Reconnect briefly to get fresh list
  if (!lobbyService.isConnected) {
    lobbyService.connect(getLobbyUrl())
  }
}

function formatTime(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ago`
}

function handleRetry() {
  multiplayerStore.disconnect()
  showManualJoin.value = false
  joinCode.value = ''
}

function handleBack() {
  lobbyService.cancelRoom()
  multiplayerStore.disconnect()
  emit('back')
}
</script>

<style scoped>
.lobby-card {
  width: min(100%, 520px);
  margin: auto;
  display: grid;
  gap: 14px;
}
.lobby-title svg {
  width: 64px;
}
.rooms-section,
.lobby-actions,
.waiting-section,
.connected-section,
.join-input-section,
.room-code-display,
.rooms-list {
  display: grid;
  gap: 14px;
}
.rooms-header,
.input-wrapper,
.room-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.room-input {
  flex: 1;
  min-width: 100px;
}
.room-meta {
  display: grid;
}
.room-item {
  background: #d6f1ff;
  padding: 10px;
  border-radius: 20px;
  cursor: pointer;
}
.lobby-status,
.connected-badge {
  background: #ffe5a0;
  padding: 8px;
  border-radius: 16px;
  font-weight: bold;
}
.connected,
.connected-badge {
  background: #adf1b6;
}
.lobby-actions button {
  font-size: 20px;
}
.btn-manual-join {
  background: #cbb6ff;
}
.code-value {
  font-size: clamp(22px, 6vw, 36px);
  letter-spacing: 2px;
  background: #d6f1ff;
}
.error-section {
  display: grid;
  gap: 8px;
  overflow-wrap: anywhere;
}
</style>

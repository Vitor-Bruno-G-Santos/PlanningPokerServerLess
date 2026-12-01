<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import LobbyTemplate from '@/components/templates/LobbyTemplate.vue';
import AppLogo from '@/components/atoms/AppLogo.vue';
import BaseButton from '@/components/atoms/BaseButton.vue';
import BaseInput from '@/components/atoms/BaseInput.vue';
import CardValueGlyph from '@/components/atoms/CardValueGlyph.vue';
import DeckManagerPanel, {
  type DeckModalMode,
} from '@/components/organisms/DeckManagerPanel.vue';
import { useTheme } from '@/composables/useTheme';
import {
  claimHostTabLock,
  clearHostRoomState,
  clearJoinedRoom,
  generateRoomCode,
  getOrCreateHostToken,
  getOrCreatePlayerId,
  getSavedPlayerName,
  getSavedSpectatorFlag,
  listSavedHostRooms,
  loadCustomDecks,
  markJoinedRoom,
  saveHostRoomState,
  savePlayerName,
  saveSpectatorFlag,
  type CustomDeck,
} from '@/utils/storage';
import {
  DECK_PRESETS,
  DEFAULT_DECK,
  type RoomState,
  type StoryTask,
  type VoteValue,
} from '@shared/types';

const router = useRouter();
const { theme, toggleTheme } = useTheme();

const hostName = ref(getSavedPlayerName());
const isAnonymousRoom = ref(false);
const sessionName = ref('');
const initialTasksText = ref('');

const customDecks = ref<CustomDeck[]>(loadCustomDecks());
const selectedDeckId = ref<string>(
  customDecks.value[0]?.id ?? DECK_PRESETS[0].id
);
const previewHighlightedCard = ref<VoteValue>('2');

const isDeckModalOpen = ref(false);
const deckModalMode = ref<DeckModalMode>('create');

function openCreateDeckModal() {
  deckModalMode.value = 'create';
  isDeckModalOpen.value = true;
}

function openManageDecksModal() {
  deckModalMode.value = 'manage';
  isDeckModalOpen.value = true;
}

const joinName = ref(getSavedPlayerName());
const roomCodeInput = ref('');
const joinAsSpectator = ref(getSavedSpectatorFlag());
const createError = ref('');
const sessionNameError = ref('');
const tasksListError = ref('');
const joinError = ref('');

const savedHostRooms = ref<RoomState[]>([]);

const allAvailableDecks = computed(() => {
  const customItems = customDecks.value.map((d) => ({
    id: d.id,
    name: d.name,
    cards: d.cards,
    isCustom: true,
  }));
  const presetItems = DECK_PRESETS.map((p) => ({
    id: p.id,
    name: p.label.split(' (')[0],
    cards: [...p.cards],
    isCustom: false,
  }));
  return [...customItems, ...presetItems];
});

const activeSelectedDeck = computed(() => {
  return (
    allAvailableDecks.value.find((d) => d.id === selectedDeckId.value) ??
    allAvailableDecks.value[0] ?? {
      id: 'fibonacci',
      name: 'Fibonacci',
      cards: [...DEFAULT_DECK],
      isCustom: false,
    }
  );
});

const parsedTasksCount = computed(() => {
  return initialTasksText.value
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0).length;
});

function refreshSavedHostRooms() {
  savedHostRooms.value = listSavedHostRooms();
}

function handleDecksUpdated(updated: CustomDeck[]) {
  customDecks.value = updated;
  if (!allAvailableDecks.value.some((d) => d.id === selectedDeckId.value)) {
    selectedDeckId.value = allAvailableDecks.value[0]?.id ?? 'fibonacci';
  }
}

function handleSelectDeckFromManager(payload: {
  id: string;
  name: string;
  cards: VoteValue[];
}) {
  customDecks.value = loadCustomDecks();
  selectedDeckId.value = payload.id;
}

onMounted(() => {
  refreshSavedHostRooms();
  customDecks.value = loadCustomDecks();
});

function handleCreateRoom() {
  const cleanName = isAnonymousRoom.value ? 'Anônimo' : hostName.value.trim();
  const cleanSession = sessionName.value.trim();
  const lines = initialTasksText.value
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  createError.value =
    !isAnonymousRoom.value && !cleanName
      ? 'Preenchimento obrigatório'
      : '';
  sessionNameError.value = !cleanSession
    ? 'Preenchimento obrigatório'
    : '';
  tasksListError.value =
    lines.length === 0 ? 'Preenchimento obrigatório' : '';

  if (createError.value || sessionNameError.value || tasksListError.value) {
    return;
  }

  const roomId = generateRoomCode(6);
  const playerId = getOrCreatePlayerId();
  if (!isAnonymousRoom.value) {
    savePlayerName(cleanName);
  }
  saveSpectatorFlag(false);

  const taskTitles = lines;

  const tasks: StoryTask[] = taskTitles.map((title, idx) => ({
    id: crypto.randomUUID(),
    title,
    status: idx === 0 ? 'voting' : 'pending',
    finalEstimate: null,
  }));

  const firstTask = tasks[0];
  const deck = [...activeSelectedDeck.value.cards];

  const initialRoomState: RoomState = {
    roomId,
    sessionName: cleanSession,
    storyTitle: firstTask.title,
    activeTaskId: firstTask.id,
    tasks,
    deck,
    revealed: false,
    isAnonymous: isAnonymousRoom.value,
    hostId: playerId,
    updatedAt: Date.now(),
    players: {
      [playerId]: {
        id: playerId,
        name: cleanName,
        isSpectator: false,
        isHost: true,
        connected: true,
        hasVoted: false,
        vote: null,
      },
    },
  };

  getOrCreateHostToken(roomId);
  saveHostRoomState(roomId, initialRoomState);
  claimHostTabLock(roomId);
  markJoinedRoom(roomId);

  router.push({
    name: 'room',
    params: { roomId },
  });
}

function handleResumeHostRoom(roomId: string) {
  claimHostTabLock(roomId);
  markJoinedRoom(roomId);
  router.push({
    name: 'room',
    params: { roomId },
  });
}

function handleDeleteSavedRoom(roomId: string) {
  clearHostRoomState(roomId);
  refreshSavedHostRooms();
}

function handleJoinRoom() {
  const cleanCode = roomCodeInput.value.trim().toUpperCase();
  const cleanName = joinName.value.trim();

  if (!cleanCode) {
    joinError.value = 'Digite o código da sala';
    return;
  }

  joinError.value = '';
  saveSpectatorFlag(joinAsSpectator.value);

  if (cleanName) {
    savePlayerName(cleanName);
    markJoinedRoom(cleanCode);
  } else {
    clearJoinedRoom(cleanCode);
  }

  router.push({
    name: 'room',
    params: { roomId: cleanCode },
  });
}
</script>

<template>
  <LobbyTemplate>
    <div class="w-full flex flex-col gap-8">
      <!-- Top Bar -->
      <header
        class="w-full pb-6 flex flex-wrap items-center justify-between gap-4 border-b"
        style="border-color: var(--border-card);"
      >
        <div class="flex flex-wrap items-center gap-6">
          <AppLogo size="md" />

          <div
            class="hidden sm:block w-px h-8"
            style="background-color: var(--border-card);"
          />

          <div class="flex items-center gap-2">
            <h1
              class="text-base sm:text-lg font-medium"
              style="color: var(--text-secondary);"
            >
              Criar ou entrar em sala
            </h1>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <BaseButton
            type="button"
            variant="outline"
            size="sm"
            @click="toggleTheme"
          >
            <template v-if="theme === 'dark'">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="5"></circle>
                <line x1="12" y1="1" x2="12" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="23"></line>
                <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
                <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
                <line x1="1" y1="12" x2="3" y2="12"></line>
                <line x1="21" y1="12" x2="23" y2="12"></line>
                <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
                <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
              </svg>
              <span>Modo claro</span>
            </template>
            <template v-else>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
              </svg>
              <span>Modo escuro</span>
            </template>
          </BaseButton>
        </div>
      </header>

      <!-- Main Split Grid: Criar Sala vs Entrar em Sala + Salas Salvas -->
      <div class="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <!-- Left Card (7 cols): Criar Sala como Host -->
        <section
          class="lg:col-span-7 rounded-xl p-6 flex flex-col justify-between gap-6"
          style="
            background-color: var(--surface-card);
            border: 1px solid var(--border-card);
            box-shadow: var(--shadow-card);
          "
        >
          <div class="flex flex-col gap-5">
            <div
              class="pb-4 border-b flex flex-col gap-1"
              style="border-color: var(--border-card);"
            >
              <span
                class="text-xs font-medium"
                style="font-family: var(--font-mono); color: var(--secondary);"
              >
                Organizador
              </span>
              <h2
                class="text-xl font-semibold"
                style="font-family: var(--font-display);"
              >
                Criar sala
              </h2>
              <p
                class="text-sm"
                style="color: var(--text-secondary);"
              >
                Configure o baralho de voto e a lista de tasks da sprint
              </p>
            </div>

            <form
              id="create-room-form"
              class="flex flex-col gap-4"
              @submit.prevent="handleCreateRoom"
            >
              <div
                class="grid grid-cols-1 gap-4"
                :class="{ 'sm:grid-cols-2': !isAnonymousRoom }"
              >
                <BaseInput
                  v-if="!isAnonymousRoom"
                  id="create-host-name"
                  v-model="hostName"
                  label="Seu nome (host)"
                  placeholder="Ex: Vitor Bruno"
                  required
                  :error="createError"
                  @update:model-value="createError = ''"
                />

                <BaseInput
                  id="create-session-name"
                  v-model="sessionName"
                  label="Nome da sprint ou sessão"
                  placeholder="Ex: Sprint 42: Checkout Pix"
                  required
                  :error="sessionNameError"
                  @update:model-value="sessionNameError = ''"
                />
              </div>

              <!-- Checkbox Sala Anônima -->
              <label
                for="create-anonymous-room"
                class="ds-checkbox-row w-full flex items-center gap-3 px-3 py-2 text-xs cursor-pointer transition-colors select-none"
              >
                <input
                  id="create-anonymous-room"
                  v-model="isAnonymousRoom"
                  type="checkbox"
                  class="sr-only"
                />
                <span
                  class="ds-checkbox-box"
                  :class="{ checked: isAnonymousRoom }"
                  aria-hidden="true"
                >
                  <svg
                    v-if="isAnonymousRoom"
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                </span>
                <span>
                  Sala anônima (oculta nomes dos participantes e não pede nome ao entrar)
                </span>
              </label>

              <!-- Sistema de Voto (Baralho da Sala) -->
              <div class="flex flex-col gap-2">
                <div class="flex items-center justify-between">
                  <label
                    for="select-room-deck"
                    class="text-xs font-medium"
                    style="color: var(--text-secondary);"
                  >
                    Baralho da sala
                  </label>
                  <button
                    type="button"
                    class="text-xs font-medium cursor-pointer hover:underline"
                    style="color: var(--secondary);"
                    @click="openManageDecksModal"
                  >
                    Gerenciar baralhos
                  </button>
                </div>

                <div class="flex items-center gap-2">
                  <select
                    id="select-room-deck"
                    v-model="selectedDeckId"
                    class="ds-select flex-1 min-w-0 px-3 py-2 text-sm cursor-pointer focus:outline-none"
                  >
                    <optgroup
                      v-if="customDecks.length > 0"
                      label="Meus baralhos salvos"
                    >
                      <option
                        v-for="deck in customDecks"
                        :key="deck.id"
                        :value="deck.id"
                      >
                        {{ deck.name }} ({{ deck.cards.join(', ') }})
                      </option>
                    </optgroup>
                    <optgroup label="Baralhos padrão">
                      <option
                        v-for="preset in DECK_PRESETS"
                        :key="preset.id"
                        :value="preset.id"
                      >
                        {{ preset.label }}
                      </option>
                    </optgroup>
                  </select>

                  <BaseButton
                    type="button"
                    variant="outline"
                    size="md"
                    @click="openCreateDeckModal"
                  >
                    + Baralho
                  </BaseButton>
                </div>

                <!-- Mini Poker Cards Preview -->
                <div
                  class="rounded-lg p-3 flex flex-col gap-2 mt-1"
                  style="
                    background-color: var(--surface-subtle);
                    border: 1px solid var(--border-card);
                  "
                >
                  <div
                    class="flex items-center justify-between text-xs tabular-nums"
                    style="font-family: var(--font-mono); color: var(--text-secondary);"
                  >
                    <span>
                      {{ activeSelectedDeck.name }}
                    </span>
                    <span style="color: var(--text-muted);">
                      {{ activeSelectedDeck.cards.length }} cartas
                    </span>
                  </div>

                  <div class="ds-cards-scroll flex items-center gap-2 overflow-x-auto pt-1 pb-2">
                    <button
                      v-for="card in activeSelectedDeck.cards"
                      :key="card"
                      type="button"
                      class="mini-poker-card shrink-0 cursor-pointer transition-[transform,border-color] duration-150"
                      :class="{
                        active: previewHighlightedCard === card,
                      }"
                      @click="previewHighlightedCard = card"
                    >
                      <span class="c-top">
                        <CardValueGlyph :value="card" :icon-size="8" />
                      </span>
                      <CardValueGlyph :value="card" :icon-size="16" />
                      <span class="c-bot">
                        <CardValueGlyph :value="card" :icon-size="8" />
                      </span>
                    </button>

                    <!-- Carta virada (Back face preview) -->
                    <div
                      class="mini-poker-card back shrink-0"
                      title="Verso da carta"
                    >
                      &lt;♠&gt;
                    </div>
                  </div>
                </div>
              </div>

              <!-- Lista de Tasks para Votacao -->
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between">
                  <label
                    for="create-tasks-list"
                    class="text-xs font-medium"
                    style="color: var(--text-secondary);"
                  >
                    Tasks para votação (1 por linha)<span
                      class="ml-1"
                      style="color: var(--danger);"
                    >*</span>
                  </label>
                  <span
                    class="text-xs tabular-nums"
                    style="font-family: var(--font-mono); color: var(--text-muted);"
                  >
                    {{ parsedTasksCount }}
                    {{ parsedTasksCount === 1 ? 'task' : 'tasks' }}
                  </span>
                </div>
                <textarea
                  id="create-tasks-list"
                  v-model="initialTasksText"
                  rows="3"
                  placeholder="US-104: Checkout Pix com QR Code dinâmico&#10;US-105: Webhook de confirmação de pagamento"
                  class="ds-textarea w-full px-3 py-2 text-xs focus:outline-none resize-none"
                  @input="tasksListError = ''"
                />
                <p
                  v-if="tasksListError"
                  class="text-xs font-medium"
                  style="color: var(--danger);"
                >
                  {{ tasksListError }}
                </p>
              </div>
            </form>
          </div>

          <div class="pt-2">
            <BaseButton
              type="submit"
              form="create-room-form"
              variant="primary"
              size="lg"
              full-width
            >
              Criar sala
            </BaseButton>
          </div>
        </section>

        <!-- Right Column (5 cols): Entrar em uma Sala + Sessões Recentes -->
        <div class="lg:col-span-5 flex flex-col gap-6 justify-between">
          <!-- Card 2: Entrar em uma Sala -->
          <section
            class="rounded-xl p-6 flex flex-col justify-between gap-6 flex-1"
            style="
              background-color: var(--surface-card);
              border: 1px solid var(--border-card);
              box-shadow: var(--shadow-card);
            "
          >
            <div class="flex flex-col gap-5">
              <div
                class="pb-4 border-b flex flex-col gap-1"
                style="border-color: var(--border-card);"
              >
                <span
                  class="text-xs font-medium"
                  style="font-family: var(--font-mono); color: var(--secondary);"
                >
                  Participante
                </span>
                <h2
                  class="text-xl font-semibold"
                  style="font-family: var(--font-display);"
                >
                  Entrar em uma sala
                </h2>
                <p
                  class="text-sm"
                  style="color: var(--text-secondary);"
                >
                  Informe o código compartilhado pelo organizador
                </p>
              </div>

              <form
                id="join-room-form"
                class="flex flex-col gap-4"
                @submit.prevent="handleJoinRoom"
              >
                <BaseInput
                  id="join-room-code"
                  v-model="roomCodeInput"
                  label="Código da sala (6 caracteres)"
                  placeholder="A7K9X2"
                  :maxlength="12"
                  mono
                  :error="joinError"
                />

                <BaseInput
                  id="join-player-name-lobby"
                  v-model="joinName"
                  label="Seu nome na mesa (opcional em salas anônimas)"
                  placeholder="Ex: Gustavo Villa"
                />

                <!-- Toggle Espectador -->
                <button
                  type="button"
                  class="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors"
                  style="
                    background-color: var(--surface-subtle);
                    border: 1px solid var(--border-card);
                    color: var(--text-secondary);
                  "
                  @click="joinAsSpectator = !joinAsSpectator"
                >
                  <span>Entrar apenas como espectador (não vota)</span>
                  <span
                    class="w-9 h-5 rounded-full p-0.5 flex items-center transition-colors"
                    :style="{
                      backgroundColor: joinAsSpectator
                        ? 'var(--secondary)'
                        : 'var(--border-card)',
                      justifyContent: joinAsSpectator ? 'flex-end' : 'flex-start',
                    }"
                  >
                    <span
                      class="w-4 h-4 rounded-full"
                      style="background-color: var(--color-primary);"
                    />
                  </span>
                </button>
              </form>
            </div>

            <div class="pt-2">
              <BaseButton
                type="submit"
                form="join-room-form"
                variant="primary"
                size="lg"
                full-width
              >
                Entrar na sala
              </BaseButton>
            </div>
          </section>

          <!-- Card 3: Sessoes Recentes no Navegador (Host) -->
          <section
            class="rounded-xl p-6 flex flex-col gap-3"
            style="
              background-color: var(--surface-card);
              border: 1px solid var(--border-card);
              box-shadow: var(--shadow-card);
            "
          >
            <div class="flex items-center justify-between">
              <span
                class="text-sm font-medium"
                style="color: var(--text-primary);"
              >
                Sessões recentes
              </span>
              <span
                class="text-xs tabular-nums"
                style="font-family: var(--font-mono); color: var(--text-muted);"
              >
                {{ savedHostRooms.length }}
                {{ savedHostRooms.length === 1 ? 'sala' : 'salas' }}
              </span>
            </div>

            <div
              v-if="savedHostRooms.length === 0"
              class="rounded-lg px-4 py-3 text-xs"
              style="
                background-color: var(--surface-subtle);
                border: 1px solid var(--border-card);
                color: var(--text-secondary);
              "
            >
              Nenhuma sala de host salva neste navegador. Quando você criar uma sala, ela ficará disponível aqui para retomada rápida.
            </div>

            <div v-else class="flex flex-col gap-2 max-h-44 overflow-y-auto">
              <div
                v-for="room in savedHostRooms"
                :key="room.roomId"
                class="flex items-center justify-between gap-3 rounded-lg px-3 py-2"
                style="
                  background-color: var(--surface-subtle);
                  border: 1px solid var(--border-card);
                "
              >
                <div class="flex flex-col min-w-0 gap-0.5">
                  <div class="flex items-center gap-2">
                    <span
                      class="text-xs font-semibold tabular-nums"
                      style="font-family: var(--font-mono); color: var(--secondary);"
                    >
                      #{{ room.roomId }}
                    </span>
                    <span
                      class="text-xs tabular-nums"
                      style="font-family: var(--font-mono); color: var(--text-muted);"
                    >
                      {{ room.tasks?.length || 0 }} tasks
                    </span>
                  </div>
                  <span
                    class="text-xs truncate"
                    style="color: var(--text-secondary);"
                  >
                    {{ room.sessionName || room.storyTitle }}
                  </span>
                </div>

                <div class="flex items-center gap-2 shrink-0">
                  <BaseButton
                    size="sm"
                    variant="outline"
                    @click="handleResumeHostRoom(room.roomId)"
                  >
                    Retomar
                  </BaseButton>
                  <button
                    type="button"
                    title="Remover sala salva"
                    aria-label="Remover sala salva"
                    class="w-7 h-7 inline-flex items-center justify-center rounded-md text-xs cursor-pointer transition-colors hover:text-rose-400"
                    style="
                      background-color: var(--surface-card);
                      border: 1px solid var(--border-card);
                      color: var(--text-muted);
                    "
                    @click="handleDeleteSavedRoom(room.roomId)"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <!-- Modal de Baralho -->
      <DeckManagerPanel
        :open="isDeckModalOpen"
        :mode="deckModalMode"
        :selected-deck-id="selectedDeckId"
        @close="isDeckModalOpen = false"
        @select-deck="handleSelectDeckFromManager"
        @decks-updated="handleDecksUpdated"
      />
    </div>
  </LobbyTemplate>
</template>

<style scoped>
.ds-select,
.ds-textarea {
  background-color: var(--surface-input);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-md);
  color: var(--text-primary);
}

.ds-textarea {
  font-family: var(--font-mono);
  line-height: 1.55;
}

.ds-select:focus,
.ds-textarea:focus {
  border-color: var(--secondary);
  box-shadow: 0 0 0 2px var(--secondary-soft);
}

.ds-checkbox-row {
  background-color: var(--surface-subtle);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-md);
  color: var(--text-secondary);
}

.ds-checkbox-row:hover {
  border-color: var(--secondary);
}

.ds-checkbox-box {
  width: 16px;
  height: 16px;
  border-radius: var(--radius-sm);
  background-color: var(--surface-input);
  border: 1px solid var(--border-card);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: background-color 0.15s ease, border-color 0.15s ease;
}

.ds-checkbox-box.checked {
  background-color: var(--btn-primary-bg);
  border-color: var(--btn-primary-bg);
  color: var(--btn-primary-text);
}

.mini-poker-card {
  width: 44px;
  height: 60px;
  background-color: var(--card-bg);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-md);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

.mini-poker-card .c-top {
  position: absolute;
  top: 4px;
  left: 4px;
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 500;
  line-height: 1;
  color: var(--text-muted);
}

.mini-poker-card .c-bot {
  position: absolute;
  bottom: 4px;
  right: 4px;
  font-family: var(--font-mono);
  font-size: 8px;
  font-weight: 500;
  line-height: 1;
  color: var(--text-muted);
}

.mini-poker-card.active {
  border: 1.5px solid var(--card-active-border);
  transform: translateY(-2px);
}

.mini-poker-card.back {
  background-color: #1B253B;
  color: #C5D5EA;
  border-color: #1B253B;
  font-family: var(--font-mono);
  font-size: 10px;
}

.ds-cards-scroll::-webkit-scrollbar {
  height: 6px;
}

.ds-cards-scroll::-webkit-scrollbar-button {
  display: none;
  width: 0;
  height: 0;
}

.ds-cards-scroll::-webkit-scrollbar-track {
  background-color: var(--bg-app);
  border-radius: 999px;
}

.ds-cards-scroll::-webkit-scrollbar-thumb {
  background-color: var(--secondary);
  border-radius: 999px;
}

.ds-cards-scroll::-webkit-scrollbar-thumb:hover {
  background-color: var(--color-primary);
}
</style>

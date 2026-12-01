<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { DEFAULT_DECK } from '@shared/types';
import { usePokerRoom } from '@/composables/usePokerRoom';
import { usePokerStats } from '@/composables/usePokerStats';
import GameRoomTemplate from '@/components/templates/GameRoomTemplate.vue';
import TopNavbar from '@/components/organisms/TopNavbar.vue';
import StoryHeader from '@/components/molecules/StoryHeader.vue';
import PokerTable from '@/components/organisms/PokerTable.vue';
import ResultsPanel from '@/components/organisms/ResultsPanel.vue';
import CardDeckDock from '@/components/organisms/CardDeckDock.vue';
import TaskListPanel from '@/components/organisms/TaskListPanel.vue';
import JoinRoomModal from '@/components/organisms/JoinRoomModal.vue';
import DeckManagerPanel from '@/components/organisms/DeckManagerPanel.vue';
import BaseModal from '@/components/atoms/BaseModal.vue';
import type { VoteValue } from '@shared/types';

const route = useRoute();
const router = useRouter();

const roomIdParam = String(route.params.roomId || 'DEFAULT').toUpperCase();

// Remove qualquer ?role=host da URL para evitar compartilhamento acidental ou tentativa de uso via query string
if (route.query.role !== undefined) {
  router.replace({
    name: 'room',
    params: { roomId: roomIdParam },
    query: {},
  });
}

const {
  roomId,
  playerId,
  playerName,
  isSpectator,
  isHost,
  myVote,
  roomState,
  connectionStatus,
  hostOnline,
  roomClosed,
  roomNotFound,
  lastError,
  needsNamePrompt,
  connect,
  joinRoom,
  leaveRoom,
  castVote,
  toggleSpectator,
  updateDeck,
  addTask,
  selectTask,
  editTask,
  removeTask,
  updateTaskEstimate,
  kickPlayer,
  revealVotes,
  startNewRound,
  closeRoom,
} = usePokerRoom({
  roomId: roomIdParam,
});

const sidebarCollapsed = ref(
  typeof window !== 'undefined' ? window.innerWidth <= 900 : false
);
const isDeckManagerOpen = ref(false);
const isCloseRoomModalOpen = ref(false);
const isAddTaskModalOpen = ref(false);
const newTaskDraft = ref('');

function handleSelectDeckFromManager(payload: {
  id: string;
  name: string;
  cards: VoteValue[];
}) {
  updateDeck(payload.cards);
  isDeckManagerOpen.value = false;
}

watch(roomClosed, (closed) => {
  if (closed) {
    router.push({ name: 'lobby' });
  }
});

const { playersList, activePlayers, stats } = usePokerStats(roomState);

const activeTask = computed(() => {
  const tasks = roomState.value?.tasks ?? [];
  return tasks.find((t) => t.id === roomState.value?.activeTaskId) ?? null;
});

function handleUpdateEstimate(estimate: string) {
  if (!activeTask.value) return;
  updateTaskEstimate(activeTask.value.id, estimate);
}

const hasNextPendingTask = computed(() => {
  const tasks = roomState.value?.tasks ?? [];
  return tasks.some(
    (t) => t.status === 'pending' && t.id !== roomState.value?.activeTaskId
  );
});

const isLastTask = computed(() => {
  const tasks = roomState.value?.tasks ?? [];
  if (tasks.length === 0) return true;
  const activeId = roomState.value?.activeTaskId;
  const currentIndex = tasks.findIndex((t) => t.id === activeId);
  if (currentIndex === -1) {
    return tasks.every((t) => t.status === 'completed');
  }
  if (currentIndex === tasks.length - 1) {
    return true;
  }
  const remainingTasks = tasks.slice(currentIndex + 1);
  return !remainingTasks.some((t) => t.status === 'pending');
});

onMounted(() => {
  connect();
});

function handleModalSubmit(payload: { name: string; isSpectator: boolean }) {
  joinRoom(payload.name, payload.isSpectator);
}

function handleLeaveRoom() {
  leaveRoom();
  router.push({ name: 'lobby' });
}

function handleCloseRoom() {
  closeRoom();
  router.push({ name: 'lobby' });
}

function confirmCloseRoom() {
  isCloseRoomModalOpen.value = false;
  handleCloseRoom();
}

function handleConfirmAddTask() {
  const clean = newTaskDraft.value.trim();
  if (!clean) return;
  addTask(clean, true);
  newTaskDraft.value = '';
  isAddTaskModalOpen.value = false;
}
</script>

<template>
  <GameRoomTemplate>
    <template #navbar>
      <TopNavbar
        :room-id="roomId"
        :session-name="roomState?.sessionName"
        :player-name="playerName"
        :is-host="isHost"
        :is-spectator="isSpectator"
        :connection-status="connectionStatus"
        :host-online="hostOnline"
        @toggle-spectator="toggleSpectator"
        @manage-decks="isDeckManagerOpen = true"
        @leave-room="handleLeaveRoom"
        @request-close-room="isCloseRoomModalOpen = true"
      />
    </template>

    <template #sidebar>
      <TaskListPanel
        :tasks="roomState?.tasks ?? []"
        :active-task-id="roomState?.activeTaskId ?? null"
        :is-host="isHost"
        :collapsed="sidebarCollapsed"
        @add-task="addTask"
        @select-task="selectTask"
        @edit-task="editTask"
        @remove-task="removeTask"
        @toggle-collapse="sidebarCollapsed = !sidebarCollapsed"
      />
    </template>

    <template #header>
      <div class="stage-header-stack">
        <!-- Alerta caso o Host desconecte temporariamente -->
        <div
          v-if="!hostOnline && !isHost && !roomNotFound && roomState"
          class="room-banner warning"
        >
          <span>
            O Host da sala está reconectando. A sala sincronizará automaticamente assim que ele voltar.
          </span>
        </div>

        <div
          v-if="lastError"
          class="room-banner danger"
        >
          {{ lastError }}
        </div>

        <!-- Estado explícito: Sala não encontrada ou já encerrada -->
        <section
          v-if="roomNotFound && !roomState"
          class="room-state-card"
        >
          <span class="modal-tag danger">Sala indisponível</span>
          <h2 class="modal-title">Sala #{{ roomId }} não encontrada</h2>
          <p class="modal-desc">
            Esta sala ainda não foi criada ou já foi encerrada pelo organizador. Verifique o código informado ou crie uma nova sala no Lobby.
          </p>
          <div class="room-state-actions">
            <button
              type="button"
              class="btn-ds btn-primary"
              @click="handleLeaveRoom"
            >
              Voltar ao Lobby
            </button>
          </div>
        </section>

        <!-- Estado explícito: Host offline antes do primeiro snapshot -->
        <section
          v-else-if="!roomState && !hostOnline && !isHost"
          class="room-state-card"
        >
          <span class="modal-tag primary">Aguardando organizador</span>
          <h2 class="modal-title">O Host está offline no momento</h2>
          <p class="modal-desc">
            A sala <strong>#{{ roomId }}</strong> será sincronizada automaticamente assim que o Host reconectar.
          </p>
          <div class="room-state-actions">
            <button
              type="button"
              class="btn-ds btn-outline"
              @click="handleLeaveRoom"
            >
              Voltar ao Lobby
            </button>
          </div>
        </section>

        <StoryHeader
          v-else
          :story-title="roomState?.storyTitle ?? 'Carregando sala...'"
          :is-host="isHost"
          :revealed="roomState?.revealed ?? false"
          :is-anonymous="roomState?.isAnonymous ?? false"
          :total-voted="stats.totalVoted"
          :total-active-players="stats.totalActivePlayers"
          :active-players="activePlayers"
          :deck="roomState?.deck ?? [...DEFAULT_DECK]"
          :is-last-task="isLastTask"
          @reveal-votes="revealVotes"
          @start-new-round="startNewRound"
          @manage-decks="isDeckManagerOpen = true"
          @close-room="isCloseRoomModalOpen = true"
          @add-task="isAddTaskModalOpen = true"
        />
      </div>
    </template>

    <template #results>
      <ResultsPanel
        v-if="roomState"
        :stats="stats"
        :revealed="roomState?.revealed ?? false"
        :is-anonymous="roomState?.isAnonymous ?? false"
        :is-host="isHost"
        :final-estimate="activeTask?.finalEstimate ?? null"
        @update-estimate="handleUpdateEstimate"
      />
    </template>

    <template #table>
      <PokerTable
        v-if="roomState"
        :players="playersList"
        :current-player-id="playerId"
        :revealed="roomState?.revealed ?? false"
        :is-host="isHost"
        :is-anonymous="roomState?.isAnonymous ?? false"
        :total-voted="stats.totalVoted"
        :total-active-players="stats.totalActivePlayers"
        :has-next-pending-task="hasNextPendingTask"
        @kick-player="kickPlayer"
      />
    </template>

    <template #dock>
      <CardDeckDock
        v-if="roomState"
        :selected-vote="myVote"
        :deck="roomState?.deck ?? [...DEFAULT_DECK]"
        :is-host="isHost"
        :disabled="(roomState?.revealed ?? false) || (!hostOnline && !isHost)"
        :is-spectator="isSpectator"
        :sidebar-collapsed="sidebarCollapsed"
        @select-vote="castVote"
        @update-deck="updateDeck"
      />
    </template>

    <template #modals>
      <JoinRoomModal
        :open="needsNamePrompt"
        :room-id="roomId"
        :initial-name="playerName"
        @submit="handleModalSubmit"
      />

      <DeckManagerPanel
        v-if="isHost"
        :open="isDeckManagerOpen"
        mode="manage"
        :current-room-cards="roomState?.deck ?? [...DEFAULT_DECK]"
        @close="isDeckManagerOpen = false"
        @select-deck="handleSelectDeckFromManager"
      />

      <!-- Modal de Confirmação: Encerrar Sala (Host) -->
      <BaseModal
        :open="isCloseRoomModalOpen"
        tag="Ação irreversível"
        title="Encerrar esta sala?"
        variant="danger"
        title-id="page-close-modal-title"
        @close="isCloseRoomModalOpen = false"
      >
        <p>
          Ao encerrar a sala <strong>#{{ roomId }}</strong>, a sessão será finalizada imediatamente e todos os participantes conectados serão desconectados.
        </p>
        <template #actions>
          <button
            type="button"
            class="btn-ds btn-outline"
            @click="isCloseRoomModalOpen = false"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="btn-ds btn-danger-solid"
            @click="confirmCloseRoom"
          >
            Encerrar sala
          </button>
        </template>
      </BaseModal>

      <!-- Modal: Adicionar Task (Host) -->
      <BaseModal
        :open="isAddTaskModalOpen"
        tag="Nova task"
        title="Adicionar task para votação"
        title-id="page-add-task-modal-title"
        @close="isAddTaskModalOpen = false"
      >
        <p class="modal-desc-mb">
          Insira o nome ou código da task para a equipe estimar nesta rodada
        </p>
        <form
          id="page-add-task-form"
          class="modal-form"
          @submit.prevent="handleConfirmAddTask"
        >
          <div class="field-group">
            <label
              for="page-add-task-input"
              class="field-label"
            >
              Título da task
            </label>
            <input
              id="page-add-task-input"
              v-model="newTaskDraft"
              type="text"
              class="field-input"
              placeholder="Ex: US-106: Autenticação de dois fatores (2FA)"
              maxlength="140"
              autofocus
            />
          </div>
        </form>
        <template #actions>
          <button
            type="button"
            class="btn-ds btn-outline"
            @click="isAddTaskModalOpen = false"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form="page-add-task-form"
            class="btn-ds btn-primary"
            :disabled="!newTaskDraft.trim()"
          >
            Adicionar e votar
          </button>
        </template>
      </BaseModal>
    </template>
  </GameRoomTemplate>
</template>

<style scoped>
.stage-header-stack {
  width: 100%;
  max-width: 960px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.room-banner {
  width: 100%;
  border-radius: var(--radius-md);
  padding: 10px 14px;
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
}

.room-banner.warning {
  background: var(--warning-soft);
  border: 1px solid var(--warning-border);
  color: var(--warning);
}

.room-banner.danger {
  background: var(--danger-soft);
  border: 1px solid var(--danger-border);
  color: var(--danger);
}

.room-state-card {
  width: 100%;
  max-width: 520px;
  background: var(--surface-card);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-lg);
  padding: var(--space-L);
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 12px;
  text-align: left;
  margin-top: 24px;
}

.room-state-actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 8px;
}

.modal-desc-mb {
  margin-bottom: 12px;
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--surface-overlay);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-M);
  z-index: 100;
}

.modal-dialog {
  width: 100%;
  max-width: 440px;
  background: var(--surface-card);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-lg);
  padding: var(--space-L);
  box-shadow: var(--shadow-modal);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.modal-dialog.danger-modal {
  border-color: var(--danger-border);
}

.modal-tag {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
}

.modal-tag.danger {
  color: var(--danger);
}

.modal-tag.primary {
  color: var(--secondary);
}

.modal-title {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.25;
}

.modal-desc {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.modal-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.field-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}

.field-input {
  background: var(--surface-input);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  font-size: 14px;
  color: var(--text-primary);
  font-family: var(--font-body);
  transition: border-color 0.15s ease;
}

.field-input:focus {
  outline: none;
  border-color: var(--secondary);
}

.modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border-card);
}

.btn-ds {
  font-family: var(--font-body);
  font-size: 13px;
  font-weight: 500;
  border-radius: var(--radius-md);
  padding: 8px 14px;
  cursor: pointer;
  transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease, transform 0.15s ease;
  border: 1px solid transparent;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  white-space: nowrap;
  user-select: none;
}

.btn-ds:active {
  transform: scale(0.99);
}

.btn-primary {
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  border-color: var(--btn-primary-bg);
}

.btn-primary:hover:not(:disabled) {
  opacity: 0.92;
}

.btn-primary:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-outline {
  background: var(--surface-card);
  color: var(--text-primary);
  border: 1px solid var(--border-card);
}

.btn-outline:hover {
  border-color: var(--secondary);
  background: var(--surface-subtle);
}

.btn-danger-solid {
  background: var(--danger);
  color: #FFFFFF;
  border: 1px solid var(--danger);
}

.btn-danger-solid:hover {
  filter: brightness(0.93);
}
</style>

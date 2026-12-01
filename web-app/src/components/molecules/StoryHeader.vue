<script setup lang="ts">
import { computed, ref } from 'vue';
import type { Player, VoteValue } from '@shared/types';
import BaseModal from '@/components/atoms/BaseModal.vue';

interface Props {
  storyTitle: string;
  isHost: boolean;
  revealed: boolean;
  isAnonymous?: boolean;
  totalVoted: number;
  totalActivePlayers: number;
  activePlayers?: Player[];
  deck?: VoteValue[];
  isLastTask?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isAnonymous: false,
  activePlayers: () => [],
  deck: () => [],
  isLastTask: false,
});

const emit = defineEmits<{
  revealVotes: [];
  startNewRound: [forceRevoteCurrent: boolean];
  manageDecks: [];
  closeRoom: [];
  addTask: [];
}>();

const isIncompleteModalOpen = ref(false);

const parsedTask = computed(() => {
  const match = props.storyTitle.match(/^([A-Za-z]+-\d+|#\d+)\s*[:\-–]\s*(.+)$/);
  if (match) {
    return {
      code: match[1].toUpperCase(),
      cleanTitle: match[2],
    };
  }
  return {
    code: null,
    cleanTitle: props.storyTitle,
  };
});

const pendingPlayerNames = computed(() => {
  return props.activePlayers
    .filter((p) => !p.hasVoted)
    .map((p) => p.name);
});

const deckSummary = computed(() => {
  if (!props.deck || props.deck.length === 0) {
    return 'Sistema de Voto Padrão';
  }
  return `Baralho da sala (${props.deck.join(', ')})`;
});

function handleRevealClick() {
  if (!props.isHost) return;
  if (props.totalVoted < props.totalActivePlayers) {
    isIncompleteModalOpen.value = true;
    return;
  }
  emit('revealVotes');
}

function confirmForceReveal() {
  isIncompleteModalOpen.value = false;
  emit('revealVotes');
}
</script>

<template>
  <section class="active-task-card">
    <div class="active-task-info">
      <div class="active-task-meta">
        <span class="active-task-tag">
          {{ parsedTask.code ? parsedTask.code : 'Task em votação' }}
        </span>
        <span
          class="vote-counter-badge"
          :class="{
            'all-voted':
              totalActivePlayers > 0 && totalVoted === totalActivePlayers,
          }"
        >
          {{ totalVoted }} de {{ totalActivePlayers }} votaram
        </span>
      </div>

      <h1 class="active-task-title">
        {{ parsedTask.cleanTitle }}
      </h1>

      <div class="active-task-deck-row">
        <p class="active-task-desc">
          {{ deckSummary }}
        </p>
        <button
          v-if="isHost"
          type="button"
          class="btn-ds btn-outline btn-xs"
          @click="emit('manageDecks')"
        >
          Alterar baralho
        </button>
      </div>
    </div>

    <!-- Ações do Host -->
    <div
      v-if="isHost"
      class="active-task-actions"
    >
      <button
        v-if="!revealed"
        type="button"
        class="btn-ds btn-primary btn-lg"
        @click="handleRevealClick"
      >
        Revelar cartas
      </button>

      <template v-else>
        <!-- Última Task -->
        <template v-if="isLastTask">
          <button
            type="button"
            class="btn-ds btn-outline"
            @click="emit('startNewRound', true)"
          >
            Votar novamente
          </button>
          <button
            type="button"
            class="btn-ds btn-danger-outline"
            @click="emit('closeRoom')"
          >
            Encerrar sala
          </button>
          <button
            type="button"
            class="btn-ds btn-primary"
            @click="emit('addTask')"
          >
            Adicionar task
          </button>
        </template>

        <!-- Tasks Anteriores -->
        <template v-else>
          <button
            type="button"
            class="btn-ds btn-outline"
            @click="emit('startNewRound', true)"
          >
            Votar novamente
          </button>
          <button
            type="button"
            class="btn-ds btn-primary"
            @click="emit('startNewRound', false)"
          >
            Próxima task
          </button>
        </template>
      </template>
    </div>

    <!-- Status somente leitura na visão do Player -->
    <div
      v-else
      class="player-round-status"
    >
      <span class="player-round-status-tag">
        {{
          revealed
            ? (isLastTask ? 'Votação concluída' : 'Cartas reveladas')
            : 'Rodada em andamento'
        }}
      </span>
      <span class="player-round-status-main">
        {{
          revealed
            ? (isLastTask ? 'Todas as tasks votadas' : 'Aguardando próxima task')
            : 'Aguardando host revelar'
        }}
      </span>
    </div>
  </section>

  <!-- MODAL DE AVISO: REVELAR CARTAS SEM QUE TODOS TENHAM VOTADO -->
  <BaseModal
    :open="isIncompleteModalOpen"
    tag="Votação em andamento"
    title="Nem todos votaram ainda"
    variant="warning"
    title-id="warn-modal-title"
    @close="isIncompleteModalOpen = false"
  >
    <p>
      Apenas <strong>{{ totalVoted }} de {{ totalActivePlayers }} participantes</strong> escolheram uma carta.
      <template v-if="!isAnonymous && pendingPlayerNames.length > 0">
        <strong>{{ pendingPlayerNames.join(', ') }}</strong> ainda
        {{ pendingPlayerNames.length === 1 ? 'não finalizou' : 'não finalizaram' }} o voto.
      </template>
      <br /><br />
      Deseja revelar as cartas agora mesmo assim?
    </p>
    <template #actions>
      <button
        type="button"
        class="btn-ds btn-outline"
        @click="isIncompleteModalOpen = false"
      >
        Aguardar votos
      </button>
      <button
        type="button"
        class="btn-ds btn-primary"
        @click="confirmForceReveal"
      >
        Revelar agora
      </button>
    </template>
  </BaseModal>
</template>

<style scoped>
.active-task-card {
  width: 100%;
  max-width: 960px;
  background: var(--surface-card);
  border: 2px solid var(--card-active-border);
  border-radius: var(--radius-lg);
  padding: 16px 24px;
  box-shadow: var(--shadow-card);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-M);
  text-align: left;
  flex-shrink: 0;
}

.active-task-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  flex: 1;
}

.active-task-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.active-task-tag {
  font-family: var(--font-mono);
  font-size: 13px;
  font-weight: 700;
  color: var(--secondary);
}

.vote-counter-badge {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 10px;
  border-radius: var(--radius-sm);
  background: var(--surface-subtle);
  border: 1px solid var(--border-card);
  color: var(--text-secondary);
}

.vote-counter-badge.all-voted {
  background: var(--success-soft);
  border-color: var(--success);
  color: var(--success);
}

.active-task-title {
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.25;
  word-break: break-word;
}

.active-task-deck-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 2px;
}

.active-task-desc {
  font-size: 13px;
  color: var(--text-secondary);
}

.btn-xs {
  padding: 4px 8px;
  font-size: 12px;
}

.active-task-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.player-round-status {
  background: var(--surface-subtle);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-md);
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
  text-align: right;
}

.player-round-status-tag {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 500;
  color: var(--secondary);
}

.player-round-status-main {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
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

.btn-lg {
  padding: 10px 18px;
  font-size: 14px;
  font-weight: 600;
}

.btn-primary {
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  border-color: var(--btn-primary-bg);
}
.btn-primary:hover {
  opacity: 0.92;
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

.btn-danger-outline {
  background: var(--surface-card);
  color: var(--danger);
  border: 1px solid var(--danger-border);
}
.btn-danger-outline:hover {
  background: var(--danger-soft);
  border-color: var(--danger);
}

.modal-backdrop {
  position: fixed;
  inset: 0;
  background: var(--surface-overlay);
  backdrop-filter: blur(2px);
  display: none;
  align-items: center;
  justify-content: center;
  padding: var(--space-M);
  z-index: 100;
}

.modal-backdrop.open {
  display: flex;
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

.modal-dialog.warning-modal {
  border-color: var(--warning-border);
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

.modal-tag.warning {
  color: var(--warning);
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

.modal-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border-card);
}

@media (max-width: 900px) {
  .active-task-card {
    flex-direction: column;
    align-items: stretch;
  }
  .active-task-actions {
    justify-content: stretch;
  }
  .active-task-actions .btn-ds {
    flex: 1;
  }
  .player-round-status {
    align-items: flex-start;
    text-align: left;
  }
}
</style>

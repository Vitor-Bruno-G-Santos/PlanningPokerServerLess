<script setup lang="ts">
import { computed } from 'vue';
import type { Player } from '@shared/types';
import CardValueGlyph from '@/components/atoms/CardValueGlyph.vue';

interface Props {
  players: Player[];
  currentPlayerId: string;
  revealed: boolean;
  isHost: boolean;
  isAnonymous?: boolean;
  totalVoted?: number;
  totalActivePlayers?: number;
  hasNextPendingTask?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  isAnonymous: false,
  totalVoted: 0,
  totalActivePlayers: 0,
  hasNextPendingTask: false,
});

const emit = defineEmits<{
  kickPlayer: [playerId: string];
}>();

/**
 * Regra de negócio: somente participantes ativos na votação aparecem na tela.
 * Quem estiver observando (isSpectator) NÃO aparece com nome nem ícone.
 */
const activeVoters = computed(() =>
  props.players.filter((player) => !player.isSpectator)
);

function getSlotTag(player: Player): {
  label: string;
  isSelf: boolean;
  isHostBadge: boolean;
} | null {
  const isSelf = player.id === props.currentPlayerId;
  if (props.isAnonymous) {
    return isSelf ? { label: 'Você', isSelf: true, isHostBadge: false } : null;
  }
  if (isSelf && player.isHost) {
    return { label: 'Você · Host', isSelf: true, isHostBadge: false };
  }
  if (isSelf) {
    return { label: 'Você', isSelf: true, isHostBadge: false };
  }
  if (player.isHost) {
    return { label: 'Host', isSelf: false, isHostBadge: true };
  }
  return null;
}

function getCardStateClass(player: Player): string {
  if (props.revealed) {
    return player.hasVoted && player.vote !== null ? 'revealed' : 'waiting';
  }
  return player.hasVoted ? 'voted-hidden' : 'waiting';
}
</script>

<template>
  <section class="participants-section">
    <div class="participants-header">
      <span class="participants-title">
        Participantes votando ({{ activeVoters.length }})
      </span>
      <span class="participants-rule-note">
        Espectadores não aparecem na mesa
      </span>
    </div>

    <div
      v-if="activeVoters.length === 0"
      class="empty-voters-box"
    >
      Nenhum participante ativo na votação. Desative o modo espectador no topo para votar.
    </div>

    <div
      v-else
      class="voters-grid"
    >
      <div
        v-for="voter in activeVoters"
        :key="voter.id"
        class="voter-slot"
        :class="{
          'is-self': voter.id === currentPlayerId,
          'is-host-peer': !isAnonymous && voter.isHost && voter.id !== currentPlayerId,
          'is-disconnected': !voter.connected,
        }"
      >
        <span
          v-if="getSlotTag(voter)"
          class="voter-you-tag"
          :class="{ 'host-badge': getSlotTag(voter)?.isHostBadge }"
        >
          {{ getSlotTag(voter)?.label }}
        </span>

        <button
          v-if="isHost && !voter.isHost && voter.id !== currentPlayerId"
          type="button"
          class="voter-kick-btn"
          title="Remover participante da mesa"
          aria-label="Remover participante da mesa"
          @click="emit('kickPlayer', voter.id)"
        >
          ×
        </button>

        <!-- Carta do Participante -->
        <div
          class="stage-poker-card"
          :class="getCardStateClass(voter)"
        >
          <template v-if="revealed && voter.hasVoted && voter.vote !== null">
            <span class="card-corner tl">
              <CardValueGlyph :value="voter.vote" :icon-size="10" />
            </span>
            <CardValueGlyph :value="voter.vote" :icon-size="22" />
            <span class="card-corner br">
              <CardValueGlyph :value="voter.vote" :icon-size="10" />
            </span>
          </template>
          <template v-else-if="!revealed && voter.hasVoted">
            <span class="card-back-pattern">&lt;♠&gt;</span>
          </template>
          <template v-else>
            <span>—</span>
          </template>
        </div>

        <!-- Identificação do Participante (oculta em salas anônimas) -->
        <div
          v-if="!isAnonymous"
          class="voter-identity"
        >
          <div class="voter-name-row">
            <span
              class="voter-name"
              :title="voter.name"
            >{{ voter.name }}</span>
          </div>
          <span
            class="voter-status"
            :class="{ done: voter.hasVoted && voter.connected, disconnected: !voter.connected }"
          >
            <template v-if="!voter.connected">
              {{ voter.hasVoted ? 'Votou (offline)' : 'Reconectando' }}
            </template>
            <template v-else-if="voter.hasVoted">Votou</template>
            <template v-else-if="revealed">Não votou</template>
            <template v-else>Pensando</template>
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.participants-section {
  width: 100%;
  max-width: 960px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  flex-shrink: 0;
}

.participants-header {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.participants-title {
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

.participants-rule-note {
  font-size: 13px;
  color: var(--text-secondary);
}

.empty-voters-box {
  width: 100%;
  padding: 24px 20px;
  background: var(--surface-card);
  border: 1.5px dashed var(--border-dashed);
  border-radius: var(--radius-lg);
  text-align: center;
  font-size: 14px;
  color: var(--text-secondary);
}

.voters-grid {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 20px;
}

.voter-slot {
  width: 144px;
  background: var(--surface-card);
  border: 1.5px solid var(--border-card);
  border-radius: var(--radius-lg);
  padding: 16px 12px 12px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  transition: transform 0.16s ease, border-color 0.16s ease;
  position: relative;
}

.voter-slot.is-self {
  border: 2px solid var(--card-active-border);
}

.voter-slot.is-host-peer {
  border: 2px solid var(--secondary);
}

.voter-slot.is-disconnected {
  opacity: 0.6;
  filter: grayscale(0.35);
  border-style: dashed;
}

.voter-you-tag {
  position: absolute;
  top: -10px;
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  white-space: nowrap;
}

.voter-you-tag.host-badge {
  background: var(--secondary);
  color: #0B0E13;
}

.voter-kick-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 20px;
  height: 20px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  font-size: 14px;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.15s ease, color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
}

.voter-slot:hover .voter-kick-btn,
.voter-slot.is-disconnected .voter-kick-btn,
.voter-kick-btn:focus-visible {
  opacity: 1;
}

.voter-kick-btn:hover {
  background: var(--danger-soft);
  border-color: var(--danger-border);
  color: var(--danger);
}

.stage-poker-card {
  width: 72px;
  height: 100px;
  border-radius: var(--radius-md);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 30px;
  font-variant-numeric: tabular-nums;
  transition: transform 0.22s var(--ease-out), background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease;
  user-select: none;
}

.stage-poker-card.waiting {
  background: var(--surface-subtle);
  border: 2px dashed var(--border-dashed);
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 16px;
}

.stage-poker-card.voted-hidden {
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  border: 2px solid var(--card-active-border);
  box-shadow: inset 0 0 0 4px var(--surface-card);
}

.stage-poker-card.voted-hidden .card-back-pattern {
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 700;
}

.stage-poker-card.revealed {
  background: var(--surface-card);
  color: var(--text-primary);
  border: 2px solid var(--card-active-border);
}

.card-corner {
  position: absolute;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1;
}

.card-corner.tl {
  top: 6px;
  left: 7px;
}

.card-corner.br {
  bottom: 6px;
  right: 7px;
  transform: rotate(180deg);
}

.voter-identity {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  width: 100%;
  text-align: center;
}

.voter-name-row {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.voter-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

.voter-status {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.voter-status.done {
  color: var(--success);
}

.voter-status.disconnected {
  color: var(--text-muted);
}
</style>

<script setup lang="ts">
import { ref, watch } from 'vue';
import type { PokerStats } from '@/composables/usePokerStats';
import CardValueGlyph from '@/components/atoms/CardValueGlyph.vue';

interface Props {
  stats: PokerStats;
  revealed: boolean;
  isAnonymous?: boolean;
  isHost?: boolean;
  finalEstimate?: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  isAnonymous: false,
  isHost: false,
  finalEstimate: null,
});

const emit = defineEmits<{
  updateEstimate: [estimate: string];
}>();

const isEditingEstimate = ref(false);
const estimateDraft = ref('');

watch(
  () => props.revealed,
  (val) => {
    if (!val) {
      isEditingEstimate.value = false;
    }
  }
);

function startEditEstimate() {
  if (!props.isHost) return;
  estimateDraft.value =
    props.finalEstimate ||
    (props.stats.hasNumericVotes
      ? props.stats.roundedAverage
      : props.stats.modeVote ?? '');
  isEditingEstimate.value = true;
}

function saveEstimate() {
  const clean = estimateDraft.value.trim();
  if (clean) {
    emit('updateEstimate', clean);
  }
  isEditingEstimate.value = false;
}
</script>

<template>
  <section
    v-if="revealed"
    class="results-card visible"
  >
    <div class="results-header">
      <div class="results-title-group">
        <span class="results-tag">Resultado da estimativa</span>
        <h2 class="results-heading">Distribuição de votos</h2>
      </div>
      <div class="results-badges">
        <span
          v-if="stats.isConsensus"
          class="consensus-badge"
        >
          Consenso ({{ stats.consensusValue }})
        </span>
        <span class="vote-counter-badge">
          {{ stats.totalVoted }} {{ stats.totalVoted === 1 ? 'voto computado' : 'votos computados' }}
        </span>
      </div>
    </div>

    <div class="results-grid">
      <!-- Gráfico de Colunas Verticais de cada voto -->
      <div
        v-if="stats.distribution.length > 0"
        class="columns-chart"
      >
        <div
          v-for="item in stats.distribution"
          :key="item.value"
          class="column-item"
        >
          <div class="column-count">
            {{ item.count }} {{ item.count === 1 ? 'voto' : 'votos' }}
            <span class="column-percent">{{ item.percentage }}%</span>
          </div>

          <div class="column-track">
            <div
              class="column-fill"
              :class="{ majority: item.isMajority }"
              :style="{ transform: `scaleY(${Math.max(item.percentage, 8) / 100})` }"
            />
          </div>

          <div
            class="column-card-chip"
            :class="{ majority: item.isMajority }"
            :title="isAnonymous ? undefined : `Votado por: ${item.voters.join(', ')}`"
          >
            <CardValueGlyph :value="item.value" :icon-size="14" />
          </div>
        </div>
      </div>

      <div
        v-else
        class="empty-chart-box"
      >
        Nenhum voto registrado nesta rodada
      </div>

      <!-- Resumo da Task (Média ou Moda) -->
      <div class="average-box">
        <span class="average-label">
          {{ stats.hasNumericVotes ? 'Média da task' : 'Voto mais frequente' }}
        </span>

        <div class="average-value-group">
          <template v-if="stats.hasNumericVotes">
            <span class="average-value-rounded">
              {{ stats.roundedAverage }}
            </span>
            <span
              v-if="stats.exactAverage"
              class="average-value-exact"
            >
              ({{ stats.exactAverage }})
            </span>
          </template>
          <template v-else>
            <span class="average-value-rounded">
              <CardValueGlyph
                v-if="stats.modeVote"
                :value="stats.modeVote"
                :icon-size="34"
              />
              <template v-else>—</template>
            </span>
          </template>
        </div>

        <span
          v-if="stats.hasNumericVotes && stats.median !== null && stats.minVote !== stats.maxVote"
          class="average-meta"
        >
          Mediana {{ stats.median }} · {{ stats.minVote }}–{{ stats.maxVote }}
        </span>
        <span
          v-else
          class="average-sub"
        >
          {{ stats.hasNumericVotes ? 'Pontos da task' : 'Estimativa sugerida' }}
        </span>

        <!-- Ajuste manual da estimativa final (Host) -->
        <div
          v-if="isHost"
          class="estimate-override"
        >
          <form
            v-if="isEditingEstimate"
            class="estimate-edit-row"
            @submit.prevent="saveEstimate"
          >
            <input
              v-model="estimateDraft"
              type="text"
              maxlength="24"
              class="estimate-input"
              placeholder="Ex: 5 ou M"
              @keydown.esc="isEditingEstimate = false"
            />
            <button
              type="submit"
              class="estimate-save-btn"
            >
              OK
            </button>
          </form>
          <button
            v-else
            type="button"
            class="estimate-trigger-btn"
            @click="startEditEstimate"
          >
            {{ finalEstimate ? `Final: ${finalEstimate} · Editar` : 'Definir estimativa final' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.results-card {
  width: 100%;
  max-width: 960px;
  background: var(--surface-card);
  border: 1.5px solid var(--border-card);
  border-radius: var(--radius-lg);
  padding: 16px 24px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 16px;
  animation: slideDownFade 0.22s var(--ease-out);
  flex-shrink: 0;
}

@keyframes slideDownFade {
  from {
    opacity: 0;
    transform: translateY(-6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.results-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border-card);
  padding-bottom: 12px;
  gap: 12px;
  flex-wrap: wrap;
}

.results-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.results-tag {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--secondary);
}

.results-heading {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}

.vote-counter-badge {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  background: var(--success-soft);
  border: 1px solid var(--success);
  color: var(--success);
}

.results-grid {
  display: grid;
  grid-template-columns: 1fr 240px;
  gap: var(--space-M);
  align-items: stretch;
}

.columns-chart {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 24px;
  min-height: 148px;
  padding: 16px 20px;
  background: var(--surface-subtle);
  border: 1px solid var(--border-card);
  border-radius: var(--radius-md);
  flex-wrap: wrap;
}

.empty-chart-box {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 148px;
  padding: 12px;
  background: var(--surface-subtle);
  border: 1px dashed var(--border-dashed);
  border-radius: var(--radius-md);
  font-size: 13px;
  color: var(--text-secondary);
}

.column-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  min-width: 56px;
}

.column-count {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
  text-align: center;
  line-height: 1.25;
}

.column-percent {
  display: block;
  font-size: 11px;
  font-weight: 500;
  color: var(--text-secondary);
}

.column-track {
  width: 40px;
  height: 72px;
  background: var(--surface-card);
  border: 1.5px solid var(--border-card);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: flex-end;
  padding: 3px;
  overflow: hidden;
}

.column-fill {
  width: 100%;
  height: 100%;
  border-radius: 2px;
  background: var(--secondary);
  opacity: 0.65;
  transform-origin: bottom;
  transition: transform 0.35s var(--ease-out);
}

.column-fill.majority {
  background: var(--btn-primary-bg);
  opacity: 1;
}

.column-card-chip {
  width: 40px;
  height: 44px;
  border-radius: var(--radius-sm);
  background: var(--surface-card);
  border: 1.5px solid var(--border-card);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
}

.column-card-chip.majority {
  border: 2px solid var(--card-active-border);
  background: var(--secondary-soft);
}

.average-box {
  background: var(--surface-subtle);
  border: 1.5px solid var(--border-card);
  border-radius: var(--radius-md);
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 6px;
}

.average-label {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.average-value-group {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin: 4px 0;
}

.average-value-rounded {
  font-family: var(--font-display);
  font-size: 48px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary);
  line-height: 1;
}

.average-value-exact {
  font-family: var(--font-mono);
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
  line-height: 1.2;
}

.average-sub {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-muted);
}

.average-meta {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--text-secondary);
}

.results-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.consensus-badge {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  background: var(--secondary-soft);
  border: 1px solid var(--secondary);
  color: var(--text-primary);
}

.estimate-override {
  width: 100%;
  margin-top: 6px;
  padding-top: 8px;
  border-top: 1px solid var(--border-card);
  display: flex;
  justify-content: center;
}

.estimate-trigger-btn {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--secondary);
  background: transparent;
  border: none;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: var(--radius-sm);
}

.estimate-trigger-btn:hover {
  text-decoration: underline;
}

.estimate-edit-row {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
}

.estimate-input {
  flex: 1;
  min-width: 0;
  background: var(--surface-input);
  border: 1px solid var(--secondary);
  border-radius: var(--radius-sm);
  padding: 4px 8px;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-primary);
  outline: none;
}

.estimate-save-btn {
  background: var(--btn-primary-bg);
  color: var(--btn-primary-text);
  border: 1px solid var(--btn-primary-bg);
  border-radius: var(--radius-sm);
  padding: 4px 8px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 900px) {
  .results-grid {
    grid-template-columns: 1fr;
  }
}
</style>

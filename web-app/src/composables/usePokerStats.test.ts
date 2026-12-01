import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ref } from 'vue';
import type { RoomState } from '../../../shared/types.ts';
import { usePokerStats } from './usePokerStats.ts';

function buildState(
  players: RoomState['players'],
  revealed: boolean
): RoomState {
  return {
    roomId: 'TEST01',
    storyTitle: 'US-01',
    activeTaskId: 't1',
    tasks: [],
    deck: ['1', '2', '3', '5', '8', '?', '☕'],
    revealed,
    hostId: 'p1',
    updatedAt: Date.now(),
    players,
  };
}

describe('usePokerStats', () => {
  it('calcula media, mediana, min/max e ignora espectadores', () => {
    const state = ref<RoomState | null>(
      buildState(
        {
          p1: { id: 'p1', name: 'A', isSpectator: false, isHost: true, connected: true, hasVoted: true, vote: '3' },
          p2: { id: 'p2', name: 'B', isSpectator: false, isHost: false, connected: true, hasVoted: true, vote: '5' },
          p3: { id: 'p3', name: 'C', isSpectator: false, isHost: false, connected: true, hasVoted: true, vote: '8' },
          spec: { id: 'spec', name: 'Spec', isSpectator: true, isHost: false, connected: true, hasVoted: false, vote: null },
        },
        true
      )
    );

    const { stats, activePlayers, spectators } = usePokerStats(state);
    assert.equal(activePlayers.value.length, 3);
    assert.equal(spectators.value.length, 1);
    assert.equal(stats.value.hasNumericVotes, true);
    assert.equal(stats.value.roundedAverage, '5');
    assert.equal(stats.value.exactAverage, '5.3');
    assert.equal(stats.value.median, 5);
    assert.equal(stats.value.minVote, 3);
    assert.equal(stats.value.maxVote, 8);
    assert.equal(stats.value.isConsensus, false);
  });

  it('destaca consenso com isConsensus e isMajority=true na barra unica', () => {
    const state = ref<RoomState | null>(
      buildState(
        {
          p1: { id: 'p1', name: 'A', isSpectator: false, isHost: true, connected: true, hasVoted: true, vote: '5' },
          p2: { id: 'p2', name: 'B', isSpectator: false, isHost: false, connected: true, hasVoted: true, vote: '5' },
        },
        true
      )
    );

    const { stats } = usePokerStats(state);
    assert.equal(stats.value.isConsensus, true);
    assert.equal(stats.value.consensusValue, '5');
    assert.equal(stats.value.distribution.length, 1);
    assert.equal(stats.value.distribution[0].isMajority, true);
  });

  it('calcula moda para baralho nao-numerico (T-Shirt) sem gerar media numerica', () => {
    const state = ref<RoomState | null>(
      buildState(
        {
          p1: { id: 'p1', name: 'A', isSpectator: false, isHost: true, connected: true, hasVoted: true, vote: 'M' },
          p2: { id: 'p2', name: 'B', isSpectator: false, isHost: false, connected: true, hasVoted: true, vote: 'M' },
          p3: { id: 'p3', name: 'C', isSpectator: false, isHost: false, connected: true, hasVoted: true, vote: 'G' },
        },
        true
      )
    );

    const { stats } = usePokerStats(state);
    assert.equal(stats.value.hasNumericVotes, false);
    assert.equal(stats.value.average, null);
    assert.equal(stats.value.exactAverage, '');
    assert.equal(stats.value.modeVote, 'M');
  });

  it('nao expoe distribuicao enquanto revealed e false', () => {
    const state = ref<RoomState | null>(
      buildState(
        {
          p1: { id: 'p1', name: 'A', isSpectator: false, isHost: true, connected: true, hasVoted: true, vote: null },
          p2: { id: 'p2', name: 'B', isSpectator: false, isHost: false, connected: true, hasVoted: false, vote: null },
        },
        false
      )
    );

    const { stats } = usePokerStats(state);
    assert.equal(stats.value.totalActivePlayers, 2);
    assert.equal(stats.value.totalVoted, 1);
    assert.equal(stats.value.distribution.length, 0);
    assert.equal(stats.value.hasNumericVotes, false);
  });
});

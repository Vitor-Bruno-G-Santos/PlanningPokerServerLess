import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_DECK,
  maskRoomState,
  parseDeckString,
  type RoomState,
} from '../../../shared/types.ts';

function makeRoom(overrides: Partial<RoomState> = {}): RoomState {
  return {
    roomId: 'ABC123',
    sessionName: 'Sprint 42',
    storyTitle: 'US-01: Checkout',
    activeTaskId: 't1',
    tasks: [
      {
        id: 't1',
        title: 'US-01: Checkout',
        status: 'voting',
        finalEstimate: null,
      },
    ],
    deck: [...DEFAULT_DECK],
    revealed: false,
    isAnonymous: false,
    hostId: 'host-1',
    updatedAt: 1000,
    players: {
      'host-1': {
        id: 'host-1',
        name: 'Vitor',
        isSpectator: false,
        isHost: true,
        connected: true,
        hasVoted: true,
        vote: '5',
      },
      'p-2': {
        id: 'p-2',
        name: 'Gustavo',
        isSpectator: false,
        isHost: false,
        connected: true,
        hasVoted: false,
        vote: null,
      },
    },
    ...overrides,
  };
}

describe('parseDeckString', () => {
  it('remove duplicados, espacos e limita cartas a 8 caracteres', () => {
    const parsed = parseDeckString(' 1, 2, 2, 3,   MUITOLONGO123 \n 5 ');
    assert.deepEqual(parsed, ['1', '2', '3', 'MUITOLON', '5']);
  });

  it('retorna DEFAULT_DECK quando entrada esta vazia', () => {
    assert.deepEqual(parseDeckString(' , , \n '), [...DEFAULT_DECK]);
  });
});

describe('maskRoomState', () => {
  it('oculta votos quando revealed e false mantendo hasVoted', () => {
    const masked = maskRoomState(makeRoom({ revealed: false }));
    assert.equal(masked.players['host-1'].vote, null);
    assert.equal(masked.players['host-1'].hasVoted, true);
    assert.equal(masked.players['p-2'].vote, null);
    assert.equal(masked.players['p-2'].hasVoted, false);
  });

  it('mantem votos visiveis quando revealed e true', () => {
    const masked = maskRoomState(makeRoom({ revealed: true }));
    assert.equal(masked.players['host-1'].vote, '5');
    assert.equal(masked.players['host-1'].name, 'Vitor');
  });

  it('mascara nomes quando isAnonymous e true mesmo apos reveal', () => {
    const maskedHidden = maskRoomState(
      makeRoom({ revealed: false, isAnonymous: true })
    );
    assert.equal(maskedHidden.players['host-1'].name, 'Anônimo');
    assert.equal(maskedHidden.players['host-1'].vote, null);

    const maskedRevealed = maskRoomState(
      makeRoom({ revealed: true, isAnonymous: true })
    );
    assert.equal(maskedRevealed.players['host-1'].name, 'Anônimo');
    assert.equal(maskedRevealed.players['host-1'].vote, '5');
  });
});

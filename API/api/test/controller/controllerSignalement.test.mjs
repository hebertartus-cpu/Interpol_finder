import assert from 'node:assert';
import { afterEach, describe, it, mock } from 'node:test';

import { signalementController } from '../../controller/signalementController.mjs';
import { signalementDAO } from '../../dao/signalementDAO.mjs';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

describe('signalementController', () => {
  afterEach(async () => {
    mock.restoreAll();
    // Nettoyage defensif de potentielles fermetures planifiees pendant un test.
    await signalementController.declore('cleanup-1');
    await signalementController.declore('cleanup-2');
    await signalementController.declore('cleanup-3');
  });

  it('expose la structure attendue', () => {
    assert.ok(signalementController);
    assert.strictEqual(typeof signalementController.consulter, 'function');
    assert.strictEqual(typeof signalementController.create, 'function');
    assert.strictEqual(typeof signalementController.delete, 'function');
    assert.strictEqual(typeof signalementController.declore, 'function');
  });

  it('consulter sans interpolId delegue a findAll', async () => {
    const expected = [{ interpolId: '2026/15006' }];
    const mocked = mock.method(signalementDAO, 'findAll', async () => expected);

    const result = await signalementController.consulter();

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('consulter avec interpolId delegue a findByInterpolId', async () => {
    const expected = [{ interpolId: '2026/15006' }];
    const mocked = mock.method(signalementDAO, 'findByInterpolId', async (interpolId) => {
      assert.strictEqual(interpolId, '2026/15006');
      return expected;
    });

    const result = await signalementController.consulter('2026/15006');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('create normalise interpolId et delegue a create DAO', async () => {
    const input = { coordonnees: '48.8566,2.3522', image: 'http://img' };
    const expected = { _id: 's1', ...input, interpolId: '2026/15006' };
    const mocked = mock.method(signalementDAO, 'create', async (payload) => {
      assert.deepStrictEqual(payload, {
        coordonnees: input.coordonnees,
        image: input.image,
        interpolId: '2026/15006',
      });
      return expected;
    });

    const result = await signalementController.create('2026-15006', input);

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('create accepte un interpolId indefini sans lever d erreur', async () => {
    const input = { coordonnees: '48.8566,2.3522', image: 'http://img' };
    const mocked = mock.method(signalementDAO, 'create', async (payload) => payload);

    const result = await signalementController.create(undefined, input);

    assert.deepStrictEqual(result, { ...input, interpolId: undefined });
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('delete planifie une suppression differee avec id normalise', async () => {
    let capturedDelay;
    let unrefCalled = false;
    const fixedNow = 1700000000000;

    mock.method(Date, 'now', () => fixedNow);

    mock.method(globalThis, 'setTimeout', (callback, delay) => {
      capturedDelay = delay;
      return {
        unref: () => {
          unrefCalled = true;
        },
      };
    });

    const result = await signalementController.delete('cleanup-1');

    assert.strictEqual(result.message, 'Suppression planifiee');
    assert.strictEqual(result.interpolId, 'cleanup/1');
  assert.strictEqual(result.scheduledFor, new Date(fixedNow + ONE_DAY_MS).toISOString());
    assert.strictEqual(result.delayMs, ONE_DAY_MS);
    assert.strictEqual(capturedDelay, ONE_DAY_MS);
    assert.ok(unrefCalled);

    await signalementController.declore('cleanup-1');
  });

  it('delete evite les doublons de planification', async () => {
    let setTimeoutCount = 0;

    mock.method(globalThis, 'setTimeout', () => {
      setTimeoutCount += 1;
      return { unref: () => {} };
    });

    const first = await signalementController.delete('cleanup-2');
    const second = await signalementController.delete('cleanup-2');

    assert.strictEqual(first.message, 'Suppression planifiee');
    assert.strictEqual(second.message, 'Suppression deja planifiee');
    assert.strictEqual(setTimeoutCount, 1);

    await signalementController.declore('cleanup-2');
  });

  it('delete fonctionne avec un timer sans methode unref', async () => {
    mock.method(globalThis, 'setTimeout', () => ({}));

    const result = await signalementController.delete('no-unref-1');

    assert.strictEqual(result.message, 'Suppression planifiee');
    assert.strictEqual(result.interpolId, 'no/unref-1');

    await signalementController.declore('no-unref-1');
  });

  it('declore retourne un message explicite si rien n est planifie', async () => {
    const result = await signalementController.declore('unknown-999');

    assert.strictEqual(result.message, 'Aucune suppression planifiee pour cet interpolId');
    assert.strictEqual(result.interpolId, 'unknown/999');
  });

  it('declore annule une suppression planifiee', async () => {
    const timerToken = { unref: () => {} };
    let clearedToken = null;

    mock.method(globalThis, 'setTimeout', () => timerToken);
    mock.method(globalThis, 'clearTimeout', (token) => {
      clearedToken = token;
    });

    await signalementController.delete('cleanup-3');
    const result = await signalementController.declore('cleanup-3');

    assert.strictEqual(result.message, 'Suppression annulee');
    assert.strictEqual(result.interpolId, 'cleanup/3');
    assert.strictEqual(clearedToken, timerToken);
  });

  it('execute la suppression differee et libere la planification', async () => {
    let timeoutCallback = null;
    let setTimeoutCount = 0;
    const mockedDelete = mock.method(signalementDAO, 'deleteByInterpolId', async (interpolId) => {
      assert.strictEqual(interpolId, '2026/77777');
      return { deletedCount: 1 };
    });

    mock.method(globalThis, 'setTimeout', (callback) => {
      setTimeoutCount += 1;
      timeoutCallback = callback;
      return { unref: () => {} };
    });

    await signalementController.delete('2026-77777');
    await timeoutCallback();
    const resultAfterExecution = await signalementController.delete('2026-77777');

    assert.strictEqual(mockedDelete.mock.calls.length, 1);
    assert.strictEqual(setTimeoutCount, 2);
    assert.strictEqual(resultAfterExecution.message, 'Suppression planifiee');

    await signalementController.declore('2026-77777');
  });

  it('delete logue l erreur si la suppression differee echoue', async () => {
    let timeoutCallback = null;
    const mockedDelete = mock.method(signalementDAO, 'deleteByInterpolId', async () => {
      throw new Error('boom');
    });
    const mockedConsole = mock.method(console, 'error', () => {});

    mock.method(globalThis, 'setTimeout', (callback) => {
      timeoutCallback = callback;
      return { unref: () => {} };
    });

    await signalementController.delete('2026-88888');
    await timeoutCallback();

    assert.strictEqual(mockedDelete.mock.calls.length, 1);
    assert.strictEqual(mockedConsole.mock.calls.length, 1);
    assert.strictEqual(
      mockedConsole.mock.calls[0].arguments[0],
      '[signalement] Erreur suppression differee pour 2026/88888:',
    );
    assert.strictEqual(mockedConsole.mock.calls[0].arguments[1], 'boom');
  });
});
import assert from 'node:assert';
import { afterEach, describe, it, mock } from 'node:test';

import { signalementDAO } from '../../../dao/signalementDAO.mjs';
import { Signalement } from '../../../models/Signalements.mjs';

describe('signalementDAO unit', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('findAll retourne la liste triee via lean', async () => {
    const expected = [{ interpolId: '2026/1' }];
    mock.method(Signalement, 'find', () => ({
      sort: (sortArg) => {
        assert.deepStrictEqual(sortArg, { dateSignalement: -1 });
        return { lean: async () => expected };
      },
    }));

    const result = await signalementDAO.findAll();

    assert.deepStrictEqual(result, expected);
  });

  it('findByInterpolId normalise l id et trie', async () => {
    const expected = [{ interpolId: '2026/15006' }];
    mock.method(Signalement, 'find', (query) => {
      assert.deepStrictEqual(query, { interpolId: '2026/15006' });
      return {
        sort: (sortArg) => {
          assert.deepStrictEqual(sortArg, { dateSignalement: -1 });
          return { lean: async () => expected };
        },
      };
    });

    const result = await signalementDAO.findByInterpolId('2026-15006');

    assert.deepStrictEqual(result, expected);
  });

  it('findByInterpolId accepte un id indefini sans lever d erreur', async () => {
    mock.method(Signalement, 'find', (query) => {
      assert.deepStrictEqual(query, { interpolId: undefined });
      return {
        sort: () => ({ lean: async () => [] }),
      };
    });

    const result = await signalementDAO.findByInterpolId(undefined);

    assert.deepStrictEqual(result, []);
  });

  it('create instancie et sauvegarde un signalement', async () => {
    let saveCount = 0;
    mock.method(Signalement.prototype, 'save', async function save() {
      saveCount += 1;
      return this;
    });

    const result = await signalementDAO.create({ coordonnees: '48,2', interpolId: '2026/1' });

    assert.strictEqual(saveCount, 1);
    assert.strictEqual(result.coordonnees, '48,2');
    assert.strictEqual(result.interpolId, '2026/1');
  });

  it('deleteByInterpolId normalise l id et supprime', async () => {
    mock.method(Signalement, 'deleteMany', async (query) => {
      assert.deepStrictEqual(query, { interpolId: '2026/15006' });
      return { deletedCount: 2 };
    });

    const result = await signalementDAO.deleteByInterpolId('2026-15006');

    assert.deepStrictEqual(result, { deletedCount: 2 });
  });

  it('delete supprime par id', async () => {
    const expected = { _id: 'abc' };
    mock.method(Signalement, 'findByIdAndDelete', async (id) => {
      assert.strictEqual(id, 'abc');
      return expected;
    });

    const result = await signalementDAO.delete('abc');

    assert.deepStrictEqual(result, expected);
  });
});

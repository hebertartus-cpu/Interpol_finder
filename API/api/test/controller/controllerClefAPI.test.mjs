import assert from 'node:assert';
import { afterEach, describe, it, mock } from 'node:test';

import { clefAPIController } from '../../controller/clefAPIController.mjs';
import { cleAPIDAO } from '../../dao/cleAPIDAO.mjs';

describe('clefAPIController', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('expose la structure attendue', () => {
    assert.ok(clefAPIController);
    assert.strictEqual(typeof clefAPIController.findAll, 'function');
    assert.strictEqual(typeof clefAPIController.create, 'function');
    assert.strictEqual(typeof clefAPIController.delete, 'function');
    assert.strictEqual(typeof clefAPIController.purge, 'function');
    assert.strictEqual(typeof clefAPIController.validate, 'function');
  });

  it('findAll delegue au DAO avec le bon argument', async () => {
    const expected = [{ key: 'abc' }];
    const mocked = mock.method(cleAPIDAO, 'findAll', async (requesterId) => {
      assert.strictEqual(requesterId, 'admin-key');
      return expected;
    });

    const result = await clefAPIController.findAll('admin-key');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('create delegue au DAO avec le bon argument', async () => {
    const expected = { key: 'generated-key' };
    const mocked = mock.method(cleAPIDAO, 'create', async (requesterKey) => {
      assert.strictEqual(requesterKey, 'admin-key');
      return expected;
    });

    const result = await clefAPIController.create('admin-key');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('delete delegue au DAO avec les bons arguments', async () => {
    const expected = { _id: 'k1' };
    const mocked = mock.method(cleAPIDAO, 'delete', async (requesterKey, idToDelete) => {
      assert.strictEqual(requesterKey, 'admin-key');
      assert.strictEqual(idToDelete, 'k1');
      return expected;
    });

    const result = await clefAPIController.delete('admin-key', 'k1');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('purge delegue au DAO avec le bon argument', async () => {
    const expected = { deletedCount: 2 };
    const mocked = mock.method(cleAPIDAO, 'purge', async (requesterKey) => {
      assert.strictEqual(requesterKey, 'admin-key');
      return expected;
    });

    const result = await clefAPIController.purge('admin-key');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('validate delegue a validateByKey', async () => {
    const expected = { key: 'valid-key' };
    const mocked = mock.method(cleAPIDAO, 'validateByKey', async (keyString) => {
      assert.strictEqual(keyString, 'valid-key');
      return expected;
    });

    const result = await clefAPIController.validate('valid-key');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('propage les erreurs du DAO', async () => {
    const error = new Error('Unauthorized');
    mock.method(cleAPIDAO, 'findAll', async () => {
      throw error;
    });

    await assert.rejects(
      async () => clefAPIController.findAll('bad-key'),
      (err) => err === error,
    );
  });
});
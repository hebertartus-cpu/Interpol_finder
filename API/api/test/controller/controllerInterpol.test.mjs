import assert from 'node:assert';
import { afterEach, describe, it, mock } from 'node:test';

import { interpolController } from '../../controller/interpolController.mjs';
import { interpolDAO } from '../../dao/interpolDAO.mjs';

describe('interpolController', () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it('expose la structure attendue', () => {
    assert.ok(interpolController);
    assert.strictEqual(typeof interpolController.findAll, 'function');
    assert.strictEqual(typeof interpolController.findPersonneById, 'function');
    assert.strictEqual(typeof interpolController.dispatchRouge, 'function');
    assert.strictEqual(typeof interpolController.dispatchJaune, 'function');
    assert.strictEqual(typeof interpolController.ajouterPaysVisite, 'function');
  });

  it('findAll delegue au DAO', async () => {
    const expected = [{ total: 2 }];
    const mocked = mock.method(interpolDAO, 'findAll', async () => expected);

    const result = await interpolController.findAll();

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('findPersonneById delegue au DAO', async () => {
    const expected = { interpolId: '2026/15006' };
    const mocked = mock.method(interpolDAO, 'findPersonneById', async (id) => {
      assert.strictEqual(id, '2026-15006');
      return expected;
    });

    const result = await interpolController.findPersonneById('2026-15006');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });

  it('dispatchRouge route chaque action vers la bonne methode DAO', async () => {
    const rougeMappings = [
      { action: 'aleatoire', daoMethod: 'findCriminelAleatoire', param: undefined },
      { action: 'paysdecrime', daoMethod: 'findPaysDeCrime', param: 'Guatemala' },
      { action: 'insulte', daoMethod: 'insulteCriminel', param: '2026-13563' },
      { action: 'naissanceproche', daoMethod: 'findNaissanceProche', param: '24-12-1980' },
      { action: 'naissanceprochegeo', daoMethod: 'findNaissanceProcheGeo', param: 'Paris' },
      { action: 'crimeportesur', daoMethod: 'findCrimePorteSur', param: 'kidnapping' },
      { action: 'mechantpaschezlui', daoMethod: 'findMechantPasChezLui', param: undefined },
    ];

    for (const mapping of rougeMappings) {
      const expected = { action: mapping.action };
      const mocked = mock.method(interpolDAO, mapping.daoMethod, async (receivedParam) => {
        assert.strictEqual(receivedParam, mapping.param);
        return expected;
      });

      const result = await interpolController.dispatchRouge(mapping.action, mapping.param);

      assert.deepStrictEqual(result, expected);
      assert.strictEqual(mocked.mock.calls.length, 1);
      mocked.mock.restore();
    }
  });

  it('dispatchRouge rejette une action inconnue', async () => {
    await assert.rejects(
      async () => interpolController.dispatchRouge('inconnue', 'x'),
      /Action rouge 'inconnue' non reconnue/,
    );
  });

  it('dispatchJaune route chaque action vers la bonne methode DAO', async () => {
    const jauneMappings = [
      { action: 'disparuproche', daoMethod: 'findDisparuProche', param: '06-10-2010' },
      { action: 'disparuprochegeo', daoMethod: 'findDisparuProcheGeo', param: 'Nantes' },
      { action: 'peutetrealler', daoMethod: 'findPeutEtreAlle', param: 'Mexique' },
    ];

    for (const mapping of jauneMappings) {
      const expected = { action: mapping.action };
      const mocked = mock.method(interpolDAO, mapping.daoMethod, async (receivedParam) => {
        assert.strictEqual(receivedParam, mapping.param);
        return expected;
      });

      const result = await interpolController.dispatchJaune(mapping.action, mapping.param);

      assert.deepStrictEqual(result, expected);
      assert.strictEqual(mocked.mock.calls.length, 1);
      mocked.mock.restore();
    }
  });

  it('dispatchJaune rejette une action inconnue', async () => {
    await assert.rejects(
      async () => interpolController.dispatchJaune('inconnue', 'x'),
      /Action jaune 'inconnue' non reconnue/,
    );
  });

  it('ajouterPaysVisite delegue au DAO', async () => {
    const expected = { ok: 1 };
    const mocked = mock.method(interpolDAO, 'ajouterPaysVisite', async (id, pays) => {
      assert.strictEqual(id, '2026/14939');
      assert.strictEqual(pays, 'France');
      return expected;
    });

    const result = await interpolController.ajouterPaysVisite('2026/14939', 'France');

    assert.deepStrictEqual(result, expected);
    assert.strictEqual(mocked.mock.calls.length, 1);
  });
});
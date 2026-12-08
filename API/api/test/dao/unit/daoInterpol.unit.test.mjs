import assert from 'node:assert';
import { afterEach, describe, it, mock } from 'node:test';

import { interpolDAO } from '../../../dao/interpolDAO.mjs';
import { Interpol } from '../../../models/Interpol.mjs';

const asLean = (value) => ({ lean: async () => value });

describe('interpolDAO unit', () => {
  afterEach(() => {
    interpolDAO.__resetGeoTestHooks();
    mock.restoreAll();
  });

  it('findAll delegue a Interpol.find().lean()', async () => {
    const expected = [{ total: 1 }];
    mock.method(Interpol, 'find', () => asLean(expected));

    const result = await interpolDAO.findAll();

    assert.deepStrictEqual(result, expected);
  });

  it('resolveProxyUrl respecte la priorite des variables proxy', () => {
    const r = interpolDAO.__testInternals.resolveProxyUrl;

    assert.strictEqual(r({}), null);
    assert.strictEqual(r({ HTTP_PROXY: 'http://p4' }), 'http://p4');
    assert.strictEqual(r({ http_proxy: 'http://p3', HTTP_PROXY: 'http://p4' }), 'http://p3');
    assert.strictEqual(r({ HTTPS_PROXY: 'http://p2', http_proxy: 'http://p3' }), 'http://p2');
    assert.strictEqual(r({ https_proxy: 'http://p1', HTTPS_PROXY: 'http://p2' }), 'http://p1');
  });

  it('testInternals expose un etat agent coherent avec proxyUrl', () => {
    const internals = interpolDAO.__testInternals;
    assert.strictEqual(typeof internals.hasAgent, 'boolean');
    assert.strictEqual(internals.hasAgent, Boolean(internals.proxyUrl));
  });

  it('calculerDistance retourne 0 pour deux points identiques', () => {
    const d = interpolDAO.__testInternals.calculerDistance(47.2184, -1.5536, 47.2184, -1.5536);
    assert.strictEqual(Math.round(d), 0);
  });

  it('calculerDistance est symetrique et proche de Paris-Lyon', () => {
    const parisLyon = interpolDAO.__testInternals.calculerDistance(48.8566, 2.3522, 45.764, 4.8357);
    const lyonParis = interpolDAO.__testInternals.calculerDistance(45.764, 4.8357, 48.8566, 2.3522);

    assert.ok(parisLyon > 300 && parisLyon < 500);
    assert.ok(Math.abs(parisLyon - lyonParis) < 0.001);
  });

  it('calculerDistance sur 90 degres de longitude est proche de 10008 km', () => {
    const dist = interpolDAO.__testInternals.calculerDistance(0, 0, 0, 90);
    assert.ok(Math.abs(dist - 10007.543398) < 0.5);
  });

  it('sleep retourne une promesse qui se resout', async () => {
    const race = await Promise.race([
      interpolDAO.__testInternals.sleep(1).then(() => 'resolved'),
      new Promise((resolve) => setTimeout(() => resolve('timeout'), 100)),
    ]);

    assert.strictEqual(race, 'resolved');
  });

  it('getCoords construit url/options et retourne lat/lon', async () => {
    let calledUrl = '';
    let calledOptions = null;
    const fakeAgent = { tag: 'agent' };

    const result = await interpolDAO.__testInternals.getCoords(
      'Nantes centre',
      async (url, options) => {
        calledUrl = url;
        calledOptions = options;
        return {
          ok: true,
          json: async () => ({
            features: [{ geometry: { coordinates: [2.3522, 48.8566] } }],
          }),
        };
      },
      fakeAgent
    );

    assert.ok(calledUrl.includes('q=Nantes%20centre'));
    assert.ok(calledUrl.includes('limit=1'));
    assert.strictEqual(calledOptions.timeout, 10000);
    assert.strictEqual(calledOptions.headers['User-Agent'], 'SAE4-IUT-Nantes/1.0');
    assert.strictEqual(calledOptions.agent, fakeAgent);
    assert.deepStrictEqual(result, { lat: 48.8566, lon: 2.3522 });
  });

  it('getCoords ne met pas d agent si agent null', async () => {
    let calledOptions = null;
    await interpolDAO.__testInternals.getCoords(
      'Paris',
      async (_url, options) => {
        calledOptions = options;
        return { ok: true, json: async () => ({ features: [] }) };
      },
      null
    );

    assert.strictEqual('agent' in calledOptions, false);
  });

  it('getCoords retourne null et log en cas de HTTP non OK', async () => {
    const errorMock = mock.method(console, 'error', () => {});

    const result = await interpolDAO.__testInternals.getCoords(
      'Paris',
      async () => ({ ok: false, status: 503 }),
      null
    );

    assert.strictEqual(result, null);
    assert.strictEqual(errorMock.mock.calls.length, 1);
    assert.strictEqual(errorMock.mock.calls[0].arguments[0], '[Géo] Erreur HTTP 503 pour Paris');
  });

  it('getCoords retourne null si aucune feature', async () => {
    const result = await interpolDAO.__testInternals.getCoords(
      'Paris',
      async () => ({ ok: true, json: async () => ({ features: [] }) }),
      null
    );

    assert.strictEqual(result, null);
  });

  it('getCoords ne log pas d erreur quand data est vide ou undefined', async () => {
    const errorMock = mock.method(console, 'error', () => {});

    const emptyObject = await interpolDAO.__testInternals.getCoords(
      'Paris',
      async () => ({ ok: true, json: async () => ({}) }),
      null
    );

    const undefinedData = await interpolDAO.__testInternals.getCoords(
      'Paris',
      async () => ({ ok: true, json: async () => undefined }),
      null
    );

    assert.strictEqual(emptyObject, null);
    assert.strictEqual(undefinedData, null);
    assert.strictEqual(errorMock.mock.calls.length, 0);
  });

  it('getCoords retourne null et log si fetch throw', async () => {
    const errorMock = mock.method(console, 'error', () => {});

    const result = await interpolDAO.__testInternals.getCoords(
      'Paris',
      async () => {
        throw new Error('boom');
      },
      null
    );

    assert.strictEqual(result, null);
    assert.strictEqual(errorMock.mock.calls.length, 1);
    assert.strictEqual(errorMock.mock.calls[0].arguments[0], '[Géo] Erreur pour Paris:');
    assert.strictEqual(errorMock.mock.calls[0].arguments[1], 'boom');
  });

  it('setHttpTestHooks applique un fetch custom pour getCoords par defaut', async () => {
    let calls = 0;
    interpolDAO.__setHttpTestHooks({
      fetchHook: async () => {
        calls += 1;
        return {
          ok: true,
          json: async () => ({ features: [{ geometry: { coordinates: [1, 2] } }] }),
        };
      },
    });

    const result = await interpolDAO.__testInternals.getCoords('Paris', undefined, null);

    assert.deepStrictEqual(result, { lat: 2, lon: 1 });
    assert.strictEqual(calls, 1);
  });

  it('setHttpTestHooks ignore une valeur non fonction', async () => {
    let calls = 0;
    interpolDAO.__setHttpTestHooks({
      fetchHook: async () => {
        calls += 1;
        return {
          ok: true,
          json: async () => ({ features: [{ geometry: { coordinates: [1, 2] } }] }),
        };
      },
    });
    interpolDAO.__setHttpTestHooks({ fetchHook: 'bad-hook' });

    await interpolDAO.__testInternals.getCoords('Paris', undefined, null);

    assert.strictEqual(calls, 1);
  });

  it('findPersonneById normalise l id et trouve la personne', async () => {
    const doc = {
      criminels: [{ interpolId: '2026/123', nom: 'X' }],
      disparus: [],
    };
    mock.method(Interpol, 'findOne', (query) => {
      assert.deepStrictEqual(query, {
        $or: [{ 'criminels.interpolId': '2026/123' }, { 'disparus.interpolId': '2026/123' }],
      });
      return asLean(doc);
    });

    const result = await interpolDAO.findPersonneById('2026-123');

    assert.deepStrictEqual(result, doc.criminels[0]);
  });

  it('findPersonneById retourne null si introuvable', async () => {
    const warnMock = mock.method(console, 'warn', () => {});
    mock.method(Interpol, 'findOne', () => asLean(null));

    const result = await interpolDAO.findPersonneById('2026-404');

    assert.strictEqual(result, null);
    assert.strictEqual(warnMock.mock.calls.length, 1);
    assert.strictEqual(warnMock.mock.calls[0].arguments[0], '[DAO] Aucun document trouvé pour l\'interpolId : 2026/404');
  });

  it('findPersonneById retrouve une personne dans disparus', async () => {
    const doc = {
      criminels: [{ interpolId: '2026/888', nom: 'Wrong' }],
      disparus: [{ interpolId: '2026/404', nom: 'Found', prenom: 'D' }],
    };
    mock.method(Interpol, 'findOne', () => asLean(doc));

    const result = await interpolDAO.findPersonneById('2026-404');

    assert.deepStrictEqual(result, doc.disparus[0]);
  });

  it('findPersonneById cherche vraiment l id dans disparus', async () => {
    const doc = {
      criminels: [],
      disparus: [
        { interpolId: '2026/111', nom: 'Wrong' },
        { interpolId: '2026/222', nom: 'Right' },
      ],
    };
    mock.method(Interpol, 'findOne', () => asLean(doc));

    const result = await interpolDAO.findPersonneById('2026-222');

    assert.strictEqual(result.nom, 'Right');
  });

  it('findPersonneById retourne null si document sans tableaux', async () => {
    mock.method(Interpol, 'findOne', () => asLean({}));

    const result = await interpolDAO.findPersonneById('2026-404');

    assert.strictEqual(result, null);
  });

  it('findPersonneById journalise recherche, warning et succes', async () => {
    const logMock = mock.method(console, 'log', () => {});
    const warnMock = mock.method(console, 'warn', () => {});

    mock.method(Interpol, 'findOne', () => asLean({ criminels: [], disparus: [] }));
    await interpolDAO.findPersonneById('2026-404');

    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [{ interpolId: '2026/10', nom: 'Nom', prenom: undefined }],
      disparus: [],
    }));
    await interpolDAO.findPersonneById('2026-10');

    assert.ok(logMock.mock.calls.some((c) => c.arguments[0] === '[DAO] Recherche de la personne avec interpolId : "2026/404"'));
    assert.ok(warnMock.mock.calls.some((c) => c.arguments[0] === '[DAO] Document trouvé mais interpolId 2026/404 absent des tableaux.'));
    assert.ok(logMock.mock.calls.some((c) => c.arguments[0] === '[DAO] Personne trouvée : Nom '));
  });

  it('searchByNom construit une regex insensible a la casse', async () => {
    const expected = { ok: true };
    mock.method(Interpol, 'findOne', async (query) => {
      assert.ok(query.$or[0]['criminels.nom'] instanceof RegExp);
      assert.ok(query.$or[1]['disparus.nom'] instanceof RegExp);
      assert.strictEqual(query.$or[0]['criminels.nom'].flags.includes('i'), true);
      assert.strictEqual(query.$or[1]['disparus.nom'].flags.includes('i'), true);
      return expected;
    });

    const result = await interpolDAO.searchByNom('john');

    assert.strictEqual(result, expected);
  });

  it('upsert appelle findOneAndUpdate avec upsert=true', async () => {
    const payload = { total: 2 };
    mock.method(Interpol, 'findOneAndUpdate', async (query, data, options) => {
      assert.deepStrictEqual(query, {});
      assert.deepStrictEqual(data, payload);
      assert.deepStrictEqual(options, { upsert: true, new: true });
      return { total: 2 };
    });

    const result = await interpolDAO.upsert(payload);

    assert.deepStrictEqual(result, { total: 2 });
  });

  it('deleteAll supprime toute la collection', async () => {
    mock.method(Interpol, 'deleteMany', async (query) => {
      assert.deepStrictEqual(query, {});
      return { deletedCount: 3 };
    });

    const result = await interpolDAO.deleteAll();

    assert.deepStrictEqual(result, { deletedCount: 3 });
  });

  it('findCriminelAleatoire rejette sans document', async () => {
    mock.method(interpolDAO, 'findAll', async () => []);

    await assert.rejects(async () => interpolDAO.findCriminelAleatoire(), /Aucun document trouvé\./);
  });

  it('findCriminelAleatoire rejette sans criminel', async () => {
    mock.method(interpolDAO, 'findAll', async () => [{ criminels: [] }]);

    await assert.rejects(async () => interpolDAO.findCriminelAleatoire(), /Aucun criminel trouvé\./);
  });

  it('findCriminelAleatoire retourne un criminel', async () => {
    const criminel = { nom: 'A' };
    mock.method(interpolDAO, 'findAll', async () => [{ criminels: [criminel] }]);

    const result = await interpolDAO.findCriminelAleatoire();

    assert.deepStrictEqual(result, criminel);
  });

  it('findCriminelAleatoire utilise l index aleatoire sur plusieurs criminels', async () => {
    const list = [{ nom: 'A' }, { nom: 'B' }, { nom: 'C' }];
    mock.method(interpolDAO, 'findAll', async () => [{ criminels: list }]);
    const randomMock = mock.method(Math, 'random', () => 0.99);

    const result = await interpolDAO.findCriminelAleatoire();

    assert.strictEqual(result.nom, 'C');
    assert.strictEqual(randomMock.mock.calls.length, 1);
  });

  it('findPaysDeCrime retourne les criminels du pays', async () => {
    mock.method(Interpol, 'find', () => asLean([
      { criminels: [{ paysCrime: 'France', nom: 'A' }, { paysCrime: 'Espagne', nom: 'B' }] },
    ]));

    const result = await interpolDAO.findPaysDeCrime('france');

    assert.strictEqual(result.criminels.length, 1);
    assert.strictEqual(result.criminels[0].nom, 'A');
  });

  it('findPaysDeCrime ignore les criminels sans paysCrime', async () => {
    mock.method(Interpol, 'find', () => asLean([
      { criminels: [{ nom: 'A' }, { nom: 'B', paysCrime: 'France' }] },
    ]));

    const result = await interpolDAO.findPaysDeCrime('france');

    assert.strictEqual(result.criminels.length, 1);
    assert.strictEqual(result.criminels[0].nom, 'B');
  });

  it('findPaysDeCrime parcourt des documents sans tableau criminels', async () => {
    mock.method(Interpol, 'find', () => asLean([
      {},
      { criminels: [{ nom: 'B', paysCrime: 'France' }] },
    ]));

    const result = await interpolDAO.findPaysDeCrime('france');

    assert.strictEqual(result.criminels.length, 1);
    assert.strictEqual(result.criminels[0].nom, 'B');
  });

  it('findPaysDeCrime rejette si aucun criminel', async () => {
    mock.method(Interpol, 'find', () => asLean([{ criminels: [] }]));

    await assert.rejects(async () => interpolDAO.findPaysDeCrime('France'), /Aucune personne n'a fait de meurtres dans ce pays\.: France/);
  });

  it('insulteCriminel rejette si criminel introuvable', async () => {
    mock.method(Interpol, 'findOne', async () => null);

    await assert.rejects(async () => interpolDAO.insulteCriminel('2026-1'), /Criminel à l'id 2026\/1 non trouve/);
  });

  it('insulteCriminel retourne la phrase avec quote distante', async () => {
    let calledUrl = '';
    mock.method(Interpol, 'findOne', async (query) => {
      assert.deepStrictEqual(query, { 'criminels.interpolId': '2026/1' });
      return { criminels: [{ interpolId: '2026/1', prenom: 'John', nom: 'Doe' }] };
    });
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async (url) => {
        calledUrl = url;
        return { json: async () => ({ quote: 'pas tres malin' }) };
      },
    });

    const result = await interpolDAO.insulteCriminel('2026-1');

    assert.strictEqual(calledUrl, 'https://pasfutefute.fr/api/quotes/random');
    assert.strictEqual(result, 'John Doe, pas tres malin');
  });

  it('insulteCriminel utilise le message fallback si quote absente', async () => {
    mock.method(Interpol, 'findOne', async () => ({
      criminels: [{ interpolId: '2026/1', prenom: 'Jane', nom: 'Doe' }],
    }));
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => ({ json: async () => ({}) }),
    });

    const result = await interpolDAO.insulteCriminel('2026-1');

    assert.strictEqual(result, "Jane Doe, Il/elle est au niveau d'Alex.");
  });

  it('insulteCriminel selectionne le criminel qui match l id', async () => {
    mock.method(Interpol, 'findOne', async () => ({
      criminels: [
        { interpolId: '2026/999', prenom: 'Wrong', nom: 'Guy' },
        { interpolId: '2026/1', prenom: 'Right', nom: 'Guy' },
      ],
    }));
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => ({ json: async () => ({ quote: 'ici' }) }),
    });

    const result = await interpolDAO.insulteCriminel('2026-1');
    assert.strictEqual(result, 'Right Guy, ici');
  });

  it('setFetchTestHook ignore une valeur non fonction', async () => {
    mock.method(Interpol, 'findOne', async () => ({
      criminels: [{ interpolId: '2026/1', prenom: 'Jane', nom: 'Doe' }],
    }));
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => ({ json: async () => ({ quote: 'ok' }) }),
    });
    interpolDAO.__setFetchTestHook({ fetchAvecProxyHook: 'bad-hook' });

    const result = await interpolDAO.insulteCriminel('2026-1');

    assert.strictEqual(result, 'Jane Doe, ok');
  });

  it('findNaissanceProche rejette si format invalide', async () => {
    await assert.rejects(async () => interpolDAO.findNaissanceProche('invalid-date'), /Format de date invalide/);
  });

  it('findNaissanceProche ne requete pas la base si format invalide', async () => {
    let called = 0;
    mock.method(Interpol, 'find', () => {
      called += 1;
      return asLean([]);
    });

    await assert.rejects(async () => interpolDAO.findNaissanceProche('10-2000'), /Format de date invalide/);
    assert.strictEqual(called, 0);
  });

  it('findNaissanceProche rejette si date impossible par depassement de jour', async () => {
    await assert.rejects(async () => interpolDAO.findNaissanceProche('31-04-2000'), /Format de date invalide/);
  });

  it('findNaissanceProche rejette si jour 00 ou mois 00', async () => {
    await assert.rejects(async () => interpolDAO.findNaissanceProche('00-01-2000'), /Format de date invalide/);
    await assert.rejects(async () => interpolDAO.findNaissanceProche('01-00-2000'), /Format de date invalide/);
  });

  it('findNaissanceProche rejette si annee non numerique', async () => {
    await assert.rejects(async () => interpolDAO.findNaissanceProche('10-01-aaaa'), /Format de date invalide/);
  });

  it('findNaissanceProche rejette si aucun document criminel', async () => {
    mock.method(Interpol, 'find', () => asLean([]));

    await assert.rejects(async () => interpolDAO.findNaissanceProche('10-01-2000'), /Aucun criminel trouvé dans la base de données\./);
  });

  it('findNaissanceProche appelle Interpol.find avec le filtre attendu', async () => {
    mock.method(Interpol, 'find', (query) => {
      assert.deepStrictEqual(query, { 'criminels': { $exists: true, $not: { $size: 0 } } });
      return asLean([
        { criminels: [{ nom: 'Only', dateOfBirth: '2000-01-11T00:00:00.000Z' }] },
      ]);
    });

    const result = await interpolDAO.findNaissanceProche('10-01-2000');
    assert.strictEqual(result.criminels.length, 1);
  });

  it('findNaissanceProche retourne des criminels tries', async () => {
    mock.method(Interpol, 'find', () => asLean([
      {
        criminels: [
          { nom: 'Far', dateOfBirth: '2000-01-20T00:00:00.000Z' },
          { nom: 'Near', dateOfBirth: '2000-01-11T00:00:00.000Z' },
        ],
      },
    ]));

    const result = await interpolDAO.findNaissanceProche('10-01-2000');

    assert.strictEqual(result.status, 200);
    assert.strictEqual(result.criminels[0].nom, 'Near');
    assert.strictEqual(result.criminels[0].diffDays, 2);
    assert.strictEqual(result.criminels[1].diffDays, 11);
  });

  it('findNaissanceProche rejette si toutes les dates de naissance sont invalides', async () => {
    mock.method(Interpol, 'find', () => asLean([
      {
        criminels: [
          { nom: 'Broken1', dateOfBirth: 'not-a-date' },
          { nom: 'Broken2', dateOfBirth: 'still-not-a-date' },
        ],
      },
    ]));

    await assert.rejects(
      async () => interpolDAO.findNaissanceProche('10-01-2000'),
      /Aucun criminel né autour de cette date n'a été trouvé\./
    );
  });

  it('findNaissanceProche rejette si aucun dateOfBirth present', async () => {
    mock.method(Interpol, 'find', () => asLean([
      {
        criminels: [
          { nom: 'NoDate1' },
          { nom: 'NoDate2' },
        ],
      },
    ]));

    await assert.rejects(
      async () => interpolDAO.findNaissanceProche('10-01-2000'),
      /Aucun criminel avec une date de naissance valide trouvé\./
    );
  });

  it('findNaissanceProche combine plusieurs documents de criminels', async () => {
    mock.method(Interpol, 'find', () => asLean([
      { criminels: [{ nom: 'Doc1', dateOfBirth: '2000-01-12T00:00:00.000Z' }] },
      { criminels: [{ nom: 'Doc2', dateOfBirth: '2000-01-11T00:00:00.000Z' }] },
    ]));

    const result = await interpolDAO.findNaissanceProche('10-01-2000');

    assert.strictEqual(result.criminels.length, 2);
    assert.strictEqual(result.criminels[0].nom, 'Doc2');
  });

  it('findNaissanceProche ignore les documents sans tableau criminels', async () => {
    mock.method(Interpol, 'find', () => asLean([
      {},
      { criminels: [{ nom: 'Doc2', dateOfBirth: '2000-01-11T00:00:00.000Z' }] },
    ]));

    const result = await interpolDAO.findNaissanceProche('10-01-2000');
    assert.strictEqual(result.criminels.length, 1);
  });

  it('findNaissanceProcheGeo rejette si ville absente', async () => {
    await assert.rejects(async () => interpolDAO.findNaissanceProcheGeo(''), /Le nom de la ville est obligatoire/);
  });

  it('findNaissanceProcheGeo rejette si ville cible non localisable', async () => {
    const cache = new Map();
    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async () => null,
    });

    await assert.rejects(
      async () => interpolDAO.findNaissanceProcheGeo('VilleIntrouvable'),
      /La ville "VilleIntrouvable" n'a pas pu être localisée\./
    );
    assert.strictEqual(cache.has('villeintrouvable'), false);
  });

  it('findNaissanceProcheGeo utilise la ville cible normalisee en cache', async () => {
    const cache = new Map([
      ['paris', { lat: 48.8566, lon: 2.3522 }],
      ['lyon', { lat: 45.764, lon: 4.8357 }],
    ]);
    let getCoordsCalls = 0;

    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async () => {
        getCoordsCalls += 1;
        throw new Error('ne doit pas appeler getCoords');
      },
    });

    mock.method(Interpol, 'find', () => asLean([
      { criminels: [{ interpolId: '2026/1', nom: 'A', prenom: 'B', villeNaissance: ' Lyon ', crimes: 'X' }] },
    ]));

    const result = await interpolDAO.findNaissanceProcheGeo(' Paris ');

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/1');
    assert.strictEqual(getCoordsCalls, 0);
  });

  it('findNaissanceProcheGeo filtre, calcule, trie et met en cache', async () => {
    const cache = new Map();
    let sleepCalls = 0;
    const getCoordsCalls = [];

    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {
        sleepCalls += 1;
      },
      getCoordsHook: async (ville) => {
        getCoordsCalls.push(ville);
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        if (ville === 'Lyon') return { lat: 45.764, lon: 4.8357 };
        if (ville === 'Nantes') return { lat: 47.2184, lon: -1.5536 };
        return null;
      },
    });

    mock.method(Interpol, 'find', () => asLean([
      { criminels: [] },
      {
        criminels: [
          { interpolId: '2026/1', nom: 'A', prenom: 'X', villeNaissance: 'Lyon', crimes: 'X' },
          { interpolId: '2026/2', nom: 'B', prenom: 'Y', villeNaissance: 'Nantes', crimes: 'Y' },
          { interpolId: '2026/3', nom: 'C', prenom: 'Z', crimes: 'no-ville' },
        ],
      },
    ]));

    const logMock = mock.method(console, 'log', () => {});
    const warnMock = mock.method(console, 'warn', () => {});

    const result = await interpolDAO.findNaissanceProcheGeo('Paris');

    assert.strictEqual(result.length, 2);
    assert.ok(result[0].distance <= result[1].distance);
    assert.strictEqual(result[0].unite, 'km');
    assert.strictEqual(logMock.mock.calls[0].arguments[0], '[Géo] Total criminels : 3');
    assert.strictEqual(logMock.mock.calls[1].arguments[0], '[Géo] Avec villeNaissance : 2');
    assert.strictEqual(logMock.mock.calls[2].arguments[0], '[Géo] Traitement des 2 criminels avec ville');
    assert.strictEqual(logMock.mock.calls[3].arguments[0], '[Géo] Récupération pour : Lyon...');
    assert.strictEqual(logMock.mock.calls[4].arguments[0], '[Géo] Récupération pour : Nantes...');
    assert.strictEqual(warnMock.mock.calls.length, 0);
    assert.deepStrictEqual(getCoordsCalls, ['Paris', 'Lyon', 'Nantes']);
    assert.strictEqual(sleepCalls, 3);
    assert.deepStrictEqual(cache.get('paris'), { lat: 48.8566, lon: 2.3522 });
    assert.deepStrictEqual(cache.get('lyon'), { lat: 45.764, lon: 4.8357 });
    assert.deepStrictEqual(cache.get('nantes'), { lat: 47.2184, lon: -1.5536 });
  });

  it('findNaissanceProcheGeo continue si un geocodage criminel echoue', async () => {
    interpolDAO.__setGeoTestHooks({
      cacheHook: new Map(),
      sleepHook: async () => {},
      getCoordsHook: async (ville) => {
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        if (ville === 'Lyon') throw new Error('geo error');
        if (ville === 'Nantes') return { lat: 47.2184, lon: -1.5536 };
        return null;
      },
    });

    mock.method(Interpol, 'find', () => asLean([
      {
        criminels: [
          { interpolId: '2026/1', nom: 'A', prenom: 'X', villeNaissance: 'Lyon', crimes: 'X' },
          { interpolId: '2026/2', nom: 'B', prenom: 'Y', villeNaissance: 'Nantes', crimes: 'Y' },
        ],
      },
    ]));

    const warnMock = mock.method(console, 'warn', () => {});
    const result = await interpolDAO.findNaissanceProcheGeo('Paris');

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/2');
    assert.strictEqual(warnMock.mock.calls.length, 1);
    assert.strictEqual(warnMock.mock.calls[0].arguments[0], 'Erreur pour Lyon');
  });

  it('findNaissanceProcheGeo ne warn pas si geocode introuvable sans exception', async () => {
    interpolDAO.__setGeoTestHooks({
      cacheHook: new Map(),
      sleepHook: async () => {},
      getCoordsHook: async (ville) => {
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        return null;
      },
    });

    mock.method(Interpol, 'find', () => asLean([
      {
        criminels: [
          { interpolId: '2026/1', nom: 'A', prenom: 'X', villeNaissance: 'Inconnue', crimes: 'X' },
        ],
      },
    ]));

    const warnMock = mock.method(console, 'warn', () => {});
    const result = await interpolDAO.findNaissanceProcheGeo('Paris');

    assert.deepStrictEqual(result, []);
    assert.strictEqual(warnMock.mock.calls.length, 0);
  });

  it('findNaissanceProcheGeo ne met pas en cache une ville criminel introuvable', async () => {
    const cache = new Map();
    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async (ville) => {
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        return null;
      },
    });

    mock.method(Interpol, 'find', () => asLean([
      { criminels: [{ interpolId: '2026/1', nom: 'A', prenom: 'B', villeNaissance: 'Inconnue', crimes: 'X' }] },
    ]));

    const result = await interpolDAO.findNaissanceProcheGeo('Paris');

    assert.deepStrictEqual(result, []);
    assert.strictEqual(cache.has('inconnue'), false);
  });

  it('findCrimePorteSur rejette si mot vide', async () => {
    await assert.rejects(async () => interpolDAO.findCrimePorteSur(''), /Le mot de recherche est obligatoire/);
  });

  it('findCrimePorteSur rejette si mot vide apres trim', async () => {
    await assert.rejects(async () => interpolDAO.findCrimePorteSur('   '), /Le mot de recherche est obligatoire/);
  });

  it('findCrimePorteSur construit la regex traduite et retourne les champs attendus', async () => {
    const translationCalls = [];
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async (url) => {
        translationCalls.push(url);
        const lang = decodeURIComponent(url).split('langpair=fr|')[1];
        return {
          json: async () => ({
            responseData: { translatedText: `Hit-${lang}` },
            matches: [{ translation: 'Rapto' }],
          }),
        };
      },
    });

    mock.method(Interpol, 'findOne', (query) => {
      const regex = query['criminels.crimes'];
      assert.ok(regex instanceof RegExp);
      assert.strictEqual(regex.flags, 'i');
      assert.ok(regex.source.includes('ki\\.d\\?'));
      assert.ok(regex.source.includes('rapto'));
      return asLean({
        criminels: [
          { interpolId: '2026/1', nom: 'A', prenom: 'B', crimes: 'Organized rapto network' },
          { interpolId: '2026/2', nom: 'C', prenom: 'D', crimes: 'Other crime' },
          { interpolId: '2026/3', nom: 'E', prenom: 'F' },
        ],
      });
    });

    const result = await interpolDAO.findCrimePorteSur('Ki.d?');

    assert.strictEqual(translationCalls.length, 8);
    const langs = translationCalls.map((u) => decodeURIComponent(u).split('langpair=fr|')[1]).sort();
    assert.deepStrictEqual(langs, ['ar', 'de', 'en', 'es', 'it', 'pt', 'ru', 'zh']);
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/1');
    assert.strictEqual(result[0].lien, 'http://172.21.180.254:8080/api/trouve/personne/2026-1');
  });

  it('findCrimePorteSur exploite responseData meme sans matches', async () => {
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => ({
        json: async () => ({ responseData: { translatedText: 'HOMICIDE' } }),
      }),
    });

    mock.method(Interpol, 'findOne', (query) => {
      const regex = query['criminels.crimes'];
      assert.ok(regex.source.includes('homicide'));
      return asLean({
        criminels: [
          { interpolId: '2026/1', nom: 'A', prenom: 'B', crimes: 'Homicide volontaire' },
        ],
      });
    });

    const result = await interpolDAO.findCrimePorteSur('meurtre');
    assert.strictEqual(result.length, 1);
  });

  it('findCrimePorteSur exploite matches meme sans responseData', async () => {
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => ({
        json: async () => ({ matches: [{ translation: 'Kidnapping' }] }),
      }),
    });

    mock.method(Interpol, 'findOne', (query) => {
      const regex = query['criminels.crimes'];
      assert.ok(regex.source.includes('kidnapping'));
      return asLean({
        criminels: [
          { interpolId: '2026/1', nom: 'A', prenom: 'B', crimes: 'Kidnapping ring' },
        ],
      });
    });

    const result = await interpolDAO.findCrimePorteSur('rapt');
    assert.strictEqual(result.length, 1);
  });

  it('findCrimePorteSur continue si un match n a pas de translation', async () => {
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => ({
        json: async () => ({ matches: [{}, { translation: 'Kidnapping' }] }),
      }),
    });

    mock.method(Interpol, 'findOne', (query) => {
      const regex = query['criminels.crimes'];
      assert.ok(regex.source.includes('kidnapping'));
      return asLean({
        criminels: [{ interpolId: '2026/1', nom: 'A', prenom: 'B', crimes: 'Kidnapping ring' }],
      });
    });

    const result = await interpolDAO.findCrimePorteSur('rapt');
    assert.strictEqual(result.length, 1);
  });

  it('findCrimePorteSur journalise la liste des traductions avec separateur virgule', async () => {
    const logMock = mock.method(console, 'log', () => {});
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => ({
        json: async () => ({ responseData: { translatedText: 'homicide' }, matches: [{ translation: 'rapto' }] }),
      }),
    });
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [{ interpolId: '2026/1', nom: 'A', prenom: 'B', crimes: 'homicide rapto' }],
    }));

    await interpolDAO.findCrimePorteSur('meurtre');

    assert.strictEqual(logMock.mock.calls.length > 0, true);
    const msg = logMock.mock.calls[0].arguments[0];
    assert.ok(msg.startsWith('[crime] Recherche avec : '));
    assert.ok(msg.includes(', '));
  });

  it('findCrimePorteSur rejette si aucun document ne correspond', async () => {
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => {
        throw new Error('translation offline');
      },
    });
    mock.method(Interpol, 'findOne', () => asLean(null));

    await assert.rejects(async () => interpolDAO.findCrimePorteSur('kidnapping'), /Aucun crime correspondant n'a été trouvé/);
  });

  it('findCrimePorteSur rejette si aucun criminel ne matche la regex', async () => {
    interpolDAO.__setFetchTestHook({
      fetchAvecProxyHook: async () => {
        throw new Error('translation offline');
      },
    });
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [{ interpolId: '2026/1', nom: 'A', prenom: 'B', crimes: 'Fraud only' }],
    }));

    await assert.rejects(async () => interpolDAO.findCrimePorteSur('kidnapping'), /Aucun crime correspondant n'a été trouvé/);
  });

  it('findVisagePaysNaissance rejette si pays invalide', async () => {
    await assert.rejects(async () => interpolDAO.findVisagePaysNaissance('1234'), /nom de pays valide/);
  });

  it('findVisagePaysNaissance rejette si pays invalide avec suffixe', async () => {
    await assert.rejects(async () => interpolDAO.findVisagePaysNaissance('France1'), /nom de pays valide/);
  });

  it('findVisagePaysNaissance rejette si pays invalide avec prefixe', async () => {
    await assert.rejects(async () => interpolDAO.findVisagePaysNaissance('1France'), /nom de pays valide/);
  });

  it('findVisagePaysNaissance retourne les criminels avec image', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [
        { interpolId: '2026/1', paysNaissance: 'France', crimes: 'X', image: 'img' },
        { interpolId: '2026/2', paysNaissance: 'France', crimes: 'Y', image: null },
      ],
    }));

    const result = await interpolDAO.findVisagePaysNaissance('france');

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/1');
  });

  it('findVisagePaysNaissance ignore criminels sans paysNaissance', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [
        { interpolId: '2026/1', image: 'img' },
        { interpolId: '2026/2', paysNaissance: 'France', image: 'img', crimes: 'X' },
      ],
    }));

    const result = await interpolDAO.findVisagePaysNaissance('france');
    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/2');
  });

  it('findVisagePaysNaissance rejette si document absent', async () => {
    mock.method(Interpol, 'findOne', () => asLean(null));

    await assert.rejects(async () => interpolDAO.findVisagePaysNaissance('France'), /Aucun criminel né en France avec une photo/);
  });

  it('findVisagePaysCrime retourne les criminels avec image', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [
        { interpolId: '2026/1', paysCrime: 'France', crimes: 'X', image: 'img' },
      ],
    }));

    const result = await interpolDAO.findVisagePaysCrime('france');

    assert.strictEqual(result.length, 1);
    assert.ok(result[0].image);
    assert.ok(result[0].crimes);
  });

  it('findVisagePaysCrime rejette si pays invalide', async () => {
    await assert.rejects(async () => interpolDAO.findVisagePaysCrime('1France'), /nom de pays valide/);
  });

  it('findVisagePaysCrime rejette si pays invalide avec suffixe', async () => {
    await assert.rejects(async () => interpolDAO.findVisagePaysCrime('France1'), /nom de pays valide/);
  });

  it('findVisagePaysCrime filtre strictement pays et image', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [
        { interpolId: '2026/1', paysCrime: 'France', crimes: 'X', image: 'img' },
        { interpolId: '2026/2', paysCrime: 'France', crimes: 'Y', image: null },
        { interpolId: '2026/3', paysCrime: 'Belgique', crimes: 'Z', image: 'img' },
        { interpolId: '2026/4', crimes: 'NoCountry', image: 'img' },
      ],
    }));

    const result = await interpolDAO.findVisagePaysCrime('france');
    assert.deepStrictEqual(result.map((r) => r.interpolId), ['2026/1']);
  });

  it('findVisagePaysCrime rejette si aucun resultat', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ criminels: [] }));
    await assert.rejects(async () => interpolDAO.findVisagePaysCrime('France'), /Aucun criminel ayant agi en France avec une photo/);
  });

  it('findVisagePaysCrime rejette si document absent', async () => {
    mock.method(Interpol, 'findOne', () => asLean(null));
    await assert.rejects(async () => interpolDAO.findVisagePaysCrime('France'), /Aucun criminel ayant agi en France avec une photo/);
  });

  it('findMechantPasChezLui retourne les criminels hors pays', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [
        { interpolId: '2026/1', nom: 'A', prenom: 'B', nationalite: 'France', paysCrime: 'Belgique', image: 'img' },
      ],
    }));

    const result = await interpolDAO.findMechantPasChezLui();

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/1');
    assert.ok(result[0].lien.includes('2026-1'));
  });

  it('findMechantPasChezLui rejette si aucun criminel compatible', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [
        { interpolId: '2026/1', nationalite: 'France', paysCrime: 'france', image: 'img' },
      ],
    }));

    await assert.rejects(async () => interpolDAO.findMechantPasChezLui(), /Aucun criminel ayant agi hors de son pays/);
  });

  it('findMechantPasChezLui ignore les criminels incomplets', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      criminels: [
        { interpolId: '2026/1', nationalite: 'France', image: 'img' },
        { interpolId: '2026/2', paysCrime: 'Belgique', image: 'img' },
        { interpolId: '2026/3', nom: 'A', prenom: 'B', nationalite: 'France', paysCrime: 'Belgique', image: 'img' },
      ],
    }));

    const result = await interpolDAO.findMechantPasChezLui();

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/3');
  });

  it('findMechantPasChezLui rejette avec message metier si document absent', async () => {
    mock.method(Interpol, 'findOne', () => asLean(null));

    await assert.rejects(
      async () => interpolDAO.findMechantPasChezLui(),
      /Aucun criminel ayant agi hors de son pays/
    );
  });

  it('findDisparuProche rejette si format invalide', async () => {
    await assert.rejects(async () => interpolDAO.findDisparuProche('01/01/2000'), /Format de date invalide/);
  });

  it('findDisparuProche ne requete pas la base si format invalide', async () => {
    let called = 0;
    mock.method(Interpol, 'findOne', () => {
      called += 1;
      return asLean(null);
    });

    await assert.rejects(async () => interpolDAO.findDisparuProche('10-2000'), /Format de date invalide/);
    assert.strictEqual(called, 0);
  });

  it('findDisparuProche retourne les disparus tries', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { nom: 'Far', dateEvenement: '2010-01-20T00:00:00.000Z' },
        { nom: 'Near', dateEvenement: '2010-01-11T00:00:00.000Z' },
      ],
    }));

    const result = await interpolDAO.findDisparuProche('10-01-2010');

    assert.strictEqual(result.disparus[0].nom, 'Near');
    assert.strictEqual(result.disparus[0].diffDays, 2);
    assert.strictEqual(result.disparus[1].diffDays, 11);
  });

  it('findDisparuProche rejette pour date impossible', async () => {
    await assert.rejects(async () => interpolDAO.findDisparuProche('31-02-2010'), /Format de date invalide/);
  });

  it('findDisparuProche rejette si format non separé par tirets', async () => {
    await assert.rejects(async () => interpolDAO.findDisparuProche('10/01/2010'), /Format de date invalide/);
  });

  it('findDisparuProche rejette si jour 00 ou mois 00', async () => {
    await assert.rejects(async () => interpolDAO.findDisparuProche('00-01-2010'), /Format de date invalide/);
    await assert.rejects(async () => interpolDAO.findDisparuProche('01-00-2010'), /Format de date invalide/);
  });

  it('findDisparuProche rejette si aucun disparu avec dateEvenement', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ disparus: [{ nom: 'NoDate' }] }));
    await assert.rejects(async () => interpolDAO.findDisparuProche('10-01-2010'), /Aucun disparu avec une date d'événement trouvé\./);
  });

  it('findDisparuProche rejette si document absent', async () => {
    mock.method(Interpol, 'findOne', () => asLean(null));
    await assert.rejects(async () => interpolDAO.findDisparuProche('10-01-2010'), /Aucun disparu avec une date d'événement trouvé\./);
  });

  it('findDisparuProche rejette si toutes les dates sont invalides', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { nom: 'Invalid1', dateEvenement: '???' },
        { nom: 'Invalid2', dateEvenement: 'invalid' },
      ],
    }));

    const result = await interpolDAO.findDisparuProche('10-01-2010');
    assert.deepStrictEqual(result, { disparus: [] });
  });

  it('setGeoTestHooks ignore les hooks invalides et reset restaure', async () => {
    const cache = new Map([['paris', { lat: 48.8566, lon: 2.3522 }], ['lyon', { lat: 45.764, lon: 4.8357 }]]);

    interpolDAO.__setGeoTestHooks({
      getCoordsHook: async () => {
        throw new Error('should not be used after invalid override');
      },
      sleepHook: async () => {},
      cacheHook: cache,
    });

    interpolDAO.__setGeoTestHooks({
      getCoordsHook: 'bad',
      sleepHook: 12,
      cacheHook: { map: true },
    });
    interpolDAO.__setFetchTestHook({ fetchAvecProxyHook: 'bad' });
    interpolDAO.__resetGeoTestHooks();

    let calls = 0;
    interpolDAO.__setGeoTestHooks({
      sleepHook: async () => {},
      getCoordsHook: async (ville) => {
        calls += 1;
        return ville === 'Paris' || ville === 'Lyon' ? { lat: 1, lon: 1 } : null;
      },
    });

    mock.method(Interpol, 'find', () => asLean([
      { criminels: [{ interpolId: '2026/1', nom: 'A', prenom: 'B', villeNaissance: 'Lyon', crimes: 'X' }] },
    ]));

    const result = await interpolDAO.findNaissanceProcheGeo('Paris');

    assert.strictEqual(result.length, 1);
    assert.strictEqual(calls, 2);
  });

  it('findDisparuProche ignore les dates invalides dans la liste', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { nom: 'Invalid', dateEvenement: 'not-a-date' },
        { nom: 'Valid', dateEvenement: '2010-01-11T00:00:00.000Z' },
      ],
    }));

    const result = await interpolDAO.findDisparuProche('10-01-2010');
    assert.strictEqual(result.disparus.length, 1);
    assert.strictEqual(result.disparus[0].nom, 'Valid');
  });

  it('findDisparuProcheGeo rejette si ville absente', async () => {
    await assert.rejects(async () => interpolDAO.findDisparuProcheGeo(''), /Le nom de la ville est obligatoire/);
  });

  it('findDisparuProcheGeo rejette si ville cible non localisable', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ disparus: [] }));
    interpolDAO.__setGeoTestHooks({
      cacheHook: new Map(),
      sleepHook: async () => {},
      getCoordsHook: async () => null,
    });

    await assert.rejects(
      async () => interpolDAO.findDisparuProcheGeo('VilleIntrouvable'),
      /La ville "VilleIntrouvable" n'a pas pu être localisée\./
    );
  });

  it('findDisparuProcheGeo retourne [] si document absent', async () => {
    const cache = new Map();
    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async (ville) => (ville === 'Paris' ? { lat: 48.8566, lon: 2.3522 } : null),
    });
    mock.method(Interpol, 'findOne', () => asLean(null));
    const logMock = mock.method(console, 'log', () => {});

    const result = await interpolDAO.findDisparuProcheGeo('Paris');

    assert.deepStrictEqual(result, []);
    assert.strictEqual(logMock.mock.calls[0].arguments[0], '[Géo] Total disparus : 0');
    assert.strictEqual(logMock.mock.calls[1].arguments[0], '[Géo] Avec lieuDisparition : 0');
  });

  it('findDisparuProcheGeo utilise le cache cible normalise sans appel geocode', async () => {
    const cache = new Map([['paris', { lat: 48.8566, lon: 2.3522 }], ['lyon', { lat: 45.764, lon: 4.8357 }]]);
    let getCoordsCalled = 0;
    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async () => {
        getCoordsCalled += 1;
        throw new Error('doit rester en cache');
      },
    });

    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { interpolId: '2026/1', nom: 'A', prenom: 'X', lieuDisparition: ' Lyon ', paysPassages: ['France'], dateEvenement: '2010-01-01' },
      ],
    }));

    const result = await interpolDAO.findDisparuProcheGeo(' Paris ');

    assert.strictEqual(result.length, 1);
    assert.strictEqual(getCoordsCalled, 0);
  });

  it('findDisparuProcheGeo filtre, trie et construit le resultat geo', async () => {
    const cache = new Map();
    let sleepCalls = 0;
    const getCoordsCalls = [];

    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {
        sleepCalls += 1;
      },
      getCoordsHook: async (ville) => {
        getCoordsCalls.push(ville);
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        if (ville === 'Lyon') return { lat: 45.764, lon: 4.8357 };
        if (ville === 'Nantes') return { lat: 47.2184, lon: -1.5536 };
        return null;
      },
    });

    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { interpolId: '2026/1', nom: 'A', prenom: 'X', lieuDisparition: 'Lyon', paysPassages: ['France'], dateEvenement: '2010-01-01' },
        { interpolId: '2026/2', nom: 'B', prenom: 'Y', lieuDisparition: 'Nantes', paysPassages: ['France'], dateEvenement: '2011-01-01' },
        { interpolId: '2026/3', nom: 'C', prenom: 'Z', paysPassages: ['France'] },
      ],
    }));

    const logMock = mock.method(console, 'log', () => {});
    const warnMock = mock.method(console, 'warn', () => {});

    const result = await interpolDAO.findDisparuProcheGeo('Paris');

    assert.strictEqual(result.length, 2);
    assert.ok(result[0].distance <= result[1].distance);
    assert.strictEqual(result[0].unite, 'km');
    assert.strictEqual(logMock.mock.calls[0].arguments[0], '[Géo] Total disparus : 3');
    assert.strictEqual(logMock.mock.calls[1].arguments[0], '[Géo] Avec lieuDisparition : 2');
    assert.strictEqual(warnMock.mock.calls.length, 0);
    assert.deepStrictEqual(getCoordsCalls, ['Paris', 'Lyon', 'Nantes']);
    assert.strictEqual(sleepCalls, 2);
    assert.deepStrictEqual(cache.get('lyon'), { lat: 45.764, lon: 4.8357 });
    assert.deepStrictEqual(cache.get('nantes'), { lat: 47.2184, lon: -1.5536 });
  });

  it('findDisparuProcheGeo continue si un lieu echoue', async () => {
    const cache = new Map();
    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async (ville) => {
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        if (ville === 'Lyon') throw new Error('geo error');
        if (ville === 'Nantes') return { lat: 47.2184, lon: -1.5536 };
        return null;
      },
    });

    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { interpolId: '2026/1', nom: 'A', prenom: 'X', lieuDisparition: 'Lyon', paysPassages: ['France'], dateEvenement: '2010-01-01' },
        { interpolId: '2026/2', nom: 'B', prenom: 'Y', lieuDisparition: 'Nantes', paysPassages: ['France'], dateEvenement: '2011-01-01' },
      ],
    }));

    const warnMock = mock.method(console, 'warn', () => {});

    const result = await interpolDAO.findDisparuProcheGeo('Paris');

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0].interpolId, '2026/2');
    assert.strictEqual(warnMock.mock.calls.length, 1);
    assert.strictEqual(warnMock.mock.calls[0].arguments[0], 'Erreur pour Lyon');
  });

  it('findDisparuProcheGeo ne push pas si geocode introuvable', async () => {
    const cache = new Map();
    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async (ville) => {
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        return null;
      },
    });

    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { interpolId: '2026/1', nom: 'A', prenom: 'X', lieuDisparition: 'Lyon', paysPassages: ['France'], dateEvenement: '2010-01-01' },
      ],
    }));

    const warnMock = mock.method(console, 'warn', () => {});
    const result = await interpolDAO.findDisparuProcheGeo('Paris');

    assert.deepStrictEqual(result, []);
    assert.strictEqual(warnMock.mock.calls.length, 0);
    assert.strictEqual(cache.has('lyon'), false);
  });

  it('findDisparuProcheGeo journalise la recuperation du lieu', async () => {
    const cache = new Map();
    const logMock = mock.method(console, 'log', () => {});
    interpolDAO.__setGeoTestHooks({
      cacheHook: cache,
      sleepHook: async () => {},
      getCoordsHook: async (ville) => {
        if (ville === 'Paris') return { lat: 48.8566, lon: 2.3522 };
        if (ville === 'Lyon') return { lat: 45.764, lon: 4.8357 };
        return null;
      },
    });

    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [{ interpolId: '2026/1', nom: 'A', prenom: 'X', lieuDisparition: 'Lyon', paysPassages: [], dateEvenement: '2010-01-01' }],
    }));

    await interpolDAO.findDisparuProcheGeo('Paris');

    assert.ok(logMock.mock.calls.some((c) => c.arguments[0] === '[Géo] Récupération pour : Lyon...'));
  });

  it('findPeutEtreAlle rejette si pays invalide', async () => {
    await assert.rejects(async () => interpolDAO.findPeutEtreAlle('1234'), /nom de pays valide/);
  });

  it('findPeutEtreAlle rejette pour pays mal forme avec suffixe', async () => {
    await assert.rejects(async () => interpolDAO.findPeutEtreAlle('France1'), /nom de pays valide/);
  });

  it('findPeutEtreAlle rejette pour pays mal forme avec prefixe', async () => {
    await assert.rejects(async () => interpolDAO.findPeutEtreAlle('1France'), /nom de pays valide/);
  });

  it('findPeutEtreAlle rejette pour pays avec caractere interdit', async () => {
    await assert.rejects(async () => interpolDAO.findPeutEtreAlle('Fran$e'), /nom de pays valide/);
  });

  it('findPeutEtreAlle rejette si aucun document/disparu', async () => {
    mock.method(Interpol, 'findOne', () => asLean(null));
    await assert.rejects(async () => interpolDAO.findPeutEtreAlle('France'), /Aucun disparu ayant pu passer par France/);
  });

  it('findPeutEtreAlle retourne les disparus compatibles', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { interpolId: '2026/1', nom: 'A', prenom: 'B', paysPassages: ['France'], dateEvenement: '2010-01-10' },
        { interpolId: '2026/2', nom: 'C', prenom: 'D', paysPassages: ['Belgique', 'France'], dateEvenement: '2010-01-11' },
        { interpolId: '2026/3', nom: 'E', prenom: 'F', paysPassages: ['Français'], dateEvenement: '2010-01-12' },
      ],
    }));

    const result = await interpolDAO.findPeutEtreAlle('france');

    assert.strictEqual(result.length, 2);
    assert.strictEqual(result[0].interpolId, '2026/1');
    assert.strictEqual(result[1].interpolId, '2026/2');
    assert.ok(result[0].lien.includes('2026-1'));
  });

  it('findPeutEtreAlle ignore les disparus sans paysPassages', async () => {
    mock.method(Interpol, 'findOne', () => asLean({
      disparus: [
        { interpolId: '2026/1', nom: 'A', prenom: 'B' },
      ],
    }));

    await assert.rejects(async () => interpolDAO.findPeutEtreAlle('france'), /Aucun disparu ayant pu passer par france/);
  });

  it('ajouterPaysVisite rejette si pays invalide', async () => {
    await assert.rejects(async () => interpolDAO.ajouterPaysVisite('2026-1', '1234'), /nom de pays valide/);
  });

  it('ajouterPaysVisite rejette si pays mal forme avec suffixe', async () => {
    await assert.rejects(async () => interpolDAO.ajouterPaysVisite('2026-1', 'France1'), /nom de pays valide/);
  });

  it('ajouterPaysVisite rejette si pays mal forme avec prefixe', async () => {
    await assert.rejects(async () => interpolDAO.ajouterPaysVisite('2026-1', '1France'), /nom de pays valide/);
  });

  it('ajouterPaysVisite rejette si disparu introuvable', async () => {
    mock.method(Interpol, 'findOne', (query) => {
      assert.deepStrictEqual(query, { 'disparus.interpolId': '2026/1' });
      return asLean(null);
    });

    await assert.rejects(async () => interpolDAO.ajouterPaysVisite('2026-1', 'France'), /Disparu à l'id 2026\/1 non trouvé/);
  });

  it('ajouterPaysVisite rejette si document sans disparu cible', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ disparus: [{ interpolId: '2026/9', paysPassages: [] }] }));

    await assert.rejects(async () => interpolDAO.ajouterPaysVisite('2026-1', 'France'), /Disparu à l'id 2026\/1 non trouvé/);
  });

  it('ajouterPaysVisite rejette si pays deja present', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ disparus: [{ interpolId: '2026/1', paysPassages: ['France'] }] }));

    await assert.rejects(async () => interpolDAO.ajouterPaysVisite('2026-1', 'France'), /déjà dans la liste/);
  });

  it('ajouterPaysVisite pousse le pays et retourne le resume', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ disparus: [{ interpolId: '2026/1', paysPassages: [] }] }));
    mock.method(Interpol, 'findOneAndUpdate', async (query, update, options) => {
      assert.deepStrictEqual(query, { 'disparus.interpolId': '2026/1' });
      assert.deepStrictEqual(update, { $push: { 'disparus.$.paysPassages': 'France' } });
      assert.deepStrictEqual(options, { returnDocument: 'after' });
      return {};
    });

    const result = await interpolDAO.ajouterPaysVisite('2026-1', 'France');

    assert.deepStrictEqual(result, { interpolId: '2026/1', paysAjoute: 'France' });
  });

  it('ajouterPaysVisite accepte paysPassages manquant', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ disparus: [{ interpolId: '2026/1' }] }));
    mock.method(Interpol, 'findOneAndUpdate', async () => ({}));

    const result = await interpolDAO.ajouterPaysVisite('2026-1', 'France');

    assert.deepStrictEqual(result, { interpolId: '2026/1', paysAjoute: 'France' });
  });

  it('ajouterPaysVisite ajoute un pays different meme si un autre existe deja', async () => {
    mock.method(Interpol, 'findOne', () => asLean({ disparus: [{ interpolId: '2026/1', paysPassages: ['Belgique'] }] }));
    mock.method(Interpol, 'findOneAndUpdate', async () => ({}));

    const result = await interpolDAO.ajouterPaysVisite('2026-1', 'France');

    assert.deepStrictEqual(result, { interpolId: '2026/1', paysAjoute: 'France' });
  });
});

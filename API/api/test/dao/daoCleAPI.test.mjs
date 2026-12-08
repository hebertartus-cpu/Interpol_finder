import assert from 'node:assert';
import { afterEach, describe, it, mock } from 'node:test';
import si from 'systeminformation';
import crypto from 'crypto';

import { cleAPIDAO } from '../../dao/cleAPIDAO.mjs';
import { CleAPI } from '../../models/CleAPI.mjs';

describe('cleAPIDAO', () => {
    afterEach(() => {
        mock.restoreAll();
    });

    describe('checkAuthAndAdmin', () => {
        it('rejette en 401 si la cle n existe pas', async () => {
            mock.method(CleAPI, 'findOne', async (query) => {
                assert.deepStrictEqual(query, { key: 'missing-key' });
                return null;
            });

            await assert.rejects(
                async () => cleAPIDAO.checkAuthAndAdmin('missing-key'),
                (err) => {
                    assert.strictEqual(err.message, 'Unauthorized');
                    assert.strictEqual(err.statusCode, 401);
                    return true;
                },
            );
        });

        it('rejette en 401 si lastUse est expire', async () => {
            const requester = {
                lastUse: new Date(Date.now() - 220 * 24 * 60 * 60 * 1000),
                isAdmin: true,
                save: async () => requester,
            };
            mock.method(CleAPI, 'findOne', async () => requester);

            await assert.rejects(
                async () => cleAPIDAO.checkAuthAndAdmin('expired-key'),
                (err) => {
                    assert.strictEqual(err.message, 'Unauthorized');
                    assert.strictEqual(err.statusCode, 401);
                    return true;
                },
            );
        });

        it('met a jour lastUse et retourne le requester admin', async () => {
            let saveCount = 0;
            const requester = {
                lastUse: new Date(),
                isAdmin: true,
                save: async () => {
                    saveCount += 1;
                    return requester;
                },
            };
            mock.method(CleAPI, 'findOne', async () => requester);

            const result = await cleAPIDAO.checkAuthAndAdmin('admin-key');

            assert.strictEqual(result, requester);
            assert.strictEqual(saveCount, 1);
            assert.ok(requester.lastUse instanceof Date);
        });

        it('accepte une cle exactement a la borne des 6 mois', async () => {
            const RealDate = Date;
            const fixedNow = new RealDate('2026-03-25T12:00:00.000Z').getTime();
            class FakeDate extends RealDate {
                constructor(...args) {
                    if (args.length === 0) {
                        super(fixedNow);
                    } else {
                        super(...args);
                    }
                }
                static now() {
                    return fixedNow;
                }
            }
            FakeDate.parse = RealDate.parse;
            FakeDate.UTC = RealDate.UTC;

            const boundary = new RealDate(fixedNow);
            boundary.setMonth(boundary.getMonth() - 6);

            let saveCount = 0;
            const requester = {
                lastUse: boundary,
                isAdmin: true,
                save: async () => {
                    saveCount += 1;
                    return requester;
                },
            };

            globalThis.Date = FakeDate;
            mock.method(CleAPI, 'findOne', async () => requester);
            try {
                const result = await cleAPIDAO.checkAuthAndAdmin('boundary-key');
                assert.strictEqual(result, requester);
                assert.strictEqual(saveCount, 1);
            } finally {
                globalThis.Date = RealDate;
            }
        });

        it('rejette en 403 si la cle n est pas admin', async () => {
            let saveCount = 0;
            const requester = {
                isAdmin: false,
                save: async () => {
                    saveCount += 1;
                    return requester;
                },
            };
            mock.method(CleAPI, 'findOne', async () => requester);

            await assert.rejects(
                async () => cleAPIDAO.checkAuthAndAdmin('user-key'),
                (err) => {
                    assert.strictEqual(err.message, 'Forbidden');
                    assert.strictEqual(err.statusCode, 403);
                    return true;
                },
            );

            assert.strictEqual(saveCount, 1);
            assert.ok(requester.lastUse instanceof Date);
        });
    });

    describe('findAll', () => {
        it('delegue a CleAPI.find avec la projection attendue', async () => {
            const expected = [{ key: 'k1' }];
            mock.method(cleAPIDAO, 'checkAuthAndAdmin', async () => ({ isAdmin: true }));
            const mockedFind = mock.method(CleAPI, 'find', async (query, projection) => {
                assert.deepStrictEqual(query, {});
                assert.strictEqual(projection, 'key creationDate lastUse');
                return expected;
            });

            const result = await cleAPIDAO.findAll('admin-key');

            assert.deepStrictEqual(result, expected);
            assert.strictEqual(mockedFind.mock.calls.length, 1);
        });
    });

    describe('create', () => {
        it('cree une nouvelle cle de 64 caracteres et isAdmin=false', async () => {
            mock.method(cleAPIDAO, 'checkAuthAndAdmin', async () => ({ isAdmin: true }));
            mock.method(si, 'cpuTemperature', async () => ({ main: 42.5 }));
            let saveCount = 0;
            mock.method(CleAPI.prototype, 'save', async function save() {
                saveCount += 1;
                return this;
            });

            const result = await cleAPIDAO.create('admin-key');

            assert.strictEqual(saveCount, 1);
            assert.strictEqual(result.isAdmin, false);
            assert.strictEqual(typeof result.key, 'string');
            assert.strictEqual(result.key.length, 64);
            assert.match(result.key, /^[a-f0-9]{64}$/);
        });

        it('construit lentropie avec le separateur |', async () => {
            const realCreateHash = crypto.createHash;
            mock.method(cleAPIDAO, 'checkAuthAndAdmin', async () => ({ isAdmin: true }));
            mock.method(si, 'cpuTemperature', async () => ({ main: 7 }));
            mock.method(Date, 'now', () => 1234567890);
            mock.method(crypto, 'randomBytes', () => Buffer.from('ab', 'hex'));
            mock.method(process.hrtime, 'bigint', () => 99n);
            mock.method(CleAPI.prototype, 'save', async function save() {
                return this;
            });

            const expectedKey = realCreateHash('sha256')
                .update('7|1234567890|ab|99')
                .digest('hex')
                .substring(0, 64);

            const result = await cleAPIDAO.create('admin-key');

            assert.strictEqual(result.key, expectedKey);
        });

        it('tronque explicitement la cle a 64 caracteres', async () => {
            mock.method(cleAPIDAO, 'checkAuthAndAdmin', async () => ({ isAdmin: true }));
            mock.method(si, 'cpuTemperature', async () => ({ main: 1 }));
            mock.method(Date, 'now', () => 1);
            mock.method(crypto, 'randomBytes', () => Buffer.from('aa', 'hex'));
            mock.method(process.hrtime, 'bigint', () => 1n);
            mock.method(crypto, 'createHash', () => ({
                update() {
                    return this;
                },
                digest() {
                    return 'b'.repeat(128);
                },
            }));
            mock.method(CleAPI.prototype, 'save', async function save() {
                return this;
            });

            const result = await cleAPIDAO.create('admin-key');

            assert.strictEqual(result.key, 'b'.repeat(64));
            assert.strictEqual(result.key.length, 64);
        });
    });

    describe('delete', () => {
        it('retourne le document supprime', async () => {
            const expected = { _id: 'id-1' };
            mock.method(cleAPIDAO, 'checkAuthAndAdmin', async () => ({ isAdmin: true }));
            mock.method(CleAPI, 'findOneAndDelete', async (query) => {
                assert.deepStrictEqual(query, { _id: 'id-1' });
                return expected;
            });

            const result = await cleAPIDAO.delete('admin-key', 'id-1');

            assert.deepStrictEqual(result, expected);
        });

        it('rejette en 404 si aucun document a supprimer', async () => {
            mock.method(cleAPIDAO, 'checkAuthAndAdmin', async () => ({ isAdmin: true }));
            mock.method(CleAPI, 'findOneAndDelete', async () => null);

            await assert.rejects(
                async () => cleAPIDAO.delete('admin-key', 'missing-id'),
                (err) => {
                    assert.strictEqual(err.message, 'Not Found');
                    assert.strictEqual(err.statusCode, 404);
                    return true;
                },
            );
        });
    });

    describe('purge', () => {
        it('supprime via la requete attendue et retourne deletedCount', async () => {
            const RealDate = Date;
            const fixedNow = new RealDate('2026-03-25T12:00:00.000Z').getTime();
            class FakeDate extends RealDate {
                constructor(...args) {
                    if (args.length === 0) {
                        super(fixedNow);
                    } else {
                        super(...args);
                    }
                }
                static now() {
                    return fixedNow;
                }
            }
            FakeDate.parse = RealDate.parse;
            FakeDate.UTC = RealDate.UTC;

            const expectedCutoff = new RealDate(fixedNow);
            expectedCutoff.setMonth(expectedCutoff.getMonth() - 6);

            mock.method(cleAPIDAO, 'checkAuthAndAdmin', async () => ({ isAdmin: true }));
            const mockedDeleteMany = mock.method(CleAPI, 'deleteMany', async (query) => {
                assert.ok(Array.isArray(query.$or));
                assert.strictEqual(query.$or.length, 2);
                assert.strictEqual(query.$or[0].lastUse.$lt.getTime(), expectedCutoff.getTime());
                assert.strictEqual(query.$or[1].creationDate.$lt.getTime(), expectedCutoff.getTime());
                assert.strictEqual(query.$or[1].lastUse.$exists, false);
                return { deletedCount: 3 };
            });

            globalThis.Date = FakeDate;
            let result;
            try {
                result = await cleAPIDAO.purge('admin-key');
            } finally {
                globalThis.Date = RealDate;
            }

            assert.strictEqual(mockedDeleteMany.mock.calls.length, 1);
            assert.deepStrictEqual(result, {
                message: 'Purge effectuée avec succès',
                deletedCount: 3,
            });
        });
    });

    describe('validateByKey', () => {
        it('rejette en 401 si la cle est introuvable', async () => {
            mock.method(CleAPI, 'findOne', async (query) => {
                assert.deepStrictEqual(query, { key: 'missing' });
                return null;
            });

            await assert.rejects(
                async () => cleAPIDAO.validateByKey('missing'),
                (err) => {
                    assert.strictEqual(err.message, 'Unauthorized');
                    assert.strictEqual(err.statusCode, 401);
                    return true;
                },
            );
        });

        it('rejette en 401 si la cle est expiree (via creationDate)', async () => {
            const key = {
                creationDate: new Date(Date.now() - 220 * 24 * 60 * 60 * 1000),
                save: async () => key,
            };
            mock.method(CleAPI, 'findOne', async () => key);

            await assert.rejects(
                async () => cleAPIDAO.validateByKey('expired'),
                (err) => {
                    assert.strictEqual(err.message, 'Unauthorized');
                    assert.strictEqual(err.statusCode, 401);
                    return true;
                },
            );
        });

        it('rejette en 401 si la cle est expiree (via lastUse)', async () => {
            const key = {
                creationDate: new Date(),
                lastUse: new Date(Date.now() - 220 * 24 * 60 * 60 * 1000),
                save: async () => key,
            };
            mock.method(CleAPI, 'findOne', async () => key);

            await assert.rejects(
                async () => cleAPIDAO.validateByKey('expired-lastuse'),
                (err) => {
                    assert.strictEqual(err.message, 'Unauthorized');
                    assert.strictEqual(err.statusCode, 401);
                    return true;
                },
            );
        });

        it('met a jour lastUse et retourne la cle valide', async () => {
            let saveCount = 0;
            const key = {
                creationDate: new Date(),
                lastUse: new Date(),
                save: async () => {
                    saveCount += 1;
                    return key;
                },
            };
            mock.method(CleAPI, 'findOne', async () => key);

            const result = await cleAPIDAO.validateByKey('ok-key');

            assert.strictEqual(result, key);
            assert.strictEqual(saveCount, 1);
            assert.ok(key.lastUse instanceof Date);
        });

        it('accepte une cle exactement a la borne des 6 mois', async () => {
            const RealDate = Date;
            const fixedNow = new RealDate('2026-03-25T12:00:00.000Z').getTime();
            class FakeDate extends RealDate {
                constructor(...args) {
                    if (args.length === 0) {
                        super(fixedNow);
                    } else {
                        super(...args);
                    }
                }
                static now() {
                    return fixedNow;
                }
            }
            FakeDate.parse = RealDate.parse;
            FakeDate.UTC = RealDate.UTC;

            const boundary = new RealDate(fixedNow);
            boundary.setMonth(boundary.getMonth() - 6);

            let saveCount = 0;
            const key = {
                creationDate: new RealDate('2025-01-01T00:00:00.000Z'),
                lastUse: boundary,
                save: async () => {
                    saveCount += 1;
                    return key;
                },
            };

            globalThis.Date = FakeDate;
            mock.method(CleAPI, 'findOne', async (query) => {
                assert.deepStrictEqual(query, { key: 'boundary-ok' });
                return key;
            });

            try {
                const result = await cleAPIDAO.validateByKey('boundary-ok');
                assert.strictEqual(result, key);
                assert.strictEqual(saveCount, 1);
            } finally {
                globalThis.Date = RealDate;
            }
        });
    });
});
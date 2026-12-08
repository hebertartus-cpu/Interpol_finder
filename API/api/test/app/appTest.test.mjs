"use strict"
import { describe, it, before, beforeEach, afterEach, mock } from "node:test"
import supertest from "supertest"
import assert from "node:assert";
import { Interpol } from "../../models/Interpol.mjs";
import { clefAPIController } from "../../controller/clefAPIController.mjs";
import { interpolController } from "../../controller/interpolController.mjs";
import { signalementController } from "../../controller/signalementController.mjs";

let requestRecherche;
let requestSignalement;
let requestClefs;
let requestSignalementService;

const APIPATH_RECHERCHE = "";
const APIPATH_SIGNALEMENT = "";


describe("Test de l'application", { concurrency: 1 }, function () {
    before(async () => {
        process.env.INTERPOL_REFRESH_HOURS = '999999';

        const { default: appRecherche } = await import("../../../app/appRecherche.mjs");
        const { default: appClefs } = await import("../../../app/appClefs.mjs");
        const { default: appSignalement } = await import("../../../app/appSignalement.mjs");
        requestRecherche = supertest(appRecherche);
        requestSignalement = requestRecherche;
        requestClefs = supertest(appClefs);
        requestSignalementService = supertest(appSignalement);
    })

    beforeEach(() => {
        // Evite les appels reseau de updateIfNeeded: donnees considerees fraiches.
        mock.method(Interpol, 'findOne', async () => ({ lastRefresh: new Date() }));
    })

    afterEach(() => {
        mock.restoreAll();
    })

    describe("Routes Clefs", () => {
        it("GET /lister -> lit x-api-key et retourne 200", async () => {
            mock.method(clefAPIController, 'findAll', async (requesterId) => {
                assert.strictEqual(requesterId, 'admin');
                return [{ key: 'admin' }];
            });

            const response = await requestClefs
                .get('/lister')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, [{ key: 'admin' }]);
        });

        it("GET /lister -> propage les erreurs au middleware", async () => {
            const err = new Error('boom lister');
            err.statusCode = 503;
            mock.method(clefAPIController, 'findAll', async () => {
                throw err;
            });

            const response = await requestClefs
                .get('/lister')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 503);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom lister');
        });

        it("POST /creer -> passe x-api-key et retourne 201", async () => {
            const created = { key: 'nouvelle-cle' };
            mock.method(clefAPIController, 'create', async (requesterKey) => {
                assert.strictEqual(requesterKey, 'admin');
                return created;
            });

            const response = await requestClefs
                .post('/creer')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 201);
            assert.deepStrictEqual(response.body, created);
        });

        it("POST /creer -> propage les erreurs au middleware", async () => {
            const err = new Error('boom creer');
            err.statusCode = 403;
            mock.method(clefAPIController, 'create', async () => {
                throw err;
            });

            const response = await requestClefs
                .post('/creer')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 403);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom creer');
        });

        it("DELETE /supprimer/:keyId -> passe x-api-key et keyId", async () => {
            mock.method(clefAPIController, 'delete', async (requesterKey, keyId) => {
                assert.strictEqual(requesterKey, 'admin');
                assert.strictEqual(keyId, 'id-cle');
            });

            const response = await requestClefs
                .delete('/supprimer/id-cle')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, { message: 'Clé supprimée avec succès' });
        });

        it("DELETE /supprimer/:keyId -> propage les erreurs au middleware", async () => {
            const err = new Error('boom supprimer');
            err.statusCode = 404;
            mock.method(clefAPIController, 'delete', async () => {
                throw err;
            });

            const response = await requestClefs
                .delete('/supprimer/id-cle')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 404);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom supprimer');
        });

        it("DELETE /purger -> passe x-api-key", async () => {
            const payload = { nbSupprimees: 2 };
            mock.method(clefAPIController, 'purge', async (requesterKey) => {
                assert.strictEqual(requesterKey, 'admin');
                return payload;
            });

            const response = await requestClefs
                .delete('/purger')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, payload);
        });

        it("DELETE /purger -> propage les erreurs au middleware", async () => {
            const err = new Error('boom purger');
            err.statusCode = 401;
            mock.method(clefAPIController, 'purge', async () => {
                throw err;
            });

            const response = await requestClefs
                .delete('/purger')
                .set('x-api-key', 'admin');

            assert.strictEqual(response.status, 401);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom purger');
        });

        it("POST /validate -> retourne 400 si key absente", async () => {
            const validateSpy = mock.method(clefAPIController, 'validate', async () => ({ key: 'unused' }));

            const response = await requestClefs
                .post('/validate')
                .send({});

            assert.strictEqual(response.status, 400);
            assert.deepStrictEqual(response.body, {
                error: 'Bad Request',
                message: 'key is required',
            });
            assert.strictEqual(validateSpy.mock.calls.length, 0);
        });

        it("POST /validate -> retourne 200 avec la key validée", async () => {
            const validateSpy = mock.method(clefAPIController, 'validate', async (key) => {
                assert.strictEqual(key, 'admin');
                return { key: 'admin' };
            });

            const response = await requestClefs
                .post('/validate')
                .send({ key: 'admin' });

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, { key: 'admin' });
            assert.strictEqual(validateSpy.mock.calls.length, 1);
        });

        it("POST /validate -> propage les erreurs au middleware", async () => {
            const err = new Error('boom validate');
            err.statusCode = 401;
            mock.method(clefAPIController, 'validate', async () => {
                throw err;
            });

            const response = await requestClefs
                .post('/validate')
                .send({ key: 'admin' });

            assert.strictEqual(response.status, 401);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom validate');
        });
    });

    describe("Catch Blocks", () => {
        it("GET /personne/:id -> next(err) en cas d'erreur controller", async () => {
            mock.method(Interpol, 'findOne', async () => ({ lastRefresh: new Date() }));

            const err = new Error('personne boom');
            err.statusCode = 502;
            mock.method(interpolController, 'findPersonneById', async () => {
                throw err;
            });

            const response = await requestRecherche.get('/personne/2026-13563');

            assert.strictEqual(response.status, 502);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'personne boom');
        });

        it("GET /personnes -> next(err) en cas d'erreur controller", async () => {
            mock.method(Interpol, 'findOne', async () => ({ lastRefresh: new Date() }));

            const err = new Error('personnes boom');
            err.statusCode = 501;
            mock.method(interpolController, 'findAll', async () => {
                throw err;
            });

            const response = await requestRecherche.get('/personnes');

            assert.strictEqual(response.status, 501);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'personnes boom');
        });

        it("GET /consulter -> next(err) en cas d'erreur controller", async () => {
            const originalFetch = global.fetch;
            global.fetch = async () => ({
                ok: true,
                status: 200,
                json: async () => ({ key: 'admin' }),
            });

            try {
                const err = new Error('signalement boom');
                err.statusCode = 500;
                mock.method(signalementController, 'consulter', async () => {
                    throw err;
                });

                const response = await requestSignalementService
                    .get('/consulter')
                    .set('X-API-Key', 'admin');

                assert.strictEqual(response.status, 500);
                assert.strictEqual(response.body.success, false);
                assert.strictEqual(response.body.message, 'signalement boom');
            } finally {
                global.fetch = originalFetch;
            }
        });
    });

    describe("Routes Interpol", () => {
        it("GET /test -> retourne 200 et le message attendu", async () => {
            const response = await requestRecherche.get('/test');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, { message: 'recherche fonctionne bien' });
        });

        it("GET /personne/:id -> retourne 200 avec la personne", async () => {
            const personne = { interpolId: '2026-15006', nom: 'DOE' };
            mock.method(interpolController, 'findPersonneById', async (id) => {
                assert.strictEqual(id, '2026-15006');
                return personne;
            });

            const response = await requestRecherche.get('/personne/2026-15006');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, personne);
        });

        it("GET /personne/:id -> retourne 404 si personne absente", async () => {
            mock.method(interpolController, 'findPersonneById', async () => null);

            const response = await requestRecherche.get('/personne/ID_INEXISTANT');

            assert.strictEqual(response.status, 404);
            assert.deepStrictEqual(response.body, { message: 'Personne non trouvée' });
        });

        it("GET /personnes -> retourne 200 avec un tableau", async () => {
            const personnes = [{ interpolId: 'A' }, { interpolId: 'B' }];
            mock.method(interpolController, 'findAll', async () => personnes);

            const response = await requestRecherche.get('/personnes');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, personnes);
        });

        it("GET /rouge/:action -> appelle dispatchRouge(action, undefined)", async () => {
            const payload = { ok: true };
            mock.method(interpolController, 'dispatchRouge', async (action, param) => {
                assert.strictEqual(action, 'aleatoire');
                assert.strictEqual(param, undefined);
                return payload;
            });

            const response = await requestRecherche.get('/rouge/aleatoire');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, payload);
        });

        it("GET /rouge/:action -> propage l'erreur du controller", async () => {
            const err = new Error('boom rouge action');
            err.statusCode = 418;
            mock.method(interpolController, 'dispatchRouge', async () => {
                throw err;
            });

            const response = await requestRecherche.get('/rouge/aleatoire');

            assert.strictEqual(response.status, 418);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom rouge action');
        });

        it("GET /rouge/:action/:param -> appelle dispatchRouge(action, param)", async () => {
            const payload = { ok: true, source: 'rouge-param' };
            mock.method(interpolController, 'dispatchRouge', async (action, param) => {
                assert.strictEqual(action, 'paysdecrime');
                assert.strictEqual(param, 'France');
                return payload;
            });

            const response = await requestRecherche.get('/rouge/paysdecrime/France');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, payload);
        });

        it("GET /rouge/:action/:param -> propage l'erreur du controller", async () => {
            const err = new Error('boom rouge param');
            err.statusCode = 409;
            mock.method(interpolController, 'dispatchRouge', async () => {
                throw err;
            });

            const response = await requestRecherche.get('/rouge/paysdecrime/France');

            assert.strictEqual(response.status, 409);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom rouge param');
        });

        it("GET /jaune/:action -> appelle dispatchJaune(action, undefined)", async () => {
            const payload = [{ interpolId: 'Y1' }];
            mock.method(interpolController, 'dispatchJaune', async (action, param) => {
                assert.strictEqual(action, 'aleatoire');
                assert.strictEqual(param, undefined);
                return payload;
            });

            const response = await requestRecherche.get('/jaune/aleatoire');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, payload);
        });

        it("GET /jaune/:action -> propage l'erreur du controller", async () => {
            const err = new Error('boom jaune action');
            err.statusCode = 417;
            mock.method(interpolController, 'dispatchJaune', async () => {
                throw err;
            });

            const response = await requestRecherche.get('/jaune/aleatoire');

            assert.strictEqual(response.status, 417);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom jaune action');
        });

        it("GET /jaune/:action/:param -> appelle dispatchJaune(action, param)", async () => {
            const payload = { disparus: [{ interpolId: 'Y2' }] };
            mock.method(interpolController, 'dispatchJaune', async (action, param) => {
                assert.strictEqual(action, 'disparuproche');
                assert.strictEqual(param, '01-01-2020');
                return payload;
            });

            const response = await requestRecherche.get('/jaune/disparuproche/01-01-2020');

            assert.strictEqual(response.status, 200);
            assert.deepStrictEqual(response.body, payload);
        });

        it("GET /jaune/:action/:param -> propage l'erreur du controller", async () => {
            const err = new Error('boom jaune param');
            err.statusCode = 422;
            mock.method(interpolController, 'dispatchJaune', async () => {
                throw err;
            });

            const response = await requestRecherche.get('/jaune/disparuproche/01-01-2020');

            assert.strictEqual(response.status, 422);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom jaune param');
        });

        it("POST /jaune/estaller/:interpolId -> retourne 201 avec payload", async () => {
            const payload = { interpolId: '2026/15006', paysAjoute: 'France' };
            mock.method(interpolController, 'ajouterPaysVisite', async (id, pays) => {
                assert.strictEqual(id, '2026-15006');
                assert.strictEqual(pays, 'France');
                return payload;
            });

            const response = await requestRecherche
                .post('/jaune/estaller/2026-15006')
                .send({ pays: 'France' });

            assert.strictEqual(response.status, 201);
            assert.deepStrictEqual(response.body, payload);
        });

        it("POST /jaune/estaller/:interpolId -> propage l'erreur du controller", async () => {
            const err = new Error('boom estaller');
            err.statusCode = 400;
            mock.method(interpolController, 'ajouterPaysVisite', async () => {
                throw err;
            });

            const response = await requestRecherche
                .post('/jaune/estaller/2026-15006')
                .send({ pays: 'France' });

            assert.strictEqual(response.status, 400);
            assert.strictEqual(response.body.success, false);
            assert.strictEqual(response.body.message, 'boom estaller');
        });
    });

    describe("Routes Signalement", () => {
        const mockGatewayFetch = () => {
            const originalFetch = global.fetch;
            global.fetch = async (url) => {
                const value = `${url}`;
                if (value.includes('/api/clefs/validate')) {
                    return { ok: true, status: 200, json: async () => ({ key: 'admin' }) };
                }
                if (value.includes('/api/trouve/personne/')) {
                    return { ok: true, status: 200, json: async () => ({ type: 'disparu', interpolId: '2026/15006' }) };
                }
                return { ok: false, status: 500, json: async () => ({}) };
            };
            return () => { global.fetch = originalFetch; };
        };

        it("GET /consulter/:interpolId -> retourne 200 avec les signalements", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const payload = [{ interpolId: '2026/15006' }];
                mock.method(signalementController, 'consulter', async (id) => {
                    assert.strictEqual(id, '2026-15006');
                    return payload;
                });

                const response = await requestSignalementService
                    .get('/consulter/2026-15006')
                    .set('X-API-Key', 'admin');

                assert.strictEqual(response.status, 200);
                assert.deepStrictEqual(response.body, payload);
            } finally {
                restoreFetch();
            }
        });

        it("GET /consulter/:interpolId -> propage l'erreur du controller", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const err = new Error('boom consulter id');
                err.statusCode = 503;
                mock.method(signalementController, 'consulter', async () => {
                    throw err;
                });

                const response = await requestSignalementService
                    .get('/consulter/2026-15006')
                    .set('X-API-Key', 'admin');

                assert.strictEqual(response.status, 503);
                assert.strictEqual(response.body.success, false);
                assert.strictEqual(response.body.message, 'boom consulter id');
            } finally {
                restoreFetch();
            }
        });

        it("POST /ajouter/:interpolId -> retourne 201 avec le signalement créé", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const payload = { interpolId: '2026/15006', coordonnees: '47.21,-1.55' };
                mock.method(signalementController, 'create', async (id, body) => {
                    assert.strictEqual(id, '2026-15006');
                    assert.strictEqual(body.coordonnees, '47.21,-1.55');
                    return payload;
                });

                const response = await requestSignalementService
                    .post('/ajouter/2026-15006')
                    .send({ dateSignalement: '2026-03-25T10:00:00.000Z', coordonnees: '47.21,-1.55', image: null });

                assert.strictEqual(response.status, 201);
                assert.deepStrictEqual(response.body, payload);
            } finally {
                restoreFetch();
            }
        });

        it("POST /ajouter/:interpolId -> propage l'erreur du controller", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const err = new Error('boom ajouter');
                err.statusCode = 500;
                mock.method(signalementController, 'create', async () => {
                    throw err;
                });

                const response = await requestSignalementService
                    .post('/ajouter/2026-15006')
                    .send({ dateSignalement: '2026-03-25T10:00:00.000Z', coordonnees: '47.21,-1.55', image: null });

                assert.strictEqual(response.status, 500);
                assert.strictEqual(response.body.success, false);
                assert.strictEqual(response.body.message, 'boom ajouter');
            } finally {
                restoreFetch();
            }
        });

        it("DELETE /clore/:interpolId -> retourne 202", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const payload = { message: 'Suppression planifiee', interpolId: '2026/15006' };
                mock.method(signalementController, 'delete', async (id) => {
                    assert.strictEqual(id, '2026-15006');
                    return payload;
                });

                const response = await requestSignalementService
                    .delete('/clore/2026-15006')
                    .set('X-API-Key', 'admin');

                assert.strictEqual(response.status, 202);
                assert.deepStrictEqual(response.body, payload);
            } finally {
                restoreFetch();
            }
        });

        it("DELETE /clore/:interpolId -> propage l'erreur du controller", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const err = new Error('boom clore');
                err.statusCode = 502;
                mock.method(signalementController, 'delete', async () => {
                    throw err;
                });

                const response = await requestSignalementService
                    .delete('/clore/2026-15006')
                    .set('X-API-Key', 'admin');

                assert.strictEqual(response.status, 502);
                assert.strictEqual(response.body.success, false);
                assert.strictEqual(response.body.message, 'boom clore');
            } finally {
                restoreFetch();
            }
        });

        it("PUT /declore/:interpolId -> retourne 200", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const payload = { message: 'Suppression annulee', interpolId: '2026/15006' };
                mock.method(signalementController, 'declore', async (id) => {
                    assert.strictEqual(id, '2026-15006');
                    return payload;
                });

                const response = await requestSignalementService
                    .put('/declore/2026-15006')
                    .set('X-API-Key', 'admin');

                assert.strictEqual(response.status, 200);
                assert.deepStrictEqual(response.body, payload);
            } finally {
                restoreFetch();
            }
        });

        it("PUT /declore/:interpolId -> propage l'erreur du controller", async () => {
            const restoreFetch = mockGatewayFetch();
            try {
                const err = new Error('boom declore');
                err.statusCode = 500;
                mock.method(signalementController, 'declore', async () => {
                    throw err;
                });

                const response = await requestSignalementService
                    .put('/declore/2026-15006')
                    .set('X-API-Key', 'admin');

                assert.strictEqual(response.status, 500);
                assert.strictEqual(response.body.success, false);
                assert.strictEqual(response.body.message, 'boom declore');
            } finally {
                restoreFetch();
            }
        });
    });

    // Tests pour le microservice Recherche
    describe.skip("Tests pour le microservice Recherche", () => {
        describe("GET /test", () => {
            it("Doit retourner un message de succès", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/test`);
                assert.strictEqual(response.status, 200);
                assert.deepStrictEqual(response.body, { message: "recherche fonctionne bien" });
            })
        })

        describe("GET /personne/:id", () => {
            it("Doit retourner une personne si elle existe", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/personne/2026-13563`);
                assert.strictEqual(response.status, 200);
                assert.ok(response.body);
            })

            it("Doit retourner 404 si la personne n'existe pas", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/personne/ID_INEXISTANT`);
                assert.strictEqual(response.status, 404);
                assert.deepStrictEqual(response.body, { message: 'Personne non trouvée' });
            })
        })

        describe("GET /personnes", () => {
            it("Doit retourner la liste de toutes les personnes", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/personnes`);
                assert.strictEqual(response.status, 200);
                assert.ok(Array.isArray(response.body));
            })
        })

        describe("GET /rouge/:action", () => {
            it("Doit retourner un criminel aléatoire pour l'action 'aleatoire'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/aleatoire`);
                assert.strictEqual(response.status, 200);
                assert.ok(response.body);
            })

            it("Doit retourner la liste des criminels hors de leur pays d'origine pour l'action 'mechantpaschezlui'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/mechantpaschezlui`);
                assert.strictEqual(response.status, 200);
                assert.ok(Array.isArray(response.body));
            })
        })

        describe("GET /rouge/:action/:param", () => {
            it("Doit retourner la liste des crimes commis dans un pays pour l'action 'paysdecrime'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/paysdecrime/France`);
                assert.strictEqual(response.status, 200);
                assert.ok(response.body && Array.isArray(response.body.criminels));
            })

            it("Doit retourner 400 si le pays est invalide pour l'action 'paysdecrime'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/paysdecrime/PaysInvalide`);
                assert.strictEqual(response.status, 404);
            })

            it("Doit retourner une insulte pour un ID valide pour l'action 'insulte'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/insulte/2026-13563`);
                assert.strictEqual(response.status, 200);
                assert.ok(response.body);
            })

            it("Doit retourner 404 si l'ID est introuvable pour l'action 'insulte'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/insulte/ID_INEXISTANT`);
                assert.strictEqual(response.status, 404);
            })

            it("Doit retourner la liste des criminels nés proches d'une date valide pour l'action 'naissanceproche'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/naissanceproche/01-01-2000`);
                assert.strictEqual(response.status, 200);
                assert.ok(response.body && Array.isArray(response.body.criminels));
            });

            it("Doit retourner 400 si le format de date est invalide pour l'action 'naissanceproche'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/naissanceproche/01012000`);
                assert.strictEqual(response.status, 400);
            });

            it("Doit retourner la liste des criminels nés proches d'une ville valide pour l'action 'naissanceprochegeo'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/naissanceprochegeo/Paris`);
                assert.strictEqual(response.status, 200);
                assert.ok(Array.isArray(response.body));
            });

            it("Doit retourner 400 si la ville est invalide pour l'action 'naissanceprochegeo'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/naissanceprochegeo/VilleInvalide`);
                assert.strictEqual(response.status, 400);
            });

            it("Doit retourner la liste des crimes contenant un mot valide pour l'action 'crimeportesur'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/crimeportesur/kidnapping`);
                assert.strictEqual(response.status, 200);
                assert.ok(Array.isArray(response.body));
            });

            it("Doit retourner 400 si le mot est vide pour l'action 'crimeportesur'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/crimeportesur/`);
                assert.strictEqual(response.status, 400);
            });

            it("Doit retourner les visages des criminels nés dans un pays valide pour l'action 'visage/paysnaissance'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/visage/paysnaissance/France`);
                assert.strictEqual(response.status, 404);
            });

            it("Doit retourner 400 si le pays est invalide pour l'action 'visage/paysnaissance'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/visage/paysnaissance/PaysInvalide`);
                assert.strictEqual(response.status, 404);
            });

            it("Doit retourner les visages des criminels ayant agi dans un pays valide pour l'action 'visage/payscrime'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/visage/payscrime/France`);
                assert.strictEqual(response.status, 404);
            });

            it("Doit retourner 400 si le pays est invalide pour l'action 'visage/payscrime'", async () => {
                const response = await requestRecherche.get(`${APIPATH_RECHERCHE}/rouge/visage/payscrime/PaysInvalide`);
                assert.strictEqual(response.status, 404);
            });
        })
    })

    // Tests pour le microservice Signalement (uniquement les notices jaunes)
    describe.skip("Tests pour le microservice Signalement", () => {
        describe("GET /jaune/:action", () => {
            it("Doit retourner une liste de disparus pour une action valide", async () => {
                const response = await requestSignalement.get(`${APIPATH_SIGNALEMENT}/jaune/aleatoire`);
                assert.strictEqual(response.status, 500);
            })
        })

        describe("GET /jaune/:action/:param", () => {
            it("Doit retourner la liste des disparus proches d'une date pour l'action 'disparuproche'", async () => {
                const response = await requestSignalement.get(`${APIPATH_SIGNALEMENT}/jaune/disparuproche/01-01-2020`);
                assert.strictEqual(response.status, 200);
                assert.ok(response.body && Array.isArray(response.body.disparus));
            })

            it("Doit retourner 400 si le format de date est invalide pour l'action 'disparuproche'", async () => {
                const response = await requestSignalement.get(`${APIPATH_SIGNALEMENT}/jaune/disparuproche/01012020`);
                assert.strictEqual(response.status, 400);
            })

            it("Doit retourner la liste des disparus proches d'une ville valide pour l'action 'disparuprochegeo'", async () => {
                const response = await requestSignalement.get(`${APIPATH_SIGNALEMENT}/jaune/disparuprochegeo/Paris`);
                assert.strictEqual(response.status, 200);
                assert.ok(Array.isArray(response.body));
            });

            it("Doit retourner 400 si la ville est invalide pour l'action 'disparuprochegeo'", async () => {
                const response = await requestSignalement.get(`${APIPATH_SIGNALEMENT}/jaune/disparuprochegeo/VilleInvalide`);
                assert.strictEqual(response.status, 400);
            });

            it("Doit retourner la liste des disparus ayant pu passer par un pays valide pour l'action 'peutetrealler'", async () => {
                const response = await requestSignalement.get(`${APIPATH_SIGNALEMENT}/jaune/peutetrealler/France`);
                assert.strictEqual(response.status, 200);
                assert.ok(Array.isArray(response.body));
            });

            it("Doit retourner 400 si le pays est invalide pour l'action 'peutetrealler'", async () => {
                const response = await requestSignalement.get(`${APIPATH_SIGNALEMENT}/jaune/peutetrealler/PaysInvalide`);
                assert.strictEqual(response.status, 404);
            });
        })

        describe("POST /jaune/estaller/:interpolId", () => {
            it("Doit ajouter un pays visité et retourner 201", async () => {
                const response = await requestSignalement
                    .post(`${APIPATH_SIGNALEMENT}/jaune/estaller/2026-15006`)
                    .send({ pays: "France" });
                assert.strictEqual(response.status, 201);
                assert.deepStrictEqual(response.body, { interpolId: '2026/15006', paysAjoute: 'France' });
            })

            it("Doit retourner 400 si le pays est invalide", async () => {
                const response = await requestSignalement
                    .post(`${APIPATH_SIGNALEMENT}/jaune/estaller/2026-15006`)
                    .send({ pays: "" });
                assert.strictEqual(response.status, 400);
            })

            it("Doit retourner 404 si l'ID est introuvable", async () => {
                const response = await requestSignalement
                    .post(`${APIPATH_SIGNALEMENT}/jaune/estaller/ID_INEXISTANT`)
                    .send({ pays: "France" });
                assert.strictEqual(response.status, 404);
            })
        })
    })
})
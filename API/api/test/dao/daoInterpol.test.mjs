import mongoose from 'mongoose';
import assert from "node:assert";
import { describe, it, before, beforeEach, after, mock } from "node:test";
import { MongoMemoryServer } from 'mongodb-memory-server';
import { interpolDAO } from '../../dao/interpolDAO.mjs';
import { criminels, disparus } from '../data.mjs';
import { updater }  from '../../seed/updateInterpol.mjs'; 

let mongod = null;
let maConnexion = null;

describe('DAO', () => {
    before(async () => {
        await mongoose.connection.close();
        mongod = await MongoMemoryServer.create();
        const uri = mongod.getUri();
        maConnexion = await mongoose.connect(uri);
        mock.method(updater, 'updateIfNeeded', async () => {
             console.log('--- Mock : Update ignorée pour les tests ---');
             return false;
         });
    
    });

    beforeEach(async () => {
        await interpolDAO.deleteAll();
    });

    // Tests pour findAll
    it('FindAll sur une liste vide', async () => {
        const result = await interpolDAO.findAll();
        assert.deepStrictEqual(result, [], 'Liste doit être vide');
    });

    it('FindAll après insertion de données', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const result = await interpolDAO.findAll();
        assert.strictEqual(result.length, 1, 'Il doit y avoir un document');
        assert.strictEqual(result[0].total, criminels.length + disparus.length, 'Total doit correspondre');
    });

    // Tests pour upsert
    it('Upsert crée un document si la collection est vide', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        const result = await interpolDAO.upsert(data);
        assert.ok(result, 'Document doit être créé');
        assert.strictEqual(result.total, criminels.length + disparus.length, 'Total doit correspondre');
    });

    it('Upsert met à jour un document existant', async () => {
        const data1 = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data1);

        const newCriminel = {
            prenom: "NOUVEAU",
            nom: "CRIMINEL",
            dateOfBirth: "1990-01-01T00:00:00.000Z",
            nationalite: "France",
            image: "http://example.com/image.jpg",
            interpolId: "2026/99999",
            type: "criminel",
            crimes: "Nouveau crime",
            _id: "69baa8ac48d31363985961b6"
        };
        const data2 = {
            total: criminels.length + disparus.length + 1,
            lastRefresh: new Date(),
            criminels: [...criminels, newCriminel],
            disparus
        };
        const result = await interpolDAO.upsert(data2);
        assert.ok(result, 'Document doit être mis à jour');
        assert.strictEqual(result.total, criminels.length + disparus.length + 1, 'Total doit être mis à jour');
    });








    // Tests pour findPersonneById
    it('FindPersonneById trouve un criminel par son interpolId', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const result = await interpolDAO.findPersonneById("2026/15006");
        assert.ok(result, 'Document doit être trouvé');
        assert.strictEqual(result.interpolId, "2026/15006", 'InterpolId doit correspondre');
    });

    it('FindPersonneById trouve un disparu par son interpolId', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const result = await interpolDAO.findPersonneById("2026/14939");
        assert.ok(result, 'Document doit être trouvé');
        assert.strictEqual(result.interpolId, "2026/14939", 'InterpolId doit correspondre');
    });












    it('FindPersonneById retourne null si interpolId n\'existe pas', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const result = await interpolDAO.findPersonneById("9999/99999");
        assert.strictEqual(result, null, 'Doit retourner null');
    });











    it('SearchByNom trouve un criminel par son nom (insensible à la casse)', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        // Utilise le nom exact tel qu'il est dans les données
        const result = await interpolDAO.searchByNom("MUHAMMED KUNJU");
        assert.ok(result, 'Document doit être trouvé');
        assert.strictEqual(result.criminels[0].nom, "MUHAMMED KUNJU", 'Nom doit correspondre');
    });


    it('SearchByNom trouve un disparu par son nom (insensible à la casse)', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const result = await interpolDAO.searchByNom("salas cruz");
        assert.ok(result, 'Document doit être trouvé');
        assert.strictEqual(result.disparus[0].nom.toLowerCase(), "salas cruz".toLowerCase(), 'Nom doit correspondre');
    });

    it('SearchByNom retourne null si le nom n\'existe pas', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const result = await interpolDAO.searchByNom("nom inexistant");
        assert.strictEqual(result, null, 'Doit retourner null');
    });

    // Tests pour deleteAll
    it('DeleteAll supprime tous les documents de la collection', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        await interpolDAO.deleteAll();
        const result = await interpolDAO.findAll();
        assert.deepStrictEqual(result, [], 'Liste doit être vide après suppression');
    });

    //Test pour FindCriminelRandom
    it("Sort Un Individu Aléatoire",async()=>{
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const result= await interpolDAO.findCriminelAleatoire();
        assert.ok(result, 'Un individu aléatoire doit être retourné')
    })
    it('AddPaysPotentiel ajoute un pays potentiel à un disparu', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);

        const interpolId = "2026/14939"; // ID d'un disparu existant
        const pays = "France";

        await interpolDAO.ajouterPaysVisite(interpolId, pays);

        // Récupérer le document mis à jour
        const updatedDoc = await interpolDAO.findAll();
        const disparu = updatedDoc[0].disparus.find(d => d.interpolId === interpolId);

        assert.ok(disparu, 'Le disparu doit être trouvé');
        assert.ok(disparu.paysPassages.includes(pays), 'Le pays doit être ajouté aux paysPassages');
    });




    it('FindPaysDeCrime retourne les criminels d\'une nationalité donnée', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const pays = "Guatemala"; // Utilisez un pays présent dans vos données
        const result = await interpolDAO.findPaysDeCrime(pays);
        assert.ok(result, 'Doit retourner un objet avec les criminels');
        assert.ok(result.criminels.every(c => c.paysCrime === pays), 'Tous les criminels doivent avoir la bonne nationalité');
    });


    it('FindPaysDeCrime lance une erreur si aucun criminel ne correspond', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const pays = "PaysInexistant";
        try {
            await interpolDAO.findPaysDeCrime(pays);
            assert.fail('Devrait lancer une erreur');
        } catch (err) {
            assert.strictEqual(err.message, "Aucune personne n'a fait de meurtres dans ce pays.: "+pays);
        }
    });
    it('FindNaissanceProche retourne les criminels nés à une date donnée', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);

        // Utilisez une date présente dans vos données de criminels
        const date = "24-12-1980"; // Date de naissance de Criminel1
        const result = await interpolDAO.findNaissanceProche(date);

        assert.ok(result, 'Doit retourner un objet avec les criminels');
        assert.ok(Array.isArray(result.criminels), 'Doit retourner un tableau de criminels');
        assert.ok(result.criminels.length > 0, 'Doit retourner au moins un criminel');
        const dateattendu=new Date("1980-12-24T23:00:00.000Z")
        assert.deepStrictEqual(result.criminels[0].dateOfBirth, dateattendu, 'La date de naissance doit correspondre');
    });



    it('FindNaissanceProche lance une erreur si aucune personne ne correspond', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const date = "22-10-2077";
        try {
            await interpolDAO.findNaissanceProche(date);
            assert.fail("Aucune personne née à cette date n'a été trouvée.");
        } catch (err) {
            assert.strictEqual(err.message, "Aucune personne née à cette date n'a été trouvée.");
        }
    });



    it('FindCrimePorteSur retourne les criminels dont les crimes contiennent un mot clé', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const mot = "kidnapping"; // Utilisez un mot présent dans vos données
        const result = await interpolDAO.findCrimePorteSur(mot);
        assert.ok(result, 'Doit retourner un objet avec les criminels');
        assert.ok(result.every(c => c.crimes.toLowerCase().includes(mot.toLowerCase())), 'Tous les criminels doivent avoir le mot clé dans leurs crimes');
    });

            it('FindCrimePorteSur lance une erreur si aucun crime ne correspond', async () => {
                const data = {
                    total: criminels.length + disparus.length,
                    lastRefresh: new Date(),
                    criminels,
                    disparus
                };
                await interpolDAO.upsert(data);
                const mot = "motinexistant";
                try {
                    await interpolDAO.findCrimePorteSur(mot);
                    assert.fail('Devrait lancer une erreur');
                } catch (err) {
                    assert.strictEqual(err.message, "Aucun crime correspondant n'a été trouvé");
                }
            });








    // REVOIR FONCTION SUS TEST NE TROUVE PAS LE DISPARU


    it('FindDisparuProche retourne les disparus proche d\'une date donnée', async () => {
        const disparusAvecDateEvenement = disparus.map((disparu) => (
            disparu.interpolId === '2026/14939'
                ? { ...disparu, dateEvenement: disparu.dateOfBirth }
                : disparu
        ));

        const data = {
            total: criminels.length + disparusAvecDateEvenement.length,
            lastRefresh: new Date(),
            criminels,
            disparus: disparusAvecDateEvenement
        };
        await interpolDAO.upsert(data);

        // Utilisez une date présente dans vos données de disparus
        const date = "06-10-2010"; // Date de naissance de Disparu2
        const result = await interpolDAO.findDisparuProche(date);

        assert.ok(result, 'Doit retourner un objet avec les disparus');
        assert.ok(Array.isArray(result.disparus), 'Doit retourner un tableau de disparus');
        assert.ok(result.disparus.length > 0, 'Doit retourner au moins un disparu');
        const dateAttendue = new Date("2010-10-06T22:00:00.000Z");
        assert.strictEqual(result.disparus[0].interpolId, '2026/14939', 'Le disparu correspondant doit etre retourne en premier');
        assert.deepStrictEqual(new Date(result.disparus[0].dateEvenement), dateAttendue, 'La date d\'evenement doit correspondre');
    });



    it('FindDisparuProche lance une erreur si aucun disparu ne correspond', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const date = "20-10-2077";
        try {
            await interpolDAO.findDisparuProche(date);
            assert.fail("Aucun disparu à cette date n'a été trouvé.");
        } catch (err) {
            assert.strictEqual(err.message, "Aucun disparu avec une date d'événement trouvé.");
        }
    });


    it('FindPeutEtreAlle retourne les disparus potentiellement passés dans un pays', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const pays = "Mexique"; // Utilisez un pays présent dans vos données
        const result = await interpolDAO.findPeutEtreAlle(pays);
        assert.ok(result, 'Doit retourner un objet avec les disparus');
        assert.ok(result.every(d => d.paysPassages.some(p => p.toLowerCase().includes(pays.toLowerCase()))), 'Tous les disparus doivent avoir le pays dans leurs paysPassages');
    });

    it('FindPeutEtreAlle lance une erreur si aucun disparu ne correspond', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);
        const pays = "PaysInexistant";
        try {
            await interpolDAO.findPeutEtreAlle(pays);
            assert.fail("Aucun disparu potentiellement allé dans ce pays n'a été trouvé.");
        } catch (err) {
            assert.strictEqual(err.message, "Aucun disparu ayant pu passer par "+pays);
        }
    });



    //Insulte Criminel
    it('InsulteCriminel retourne une insulte pour un criminel existant', async () => {
    const data = {
        total: criminels.length + disparus.length,
        lastRefresh: new Date(),
        criminels,
        disparus
    };
    await interpolDAO.upsert(data);

    const interpolId = "2026/13563"; // ID d'un criminel existant
    const result = await interpolDAO.insulteCriminel(interpolId);

    assert.ok(result, 'Doit retourner une chaîne contenant une insulte');
    assert.ok(result.includes(criminels[0].nom), 'Doit inclure le nom du criminel');
    });

    it('InsulteCriminel lance une erreur si le criminel n\'existe pas', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);

        const interpolId = "9999/99999"; // ID inexistant
        try {
            await interpolDAO.insulteCriminel(interpolId);
            assert.fail('Devrait lancer une erreur');
        } catch (err) {
            assert.strictEqual(err.message, `Criminel à l'id ${interpolId} non trouve`);
        }
    });

    //Find Naissance Geo
    it('FindNaissanceProcheGeo retourne les criminels nés près d\'une ville donnée', async () => {
    const data = {
        total: criminels.length + disparus.length,
        lastRefresh: new Date(),
        criminels: criminels.map(c => ({ ...c, villeNaissance: "Paris" })), // Ajoutez une ville de naissance pour les tests
        disparus
    };
    await interpolDAO.upsert(data);

    const ville = "Paris";
    const result = await interpolDAO.findNaissanceProcheGeo(ville);

    assert.ok(result, 'Doit retourner un tableau de criminels');
    assert.ok(result.length > 0, 'Doit retourner au moins un criminel');
    });

    it('FindNaissanceProcheGeo lance une erreur si la ville n\'est pas trouvée', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);

        const ville = "VilleInexistante";
        try {
            await interpolDAO.findNaissanceProcheGeo(ville);
            assert.fail('Devrait lancer une erreur');
        } catch (err) {
            assert.strictEqual(err.message, `La ville "${ville}" n'a pas pu être localisée.`);
        }
    });

    //Find Visage Pays Naissance
    it('FindVisagePaysNaissance retourne les criminels nés dans un pays donné', async () => {
        // Ajouter le champ `paysNaissance` aux criminels pour le test
        const criminelsAvecPaysNaissance = criminels.map(c => ({ ...c, paysNaissance: "Inde" }));

        const data = {
            total: criminelsAvecPaysNaissance.length + disparus.length,
            lastRefresh: new Date(),
            criminels: criminelsAvecPaysNaissance,
            disparus
        };
        await interpolDAO.upsert(data);

        const pays = "Inde";
        const result = await interpolDAO.findVisagePaysNaissance(pays);

        assert.ok(result, 'Doit retourner un tableau de criminels');
        assert.ok(result.length > 0, 'Doit retourner au moins un criminel');
        assert.ok(
            result.every(c => criminelsAvecPaysNaissance.some(source => source.interpolId === c.interpolId && source.paysNaissance === pays)),
            'Tous les criminels doivent correspondre aux donnees source du modele'
        );
        assert.ok(result.every(c => c.image && c.crimes), 'La reponse doit conserver les champs exposes par le DAO');
    });

    it('FindVisagePaysNaissance lance une erreur si aucun criminel ne correspond', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);

        const pays = "PaysInexistant";
        try {
            await interpolDAO.findVisagePaysNaissance(pays);
            assert.fail('Devrait lancer une erreur');
        } catch (err) {
            assert.strictEqual(err.message, `Aucun criminel né en ${pays} avec une photo`);
        }
    });

    //Find Visage Pays Crime
    it('FindVisagePaysCrime retourne les criminels ayant commis des crimes dans un pays donné', async () => {
        const criminelsAvecPaysCrime = criminels.map(c => ({ ...c, paysCrime: c.paysCrime || 'Guatemala' }));

        const data = {
            total: criminelsAvecPaysCrime.length + disparus.length,
            lastRefresh: new Date(),
            criminels: criminelsAvecPaysCrime,
            disparus
        };
        await interpolDAO.upsert(data);

        const pays = "Guatemala"; // Pays de crime de Criminel1
        const result = await interpolDAO.findVisagePaysCrime(pays);

        assert.ok(result, 'Doit retourner un tableau de criminels');
        assert.ok(result.length > 0, 'Doit retourner au moins un criminel');
        assert.ok(
            result.every(c => criminelsAvecPaysCrime.some(source => source.interpolId === c.interpolId && source.paysCrime === pays)),
            'Tous les criminels doivent correspondre aux donnees source du modele'
        );
        assert.ok(result.every(c => c.image && c.crimes), 'La reponse doit conserver les champs exposes par le DAO');
    });


    it('FindVisagePaysCrime lance une erreur si aucun criminel ne correspond', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);

        const pays = "PaysInexistant";
        try {
            await interpolDAO.findVisagePaysCrime(pays);
            assert.fail('Devrait lancer une erreur');
        } catch (err) {
            assert.strictEqual(err.message, `Aucun criminel ayant agi en ${pays} avec une photo`);
        }
    });

    //Mechant Pas Chez Lui  
    it('FindMechantPasChezLui retourne les criminels ayant agi hors de leur pays', async () => {
    const data = {
        total: criminels.length + disparus.length,
        lastRefresh: new Date(),
        criminels: criminels.map(c => ({ ...c, paysCrime: "France", nationalite: "Russie" })), // Exemple de criminel agissant hors de son pays
        disparus
    };
    await interpolDAO.upsert(data);

    const result = await interpolDAO.findMechantPasChezLui();

    assert.ok(result, 'Doit retourner un tableau de criminels');
    assert.ok(result.length > 0, 'Doit retourner au moins un criminel');
    assert.ok(result.every(c => c.paysCrime !== c.nationalite), 'Tous les criminels doivent avoir agi hors de leur pays');
    });

    it('FindMechantPasChezLui lance une erreur si aucun criminel ne correspond', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels: criminels.map(c => ({ ...c, paysCrime: c.nationalite })), // Tous les criminels agissent dans leur pays
            disparus
        };
        await interpolDAO.upsert(data);

        try {
            await interpolDAO.findMechantPasChezLui();
            assert.fail('Devrait lancer une erreur');
        } catch (err) {
            assert.strictEqual(err.message, 'Aucun criminel ayant agi hors de son pays');
        }
    });

    //Find Disparu Proche GEO
    it('FindDisparuProcheGeo retourne les disparus proches d\'une ville donnée', async () => {
    const data = {
        total: criminels.length + disparus.length,
        lastRefresh: new Date(),
        criminels,
        disparus: disparus.map(d => ({ ...d, lieuDisparition: "Paris" })) // Ajoutez un lieu de disparition pour les tests
    };
    await interpolDAO.upsert(data);

    const ville = "Paris";
    const result = await interpolDAO.findDisparuProcheGeo(ville);

    assert.ok(result, 'Doit retourner un tableau de disparus');
    assert.ok(result.length > 0, 'Doit retourner au moins un disparu');
    });

    it('FindDisparuProcheGeo lance une erreur si la ville n\'est pas trouvée', async () => {
        const data = {
            total: criminels.length + disparus.length,
            lastRefresh: new Date(),
            criminels,
            disparus
        };
        await interpolDAO.upsert(data);

        const ville = "VilleInexistante";
        try {
            await interpolDAO.findDisparuProcheGeo(ville);
            assert.fail('Devrait lancer une erreur');
        } catch (err) {
            assert.strictEqual(err.message, `La ville "${ville}" n'a pas pu être localisée.`);
        }
    });

    after(async () => {
        await mongod.stop();
        await maConnexion.disconnect();
    });
});
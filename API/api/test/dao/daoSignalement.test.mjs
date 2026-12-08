import mongoose from 'mongoose';
import assert from "node:assert";
import { describe, it, before, beforeEach, after } from "node:test";
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Signalement } from '../../models/Signalements.mjs';
import { signalementDAO } from '../../dao/signalementDAO.mjs';

let mongod = null;
let maConnexion = null;

// Données de test
const signalementTest1 = {
  coordonnees: "48.8566,2.3522",
  image: "http://example.com/image1.jpg",
  interpolId: "2026/12345",
  dateSignalement: new Date("2026-01-01")
};

const signalementTest2 = {
  coordonnees: "34.0522, -118.2437",
  image: "http://example.com/image2.jpg",
  interpolId: "2026/67890",
  dateSignalement: new Date("2026-01-02")
};

const signalementTest3 = {
  coordonnees: "51.5074, -0.1278",
  image: "http://example.com/image3.jpg",
  interpolId: "2026/12345", // Même interpolId que test1
  dateSignalement: new Date("2026-01-03")
};

describe('Signalement DAO', () => {
    before(async () => {
        await mongoose.connection.close();
        mongod = await MongoMemoryServer.create();
        const uri = mongod.getUri();
        maConnexion = await mongoose.connect(uri);
    });

    beforeEach(async () => {
        await Signalement.deleteMany({});
    });

    // Tests pour findAll
    it('findAll retourne une liste vide si aucun signalement', async () => {
        const result = await signalementDAO.findAll();
        assert.deepStrictEqual(result, [], 'La liste doit être vide');
    });

    it('findAll retourne tous les signalements triés par date décroissante', async () => {
        await signalementDAO.create(signalementTest1);
        await signalementDAO.create(signalementTest2);
        await signalementDAO.create(signalementTest3);

        const result = await signalementDAO.findAll();
        assert.strictEqual(result.length, 3, 'Doit retourner 3 signalements');
        // Vérification du tri par date
        assert.ok(
            result[0].dateSignalement >= result[1].dateSignalement &&
            result[1].dateSignalement >= result[2].dateSignalement,
            'Les signalements doivent être triés par date décroissante'
        );
    });

    // Tests pour findByInterpolId
    it('findByInterpolId retourne les signalements pour un interpolId donné', async () => {
        await signalementDAO.create(signalementTest1);
        await signalementDAO.create(signalementTest2);
        await signalementDAO.create(signalementTest3);

        const result = await signalementDAO.findByInterpolId("2026/12345");
        assert.strictEqual(result.length, 2, 'Doit retourner 2 signalements');
        result.forEach(s => {
            assert.strictEqual(s.interpolId, "2026/12345", 'L\'interpolId doit correspondre');
        });
    });

    it('findByInterpolId retourne un tableau vide si aucun signalement ne correspond', async () => {
        const result = await signalementDAO.findByInterpolId("9999/99999");
        assert.deepStrictEqual(result, [], 'Doit retourner un tableau vide');
    });

    // Tests pour create
    it('create ajoute un nouveau signalement', async () => {
        const result = await signalementDAO.create(signalementTest1);
        assert.ok(result._id, 'Doit avoir un ID');
        assert.strictEqual(result.coordonnees, signalementTest1.coordonnees);
        assert.strictEqual(result.image, signalementTest1.image);
        assert.strictEqual(result.interpolId, signalementTest1.interpolId);
    });

    // Tests pour deleteByInterpolId
    it('deleteByInterpolId supprime tous les signalements pour un interpolId donné', async () => {
        await signalementDAO.create(signalementTest1);
        await signalementDAO.create(signalementTest3); // Même interpolId

        const deleteResult = await signalementDAO.deleteByInterpolId("2026/12345");
        assert.strictEqual(deleteResult.deletedCount, 2, 'Doit supprimer 2 signalements');

        const remaining = await signalementDAO.findByInterpolId("2026/12345");
        assert.deepStrictEqual(remaining, [], 'Aucun signalement ne doit rester');
    });

    it('deleteByInterpolId retourne deletedCount=0 si aucun signalement ne correspond', async () => {
        const result = await signalementDAO.deleteByInterpolId("9999/99999");
        assert.strictEqual(result.deletedCount, 0, 'Doit retourner deletedCount=0');
    });

    // Tests pour delete
    it('delete supprime un signalement existant', async () => {
        const created = await signalementDAO.create(signalementTest1);
        const result = await signalementDAO.delete(created._id);
        assert.ok(result, 'Doit retourner le signalement supprimé');

        const deleted = await Signalement.findById(created._id);
        assert.strictEqual(deleted, null, 'Le signalement doit être supprimé');
    });

    it('delete retourne null si le signalement n\'existe pas', async () => {
        const fakeId = new mongoose.Types.ObjectId();
        const result = await signalementDAO.delete(fakeId);
        assert.strictEqual(result, null, 'Doit retourner null');
    });

    after(async () => {
        await mongod.stop();
        await maConnexion.disconnect();
    });
});
import assert from 'node:assert';
import { describe, it } from 'node:test';

import { CleAPI } from '../../models/CleAPI.mjs';
import { Interpol } from '../../models/Interpol.mjs';
import { Signalement } from '../../models/Signalements.mjs';

describe('Models', () => {
  describe('CleAPI model', () => {
    it('refuse un document sans key', async () => {
      const doc = new CleAPI({});
      await assert.rejects(async () => doc.validate(), (err) => {
        assert.strictEqual(err.name, 'ValidationError');
        assert.strictEqual(err.errors.key.kind, 'required');
        return true;
      });
    });

    it('applique les valeurs par defaut', async () => {
      const doc = new CleAPI({ key: 'abc-123' });
      await doc.validate();

      assert.strictEqual(doc.isAdmin, false);
      assert.ok(doc.creationDate instanceof Date);
    });

    it('declare key comme unique dans le schema', () => {
      assert.strictEqual(CleAPI.schema.path('key').options.unique, true);
    });

    it('declare lastUse comme un champ Date', () => {
      assert.strictEqual(CleAPI.schema.path('lastUse').instance, 'Date');
    });
  });

  describe('Interpol model', () => {
    it('refuse un criminel sans nom', async () => {
      const doc = new Interpol({
        criminels: [{ type: 'criminel' }],
      });

      await assert.rejects(async () => doc.validate(), (err) => {
        assert.strictEqual(err.name, 'ValidationError');
        assert.strictEqual(err.errors['criminels.0.nom'].kind, 'required');
        return true;
      });
    });

    it('refuse un type inconnu', async () => {
      const doc = new Interpol({
        disparus: [{ nom: 'X', type: 'autre' }],
      });

      await assert.rejects(async () => doc.validate(), (err) => {
        assert.strictEqual(err.name, 'ValidationError');
        assert.strictEqual(err.errors['disparus.0.type'].kind, 'enum');
        return true;
      });
    });

    it('refuse une personne sans type', async () => {
      const doc = new Interpol({
        disparus: [{ nom: 'X' }],
      });

      await assert.rejects(async () => doc.validate(), (err) => {
        assert.strictEqual(err.name, 'ValidationError');
        assert.strictEqual(err.errors['disparus.0.type'].kind, 'required');
        return true;
      });
    });

    it('applique la date de refresh par defaut', async () => {
      const doc = new Interpol({ total: 0, criminels: [], disparus: [] });
      await doc.validate();

      assert.ok(doc.lastRefresh instanceof Date);
    });

    it('declare strictement l enum de type', () => {
      const typePath = Interpol.schema.path('criminels').schema.path('type');
      assert.deepStrictEqual(typePath.enumValues, ['criminel', 'disparu']);
      assert.strictEqual(typePath.isRequired, true);
    });

    it('declare les types attendus pour les champs personne', () => {
      const personneSchema = Interpol.schema.path('criminels').schema;
      const expectedInstances = {
        prenom: 'String',
        nom: 'String',
        dateOfBirth: 'Date',
        nationalite: 'String',
        paysNaissance: 'String',
        villeNaissance: 'String',
        image: 'String',
        interpolId: 'String',
        crimes: 'String',
        paysCrime: 'String',
        dateEvenement: 'Date',
        lieuDisparition: 'String',
      };

      for (const [field, expected] of Object.entries(expectedInstances)) {
        assert.strictEqual(personneSchema.path(field).instance, expected, `Champ ${field} invalide`);
      }

      const paysPassagesPath = personneSchema.path('paysPassages');
      assert.strictEqual(paysPassagesPath.instance, 'Array');
      assert.strictEqual(paysPassagesPath.getEmbeddedSchemaType().instance, 'String');
      assert.strictEqual(paysPassagesPath.options.type.length, 1);
    });

    it('applique prenom a null par defaut', async () => {
      const doc = new Interpol({
        criminels: [{ nom: 'Doe', type: 'criminel' }],
      });

      await doc.validate();
      assert.strictEqual(doc.criminels[0].prenom, null);
    });

    it('declare total comme Number', () => {
      assert.strictEqual(Interpol.schema.path('total').instance, 'Number');
    });
  });

  describe('Signalement model', () => {
    it('refuse un signalement sans coordonnees', async () => {
      const doc = new Signalement({});

      await assert.rejects(async () => doc.validate(), (err) => {
        assert.strictEqual(err.name, 'ValidationError');
        assert.strictEqual(err.errors.coordonnees.kind, 'required');
        return true;
      });
    });

    it('applique les valeurs par defaut', async () => {
      const doc = new Signalement({ coordonnees: '48.8566,2.3522' });
      await doc.validate();

      assert.strictEqual(doc.image, null);
      assert.ok(doc.dateSignalement instanceof Date);
    });

    it('declare interpolId comme String', () => {
      assert.strictEqual(Signalement.schema.path('interpolId').instance, 'String');
    });
  });
});
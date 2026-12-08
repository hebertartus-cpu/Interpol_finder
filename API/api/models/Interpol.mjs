import mongoose from 'mongoose';

const personneSchema = new mongoose.Schema({
  prenom: { type: String, default: null },
  nom: { type: String, required: true },
  dateOfBirth: { type: Date },
  nationalite: { type: String },
  paysNaissance: { type: String },
  villeNaissance: { type: String },
  image: { type: String },
  interpolId: { type: String },
  type: { type: String, enum: ['criminel', 'disparu'], required: true },
  crimes: { type: String }, // si criminel
  paysCrime: { type: String }, // si criminel
  paysPassages: [{ type: String }], // si disparu
  dateEvenement: { type: Date }, // si disparu
  lieuDisparition: { type: String }, // si disparu
});
const interpolSchema = new mongoose.Schema({
  total: { type: Number },
  lastRefresh: { type: Date, default: Date.now },
  criminels: [personneSchema],
  disparus: [personneSchema],
});

export const Interpol = mongoose.model('Interpol', interpolSchema);
export const Interpol2 = mongoose.model('Interpol', interpolSchema);
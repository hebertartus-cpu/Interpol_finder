import mongoose from 'mongoose';

const signalementSchema = new mongoose.Schema({
    dateSignalement: { type: Date, default: Date.now },
    coordonnees: { type: String, required: true },
    image: { type: String, default: null },
    interpolId: { type: String }
});

export const Signalement = mongoose.model('Signalement', signalementSchema);
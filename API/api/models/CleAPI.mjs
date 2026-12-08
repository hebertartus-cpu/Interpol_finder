import mongoose from 'mongoose';

const cleAPISchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    isAdmin: { type: Boolean, default: false },
    creationDate: { type: Date, default: Date.now },
    lastUse: { type: Date },
});

export const CleAPI = mongoose.model('CleAPI', cleAPISchema);
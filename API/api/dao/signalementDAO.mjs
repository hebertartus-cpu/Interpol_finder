import { Signalement } from '../models/Signalements.mjs';

const normalizeInterpolId = (interpolId) => interpolId?.replace('-', '/');

export const signalementDAO = {
  findAll: async () => {
    return Signalement.find().sort({ dateSignalement: -1 }).lean();
  },
  findByInterpolId: async (interpolId) => {
    const normalizedId = normalizeInterpolId(interpolId);
    return Signalement.find({ interpolId: normalizedId }).sort({ dateSignalement: -1 }).lean();
  },
  create: (data) => new Signalement(data).save(),
  deleteByInterpolId: async (interpolId) => {
    const normalizedId = normalizeInterpolId(interpolId);
    return Signalement.deleteMany({ interpolId: normalizedId });
  },
  delete: (id) => Signalement.findByIdAndDelete(id),
};
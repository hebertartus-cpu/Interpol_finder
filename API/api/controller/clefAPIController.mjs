import { cleAPIDAO } from "../dao/cleAPIDAO.mjs";

export const clefAPIController = {
    findAll: (requesterId) => cleAPIDAO.findAll(requesterId),
    create: (requesterKey) => cleAPIDAO.create(requesterKey),
    delete: (requesterKey, idToDelete) => cleAPIDAO.delete(requesterKey, idToDelete),
    purge: (requesterKey) => cleAPIDAO.purge(requesterKey),
    validate: (keyString) => cleAPIDAO.validateByKey(keyString),
}
import { interpolDAO } from "../dao/interpolDAO.mjs";

export const interpolController = {
    findAll: () => interpolDAO.findAll(),
    findPersonneById: (id) => interpolDAO.findPersonneById(id),
    dispatchRouge: async (action, param) => {
        const actions = {
            'aleatoire': () => interpolDAO.findCriminelAleatoire(), 
            'paysdecrime': () => interpolDAO.findPaysDeCrime(param), 
            'insulte': () => interpolDAO.insulteCriminel(param), 
            'naissanceproche': () => interpolDAO.findNaissanceProche(param), 
            'naissanceprochegeo': () => interpolDAO.findNaissanceProcheGeo(param), 
            'crimeportesur': () => interpolDAO.findCrimePorteSur(param),
            'mechantpaschezlui': () => interpolDAO.findMechantPasChezLui()
        };

        if (actions[action]) return await actions[action]();
        throw new Error(`Action rouge '${action}' non reconnue`);
    },

    dispatchJaune: async (action, param) => {
        const actions = {
            'disparuproche': () => interpolDAO.findDisparuProche(param),
            'disparuprochegeo': () => interpolDAO.findDisparuProcheGeo(param),
            'peutetrealler': () => interpolDAO.findPeutEtreAlle(param)
        };

        if (actions[action]) return await actions[action]();
        throw new Error(`Action jaune '${action}' non reconnue`);
    }, 
    ajouterPaysVisite: (interpolId, pays) => interpolDAO.ajouterPaysVisite(interpolId, pays)
};

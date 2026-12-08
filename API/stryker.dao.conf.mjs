export default {
  mutate: [
    'api/dao/cleAPIDAO.mjs',
    'api/dao/interpolDAO.mjs',
    'api/dao/signalementDAO.mjs',
  ],
  testRunner: 'command',
  commandRunner: {
    command:
      'node --test api/test/dao/daoCleAPI.test.mjs api/test/dao/unit/daoInterpol.unit.test.mjs api/test/dao/unit/daoSignalement.unit.test.mjs',
  },
  coverageAnalysis: 'off',
  reporters: ['clear-text', 'progress', 'html'],
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },
};

export default {
  mutate: [
    'api/models/CleAPI.mjs',
    'api/models/Interpol.mjs',
    'api/models/Signalements.mjs',
  ],
  testRunner: 'command',
  commandRunner: {
    command: 'node --test api/test/model/model.test.mjs',
  },
  coverageAnalysis: 'off',
  reporters: ['clear-text', 'progress', 'html'],
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },
};

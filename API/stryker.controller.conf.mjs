export default {
  mutate: [
    'api/controller/clefAPIController.mjs',
    'api/controller/interpolController.mjs',
    'api/controller/signalementController.mjs',
  ],
  testRunner: 'command',
  commandRunner: {
    command:
      'node --test api/test/controller/controllerClefAPI.test.mjs api/test/controller/controllerInterpol.test.mjs api/test/controller/controllerSignalement.test.mjs',
  },
  coverageAnalysis: 'off',
  reporters: ['clear-text', 'progress', 'html'],
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },
};

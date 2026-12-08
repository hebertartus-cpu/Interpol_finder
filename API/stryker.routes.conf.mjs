export default {
  mutate: [
    'api/clefs/route/clefsRoute.mjs',
    'api/interpol/route/interpolRoute.mjs',
    'api/signalement/route/signalementRoute.mjs',
  ],
  testRunner: 'command',
  commandRunner: {
    command: 'node --test api/test/app/appTest.test.mjs',
  },
  coverageAnalysis: 'off',
  reporters: ['clear-text', 'progress', 'html'],
  thresholds: {
    high: 80,
    low: 60,
    break: 50,
  },
};

import express from 'express';
const router = express.Router()

import interpolRoute from './interpol/route/interpolRoute.mjs';
import signalementRoute from './signalement/route/signalementRoute.mjs';
import clefsRoute from './clefs/route/clefsRoute.mjs';

router.use('/trouve', interpolRoute);
router.use('/signalement', signalementRoute);
router.use('/clefs', clefsRoute);

export default router;
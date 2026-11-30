import { Router } from 'express';
import {
  getAqiTrend,
  getAqiByCoordinates,
  getAqiMap,
  getAqiPointsHandler,
  getAqiForecastHandler,
} from '../controllers/aqiController.js';

const router: Router = Router();

router.get('/trend', getAqiTrend);
router.get('/map', getAqiMap);
router.get('/points', getAqiPointsHandler);
router.get('/forecast', getAqiForecastHandler);
router.get('/', getAqiByCoordinates);

export default router;

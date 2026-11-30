import { Router } from 'express';
import {
  getAqiTrend,
  getAqiByCoordinates,
  getAqiForecastByCoordinates,
  getAqiMap,
  getAqiPointsList,
} from '../controllers/aqiController.js';

const router: Router = Router();

router.get('/trend', getAqiTrend);
router.get('/map', getAqiMap);
router.get('/points', getAqiPointsList);
router.get('/forecast', getAqiForecastByCoordinates);
router.get('/', getAqiByCoordinates);

export default router;

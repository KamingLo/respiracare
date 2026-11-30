import type { Request, Response } from 'express';
import {
  getAqiPoints,
  getAqiHistory,
  getAqiGridMap,
  getAqiPoints,
  getAqiForecast,
  getNearestGridAqiByCoords,
  getAirForecastByCoords,
} from '../services/aqiService.js';
import { handleControllerError, sendSuccess } from '../utils/response.js';

export const getAqiByCoordinates = async (req: Request, res: Response): Promise<void> => {
  try {
    const { lat, lng } = req.query;
    const resultCardData = await getNearestGridAqiByCoords(lat, lng);

    sendSuccess(
      res,
      resultCardData,
      'Data kualitas udara dan status area berhasil dimuat.',
      200
    );
  } catch (error) {
    handleControllerError(
      res,
      error,
      'AqiController.getAqiByCoordinates',
      'Gagal memuat data kualitas udara (AQI) untuk lokasi tersebut.'
    );
  }
};

export const getAqiMap = async (_req: Request, res: Response): Promise<void> => {
  try {
    const result = await getAqiGridMap();
    sendSuccess(res, result, 'Lapisan AQI grid berhasil dimuat.', 200);
  } catch (error) {
    handleControllerError(
      res,
      error,
      'AqiController.getAqiMap',
      'Gagal memuat lapisan AQI.'
    );
  }
};

export const getAqiPointsList = async (_req: Request, res: Response): Promise<void> => {
  try {
    const result = await getAqiPoints();
    sendSuccess(res, result, 'Titik pemantauan udara berhasil dimuat.', 200);
  } catch (error) {
    handleControllerError(
      res,
      error,
      'AqiController.getAqiPointsList',
      'Gagal memuat titik pemantauan udara.'
    );
  }
};

export const getAqiForecastByCoordinates = async (req: Request, res: Response): Promise<void> => {
  try {
    const result = await getAqiForecast(req.query.lat, req.query.lng);
    sendSuccess(res, result, 'Prakiraan kualitas udara berhasil dimuat.', 200);
  } catch (error) {
    handleControllerError(
      res,
      error,
      'AqiController.getAqiForecastByCoordinates',
      'Gagal memuat prakiraan kualitas udara untuk lokasi tersebut.'
    );
  }
};

export const getAqiTrend = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const result = await getAqiHistory(req.query.days, req.query.kelurahanId);
    sendSuccess(res, result, 'Tren historis AQI berhasil dimuat.', 200);
  } catch (error) {
    handleControllerError(
      res,
      error,
      'AqiController.getAqiTrend',
      'Gagal memuat tren historis AQI.'
    );
  }
};

export const getAqiPointsHandler = async (_req: Request, res: Response): Promise<void> => {
  try {
    sendSuccess(res, await getAqiPoints(), 'Titik pemantauan AQI berhasil dimuat.', 200);
  } catch (error) {
    handleControllerError(res, error, 'AqiController.getAqiPoints', 'Gagal memuat titik pemantauan AQI.');
  }
};

export const getAqiForecastHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    sendSuccess(res, await getAirForecastByCoords(req.query.lat, req.query.lng), 'Prakiraan udara berhasil dimuat.', 200);
  } catch (error) {
    handleControllerError(res, error, 'AqiController.getAqiForecast', 'Gagal memuat prakiraan udara.');
  }
};
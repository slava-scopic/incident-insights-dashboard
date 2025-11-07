import { Request, Response, NextFunction } from 'express';
import { AppError } from './error-handler.middleware';

export const validateSearchQuery = (req: Request, _res: Response, next: NextFunction): void => {
  const { page, pageSize, startDate, endDate } = req.query;

  if (page && (isNaN(Number(page)) || Number(page) < 1)) {
    throw new AppError('Page must be a positive number', 400);
  }

  if (pageSize && (isNaN(Number(pageSize)) || Number(pageSize) < 1 || Number(pageSize) > 100)) {
    throw new AppError('Page size must be between 1 and 100', 400);
  }

  if (startDate && isNaN(Date.parse(startDate as string))) {
    throw new AppError('Invalid start date format', 400);
  }

  if (endDate && isNaN(Date.parse(endDate as string))) {
    throw new AppError('Invalid end date format', 400);
  }

  if (startDate && endDate && new Date(startDate as string) > new Date(endDate as string)) {
    throw new AppError('Start date must be before end date', 400);
  }

  next();
};

export const validateStatsQuery = (req: Request, _res: Response, next: NextFunction): void => {
  const { startDate, endDate } = req.query;

  if (startDate && isNaN(Date.parse(startDate as string))) {
    throw new AppError('Invalid start date format', 400);
  }

  if (endDate && isNaN(Date.parse(endDate as string))) {
    throw new AppError('Invalid end date format', 400);
  }

  if (startDate && endDate && new Date(startDate as string) > new Date(endDate as string)) {
    throw new AppError('Start date must be before end date', 400);
  }

  next();
};

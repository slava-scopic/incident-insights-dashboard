import { Request, Response, NextFunction } from 'express';
import { validateSearchQuery, validateStatsQuery } from '../validation.middleware';
import { AppError } from '../error-handler.middleware';

describe('Validation Middleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = { query: {} };
    mockRes = {};
    mockNext = jest.fn();
  });

  describe('validateSearchQuery', () => {
    it('should pass validation with valid query parameters', () => {
      mockReq.query = {
        page: '1',
        pageSize: '50',
        startDate: '2025-01-01',
        endDate: '2025-01-31',
      };

      expect(() => {
        validateSearchQuery(mockReq as Request, mockRes as Response, mockNext);
      }).not.toThrow();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should throw error for invalid page number', () => {
      mockReq.query = { page: '0' };

      expect(() => {
        validateSearchQuery(mockReq as Request, mockRes as Response, mockNext);
      }).toThrow(AppError);
    });

    it('should throw error for invalid page size', () => {
      mockReq.query = { pageSize: '101' };

      expect(() => {
        validateSearchQuery(mockReq as Request, mockRes as Response, mockNext);
      }).toThrow(AppError);
    });

    it('should throw error for invalid date format', () => {
      mockReq.query = { startDate: 'invalid-date' };

      expect(() => {
        validateSearchQuery(mockReq as Request, mockRes as Response, mockNext);
      }).toThrow(AppError);
    });

    it('should throw error when start date is after end date', () => {
      mockReq.query = {
        startDate: '2025-01-31',
        endDate: '2025-01-01',
      };

      expect(() => {
        validateSearchQuery(mockReq as Request, mockRes as Response, mockNext);
      }).toThrow(AppError);
    });
  });

  describe('validateStatsQuery', () => {
    it('should pass validation with valid dates', () => {
      mockReq.query = {
        startDate: '2025-01-01',
        endDate: '2025-01-31',
      };

      expect(() => {
        validateStatsQuery(mockReq as Request, mockRes as Response, mockNext);
      }).not.toThrow();
      expect(mockNext).toHaveBeenCalled();
    });

    it('should throw error for invalid start date', () => {
      mockReq.query = { startDate: 'invalid' };

      expect(() => {
        validateStatsQuery(mockReq as Request, mockRes as Response, mockNext);
      }).toThrow(AppError);
    });
  });
});

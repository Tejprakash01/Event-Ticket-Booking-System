import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app';
import { ConflictError, NotFoundError, ValidationError } from '../src/errors/AppError';
import { errorHandler } from '../src/middleware/errorHandler';

describe('error responses', () => {
  describe('through the real app', () => {
    it('returns 404 in the standard error format for an unknown API route', async () => {
      const response = await request(createApp()).get('/api/does-not-exist');

      expect(response.status).toBe(404);
      expect(response.body).toEqual({
        error: { code: 'ROUTE_NOT_FOUND', message: 'Route GET /api/does-not-exist not found' },
      });
    });

    it('returns 400 INVALID_JSON when the request body is malformed JSON', async () => {
      const response = await request(createApp())
        .post('/api/anything')
        .set('Content-Type', 'application/json')
        .send('{"tickets": ');

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('INVALID_JSON');
    });
  });

  describe('errorHandler middleware', () => {
    /** Minimal app whose only route throws the given error. */
    function appThrowing(error: unknown) {
      const app = express();
      app.get('/boom', () => {
        throw error;
      });
      app.use(errorHandler);
      return app;
    }

    it('maps an AppError to its status, code and message', async () => {
      const response = await request(
        appThrowing(new ConflictError('EVENT_CODE_TAKEN', 'Event code already exists')),
      ).get('/boom');

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        error: { code: 'EVENT_CODE_TAKEN', message: 'Event code already exists' },
      });
    });

    it('includes field details for validation errors', async () => {
      const details = [{ field: 'tickets', message: 'Must be a whole number' }];
      const response = await request(appThrowing(new ValidationError(details))).get('/boom');

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { code: 'VALIDATION_ERROR', message: 'Request validation failed', details },
      });
    });

    it('uses a default code for NotFoundError', async () => {
      const response = await request(appThrowing(new NotFoundError('Event not found'))).get(
        '/boom',
      );

      expect(response.status).toBe(404);
      expect(response.body.error).toEqual({ code: 'NOT_FOUND', message: 'Event not found' });
    });

    it('hides internal details of unexpected errors behind a generic 500', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);

      const response = await request(appThrowing(new Error('db password is hunter2'))).get('/boom');

      expect(response.status).toBe(500);
      expect(response.body).toEqual({
        error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
      });
      expect(JSON.stringify(response.body)).not.toContain('hunter2');
    });
  });
});

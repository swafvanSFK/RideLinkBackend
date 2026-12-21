import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../config/env';

export class HttpError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(statusCode: number, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

export async function notFoundHandler(request: FastifyRequest, reply: FastifyReply) {
  return reply.code(404).send({
    error: true,
    message: `Route not found: ${request.method} ${request.url}`,
  });
}

export function errorHandler(
  err: FastifyError | Error,
  _request: FastifyRequest,
  reply: FastifyReply,
) {
  const statusCode =
    err instanceof HttpError
      ? err.statusCode
      : 'statusCode' in err && typeof err.statusCode === 'number'
        ? err.statusCode
        : 500;

  const message =
    err instanceof HttpError
      ? err.message
      : statusCode < 500
        ? err.message
        : env.NODE_ENV === 'production'
          ? 'Internal server error'
          : err.message || 'Internal server error';

  if (statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  return reply.code(statusCode).send({
    error: true,
    message,
    ...(err instanceof HttpError && err.details !== undefined ? { details: err.details } : {}),
  });
}

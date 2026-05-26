import { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

export class AppError extends Error {
  readonly statusCode: number;
  readonly details?: unknown;

  constructor(message: string, statusCode = 500, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      message: "Validation failed",
      correlationId: req.correlationId,
      errors: error.flatten()
    });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      message: error.message,
      correlationId: req.correlationId,
      details: error.details
    });
    return;
  }

  const message = error instanceof Error ? error.message : "Unexpected error";
  console.error(`[${req.correlationId}]`, error);
  res.status(500).json({
    message,
    correlationId: req.correlationId
  });
}

import { randomUUID } from "crypto";
import { NextFunction, Request, Response } from "express";

export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const headerValue = req.header("x-correlation-id");
  const correlationId = headerValue && headerValue.trim().length > 0 ? headerValue : randomUUID();

  req.correlationId = correlationId;
  res.setHeader("x-correlation-id", correlationId);

  next();
}

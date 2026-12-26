import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { env } from "../config/env.js";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "HTTP_ERROR",
    public details?: Record<string, string[]>
  ) {
    super(message);
  }
}

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({
    success: false,
    message: "Route not found.",
    code: "NOT_FOUND",
  });
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  if (error instanceof ZodError) {
    const details: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".") || "request";
      details[key] = [...(details[key] ?? []), issue.message];
    }
    res.status(422).json({
      success: false,
      message: "Validation failed.",
      code: "VALIDATION_ERROR",
      errors: details,
    });
    return;
  }

  if (error instanceof HttpError) {
    res.status(error.status).json({
      success: false,
      message: error.message,
      code: error.code,
      ...(error.details ? { errors: error.details } : {}),
    });
    return;
  }

  console.error("Unhandled API error", {
    method: req.method,
    path: req.originalUrl,
    error,
  });
  const status = 500;
  res.status(status).json({
    success: false,
    message: env.NODE_ENV === "production" ? "An unexpected error occurred." : "Internal server error.",
    code: "INTERNAL_ERROR",
  });
}

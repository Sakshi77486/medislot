import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env.js";
import { HttpError } from "./errors.js";

export function csrfProtection(req: Request, _res: Response, next: NextFunction) {
  if (
    req.method === "POST" &&
    req.path === "/api/v1/payments/razorpay/webhook"
  ) {
    next();
    return;
  }
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    next();
    return;
  }

  const origin = req.headers.origin;
  if (origin && origin !== env.CORS_ORIGIN) {
    throw new HttpError(403, "Request origin is not allowed.", "CSRF_FORBIDDEN");
  }

  const requestedWith = req.headers["x-requested-with"];
  if (!requestedWith) {
    throw new HttpError(403, "Missing secure request header.", "CSRF_FORBIDDEN");
  }
  next();
}

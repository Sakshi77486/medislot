import { randomBytes } from "node:crypto";
import { env } from "../config/env.js";

export function createSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function sessionCookieOptions(expiresAt: Date) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax" as const,
    expires: expiresAt,
    path: "/",
  };
}

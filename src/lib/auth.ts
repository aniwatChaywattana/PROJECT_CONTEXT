import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { User, UserRole } from "@prisma/client";
import { splitBilingualName } from "./i18n";
import { prisma } from "./prisma";

export const SESSION_COOKIE_NAME = "rmutp_sci_exchengeskill_session";
export const ALLOWED_EMAIL_DOMAINS = ["rmutp.ac.th", "mail.rmutp.ac.th"] as const;
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionPayload {
  userId: string;
  email: string;
  role: UserRole;
  exp: number;
}

export type SafeUser = Omit<User, "passwordHash">;
export type PublicUser = SafeUser;

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "rmutp-sci-exchengeskill-dev-secret-change-in-production"
  );
}

/**
 * Validates that the email belongs to RMUTP university domains
 * (@rmutp.ac.th or @mail.rmutp.ac.th).
 */
export function isAllowedRmutpEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const parts = normalized.split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return false;
  }
  const domain = parts[1];
  return (ALLOWED_EMAIL_DOMAINS as readonly string[]).includes(domain);
}

/**
 * Generates a 6-digit verification code for simulated RMUTP email verification.
 */
export function generateVerificationCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

/**
 * Hashes a plain-text password using Node's crypto.scryptSync with a random 16-byte salt.
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

/**
 * Verifies a plain-text password against a stored `salt:hash` string.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  const expectedBuffer = Buffer.from(keyHex, "hex");
  const actualBuffer = crypto.scryptSync(password, salt, 64);
  if (expectedBuffer.length !== actualBuffer.length) return false;

  return crypto.timingSafeEqual(expectedBuffer, actualBuffer);
}

/**
 * Signs a stateless session payload using HMAC-SHA256.
 */
export function signSessionToken(
  payload: Omit<SessionPayload, "exp">,
  ttlSeconds = SESSION_TTL_SECONDS
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(fullPayload), "utf8").toString(
    "base64url"
  );
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed session token and checks expiration.
 */
export function verifySessionToken(token: string): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");

  const sigBuf = Buffer.from(signature, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as SessionPayload;

    if (!decoded.userId || !decoded.email || !decoded.exp) return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export async function setSessionCookie(
  payload: Omit<SessionPayload, "exp">
): Promise<void> {
  const token = signSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.COOKIE_SECURE === "true",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function sanitizeUser(user: User): SafeUser {
  const { passwordHash: _removed, ...safe } = user;
  const split = splitBilingualName(safe.displayName);
  const displayNameTh =
    typeof safe.displayNameTh === "string" && safe.displayNameTh.trim().length > 0
      ? safe.displayNameTh.trim()
      : split.nameTh || null;
  const displayNameEn =
    typeof safe.displayNameEn === "string" && safe.displayNameEn.trim().length > 0
      ? safe.displayNameEn.trim()
      : split.nameEn || null;

  return {
    ...safe,
    displayNameTh,
    displayNameEn,
  };
}

/**
 * Returns the currently authenticated non-suspended user without passwordHash, or null.
 */
export async function getCurrentUser(): Promise<SafeUser | null> {
  const session = await getSessionPayload();
  if (!session) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
  });

  if (!user || user.isSuspended) {
    return null;
  }

  return sanitizeUser(user);
}

import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { findUserById, sanitizeUser, type PublicUser, type UserRole } from './store.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  return envSecret && envSecret.length >= 16 ? envSecret : EPHEMERAL_SECRET;
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24; // 24 hours
const revokedJtis = new Map<string, number>();

interface TokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  jti: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
  authJti?: string;
  authExp?: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) {
    return false;
  }
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) {
    return false;
  }
  try {
    const keyBuffer = Buffer.from(keyHex, 'hex');
    const derivedBuffer = crypto.scryptSync(password, salt, 64);
    if (keyBuffer.length !== derivedBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
  } catch {
    return false;
  }
}

function base64UrlEncode(value: string | Buffer): string {
  return Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLength), 'base64').toString('utf8');
}

export function signAccessToken(user: PublicUser): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadObj: TokenPayload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti: crypto.randomUUID(),
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  };
  const payload = base64UrlEncode(JSON.stringify(payloadObj));
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', getSigningSecret()).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

export function verifyAccessToken(token: string): TokenPayload | null {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }
  const [header, payload, signature] = segments;
  if (!header || !payload || !signature) {
    return null;
  }

  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', getSigningSecret()).update(`${header}.${payload}`).digest()
  );

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as TokenPayload;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.sub || !parsed.jti || typeof parsed.exp !== 'number' || parsed.exp <= now) {
      return null;
    }
    if (revokedJtis.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function revokeToken(jti: string, exp: number): void {
  const now = Math.floor(Date.now() / 1000);
  for (const [id, expiry] of revokedJtis.entries()) {
    if (expiry <= now) {
      revokedJtis.delete(id);
    }
  }
  revokedJtis.set(jti, exp);
}

const attemptWindows = new Map<string, { count: number; resetAt: number }>();

export function checkAuthRateLimit(key: string, maxAttempts = 12, windowMs = 5 * 60 * 1000): boolean {
  const now = Date.now();
  const entry = attemptWindows.get(key);
  if (!entry || entry.resetAt <= now) {
    attemptWindows.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxAttempts) {
    return false;
  }
  entry.count += 1;
  return true;
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const claims = verifyAccessToken(token);
  if (!claims) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }

  const user = findUserById(claims.sub);
  if (!user) {
    res.status(401).json({ error: 'Account no longer exists. Please sign in again.' });
    return;
  }

  req.authUser = sanitizeUser(user);
  req.authJti = claims.jti;
  req.authExp = claims.exp;
  next();
}

export function requireWarden(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (req.authUser.role !== 'warden') {
    res.status(403).json({ error: 'Warden permissions are required for this action.' });
    return;
  }
  next();
}

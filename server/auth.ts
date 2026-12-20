import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { User, UserRole } from '../src/types/fleet';
import { fleetDb, sanitizeUser, StoredUser } from './db';

const EPHEMERAL_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');

export function assertProductionAuthConfig(): void {
  if (process.env.NODE_ENV === 'production') {
    const configured = process.env.JWT_SECRET?.trim();
    if (!configured || configured.length < 16) {
      throw new Error(
        'JWT_SECRET environment variable (minimum 16 characters) is required in production mode.'
      );
    }
  }
}

function getSigningSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : EPHEMERAL_SIGNING_SECRET;
}

export async function hashSecret(plainText: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(plainText, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifySecret(plainText: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;

  const derivedKey = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(plainText, salt, 64, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (expectedBuf.length !== derivedKey.length) return false;
  return crypto.timingSafeEqual(expectedBuf, derivedKey);
}

export function timingSafeEqualString(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export interface TokenPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64').toString('utf8');
}

export function signAuthToken(user: User, ttlSeconds = 12 * 3600): string {
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      role: user.role,
      iat: now,
      exp: now + ttlSeconds,
    } satisfies TokenPayload)
  );
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', getSigningSecret()).update(`${header}.${payload}`).digest()
  );
  return `${header}.${payload}.${signature}`;
}

export function verifyAuthToken(token: string): TokenPayload | null {
  try {
    const segments = token.split('.');
    if (segments.length !== 3) return null;
    const [header, payload, signature] = segments;
    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', getSigningSecret()).update(`${header}.${payload}`).digest()
    );
    if (!timingSafeEqualString(signature, expectedSig)) return null;

    const parsed = JSON.parse(base64UrlDecode(payload)) as TokenPayload;
    if (!parsed.sub || !parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAuthStatus() {
  const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE?.trim());
  const hasStoredPassword = fleetDb.hasAnyUserPassword();
  return {
    initialized: hasEnvPasscode || hasStoredPassword,
    hasEnvPasscode,
    users: fleetDb.getPublicUsers(),
  };
}

export async function verifyUserLogin(
  email: string,
  password: string
): Promise<StoredUser | null> {
  const user = fleetDb.findUserByEmail(email.trim());
  if (!user) return null;

  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode && user.role === 'admin' && timingSafeEqualString(password, envPasscode)) {
    return user;
  }

  if (user.passwordHash) {
    const valid = await verifySecret(password, user.passwordHash);
    if (valid) return user;
  }

  return null;
}

export interface AuthenticatedRequest extends Request {
  authUser?: User;
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice('Bearer '.length).trim() || null;
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token' });
    return;
  }

  const user = fleetDb.findUserById(payload.sub);
  if (!user) {
    res.status(401).json({ error: 'User account not found' });
    return;
  }

  req.authUser = sanitizeUser(user);
  next();
}

export function requireRoles(...allowed: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowed.includes(req.authUser.role)) {
      res.status(403).json({ error: 'Insufficient role permissions' });
      return;
    }
    next();
  };
}

export function canAccessVehicle(user: User, vehicleId: string): boolean {
  if (user.role === 'admin') return true;
  const visible = fleetDb.getVehiclesForUser(user);
  return visible.some((v) => v.id === vehicleId);
}

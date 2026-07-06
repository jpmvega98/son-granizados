import jwt from 'jsonwebtoken';
import crypto from 'crypto';

export interface JwtPayload {
  userId: string;
  email: string;
  nombre: string;
  rol: 'Admin' | 'Empleado';
}

const JWT_SECRET = process.env.JWT_SECRET || 'granizados-dev-secret';
const TOKEN_EXPIRES_IN = '8h';
const PASSWORD_PREFIX = 'scrypt';

export function generateToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRES_IN });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${PASSWORD_PREFIX}$${salt}$${hash}`;
}

export function isPasswordHash(value: string): boolean {
  return value.startsWith(`${PASSWORD_PREFIX}$`);
}

export function verifyPassword(password: string, storedValue: string): boolean {
  if (!isPasswordHash(storedValue)) {
    return password === storedValue;
  }

  const [, salt, expectedHash] = storedValue.split('$');
  if (!salt || !expectedHash) return false;

  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function requireAuth(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  const token = typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length)
    : null;

  if (!token) {
    return res.status(401).json({ error: 'Token de autenticacion requerido' });
  }

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: 'Token invalido o expirado' });
  }
}

import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { z } from 'zod';

export const Role = {
  USER: 'USER',
  CHURCH_ADMIN: 'CHURCH_ADMIN',
  ADMIN: 'ADMIN',
} as const;

export type Role = typeof Role[keyof typeof Role];

export interface JWTPayload {
  userId: string;
  email: string;
  role: Role;
  type: 'access' | 'refresh';
}

export const authSchemas = {
  register: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    displayName: z.string().min(2, 'Display name must be at least 2 characters'),
  }),
  
  login: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
  }),
  
  refresh: z.object({
    refreshToken: z.string().min(1, 'Refresh token is required'),
  }),
};

export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 12;
  return bcrypt.hash(password, saltRounds);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateAccessToken(payload: Omit<JWTPayload, 'type'>): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new Error('JWT_ACCESS_SECRET is not configured');
  }
  
  return jwt.sign(
    { ...payload, type: 'access' },
    secret,
    { expiresIn: process.env.ACCESS_TOKEN_TTL || '15m' } as jwt.SignOptions
  );
}

export function generateRefreshToken(payload: Omit<JWTPayload, 'type'>): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error('JWT_REFRESH_SECRET is not configured');
  }
  
  return jwt.sign(
    { ...payload, type: 'refresh' },
    secret,
    { expiresIn: process.env.REFRESH_TOKEN_TTL || '7d' } as jwt.SignOptions
  );
}

export function verifyAccessToken(token: string): JWTPayload {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new Error('JWT_ACCESS_SECRET is not configured');
  }
  
  const payload = jwt.verify(token, secret) as JWTPayload;
  if (payload.type !== 'access') {
    throw new Error('Invalid token type');
  }
  
  return payload;
}

export function verifyRefreshToken(token: string): JWTPayload {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) {
    throw new Error('JWT_REFRESH_SECRET is not configured');
  }
  
  const payload = jwt.verify(token, secret) as JWTPayload;
  if (payload.type !== 'refresh') {
    throw new Error('Invalid token type');
  }
  
  return payload;
}

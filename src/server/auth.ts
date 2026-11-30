import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { auditLogs, notifications, users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

// Keep JWT secret strictly in server memory fallback if env var is unset
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');

function getJwtSecret(): string {
  return process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET
    : EPHEMERAL_JWT_SECRET;
}

export type UserRole = 'CANDIDATE' | 'HR' | 'COMPANY_ADMIN' | 'PLATFORM_ADMIN';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  isDemo: boolean;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUser;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(user: AuthenticatedUser): string {
  return jwt.sign(
    {
      sub: String(user.id),
      uid: user.uid,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

async function resolveUserFromToken(
  token: string
): Promise<AuthenticatedUser | null> {
  // 1. Try local signed JWT first
  try {
    const decoded = jwt.verify(token, getJwtSecret()) as {
      sub?: string;
      uid?: string;
    };
    if (decoded?.uid) {
      const rows = await db
        .select()
        .from(users)
        .where(eq(users.uid, decoded.uid))
        .limit(1);
      if (rows[0] && rows[0].isActive) {
        return {
          id: rows[0].id,
          uid: rows[0].uid,
          email: rows[0].email,
          name: rows[0].name,
          role: rows[0].role as UserRole,
          isDemo: rows[0].isDemo,
          isActive: rows[0].isActive,
        };
      }
    }
  } catch {
    // Fall through to Firebase ID token verification
  }

  // 2. Try Firebase ID Token
  try {
    const decodedFirebase = await adminAuth.verifyIdToken(token);
    const email = (decodedFirebase.email || `${decodedFirebase.uid}@firebase.user`).toLowerCase();
    const displayName = decodedFirebase.name || email.split('@')[0];

    const upserted = await db
      .insert(users)
      .values({
        uid: decodedFirebase.uid,
        email,
        name: displayName,
        role: 'CANDIDATE',
        isDemo: false,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          updatedAt: new Date(),
        },
      })
      .returning();

    const row = upserted[0];
    if (row && row.isActive) {
      return {
        id: row.id,
        uid: row.uid,
        email: row.email,
        name: row.name,
        role: row.role as UserRole,
        isDemo: row.isDemo,
        isActive: row.isActive,
      };
    }
  } catch {
    return null;
  }

  return null;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const user = await resolveUserFromToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
  req.user = user;
  next();
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const user = await resolveUserFromToken(token);
    if (user) {
      req.user = user;
    }
  }
  next();
};

export const requireRole = (...allowedRoles: UserRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}`,
      });
    }
    next();
  };
};

export async function recordAuditLog(params: {
  userId?: number | null;
  userEmail: string;
  userRole: string;
  action: string;
  targetType: string;
  targetId?: string | number | null;
  reason: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    await db.insert(auditLogs).values({
      userId: params.userId ?? null,
      userEmail: params.userEmail,
      userRole: params.userRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId != null ? String(params.targetId) : null,
      reason: params.reason,
      metadata: params.metadata ?? {},
    });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}

export async function createNotification(params: {
  userId: number;
  title: string;
  message: string;
  type: 'VERIFICATION' | 'DUPLICATE' | 'FRAUD' | 'COMPANY' | 'SYSTEM';
  linkPath?: string;
}) {
  try {
    await db.insert(notifications).values({
      userId: params.userId,
      title: params.title,
      message: params.message,
      type: params.type,
      linkPath: params.linkPath ?? null,
    });
  } catch (err) {
    console.error('Failed to create notification:', err);
  }
}

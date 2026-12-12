import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { Admin } from '../models/Admin.js';
import { AdminSession } from '../models/AdminSession.js';
import { ENV } from '../config/env.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  getAuthCookieOptions,
  getClearCookieOptions,
  parseCookies
} from '../utils/cookies.js';

interface RefreshJwtPayload {
  adminId: string;
  sessionId: string;
  familyId: string;
  type: 'refresh';
}

const ACCESS_COOKIE_MAX_AGE_MS = 15 * 60 * 1000; // 15 minutes
const REFRESH_COOKIE_MAX_AGE_MS = ENV.SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000; // Default 90 days

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(admin: { _id: any; email: string; role: string }): string {
  return jwt.sign(
    {
      adminId: admin._id.toString(),
      email: admin.email,
      role: admin.role,
      type: 'access'
    },
    ENV.JWT_ACCESS_SECRET,
    { expiresIn: ENV.ACCESS_TOKEN_EXPIRES_IN as any }
  );
}

function signRefreshToken(adminId: string, familyId: string): string {
  const jti = crypto.randomBytes(16).toString('hex');
  return jwt.sign(
    {
      adminId,
      sessionId: jti,
      familyId,
      type: 'refresh'
    },
    ENV.JWT_REFRESH_SECRET,
    { expiresIn: `${ENV.SESSION_DURATION_DAYS}d` as any }
  );
}

function setSessionCookies(res: Response, accessToken: string, refreshToken: string): void {
  res.cookie(ACCESS_COOKIE_NAME, accessToken, getAuthCookieOptions(ACCESS_COOKIE_MAX_AGE_MS));
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getAuthCookieOptions(REFRESH_COOKIE_MAX_AGE_MS));
}

function clearSessionCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, getClearCookieOptions());
  res.clearCookie(REFRESH_COOKIE_NAME, getClearCookieOptions());
}

export class AuthController {
  static async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;

      const admin = await Admin.findOne({ email: email.toLowerCase() });
      if (!admin || !admin.isActive) {
        res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
        return;
      }

      const isMatch = await bcrypt.compare(password, admin.passwordHash);
      if (!isMatch) {
        res.status(401).json({
          success: false,
          message: 'Invalid email or password'
        });
        return;
      }

      const familyId = crypto.randomUUID();
      const accessToken = signAccessToken(admin);
      const refreshToken = signRefreshToken(admin._id.toString(), familyId);
      const tokenHash = hashToken(refreshToken);

      await AdminSession.create({
        adminId: admin._id,
        tokenHash,
        familyId,
        userAgent: req.headers['user-agent'] || '',
        ipAddress: req.ip || '',
        expiresAt: new Date(Date.now() + REFRESH_COOKIE_MAX_AGE_MS),
        lastUsedAt: new Date()
      });

      setSessionCookies(res, accessToken, refreshToken);

      res.status(200).json({
        success: true,
        message: 'Login successful',
        data: {
          sessionDays: ENV.SESSION_DURATION_DAYS,
          admin: {
            id: admin._id,
            name: admin.name,
            email: admin.email,
            role: admin.role
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * Rotates the 90-day refresh token stored in MongoDB and issues a fresh short-lived access token.
   */
  static async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cookies = parseCookies(req);
      const refreshToken = cookies[REFRESH_COOKIE_NAME];

      if (!refreshToken) {
        res.status(401).json({
          success: false,
          message: 'No active session found. Please sign in.'
        });
        return;
      }

      let decoded: RefreshJwtPayload;
      try {
        decoded = jwt.verify(refreshToken, ENV.JWT_REFRESH_SECRET) as RefreshJwtPayload;
        if (decoded.type !== 'refresh') {
          throw new Error('Invalid token type');
        }
      } catch {
        clearSessionCookies(res);
        res.status(401).json({
          success: false,
          message: 'Session expired or invalid. Please sign in again.'
        });
        return;
      }

      const currentHash = hashToken(refreshToken);
      const existingSession = await AdminSession.findOne({ tokenHash: currentHash });

      if (!existingSession) {
        clearSessionCookies(res);
        res.status(401).json({
          success: false,
          message: 'Session not found. Please sign in again.'
        });
        return;
      }

      // Reuse detection: if already revoked, check if outside a 5s race window; if outside, revoke entire family
      if (existingSession.revokedAt) {
        const msSinceRevoked = Date.now() - existingSession.revokedAt.getTime();
        if (msSinceRevoked > 5000) {
          await AdminSession.updateMany(
            { familyId: existingSession.familyId, revokedAt: null },
            { $set: { revokedAt: new Date() } }
          );
          clearSessionCookies(res);
          res.status(401).json({
            success: false,
            message: 'Session revoked for security reasons. Please sign in again.'
          });
          return;
        }
        // Within 5s concurrent tab grace window: issue valid access token without failing the caller
        const admin = await Admin.findById(existingSession.adminId);
        if (!admin || !admin.isActive) {
          clearSessionCookies(res);
          res.status(401).json({ success: false, message: 'Admin account unavailable' });
          return;
        }
        const accessToken = signAccessToken(admin);
        res.cookie(ACCESS_COOKIE_NAME, accessToken, getAuthCookieOptions(ACCESS_COOKIE_MAX_AGE_MS));
        res.status(200).json({
          success: true,
          data: {
            admin: {
              id: admin._id,
              name: admin.name,
              email: admin.email,
              role: admin.role
            }
          }
        });
        return;
      }

      if (existingSession.expiresAt.getTime() <= Date.now()) {
        existingSession.revokedAt = new Date();
        await existingSession.save();
        clearSessionCookies(res);
        res.status(401).json({
          success: false,
          message: 'Session expired. Please sign in again.'
        });
        return;
      }

      const admin = await Admin.findById(existingSession.adminId);
      if (!admin || !admin.isActive) {
        existingSession.revokedAt = new Date();
        await existingSession.save();
        clearSessionCookies(res);
        res.status(401).json({
          success: false,
          message: 'Account disabled or not found.'
        });
        return;
      }

      // Rotate refresh token cleanly
      const newAccessToken = signAccessToken(admin);
      const newRefreshToken = signRefreshToken(admin._id.toString(), existingSession.familyId);
      const newHash = hashToken(newRefreshToken);

      existingSession.revokedAt = new Date();
      existingSession.replacedByTokenHash = newHash;
      await existingSession.save();

      await AdminSession.create({
        adminId: admin._id,
        tokenHash: newHash,
        familyId: existingSession.familyId,
        userAgent: req.headers['user-agent'] || '',
        ipAddress: req.ip || '',
        expiresAt: new Date(Date.now() + REFRESH_COOKIE_MAX_AGE_MS),
        lastUsedAt: new Date()
      });

      setSessionCookies(res, newAccessToken, newRefreshToken);

      res.status(200).json({
        success: true,
        message: 'Session refreshed',
        data: {
          sessionDays: ENV.SESSION_DURATION_DAYS,
          admin: {
            id: admin._id,
            name: admin.name,
            email: admin.email,
            role: admin.role
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const cookies = parseCookies(req);
      const refreshToken = cookies[REFRESH_COOKIE_NAME];

      if (refreshToken) {
        const tokenHash = hashToken(refreshToken);
        const session = await AdminSession.findOne({ tokenHash });
        if (session) {
          await AdminSession.updateMany(
            { familyId: session.familyId, revokedAt: null },
            { $set: { revokedAt: new Date() } }
          );
        }
      }

      clearSessionCookies(res);
      res.status(200).json({
        success: true,
        message: 'Logged out successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  static async getCurrentAdmin(req: AuthenticatedRequest, res: Response): Promise<void> {
    if (!req.admin) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }

    const activeSessionsCount = await AdminSession.countDocuments({
      adminId: req.admin._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() }
    });

    res.status(200).json({
      success: true,
      data: {
        admin: {
          id: req.admin._id,
          name: req.admin.name,
          email: req.admin.email,
          role: req.admin.role,
          createdAt: req.admin.createdAt,
          activeSessionsCount
        }
      }
    });
  }

  static async updateProfile(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.admin) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const { name } = req.body;
      const updated = await Admin.findByIdAndUpdate(
        req.admin._id,
        { $set: { name } },
        { new: true }
      );

      res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        data: {
          admin: {
            id: updated!._id,
            name: updated!.name,
            email: updated!.email,
            role: updated!.role
          }
        }
      });
    } catch (error) {
      next(error);
    }
  }

  static async changePassword(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.admin) {
        res.status(401).json({ success: false, message: 'Unauthorized' });
        return;
      }

      const { currentPassword, newPassword } = req.body;
      const isMatch = await bcrypt.compare(currentPassword, req.admin.passwordHash);
      if (!isMatch) {
        res.status(400).json({
          success: false,
          message: 'Current password is incorrect'
        });
        return;
      }

      const salt = await bcrypt.genSalt(12);
      const passwordHash = await bcrypt.hash(newPassword, salt);

      await Admin.findByIdAndUpdate(req.admin._id, { $set: { passwordHash } });

      // Revoke ALL prior refresh sessions, then issue a fresh rotated session for this client
      await AdminSession.updateMany(
        { adminId: req.admin._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );

      const familyId = crypto.randomUUID();
      const accessToken = signAccessToken(req.admin);
      const refreshToken = signRefreshToken(req.admin._id.toString(), familyId);
      const tokenHash = hashToken(refreshToken);

      await AdminSession.create({
        adminId: req.admin._id,
        tokenHash,
        familyId,
        userAgent: req.headers['user-agent'] || '',
        ipAddress: req.ip || '',
        expiresAt: new Date(Date.now() + REFRESH_COOKIE_MAX_AGE_MS),
        lastUsedAt: new Date()
      });

      setSessionCookies(res, accessToken, refreshToken);

      res.status(200).json({
        success: true,
        message: 'Password changed successfully. Other sessions have been revoked.'
      });
    } catch (error) {
      next(error);
    }
  }
}

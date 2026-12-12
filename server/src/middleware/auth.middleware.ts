import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env.js';
import { Admin, IAdmin } from '../models/Admin.js';
import { ACCESS_COOKIE_NAME, parseCookies } from '../utils/cookies.js';

export interface AuthenticatedRequest extends Request {
  admin?: IAdmin;
}

interface JwtPayload {
  adminId: string;
  email: string;
  role: string;
  type?: string;
}

export const authenticateAdmin = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;

    // 1. Check HTTP-only cookie first (primary secure method)
    const cookies = parseCookies(req);
    if (cookies[ACCESS_COOKIE_NAME]) {
      token = cookies[ACCESS_COOKIE_NAME];
    } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      // Fallback for explicit Bearer callers/testing
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      res.status(401).json({
        success: false,
        code: 'NO_ACCESS_TOKEN',
        message: 'Authentication required. No access token provided.'
      });
      return;
    }

    const decoded = jwt.verify(token, ENV.JWT_ACCESS_SECRET) as JwtPayload;
    const admin = await Admin.findById(decoded.adminId);

    if (!admin || !admin.isActive) {
      res.status(401).json({
        success: false,
        code: 'UNAUTHORIZED',
        message: 'User not authorized or account deactivated.'
      });
      return;
    }

    req.admin = admin;
    next();
  } catch {
    res.status(401).json({
      success: false,
      code: 'ACCESS_TOKEN_EXPIRED',
      message: 'Access token is invalid or expired.'
    });
  }
};

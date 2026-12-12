import { CookieOptions, Request } from 'express';
import { ENV } from '../config/env.js';

export const ACCESS_COOKIE_NAME = 'wellnex_access_token';
export const REFRESH_COOKIE_NAME = 'wellnex_refresh_token';

/**
 * Parses the Cookie HTTP header into a key/value dictionary.
 */
export function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const cookies: Record<string, string> = {};
  if (!header) return cookies;

  const pairs = header.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    const val = pair.slice(eqIndex + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function resolveCookieDomain(): string | undefined {
  if (ENV.COOKIE_DOMAIN) return ENV.COOKIE_DOMAIN;
  if (ENV.NODE_ENV !== 'production') return undefined;

  try {
    const adminHost = new URL(ENV.ADMIN_DOMAIN).hostname;
    const apiHost = new URL(ENV.API_DOMAIN).hostname;
    const adminParts = adminHost.split('.');
    const apiParts = apiHost.split('.');
    if (adminParts.length >= 2 && apiParts.length >= 2) {
      const common = adminParts.slice(-2).join('.');
      if (apiParts.slice(-2).join('.') === common && common !== 'localhost') {
        return `.${common}`;
      }
    }
  } catch {
    // Fallback to host-only cookie if URLs are not standard
  }
  return undefined;
}

export function getAuthCookieOptions(maxAgeMs: number): CookieOptions {
  const isProd = ENV.NODE_ENV === 'production';
  const domain = resolveCookieDomain();

  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
    ...(domain ? { domain } : {})
  };
}

export function getClearCookieOptions(): CookieOptions {
  const isProd = ENV.NODE_ENV === 'production';
  const domain = resolveCookieDomain();

  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    ...(domain ? { domain } : {})
  };
}

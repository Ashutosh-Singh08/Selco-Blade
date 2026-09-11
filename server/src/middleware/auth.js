import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { authCookieName, parseCookies, verifyAccessToken } from '../utils/auth.js';

export async function requireAuth(req, res, next) {
  try {
    const cookies = parseCookies(req);
    const payload = verifyAccessToken(cookies[authCookieName()]);
    const user = await User.findById(payload.sub);
    if (!user || user.status !== 'ACTIVE') throw new ApiError(401, 'Your account is unavailable. Please sign in again.');
    if (Number(payload.ver ?? 0) !== Number(user.authVersion || 0)) throw new ApiError(401, 'Your session is no longer valid. Please sign in again.');
    req.auth = { userId: user._id, role: user.role, authVersion: Number(user.authVersion || 0) };
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRoles(...roles) {
  return function roleGuard(req, res, next) {
    if (!req.user) return next(new ApiError(401, 'Authentication required.'));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, 'You do not have permission to access this resource.'));
    next();
  };
}

import { createHash } from 'node:crypto';
import { query } from '../config/database.js';
import { isConfiguredAdminEmail } from '../config/adminIdentity.js';
import { authenticateClerkCitizen, clerkCitizensEnabled } from '../services/clerkCitizens.js';
export const hashToken = token => createHash('sha256').update(token).digest('hex');
export async function extractAuth(req, res, next) {
  try {
    if (!req.headers.authorization) return next();
    const match = /^Bearer (\S+)$/i.exec(req.headers.authorization);
    if (!match) return res.status(401).json({ message: 'Invalid session.' });
    const token = match[1];
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      req.user = await authenticateClerkCitizen(token, {
        allowProvisioning: req.method === 'GET' && /^\/api\/v1\/auth\/me\/?$/.test(req.path),
      });
      return next();
    }
    const result = await query(`SELECT p.id, p.email, p.full_name, p.role, p.ward_id, p.is_active FROM auth_sessions s JOIN profiles p ON p.id=s.profile_id WHERE token_hash=$1 AND expires_at>NOW()`, [hashToken(match[1])]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ message: 'Session expired. Please sign in.' });
    if (!user.is_active || !['admin','citizen'].includes(user.role)) return res.status(403).json({ message: 'Account disabled.' });
    if (user.role === 'admin' && !isConfiguredAdminEmail(user.email)) {
      return res.status(403).json({ message: 'This account is not the configured administrator.' });
    }
    if (user.role === 'citizen' && clerkCitizensEnabled()) {
      return res.status(401).json({ message: 'Please sign in through Clerk.' });
    }
    req.user = { ...user, name: user.full_name, authProvider: 'local' }; next();
  } catch (error) { next(error); }
}
export function requireAuth(req, res, next) {
  if (!req.user?.id) return res.status(401).json({ message: 'Authentication required.' });
  next();
}
export function requireRole(...roles) { return (req,res,next) => requireAuth(req,res,() => {
  if (!roles.includes(req.user.role)) return res.status(403).json({message:'Forbidden.'}); next();
}); }

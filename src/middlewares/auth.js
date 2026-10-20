/**
 * Authentication extraction middleware.
 *
 * Current State:
 * Clerk authentication is planned but not yet fully integrated.
 * This middleware establishes the security perimeter:
 * - If verified upstream authentication exists (req.user), it is preserved.
 * - In non-production environments (NODE_ENV !== 'production'), allows tests and dev requests
 *   to supply a verified actor context via the standard HTTP Authorization header ('Bearer <uuid>').
 * - In production or without valid credentials, req.user remains undefined.
 * - Protected endpoints must check req.user and reject unauthenticated requests with HTTP 401.
 * - Role-based authorization is NOT yet complete; endpoints must remain protected prior to production deployment.
 */
export function extractAuth(req, res, next) {
  if (req.user) {
    return next();
  }

  const authHeader = req.headers.authorization;
  if (process.env.NODE_ENV !== 'production' && authHeader && typeof authHeader === 'string') {
    const [scheme, token] = authHeader.split(' ');
    if (scheme === 'Bearer' && token && token.trim().length > 0) {
      req.user = {
        id: token.trim(),
        role: 'supervisor',
      };
      return next();
    }
  }

  next();
}

export function isConfiguredAdminEmail(email) {
  const configured = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(configured && typeof email === 'string' && email.trim().toLowerCase() === configured);
}

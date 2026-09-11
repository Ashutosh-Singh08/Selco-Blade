export const STAFF_ROLES = ['SALES', 'PRODUCTION', 'ACCOUNTS', 'SHIPPING', 'SUPER_ADMIN'];

export function isStaffUser(user) {
  return Boolean(user && STAFF_ROLES.includes(user.role));
}

export function roleLabel(role = '') {
  return String(role || '').replaceAll('_', ' ');
}

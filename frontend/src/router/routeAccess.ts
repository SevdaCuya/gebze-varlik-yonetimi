import { PATHS } from './paths';

const ADMIN_ONLY_PATHS = new Set<string>([PATHS.USERS]);
const ADMIN_OR_AUDITOR_PATHS = new Set<string>([PATHS.AUDIT, PATHS.SETTINGS]);
const STAFF_FORBIDDEN_PATHS = new Set<string>([
  PATHS.TREE,
  PATHS.MAINTENANCES,
  PATHS.STOCK,
  PATHS.FLEET,
  PATHS.PROCUREMENT,
  PATHS.OMIS,
  PATHS.COUNTING,
  PATHS.CBS_URBAN,
  PATHS.DOCUMENTS,
  PATHS.REPORTS,
]);

export const NON_PERSISTENT_PATHS = new Set<string>([
  PATHS.LOGIN,
  PATHS.FORBIDDEN,
  PATHS.SERVER_ERROR,
]);

/**
 * Verilen rotanın belirtilen kullanıcı rolü için erişilebilir olup olmadığını doğrular.
 * WorkspaceTabs oturum geri yükleme sırasında yetkisiz rotaları sessizce elemek için kullanılır.
 */
export function canRoleAccessPath(pathname: string, role?: string): boolean {
  if (!role || NON_PERSISTENT_PATHS.has(pathname)) {
    return false;
  }
  if (ADMIN_ONLY_PATHS.has(pathname)) {
    return role === 'ADMIN';
  }
  if (ADMIN_OR_AUDITOR_PATHS.has(pathname)) {
    return role === 'ADMIN' || role === 'AUDITOR';
  }
  if (STAFF_FORBIDDEN_PATHS.has(pathname)) {
    return role !== 'STAFF';
  }
  return true;
}

/**
 * roles.ts - Canonical Role & Normalization Matrix for DARELIMANEDU Mobile
 * Mirroring backend (PortalResolver.php) and web-dashboard (portalResolver.js).
 * Source of truth: PostgreSQL roles and permissions -> Laravel Sanctum -> GET /api/auth/me
 */

export const ROLES = {
  SUPER_ADMIN: ['Super Admin', 'Superadmin', 'super_admin'],
  ADMIN: ['Admin', 'admin'],
  ADMIN_UNIT: ['Admin Unit', 'admin_unit'],
  YAYASAN: [
    'Yayasan',
    'Ketua Yayasan',
    'ketua_yayasan',
    'Pengurus Yayasan',
    'pengurus_yayasan',
    'Sekretaris Yayasan',
    'sekretaris_yayasan',
    'Bendahara Yayasan',
    'bendahara_yayasan',
    'Pengurus',
  ],
  DIVISI: [
    'Kepala Bidang Pendidikan',
    'Divisi Pendidikan',
    'divisi_pendidikan',
    'Divisi Kurikulum',
    'Divisi Kesiswaan',
    'Divisi Bahasa',
    'Divisi Program Khusus',
  ],
  KEPALA_SEKOLAH: ['Kepala Sekolah', 'kepala_sekolah', 'KepalaSekolah', 'kepsek'],
  WAKA_KURIKULUM: [
    'Wakil Kepala Sekolah',
    'Waka Kurikulum',
    'Wakil Kurikulum',
    'waka_kurikulum',
  ],
  WAKA_KESISWAAN: [
    'Waka Kesiswaan',
    'Wakil Kesiswaan',
    'waka_kesiswaan',
  ],
  TATA_USAHA: ['Tata Usaha', 'TU', 'tu', 'tata_usaha'],
  OPERATOR: ['Operator', 'operator'],
  GURU_TAHFIZH: ['Guru Tahfizh', 'guru_tahfizh'],
  PEMBIMBING: ['Pembimbing', 'pembimbing', 'Pembimbing Mutabaah', 'pembimbing_mutabaah'],
  MUSYRIF: [
    'Musyrif',
    'musyrif',
    'Musyrifah',
    'musyrifah',
    'Musyrif / Musyrifah',
    'Pengasuh',
    'Wali Asrama',
    'Pembimbing Asrama',
  ],
  GURU_BK: ['Guru BK', 'guru_bk'],
  WALI_KELAS: ['Wali Kelas', 'walas', 'wali_kelas'],
  GURU: [
    'Guru',
    'guru',
    'Guru Mata Pelajaran',
    'guru_mata_pelajaran',
    'Guru PAI',
    'Pembimbing',
    'Wali Kelas',
    'walas',
    'wali_kelas',
    'Guru Tahfizh',
    'guru_tahfizh',
    'Guru BK',
    'guru_bk',
  ],
  ORANG_TUA: ['Orang Tua', 'orang_tua', 'Orangtua', 'Wali Murid', 'parent'],
  SISWA: ['Siswa', 'siswa', 'student'],
  ALUMNI: ['Alumni', 'alumni'],
} as const;

export const normalizeRole = (role: unknown): string => {
  if (!role) return '';
  if (typeof role === 'object' && role !== null) {
    const item = role as { name?: string; nama?: string; role?: string };
    role = item.name || item.nama || item.role || '';
  }
  return String(role)
    .toLowerCase()
    .replace(/[\s_/-]+/g, '');
};

export const normalizedRoles = (roles: unknown[]): string[] =>
  (roles || []).map(normalizeRole).filter(Boolean);

export const hasAnyRole = (roles: unknown[], candidates: readonly string[] | string[]): boolean => {
  const normalizedUserRoles = new Set(normalizedRoles(roles));
  return candidates.some((candidate) => normalizedUserRoles.has(normalizeRole(candidate)));
};

// Role Predicates
export const isSuperAdminRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.SUPER_ADMIN);

export const isAdminRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.ADMIN);

export const isAdminUnitRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.ADMIN_UNIT);

export const isFoundationRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.YAYASAN);

export const isDivisiRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.DIVISI);

export const isPrincipalRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.KEPALA_SEKOLAH);

export const isWakaKurikulumRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.WAKA_KURIKULUM);

export const isWakaKesiswaanRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.WAKA_KESISWAAN);

export const isTuRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.TATA_USAHA);

export const isOperatorRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.OPERATOR);

export const isTuOrKepsek = (roles: unknown[]): boolean =>
  hasAnyRole(roles, [...ROLES.TATA_USAHA, ...ROLES.KEPALA_SEKOLAH]);

export const isHomeroomRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.WALI_KELAS);

export const isTahfizhTeacherRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.GURU_TAHFIZH);

export const isMutabaahSupervisorRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, [...ROLES.PEMBIMBING, ...ROLES.GURU_TAHFIZH, ...ROLES.MUSYRIF]);

export const isMusyrifRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.MUSYRIF);

export const isBkTeacherRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.GURU_BK);

export const isTeacherRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.GURU);

export const isParentRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.ORANG_TUA);

export const isStudentRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.SISWA);

export const isAlumniRole = (roles: unknown[]): boolean =>
  hasAnyRole(roles, ROLES.ALUMNI);

export const isAboveTuRole = (roles: unknown[]): boolean =>
  isSuperAdminRole(roles) ||
  isAdminRole(roles) ||
  isAdminUnitRole(roles) ||
  isFoundationRole(roles) ||
  isDivisiRole(roles) ||
  isPrincipalRole(roles) ||
  isWakaKurikulumRole(roles) ||
  isWakaKesiswaanRole(roles);

export const isStaffRole = (roles: unknown[]): boolean =>
  isSuperAdminRole(roles) ||
  isAdminRole(roles) ||
  isAdminUnitRole(roles) ||
  isFoundationRole(roles) ||
  isDivisiRole(roles) ||
  isPrincipalRole(roles) ||
  isWakaKurikulumRole(roles) ||
  isWakaKesiswaanRole(roles) ||
  isTuRole(roles) ||
  isOperatorRole(roles) ||
  isMusyrifRole(roles) ||
  isTeacherRole(roles);

export const roleLabel = (roles: unknown[], fallback = 'Pengguna'): string => {
  if (isSuperAdminRole(roles)) return 'Super Admin';
  if (isAdminUnitRole(roles)) return 'Admin Unit';
  if (isFoundationRole(roles)) return 'Pengurus Yayasan';
  if (isPrincipalRole(roles)) return 'Kepala Sekolah';
  if (isDivisiRole(roles)) return 'Divisi Pendidikan';
  if (isWakaKurikulumRole(roles)) return 'Waka Kurikulum';
  if (isWakaKesiswaanRole(roles)) return 'Waka Kesiswaan';
  if (isTuRole(roles)) return 'Tata Usaha';
  if (isOperatorRole(roles)) return 'Operator';
  if (isHomeroomRole(roles)) return 'Wali Kelas';
  if (isTahfizhTeacherRole(roles)) return 'Guru Tahfizh';
  if (isMusyrifRole(roles)) return 'Musyrif / Pengasuh';
  if (isTeacherRole(roles)) return 'Guru / Pengajar';
  if (isParentRole(roles)) return 'Orang Tua';
  if (isStudentRole(roles)) return 'Siswa';
  if (isAlumniRole(roles)) return 'Alumni';

  const first = (roles || [])[0];
  if (first && typeof first === 'string') return first;
  return fallback;
};

export const homeLayoutKeyForRoles = (roles: unknown[]): string => {
  if (isSuperAdminRole(roles)) return 'super_admin';
  if (isAdminUnitRole(roles)) return 'principal';
  if (isFoundationRole(roles)) return 'foundation';
  if (isPrincipalRole(roles) || isWakaKurikulumRole(roles) || isWakaKesiswaanRole(roles)) return 'principal';
  if (isDivisiRole(roles)) return 'divisi';
  if (isTuRole(roles) || isOperatorRole(roles)) return 'tu';
  if (isTeacherRole(roles)) return 'teacher';
  if (isMusyrifRole(roles)) return 'musyrif';
  if (isParentRole(roles)) return 'parent';
  if (isStudentRole(roles)) return 'student';
  if (isAlumniRole(roles)) return 'alumni';
  return 'staff';
};

export const dashboardEndpointForRoles = (roles: unknown[]): string => {
  if (isSuperAdminRole(roles)) return '/dashboard/super-admin';
  if (isAdminUnitRole(roles)) return '/dashboard/kepala-sekolah';
  if (isFoundationRole(roles)) return '/foundation/dashboard';
  if (isPrincipalRole(roles)) return '/dashboard/kepala-sekolah';
  if (isDivisiRole(roles)) return '/dashboard/divisi-pendidikan';
  if (isTuRole(roles)) return '/dashboard/tata-usaha';
  if (isTeacherRole(roles)) return '/teacher/dashboard';
  if (isMusyrifRole(roles)) return '/teacher/dashboard';
  if (hasAnyRole(roles, ROLES.OPERATOR)) return '/dashboard/operator';
  if (hasAnyRole(roles, ROLES.WAKA_KURIKULUM)) return '/dashboard/waka-kurikulum';
  if (hasAnyRole(roles, ROLES.WAKA_KESISWAAN)) return '/dashboard/waka-kesiswaan';
  if (isParentRole(roles) || isStudentRole(roles) || isAlumniRole(roles)) return '/portal/dashboard';
  return '/employees/dashboard';
};

/**
 * Permission-driven access helper (100% selaras dengan Master Hak Akses Web Dashboard).
 * Mendukung pencocokan persis ('tahfizh.input_setoran_harian') maupun prefix ('tahfizh.*').
 */
export const hasAnyPermission = (
  permissions: unknown[] | undefined | null,
  patterns: readonly string[]
): boolean => {
  if (!Array.isArray(permissions) || permissions.length === 0) return false;
  const normalized = permissions
    .map((p) => String(p ?? '').trim().toLowerCase())
    .filter(Boolean);
  if (normalized.length === 0) return false;

  return patterns.some((raw) => {
    const pattern = String(raw).trim().toLowerCase();
    if (pattern.endsWith('.*')) {
      const prefix = pattern.slice(0, -1); // keep trailing dot
      return normalized.some((perm) => perm.startsWith(prefix));
    }
    return normalized.includes(pattern);
  });
};

export type MobileModulePermissionKey =
  | 'lms'
  | 'cbt'
  | 'grades'
  | 'tahfizh'
  | 'mutabaah'
  | 'discipline'
  | 'attendance'
  | 'musyrif'
  | 'data'
  | 'billing';

const MODULE_PERMISSION_MAP: Record<MobileModulePermissionKey, readonly string[]> = {
  lms: ['lms.*', 'pembelajaran.*', 'teacher.material.*', 'teacher.assignment.*', 'kesiswaan.penugasan_siswa', 'kesiswaan.catatan_siswa'],
  cbt: ['cbt.*', 'exam.*', 'lms.*', 'pembelajaran.materi', 'pembelajaran.jadwal_pelajaran'],
  grades: ['grade.*', 'grades.*', 'academic.grade.*', 'teacher.grade.*', 'report_card.*', 'rapor.*', 'lms.*', 'pembelajaran.*'],
  tahfizh: ['tahfizh.*', 'teacher.tahfizh.*', 'musyrif.*'],
  mutabaah: ['mutabaah.*', 'teacher.mutabaah.*', 'tahfizh.mutabaah_yaumiyah', 'musyrif.*'],
  discipline: ['discipline.*', 'tatib.*', 'kesiswaan.*', 'musyrif.*'],
  attendance: ['lesson_attendance.*', 'teaching_attendance.*', 'homeroom_attendance.*', 'teacher.attendance.*', 'kehadiran.*', 'attendance.*'],
  musyrif: ['musyrif.*', 'boarding.*', 'asrama.*', 'dormitory.*'],
  data: ['master.*', 'student.view_all', 'employee.view_all', 'data_master.*'],
  billing: ['billing.*', 'finance.*', 'payment.*', 'spp.*'],
};

/**
 * Menentukan akses modul berdasarkan `permissions` dari Backend (identik dengan Web Dashboard).
 * Jika `permissions` kosong (misal cache offline lama), jatuh ke `roleFallback` agar fungsi tetap aman.
 */
export const canAccessModuleByPermission = (
  moduleKey: MobileModulePermissionKey,
  roles: unknown[],
  permissions: unknown[] | undefined | null,
  roleFallback: boolean
): boolean => {
  if (isSuperAdminRole(roles) || isAdminRole(roles) || isAdminUnitRole(roles)) return true;
  if (!Array.isArray(permissions) || permissions.length === 0) {
    return roleFallback;
  }
  const required = MODULE_PERMISSION_MAP[moduleKey];
  if (!required || required.length === 0) return roleFallback;
  return hasAnyPermission(permissions, required);
};

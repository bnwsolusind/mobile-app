/**
 * studentAttendanceHelper.ts
 * Single Source of Truth untuk Resolusi & Standarisasi Status Kehadiran Siswa
 * Digunakan seragam di seluruh halaman Mobile App (HomeScreen, AcademicCalendar, ExamGrids,
 * Schedule, BankSoal, CbtExams, Grade, Material, Assignment, Mutabaah, Tahfizh, Notes, dll).
 */

import { useActiveChildStore } from '../stores/activeChildStore';

export interface AttendanceBadgeStatus {
  label: string;
  color: string;
  bg: string;
  border: string;
  icon: any;
  isHoliday?: boolean;
}

export function getStudentAttendanceStatus(
  student?: any,
  extraAttendanceSource?: any
): AttendanceBadgeStatus {
  const day = new Date().getDay();
  const isWeekend = day === 0 || day === 6;

  // Cek apakah ada data siswa dari activeChildStore jika parameter student belum lengkap
  const targetId = student?.id || student?.student_id;
  let storedChild: any = null;
  if (targetId) {
    const list = useActiveChildStore.getState().children || [];
    storedChild = list.find((c) => String(c.id || c.student_id) === String(targetId)) || null;
  }
  if (!storedChild) {
    storedChild = useActiveChildStore.getState().getActiveChild();
  }

  // 1. Ekstrak data mentah kehadiran dari berbagai kemungkinan properti
  const rawAtt =
    extraAttendanceSource?.attendance_today ||
    extraAttendanceSource?.presensi_hari_ini ||
    extraAttendanceSource?.summary?.attendance_status ||
    extraAttendanceSource?.attendance ||
    extraAttendanceSource ||
    student?.attendance_today ||
    student?.presensi_hari_ini ||
    student?.attendance_status ||
    student?.status_kehadiran ||
    student?.presensi_status ||
    student?.status_presensi ||
    storedChild?.attendance_today ||
    storedChild?.presensi_hari_ini ||
    storedChild?.attendance_status ||
    storedChild?.status_kehadiran ||
    null;

  const rawStatus = String(
    (typeof rawAtt === 'object' && rawAtt !== null
      ? rawAtt.status_label || rawAtt.label || rawAtt.status || rawAtt.attendance_status
      : rawAtt) || ''
  ).toLowerCase().trim();

  const isHoliday = Boolean(
    student?.is_holiday ||
    storedChild?.is_holiday ||
    (typeof rawAtt === 'object' && rawAtt?.is_holiday) ||
    rawStatus.includes('libur')
  );

  // 2. Evaluasi Sudah Pulang (Fullday selesai KBM / sudah checkout)
  if (
    rawStatus === 'sudah_pulang' ||
    rawStatus === 'sudah pulang' ||
    rawStatus.includes('pulang') && !rawStatus.includes('izin')
  ) {
    return {
      label: 'Sudah Pulang',
      color: '#0284C7',
      bg: '#F0F9FF',
      border: '#BAE6FD',
      icon: 'home-circle-outline',
    };
  }

  // 3. Evaluasi Izin Pulang (Boarding perpulangan asrama)
  if (
    rawStatus === 'izin_pulang' ||
    rawStatus === 'izin pulang' ||
    (rawStatus.includes('izin') && rawStatus.includes('pulang'))
  ) {
    return {
      label: 'Izin Pulang',
      color: '#2563EB',
      bg: '#EFF6FF',
      border: '#BFDBFE',
      icon: 'home-export-outline',
    };
  }

  // 4. Evaluasi Di Asrama (Boarding di luar jam KBM / akhir pekan asrama)
  if (
    rawStatus === 'di_asrama' ||
    rawStatus === 'di asrama' ||
    rawStatus.includes('asrama')
  ) {
    return {
      label: 'Di Asrama',
      color: '#0D9488',
      bg: '#F0FDFA',
      border: '#99F6E4',
      icon: 'mosque',
    };
  }

  // 5. Evaluasi Kegiatan Sekolah (Outing / Rihlah / Lomba non-KBM)
  if (
    rawStatus === 'kegiatan_sekolah' ||
    rawStatus === 'kegiatan sekolah' ||
    rawStatus.includes('kegiatan')
  ) {
    return {
      label: 'Kegiatan Sekolah',
      color: '#4F46E5',
      bg: '#EEF2FF',
      border: '#C7D2FE',
      icon: 'flag-variant-outline',
    };
  }

  // 6. Evaluasi Di Rumah (Fullday pagi sebelum jam masuk)
  if (
    rawStatus === 'di_rumah' ||
    rawStatus === 'di rumah'
  ) {
    return {
      label: 'Di Rumah',
      color: '#475569',
      bg: '#F8FAFC',
      border: '#CBD5E1',
      icon: 'home-outline',
    };
  }

  // 7. Evaluasi Hadir (Present / Tepat Waktu / Masuk)
  if (
    rawStatus === 'hadir' ||
    rawStatus === 'present' ||
    rawStatus === 'tepat waktu' ||
    rawStatus === 'hadir tepat waktu' ||
    (rawStatus.includes('hadir') && !rawStatus.includes('tidak')) ||
    rawStatus.includes('masuk') ||
    rawStatus === 'h'
  ) {
    return {
      label: 'Hadir',
      color: '#047857',
      bg: '#ECFDF5',
      border: '#A7F3D0',
      icon: 'check-circle',
    };
  }

  // 8. Evaluasi Terlambat (Late)
  if (
    rawStatus === 'terlambat' ||
    rawStatus === 'late' ||
    rawStatus.includes('terlambat') ||
    rawStatus === 't'
  ) {
    return {
      label: 'Terlambat',
      color: '#D97706',
      bg: '#FFFBEB',
      border: '#FDE68A',
      icon: 'clock-alert-outline',
    };
  }

  // 9. Evaluasi Sakit (Sick)
  if (
    rawStatus === 'sakit' ||
    rawStatus === 'sick' ||
    rawStatus.includes('sakit') ||
    rawStatus === 's'
  ) {
    return {
      label: 'Sakit',
      color: '#0284C7',
      bg: '#F0F9FF',
      border: '#BAE6FD',
      icon: 'hospital-box-outline',
    };
  }

  // 10. Evaluasi Izin (Permit / Leave)
  if (
    rawStatus === 'izin' ||
    rawStatus === 'permit' ||
    rawStatus === 'leave' ||
    rawStatus.includes('izin') ||
    rawStatus === 'i'
  ) {
    return {
      label: 'Izin',
      color: '#2563EB',
      bg: '#EFF6FF',
      border: '#BFDBFE',
      icon: 'clock-outline',
    };
  }

  // 11. Evaluasi Tidak Hadir / Alpa / Alpha (Absent)
  if (
    rawStatus === 'tidak hadir' ||
    rawStatus === 'tidak_hadir' ||
    rawStatus === 'alpa' ||
    rawStatus === 'alpha' ||
    rawStatus === 'absent' ||
    rawStatus.includes('alpa') ||
    rawStatus.includes('alpha') ||
    rawStatus.includes('tidak hadir') ||
    rawStatus === 'a'
  ) {
    return {
      label: 'Tidak Hadir',
      color: '#DC2626',
      bg: '#FEF2F2',
      border: '#FECACA',
      icon: 'close-circle',
    };
  }

  // 12. Evaluasi Libur (Kalender Akademik / Ramadhan / Akhir Pekan non-boarding)
  const isBoardingStudent = Boolean(
    student?.is_boarding ||
    storedChild?.is_boarding ||
    String(student?.program_type || storedChild?.program_type || '').toLowerCase() === 'boarding'
  );
  if (isHoliday || (isWeekend && !isBoardingStudent)) {
    let holidayLabel = 'Libur Sekolah';
    if (rawStatus.includes('ramad')) {
      holidayLabel = 'Libur Ramadhan';
    } else if (rawStatus.includes('semester')) {
      holidayLabel = 'Libur Semester';
    } else if (
      rawStatus &&
      rawStatus !== 'libur' &&
      rawStatus !== 'libur akhir pekan' &&
      rawStatus !== 'libur sekolah' &&
      typeof rawAtt === 'object' &&
      rawAtt?.status_label
    ) {
      holidayLabel = rawAtt.status_label;
    }
    return {
      label: holidayLabel,
      color: '#D97706',
      bg: '#FFFBEB',
      border: '#FDE68A',
      icon: 'weather-sunny',
      isHoliday: true,
    };
  }

  // 13. Fallback Terpadu: Belum Presensi (Hari aktif tapi belum tap/tercatat)
  return {
    label: 'Belum Presensi',
    color: '#64748B',
    bg: '#F8FAFC',
    border: '#E2E8F0',
    icon: 'help-circle-outline',
  };
}

export interface NormalizedGateTodayData {
  attendance: any | null;
  has_check_in: boolean;
  has_check_out: boolean;
  is_boarding: boolean;
  program_type: string;
  dormitory_permit: any | null;
  date?: string;
  student?: any;
}

export interface GateTapPolicyResult {
  normalizedGate: NormalizedGateTodayData;
  hasCheckedIn: boolean;
  hasCheckedOut: boolean;
  isExcusedOrAbsent: boolean;
  isHoliday: boolean;
  isPastCheckoutWindow: boolean;
  canTapIn: boolean;
  canTapOut: boolean;
  checkInTimeText: string | null;
  checkOutTimeText: string | null;
  checkInButtonLabel: string;
  checkOutButtonLabel: string;
  statusPillLabel: string;
  statusPillSub: string;
  statusPillTone: 'success' | 'excused' | 'warning' | 'danger' | 'neutral';
  jamPulangLabel: string | null;
  checkoutCutoffLabel: string | null;
  lockNotice: string | null;
}

const getWibCalendarContext = (now: Date = new Date()) => {
  const wibDate = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const year = wibDate.getUTCFullYear();
  const month = String(wibDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(wibDate.getUTCDate()).padStart(2, '0');
  const todayStr = `${year}-${month}-${day}`;
  const minutes = wibDate.getUTCHours() * 60 + wibDate.getUTCMinutes();
  const dayOfWeekIso = wibDate.getUTCDay() === 0 ? 7 : wibDate.getUTCDay();
  return { todayStr, minutes, dayOfWeekIso };
};

const toWibDateString = (rawDate: any): string => {
  if (!rawDate) return '';
  const str = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  if (/^\d{4}-\d{2}-\d{2}T/.test(str)) {
    const parsed = new Date(str);
    if (!Number.isNaN(parsed.getTime())) {
      return getWibCalendarContext(parsed).todayStr;
    }
  }
  const match = str.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
};

const parseTimeMinutes = (rawTime: any): number | null => {
  if (!rawTime) return null;
  const match = String(rawTime).trim().match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h > 23 || m > 59) return null;
  return h * 60 + m;
};

const formatMinutesAsWib = (totalMinutes: number): string => {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

const formatTapTimeText = (rawVal: any): string | null => {
  if (!rawVal) return null;
  const str = String(rawVal).trim();
  if (/^\d{2}:\d{2}/.test(str)) return str.slice(0, 5);
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    const wib = new Date(parsed.getTime() + 7 * 60 * 60 * 1000);
    const hh = String(wib.getUTCHours()).padStart(2, '0');
    const mm = String(wib.getUTCMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }
  return null;
};

export function normalizeGateTodayPayload(rawInput: any, todayWibStr?: string): NormalizedGateTodayData {
  const targetToday = todayWibStr || getWibCalendarContext().todayStr;
  const resp = rawInput && typeof rawInput === 'object' ? rawInput : {};

  let attCandidate: any = null;
  if (resp.attendance && typeof resp.attendance === 'object') {
    attCandidate = resp.attendance;
  } else if (resp.data && typeof resp.data === 'object' && !Array.isArray(resp.data)) {
    attCandidate = resp.data;
  } else if (
    'check_in_time' in resp ||
    'check_out_time' in resp ||
    ('status' in resp && ('attendance_date' in resp || 'id' in resp))
  ) {
    attCandidate = resp;
  }

  // Abaikan cache hari sebelumnya agar tombol hari ini tetap akurat
  if (attCandidate?.attendance_date) {
    const attDateStr = toWibDateString(attCandidate.attendance_date);
    if (attDateStr && attDateStr !== targetToday) {
      attCandidate = null;
    }
  }

  const progType = String(
    resp.program_type || attCandidate?.program_type || 'fullday'
  ).toLowerCase().trim();
  const isBoarding = Boolean(resp.is_boarding || progType === 'boarding');
  const statusUpper = String(attCandidate?.status || '').toUpperCase().trim();
  const hasCheckIn = Boolean(
    (attCandidate && (resp.has_check_in || attCandidate.check_in_time)) ||
    (!attCandidate && resp.has_check_in && (!resp.date || toWibDateString(resp.date) === targetToday)) ||
    ['HADIR', 'TERLAMBAT', 'PRESENT', 'LATE', 'HADIR_DALAM_TOLERANSI'].includes(statusUpper)
  );
  const hasCheckOut = Boolean(
    (attCandidate && (resp.has_check_out || attCandidate.check_out_time)) ||
    (!attCandidate && resp.has_check_out && (!resp.date || toWibDateString(resp.date) === targetToday))
  );

  return {
    attendance: attCandidate,
    has_check_in: hasCheckIn,
    has_check_out: hasCheckOut,
    is_boarding: isBoarding,
    program_type: isBoarding ? 'boarding' : 'fullday',
    dormitory_permit: resp.dormitory_permit ?? null,
    date: resp.date,
    student: resp.student,
  };
}

/**
 * Resolusi aturan aktif/nonaktif tombol Tap Masuk & Tap Pulang siswa di Mobile App.
 * Memperhitungkan status Izin/Sakit/Alpa, Hari Libur, status sudah Hadir/Pulang, dan batas jam pulang.
 */
export function resolveStudentGateTapPolicy(params: {
  headerStudent?: any;
  gateToday?: any;
  permissionsHistory?: any[];
  attendanceLogs?: any[];
  dashboardAttendanceDetail?: any;
  educationUnit?: any;
  todaySchedules?: any[];
  now?: Date;
}): GateTapPolicyResult {
  const {
    headerStudent,
    gateToday,
    permissionsHistory = [],
    attendanceLogs = [],
    dashboardAttendanceDetail,
    educationUnit,
    todaySchedules = [],
    now = new Date(),
  } = params;

  const { todayStr, minutes: wibNowMinutes, dayOfWeekIso } = getWibCalendarContext(now);
  const normalizedGate = normalizeGateTodayPayload(gateToday, todayStr);
  const att = normalizedGate.attendance;

  const dynamicBadge = getStudentAttendanceStatus(
    headerStudent,
    dashboardAttendanceDetail || headerStudent?.attendance_today || att
  );

  // Cari pengajuan izin/sakit yang disetujui untuk hari ini
  const approvedPermissionToday = (permissionsHistory || []).find((p: any) => {
    const pStatus = String(p?.status || '').toLowerCase().trim();
    if (!['approved', 'disetujui', 'diterima', 'acc', 'valid'].includes(pStatus)) {
      return false;
    }
    const startStr = toWibDateString(p?.start_date || p?.date);
    const endStr = toWibDateString(p?.end_date || p?.start_date || p?.date) || startStr;
    return Boolean(startStr) && startStr <= todayStr && todayStr <= endStr;
  });

  // Cari log kehadiran hari ini pada riwayat presensi
  const todayAttendanceLog = (attendanceLogs || []).find((log: any) => {
    const logDateStr = toWibDateString(log?.date || log?.attendance_date || log?.tanggal);
    return logDateStr === todayStr;
  });

  const statusCandidates = [
    att?.status_label,
    att?.status,
    dashboardAttendanceDetail?.status_label,
    dashboardAttendanceDetail?.status,
    headerStudent?.attendance_today?.status_label,
    headerStudent?.attendance_today?.status,
    todayAttendanceLog?.status_label,
    todayAttendanceLog?.status,
    dynamicBadge?.label,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase().trim());

  const isExcusedMatch = (s: string) =>
    s === 'izin' ||
    s === 'sakit' ||
    s === 'permit' ||
    s === 'leave' ||
    s === 'sick' ||
    s === 'cuti' ||
    s === 'izin_pulang' ||
    s === 'izin pulang' ||
    s === 'alpa' ||
    s === 'alpha' ||
    s === 'absent' ||
    s === 'tidak hadir' ||
    s === 'tidak_hadir' ||
    s.includes('izin') ||
    s.includes('sakit') ||
    s.includes('alpa') ||
    s.includes('alpha') ||
    s.includes('tidak hadir');

  const matchedExcusedStr = statusCandidates.find(isExcusedMatch) || '';
  const isExcusedOrAbsent = Boolean(approvedPermissionToday || matchedExcusedStr);

  let excusedLabel = 'Izin';
  if (approvedPermissionToday) {
    const pType = String(approvedPermissionToday?.type || '').toLowerCase();
    excusedLabel = pType.includes('sakit') ? 'Sakit' : 'Izin';
  } else if (matchedExcusedStr.includes('sakit')) {
    excusedLabel = 'Sakit';
  } else if (
    matchedExcusedStr.includes('alpa') ||
    matchedExcusedStr.includes('alpha') ||
    matchedExcusedStr.includes('absent') ||
    matchedExcusedStr.includes('tidak hadir') ||
    matchedExcusedStr === 'tidak_hadir'
  ) {
    excusedLabel = 'Tidak Hadir';
  } else if (matchedExcusedStr.includes('izin pulang') || matchedExcusedStr === 'izin_pulang') {
    excusedLabel = 'Izin Pulang';
  }

  const isHoliday = Boolean(
    !isExcusedOrAbsent &&
    (dynamicBadge?.isHoliday ||
      headerStudent?.is_holiday ||
      dashboardAttendanceDetail?.is_holiday ||
      (gateToday && gateToday.is_holiday) ||
      statusCandidates.some((s) => s.includes('libur')))
  );

  const checkInTimeText =
    formatTapTimeText(att?.check_in_time) ||
    formatTapTimeText(dashboardAttendanceDetail?.check_in_time) ||
    formatTapTimeText(todayAttendanceLog?.check_in_time);

  const checkOutTimeText =
    formatTapTimeText(att?.check_out_time) ||
    formatTapTimeText(dashboardAttendanceDetail?.check_out_time) ||
    formatTapTimeText(todayAttendanceLog?.check_out_time);

  const hasPresentStatus =
    !isExcusedOrAbsent &&
    !isHoliday &&
    statusCandidates.some(
      (s) =>
        s === 'hadir' ||
        s === 'present' ||
        s === 'tepat waktu' ||
        s === 'hadir dalam toleransi' ||
        s === 'hadir_dalam_toleransi' ||
        s === 'terlambat' ||
        s === 'late' ||
        s === 'sudah_pulang' ||
        s === 'sudah pulang' ||
        (s.includes('hadir') && !s.includes('tidak'))
    );

  const hasImplicitCheckIn = Boolean(gateToday?.has_implicit_check_in);
  const implicitSource = gateToday?.implicit_check_in_source
    ? String(gateToday.implicit_check_in_source)
    : null;
  const implicitTimeText = formatTapTimeText(gateToday?.implicit_check_in_time);

  const hasCheckedIn = Boolean(
    !isExcusedOrAbsent &&
    (normalizedGate.has_check_in || checkInTimeText || hasPresentStatus || hasImplicitCheckIn)
  );
  const hasCheckedOut = Boolean(!isExcusedOrAbsent && (normalizedGate.has_check_out || checkOutTimeText));

  // Deteksi status Boarding (Asrama / Ponpes) & izin asrama aktif
  const isBoarding = Boolean(
    normalizedGate.is_boarding ||
    headerStudent?.is_boarding ||
    String(headerStudent?.program_type || '').toLowerCase() === 'boarding' ||
    String(headerStudent?.education_unit?.program_type || headerStudent?.educationUnit?.program_type || '').toLowerCase() === 'boarding' ||
    /asrama|ponpes|boarding/i.test(String(headerStudent?.unit_name || headerStudent?.class_name || ''))
  );
  const activeDormPermit = normalizedGate.dormitory_permit || gateToday?.dormitory_permit || null;
  const permitStatus = String(activeDormPermit?.status || '').toLowerCase().trim();
  const hasActiveDormPermit = Boolean(
    activeDormPermit &&
    ['disetujui', 'approved', 'keluar', 'out'].includes(permitStatus) &&
    !activeDormPermit?.actual_return_at
  );
  const boardingState: 'in_dorm' | 'permit_approved' | 'outside_dorm' | null = isBoarding
    ? (gateToday?.boarding_state ||
        (!hasActiveDormPermit
          ? 'in_dorm'
          : (['keluar', 'out'].includes(permitStatus) || Boolean(activeDormPermit?.actual_departure_at))
            ? 'outside_dorm'
            : 'permit_approved'))
    : null;

  // Resolusi jam pulang sekolah dari backend gate_schedule / metadata unit / jadwal kelas hari ini (tanpa hardcode tetap)
  const resolvedUnit =
    educationUnit ||
    headerStudent?.education_unit ||
    headerStudent?.educationUnit ||
    headerStudent?.kelas?.unit_pendidikan ||
    headerStudent?.kelas?.unitPendidikan ||
    null;

  const scheduleEndCandidates = (todaySchedules || [])
    .filter((item: any) => !item?.day_of_week || Number(item.day_of_week) === dayOfWeekIso)
    .map((item: any) => parseTimeMinutes(item?.time_end || item?.end_time))
    .filter((v): v is number => v !== null);
  const latestClassEndMinutes = scheduleEndCandidates.length > 0 ? Math.max(...scheduleEndCandidates) : null;

  const rawUnitJamPulang =
    gateToday?.gate_schedule?.jam_pulang ||
    resolvedUnit?.metadata?.gate_schedule?.jam_pulang ||
    resolvedUnit?.jam_pulang ||
    resolvedUnit?.metadata?.jam_pulang ||
    null;

  const parsedUnitJamPulang = parseTimeMinutes(rawUnitJamPulang);
  const effectiveJamPulangMinutes = parsedUnitJamPulang ?? latestClassEndMinutes;
  const toleransiPulangMenit = Number(
    gateToday?.gate_schedule?.toleransi_pulang_menit ??
    resolvedUnit?.metadata?.gate_schedule?.toleransi_pulang_menit ??
    30
  );

  const checkoutCutoffMinutes =
    effectiveJamPulangMinutes !== null ? effectiveJamPulangMinutes + toleransiPulangMenit : null;

  const isAfterSchoolPhase =
    String(dashboardAttendanceDetail?.phase || headerStudent?.attendance_today?.phase || '').toLowerCase() === 'after_school';

  const isPastCheckoutWindow = Boolean(
    !isBoarding &&
    !hasCheckedOut &&
    (Boolean(gateToday?.is_past_window) ||
      (checkoutCutoffMinutes !== null && wibNowMinutes > checkoutCutoffMinutes) ||
      isAfterSchoolPhase)
  );

  let canTapIn = !isExcusedOrAbsent && !isHoliday && !hasCheckedIn && !hasCheckedOut && !isPastCheckoutWindow;
  let canTapOut = !isExcusedOrAbsent && !isHoliday && hasCheckedIn && !hasCheckedOut && !isPastCheckoutWindow;

  if (isBoarding) {
    if (boardingState === 'outside_dorm') {
      canTapIn = true;
      canTapOut = false;
    } else if (boardingState === 'permit_approved') {
      canTapIn = false;
      canTapOut = true;
    } else {
      canTapIn = false;
      canTapOut = false;
    }
  } else {
    if (typeof gateToday?.can_tap_in === 'boolean' && !gateToday.can_tap_in) {
      canTapIn = false;
    }
    if (typeof gateToday?.can_tap_out === 'boolean' && !gateToday.can_tap_out) {
      canTapOut = false;
    }
  }

  const jamPulangLabel = effectiveJamPulangMinutes !== null ? formatMinutesAsWib(effectiveJamPulangMinutes) : null;
  const checkoutCutoffLabel =
    gateToday?.gate_schedule?.checkout_cutoff ||
    (checkoutCutoffMinutes !== null ? formatMinutesAsWib(checkoutCutoffMinutes) : null);

  const checkInButtonLabel = isBoarding
    ? (boardingState === 'outside_dorm' ? 'Tap Kembali' : 'Di Asrama')
    : hasCheckedIn
      ? (hasImplicitCheckIn && implicitSource ? `Hadir (${implicitSource})` : 'Sudah Masuk')
      : isPastCheckoutWindow
        ? 'Jam Habis'
        : 'Tap Masuk';

  const checkOutButtonLabel = isBoarding
    ? (boardingState === 'permit_approved' ? 'Tap Pulang' : 'Di Asrama')
    : hasCheckedOut
      ? 'Sudah Pulang'
      : isPastCheckoutWindow
        ? 'Jam Habis'
        : 'Tap Pulang';

  let statusPillLabel = 'Belum Tap';
  let statusPillSub = 'Gerbang';
  let statusPillTone: GateTapPolicyResult['statusPillTone'] = 'neutral';
  let lockNotice: string | null = gateToday?.lock_notice ? String(gateToday.lock_notice) : null;

  if (isBoarding) {
    if (boardingState === 'outside_dorm') {
      statusPillLabel = 'Izin di Luar';
      statusPillSub = 'Boarding';
      statusPillTone = 'warning';
      lockNotice = lockNotice || 'Santri sedang izin di luar asrama. Gunakan Tap Kembali saat tiba kembali di asrama.';
    } else if (boardingState === 'permit_approved') {
      statusPillLabel = 'Izin Pulang Disetujui';
      statusPillSub = 'Siap Keluar';
      statusPillTone = 'excused';
      lockNotice = lockNotice || 'Izin pulang/keluar telah disetujui. Gunakan Tap Pulang saat keluar gerbang asrama.';
    } else {
      statusPillLabel = 'Mukim di Asrama';
      statusPillSub = 'Boarding';
      statusPillTone = 'success';
      lockNotice = lockNotice || 'Santri sedang mukim di asrama. Tap Masuk & Tap Pulang tidak aktif kecuali terdapat izin pulang yang disetujui.';
    }
  } else if (isExcusedOrAbsent) {
    statusPillLabel = excusedLabel;
    statusPillSub = approvedPermissionToday ? 'Izin Disetujui' : 'Tercatat Sistem';
    statusPillTone = excusedLabel === 'Tidak Hadir' ? 'danger' : 'excused';
    lockNotice = `Status ananda hari ini adalah ${excusedLabel}. Tombol Tap Masuk & Tap Pulang dinonaktifkan.`;
  } else if (isHoliday) {
    statusPillLabel = dynamicBadge?.label || 'Libur Sekolah';
    statusPillSub = 'Hari Libur';
    statusPillTone = 'warning';
    lockNotice = `Hari ini tercatat ${statusPillLabel}. Presensi gerbang dinonaktifkan.`;
  } else if (hasCheckedOut) {
    statusPillLabel = 'Sudah Pulang';
    statusPillSub = 'Selesai';
    statusPillTone = 'success';
  } else if (isPastCheckoutWindow) {
    statusPillLabel = hasCheckedIn ? 'Hadir' : 'Jam Habis';
    statusPillSub = checkoutCutoffLabel ? `Tutup ${checkoutCutoffLabel} WIB` : 'Gerbang Tutup';
    statusPillTone = hasCheckedIn ? 'success' : 'warning';
    lockNotice = lockNotice || (checkoutCutoffLabel
      ? `Jam operasional presensi gerbang hari ini telah berakhir (tutup ${checkoutCutoffLabel} WIB). Tap Masuk & Tap Pulang dinonaktifkan.`
      : 'Jam operasional presensi gerbang hari ini telah berakhir. Tap Masuk & Tap Pulang dinonaktifkan.');
  } else if (hasCheckedIn) {
    const isLate = statusCandidates.some((s) => s === 'terlambat' || s === 'late');
    statusPillLabel = isLate ? 'Terlambat' : 'Hadir';
    statusPillSub = hasImplicitCheckIn && implicitSource
      ? `Tercatat via ${implicitSource}`
      : checkInTimeText
        ? 'Tervalidasi'
        : 'Sudah Tercatat';
    statusPillTone = isLate ? 'warning' : 'success';
    if (hasImplicitCheckIn && implicitSource) {
      lockNotice = lockNotice || `Ananda sudah tercatat hadir melalui ${implicitSource}${implicitTimeText ? ` (${implicitTimeText} WIB)` : ''}. Tap Masuk dinonaktifkan, silakan gunakan Tap Pulang saat pulang.`;
    }
  }

  return {
    normalizedGate,
    hasCheckedIn,
    hasCheckedOut,
    isExcusedOrAbsent,
    isHoliday,
    isPastCheckoutWindow,
    canTapIn,
    canTapOut,
    checkInTimeText,
    checkOutTimeText,
    checkInButtonLabel,
    checkOutButtonLabel,
    statusPillLabel,
    statusPillSub,
    statusPillTone,
    jamPulangLabel,
    checkoutCutoffLabel,
    lockNotice,
  };
}

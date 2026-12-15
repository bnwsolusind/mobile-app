import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardSafeModal as Modal } from '../KeyboardSafeModal';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { HERO_COLORS, HERO_RADII, HERO_CARD_SHADOW } from '../../theme/heroTokens';
import { getProfileImageUrl, DEFAULT_PARENT_AVATAR } from '../../utils/profile';
import { resolveUnitName } from '../../utils/employeeUtils';
import MusyrifDisciplineModal from './MusyrifDisciplineModal';
import MusyrifWorshipModal from './MusyrifWorshipModal';
import MusyrifTahfizhTargetModal from './MusyrifTahfizhTargetModal';
import { mobileApiService, unwrapApiData } from '../../services/mobileApiService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const KPI_CARD_WIDTH = Math.min(SCREEN_WIDTH - 44, 340);
const KPI_CARD_GAP = 12;
const KPI_SNAP_INTERVAL = KPI_CARD_WIDTH + KPI_CARD_GAP;

// Latar Belakang Splash Screen 2 & Logo DARELIMANEDU (Identik dengan Tata Usaha & Guru)
const PARENT_HOME_BG = require('../../../assets/parent_home_bg.jpg');
const SPLASH_LOGO = require('../../../assets/logo.png');

interface MusyrifKpiItem {
  id: string;
  category: 'asrama' | 'ibadah' | 'santri';
  categoryLabel: string;
  categoryBadgeBg: string;
  categoryTextColor: string;
  title: string;
  subtitle: string;
  value: number | string;
  unit: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  iconBg: string;
  iconColor: string;
  gradientColors: [string, string];
  borderColor: string;
  valueColor: string;
  subDetail: string;
  actionLabel: string;
  onPressAction: () => void;
}

interface MusyrifHomeScreenViewProps {
  user: any;
  dashboard: Record<string, any>;
  navigation: any;
  announcements?: any[];
  topInset?: number;
  unreadNotificationCount?: number;
  isDualRole?: boolean;
  onSwitchDualRole?: () => void;
}

/**
 * Format tanggal hari ini dalam format Bahasa Indonesia:
 * Contoh: "Selasa, 27 Oktober 2026"
 */
function getIndonesianCurrentDate(): string {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    return formatter.format(now);
  } catch {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    const d = new Date();
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }
}

export default function MusyrifHomeScreenView({
  user,
  dashboard,
  navigation,
  announcements = [],
  topInset = 0,
  unreadNotificationCount = 0,
  isDualRole = false,
  onSwitchDualRole,
}: MusyrifHomeScreenViewProps) {
  const [showAllMenusModal, setShowAllMenusModal] = useState(false);
  const [showDisciplineModal, setShowDisciplineModal] = useState(false);
  const [showWorshipModal, setShowWorshipModal] = useState(false);
  const [showTahfizhTargetModal, setShowTahfizhTargetModal] = useState(false);
  const [liveMusyrifDash, setLiveMusyrifDash] = useState<any>(null);
  const [liveActivePermitsCount, setLiveActivePermitsCount] = useState<number>(0);
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [avatarError, setAvatarError] = useState(false);
  const [activeKpiSlide, setActiveKpiSlide] = useState(0);
  const [activeKpiCategory, setActiveKpiCategory] = useState<string>('semua');
  const kpiScrollRef = useRef<ScrollView>(null);

  const fetchLiveMusyrifDashboard = useCallback(async (forceRefresh = false) => {
    try {
      const [dashRes, permitsRes] = await Promise.allSettled([
        mobileApiService.getMusyrifDashboard(forceRefresh ? { refresh: true } : {}),
        mobileApiService.getMusyrifPermits(),
      ]);
      if (dashRes.status === 'fulfilled') {
        const parsed = unwrapApiData<any>(dashRes.value);
        if (parsed && typeof parsed === 'object') {
          setLiveMusyrifDash(parsed);
        }
      }
      if (permitsRes.status === 'fulfilled') {
        const rawP = unwrapApiData<any>(permitsRes.value);
        const list: any[] = Array.isArray(rawP) ? rawP : Array.isArray(rawP?.data) ? rawP.data : [];
        const activeCount = list.filter((p) => {
          const st = String(p?.status || '').toLowerCase();
          return ['diajukan', 'pending', 'disetujui', 'approved', 'keluar', 'active'].includes(st);
        }).length;
        setLiveActivePermitsCount(activeCount);
      }
    } catch {
      // Tetap gunakan data 0 jika offline
    }
  }, []);

  useEffect(() => {
    void fetchLiveMusyrifDashboard(false);
  }, [fetchLiveMusyrifDashboard]);

  // --- Data 100% Dinamis dari Backend /api/v1/musyrif/dashboard (Tanpa Hardcode) ---
  const mergedDashboard = liveMusyrifDash || dashboard || {};
  const kpis = mergedDashboard?.kpis || {};
  const ctx = mergedDashboard?.context || {};
  const charts = mergedDashboard?.charts || {};

  // 1. Identitas Musyrif & Unit Pondok Pesantren
  const userName = ctx?.musyrif_name || user?.name || user?.nama || 'Musyrif Asrama';
  const userPosition =
    ctx?.role ||
    user?.employee?.position?.name ||
    user?.position ||
    user?.role_name ||
    'Musyrif / Pengasuh Asrama';

  const unitName =
    ctx?.unit?.nama ||
    ctx?.unit?.name ||
    resolveUnitName(user?.unit?.name) ||
    resolveUnitName(user?.education_unit?.name) ||
    resolveUnitName(mergedDashboard?.unit?.nama) ||
    resolveUnitName(mergedDashboard?.unit?.name) ||
    'Unit Pesantren';

  const tahunAjaran =
    (ctx?.tahun_ajaran?.nama ? `Tahun Ajaran ${ctx.tahun_ajaran.nama}` : null) ||
    ctx?.tahun_ajaran?.name ||
    mergedDashboard?.academic_year ||
    'Tahun Ajaran Aktif';

  // Resolusi Foto Profil Pengguna
  const resolvedProfileImg = useMemo(() => {
    if (avatarError) return null;
    return getProfileImageUrl(user, mergedDashboard);
  }, [user, mergedDashboard, avatarError]);

  // Metrik Data Asrama (100% Dinamis dari Database, Zero Fallback Palsu)
  const totalSantriAsrama = Number(
    kpis?.santri_binaan?.total ??
    kpis?.total_siswa_binaan?.total ??
    kpis?.total_santri?.total ??
    mergedDashboard?.total_santri ??
    mergedDashboard?.total_students ??
    0,
  );

  const santriHadirSholat = Number(
    kpis?.ibadah_lengkap?.total ??
    kpis?.sholat_hari_ini?.hadir ??
    mergedDashboard?.sholat_hadir ??
    0,
  );

  const santriIzinAktif = Number(
    kpis?.izin_santri?.aktif ??
    mergedDashboard?.permits_active ??
    liveActivePermitsCount ??
    0,
  );

  const santriTahfizhSetor = Number(
    kpis?.setoran_hari_ini?.total ??
    kpis?.setoran_tahfizh?.total ??
    kpis?.tahfizh_hari_ini?.setor ??
    mergedDashboard?.tahfizh_setor ??
    0,
  );

  const mutabaahTuntas = Number(
    kpis?.mutabaah_terisi?.total ??
    kpis?.mutabaah_hari_ini?.tuntas ??
    mergedDashboard?.mutabaah_tuntas ??
    0,
  );

  // Breakdown Sholat Hari Ini (100% Dinamis dari charts.worship_trend hari terakhir)
  const todaySholatBreakdown = useMemo(() => {
    const trend: any[] = Array.isArray(charts?.worship_trend) ? charts.worship_trend : [];
    const latest = trend.length > 0 ? trend[trend.length - 1] : {};
    const items = [
      { name: 'Subuh', count: Number(latest?.subuh || 0), color: '#059669' },
      { name: 'Dzuhur', count: Number(latest?.dzuhur || 0) + Number(latest?.zuhur || 0), color: '#0D9488' },
      { name: 'Ashar', count: Number(latest?.ashar || 0) + Number(latest?.asar || 0), color: '#2563EB' },
      { name: 'Maghrib', count: Number(latest?.magrib || 0) + Number(latest?.maghrib || 0), color: '#D97706' },
      { name: 'Isya', count: Number(latest?.isya || 0), color: '#7C3AED' },
    ];
    const totalCount = items.reduce((acc, it) => acc + it.count, 0);
    return { items, totalCount };
  }, [charts?.worship_trend]);

  // Daftar Kartu KPI Interaktif untuk Musyrif
  const kpiItems = useMemo<MusyrifKpiItem[]>(() => [
    {
      id: 'santri_binaan',
      category: 'asrama',
      categoryLabel: 'Kamar & Binaan',
      categoryBadgeBg: '#D1FAE5',
      categoryTextColor: '#065F46',
      title: 'Santri Binaan Asrama',
      subtitle: `Santri dalam naungan kamar binaan ${unitName}`,
      value: totalSantriAsrama,
      unit: 'Santri',
      icon: 'home-account',
      iconBg: '#059669',
      iconColor: '#FFFFFF',
      gradientColors: ['#ECFDF5', '#D1FAE5'],
      borderColor: '#A7F3D0',
      valueColor: '#065F46',
      subDetail: 'Santri aktif mukim di asrama pondok',
      actionLabel: 'Lihat Daftar',
      onPressAction: () => navigation.navigate('Absensi', { tab: 'boarding' }),
    },
    {
      id: 'presensi_sholat',
      category: 'ibadah',
      categoryLabel: 'Sholat 5 Waktu',
      categoryBadgeBg: '#CCFBF1',
      categoryTextColor: '#0F766E',
      title: 'Presensi Sholat Berjamaah',
      subtitle: 'Presensi sholat 5 waktu santri hari ini',
      value: santriHadirSholat,
      unit: 'Hadir',
      icon: 'hands-pray',
      iconBg: '#0D9488',
      iconColor: '#FFFFFF',
      gradientColors: ['#F0FDFA', '#CCFBF1'],
      borderColor: '#99F6E4',
      valueColor: '#0F766E',
      subDetail: `${Math.max(0, totalSantriAsrama - santriHadirSholat)} santri belum tercatat / uzur`,
      actionLabel: 'Input Sholat',
      onPressAction: () => setShowWorshipModal(true),
    },
    {
      id: 'izin_santri',
      category: 'santri',
      categoryLabel: 'Perizinan',
      categoryBadgeBg: '#FFE4E6',
      categoryTextColor: '#BE123C',
      title: 'Perizinan Santri Aktif',
      subtitle: 'Santri izin pulang / darurat / ke klinik',
      value: santriIzinAktif,
      unit: 'Santri',
      icon: 'card-account-details-outline',
      iconBg: '#E11D48',
      iconColor: '#FFFFFF',
      gradientColors: ['#FFF1F2', '#FFE4E6'],
      borderColor: '#FECDD3',
      valueColor: '#BE123C',
      subDetail: 'Menunggu review & check-out musyrif',
      actionLabel: 'Verifikasi',
      onPressAction: () => navigation.navigate('Absensi', { tab: 'boarding' }),
    },
    {
      id: 'setoran_tahfizh',
      category: 'ibadah',
      categoryLabel: 'Tahfizh Quran',
      categoryBadgeBg: '#DBEAFE',
      categoryTextColor: '#1D4ED8',
      title: 'Setoran Hafalan Hari Ini',
      subtitle: 'Santri yang telah setoran ziyadah & mutqin',
      value: santriTahfizhSetor,
      unit: 'Santri',
      icon: 'book-open-variant',
      iconBg: '#2563EB',
      iconColor: '#FFFFFF',
      gradientColors: ['#EFF6FF', '#DBEAFE'],
      borderColor: '#93C5FD',
      valueColor: '#1D4ED8',
      subDetail: `${santriTahfizhSetor} dari ${totalSantriAsrama} santri telah setor`,
      actionLabel: 'Buka Tahfizh',
      onPressAction: () => navigation.navigate('Tahfizh'),
    },
    {
      id: 'mutabaah_asrama',
      category: 'ibadah',
      categoryLabel: 'Mutaba\'ah',
      categoryBadgeBg: '#FEF3C7',
      categoryTextColor: '#B45309',
      title: 'Mutaba\'ah Yaumiyyah',
      subtitle: 'Keterisian amalan harian & sunnah santri',
      value: mutabaahTuntas,
      unit: 'Santri',
      icon: 'clipboard-check',
      iconBg: '#D97706',
      iconColor: '#FFFFFF',
      gradientColors: ['#FFFBEB', '#FEF3C7'],
      borderColor: '#FDE68A',
      valueColor: '#B45309',
      subDetail: 'Ibadah mandiri, dzikir & kebersihan kamar',
      actionLabel: 'Pantau Amalan',
      onPressAction: () => navigation.navigate('Mutabaah'),
    },
  ], [totalSantriAsrama, santriHadirSholat, santriIzinAktif, santriTahfizhSetor, mutabaahTuntas, unitName, navigation]);

  const filteredKpiItems = useMemo(() => {
    if (activeKpiCategory === 'semua') return kpiItems;
    return kpiItems.filter((item) => item.category === activeKpiCategory);
  }, [kpiItems, activeKpiCategory]);

  const handleKpiCategoryPress = (cat: string) => {
    setActiveKpiCategory(cat);
    setActiveKpiSlide(0);
    kpiScrollRef.current?.scrollTo({ x: 0, animated: true });
  };

  const handleKpiScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const slide = Math.round(offsetX / KPI_SNAP_INTERVAL);
    if (slide !== activeKpiSlide && slide >= 0 && slide < filteredKpiItems.length) {
      setActiveKpiSlide(slide);
    }
  };

  // ── 7 Menu Utama Musyrif + 1 Menu "Semua Menu" ──
  const primaryMenuItems = useMemo(() => [
    {
      id: 'mandiri',
      label: 'Presensi\nMandiri',
      subtitle: 'Absen Tugas',
      icon: 'account-clock-outline' as const,
      color: '#10B981',
      bgPastel: '#ECFDF5',
      route: 'PresensiMandiriStaff',
    },
    {
      id: 'asrama',
      label: 'Absensi\nAsrama',
      subtitle: 'Sholat & Ibadah',
      icon: 'hands-pray' as const,
      color: '#0D9488',
      bgPastel: '#E6FFFA',
      route: '__OPEN_WORSHIP_MODAL__',
    },
    {
      id: 'izin',
      label: 'Izin\nSantri',
      subtitle: 'Keluar & Sakit',
      icon: 'card-account-details-outline' as const,
      color: '#EF4444',
      bgPastel: '#FEF2F2',
      route: 'Absensi',
      tab: 'boarding',
    },
    {
      id: 'mutabaah',
      label: 'Mutaba\'ah\nAsrama',
      subtitle: 'Ibadah Harian',
      icon: 'clipboard-check-outline' as const,
      color: '#D97706',
      bgPastel: '#FEF9EC',
      route: 'Mutabaah',
    },
    {
      id: 'tahfizh',
      label: 'Setoran\nTahfizh',
      subtitle: 'Hafalan Qur\'an',
      icon: 'book-open-variant' as const,
      color: '#2563EB',
      bgPastel: '#EFF6FF',
      route: 'Tahfizh',
    },
    {
      id: 'quran',
      label: 'Al-Qur\'an\nDigital',
      subtitle: 'Tafsir & Audio',
      icon: 'book-open-page-variant' as const,
      color: '#059669',
      bgPastel: '#F0FDF4',
      route: 'Quran',
    },
    {
      id: 'poin_disiplin',
      label: 'Poin\nDisiplin',
      subtitle: 'Tata Tertib',
      icon: 'shield-alert-outline' as const,
      color: '#EA580C',
      bgPastel: '#FFF7ED',
      route: '__OPEN_DISCIPLINE_MODAL__',
    },
    {
      id: 'doa_dzikir',
      label: 'Doa &\nDzikir',
      subtitle: 'Harian',
      icon: 'hands-pray' as const,
      color: '#F97316',
      bgPastel: '#FFF7ED',
      route: 'DoaDzikir',
    },
    {
      id: 'semua_menu',
      label: 'Semua\nMenu',
      subtitle: 'Katalog',
      icon: 'view-grid-outline' as const,
      color: '#0284C7',
      bgPastel: '#F0F9FF',
      route: '__OPEN_MODAL__',
    },
  ], []);

  // ── Semua Menu Lengkap untuk Modal Pop-up Katalog Musyrif ──
  const allCatalogMenus = useMemo(() => [
    {
      category: 'Operasional Asrama & Kesantrian',
      items: [
        { label: 'Presensi Mandiri', icon: 'account-clock-outline' as const, color: '#10B981', bg: '#ECFDF5', route: 'PresensiMandiriStaff', desc: 'Presensi jam tugas mandiri pengasuh' },
        { label: 'Shalat & Ibadah', icon: 'hands-pray' as const, color: '#0D9488', bg: '#E6FFFA', route: '__OPEN_WORSHIP_MODAL__', desc: 'Penilaian shalat 5 waktu & ibadah sunnah santri' },
        { label: 'Izin Santri', icon: 'card-account-details-outline' as const, color: '#EF4444', bg: '#FEF2F2', route: 'Absensi', tab: 'boarding', desc: 'Izin kepulangan, keluar darurat & sakit' },
        { label: 'Mutaba\'ah Asrama', icon: 'clipboard-check-outline' as const, color: '#D97706', bg: '#FEF9EC', route: 'Mutabaah', desc: 'Pemantauan ibadah & kebersihan kamar santri' },
        { label: 'Setoran Tahfizh', icon: 'book-open-variant' as const, color: '#2563EB', bg: '#EFF6FF', route: 'Tahfizh', desc: 'Pencatatan setoran hafalan & ujian tasmi\'' },
        { label: 'Target Tahfizh', icon: 'bullseye-arrow' as const, color: '#0284C7', bg: '#E0F2FE', route: '__OPEN_TAHFIZH_TARGET_MODAL__', desc: 'Standar target KPI hafalan Al-Qur\'an' },
        { label: 'Poin Kedisiplinan', icon: 'shield-alert-outline' as const, color: '#EA580C', bg: '#FFF7ED', route: '__OPEN_DISCIPLINE_MODAL__', desc: 'Pencatatan sanksi pelanggaran & prestasi santri' },
      ],
    },
    {
      category: 'Ibadah & Pembinaan Santri',
      items: [
        { label: 'Al-Qur\'an Digital', icon: 'book-open-page-variant' as const, color: '#059669', bg: '#F0FDF4', route: 'Quran', desc: '114 Surah lengkap audio & terjemahan' },
        { label: 'Doa & Dzikir', icon: 'hands-pray' as const, color: '#F97316', bg: '#FFF7ED', route: 'DoaDzikir', desc: 'Dzikir pagi petang & doa-doa harian' },
        { label: 'Chat Wali & Staf', icon: 'message-text-outline' as const, color: '#059669', bg: '#ECFDF5', route: 'Chat Guru', desc: 'Komunikasi langsung dengan wali santri & staf' },
      ],
    },
    {
      category: 'Informasi & Pengaturan',
      items: [
        { label: 'Kalender Pondok', icon: 'calendar-month' as const, color: '#0891B2', bg: '#CFFAFE', route: 'Kalender', desc: 'Agenda kegiatan & kalender kepulangan santri' },
        { label: 'Warta Pesantren', icon: 'newspaper-variant-outline' as const, color: '#E11D48', bg: '#FFF1F2', route: 'Informasi', desc: 'Berita & pengumuman internal pesantren' },
        { label: 'Profil Pengasuh', icon: 'account-circle-outline' as const, color: '#0D9488', bg: '#E6FFFA', route: 'Profil', desc: 'Data biodata diri & informasi akun' },
        { label: 'Pengaturan', icon: 'cog-outline' as const, color: '#64748B', bg: '#F1F5F9', route: 'Lainnya', desc: 'Pengaturan aplikasi & preferensi' },
      ],
    },
  ], []);

  const filteredCatalogCategories = useMemo(() => {
    if (!menuSearchQuery.trim()) return allCatalogMenus;
    const q = menuSearchQuery.toLowerCase();
    return allCatalogMenus
      .map((cat) => ({
        ...cat,
        items: cat.items.filter(
          (m) =>
            m.label.toLowerCase().includes(q) ||
            m.desc.toLowerCase().includes(q)
        ),
      }))
      .filter((cat) => cat.items.length > 0);
  }, [allCatalogMenus, menuSearchQuery]);

  const handleMenuPress = (route: string, tab?: string) => {
    if (route === '__OPEN_MODAL__') {
      setShowAllMenusModal(true);
      return;
    }
    if (route === '__OPEN_DISCIPLINE_MODAL__') {
      setShowDisciplineModal(true);
      return;
    }
    if (route === '__OPEN_WORSHIP_MODAL__') {
      setShowWorshipModal(true);
      return;
    }
    if (route === '__OPEN_TAHFIZH_TARGET_MODAL__') {
      setShowTahfizhTargetModal(true);
      return;
    }
    if (tab) {
      navigation.navigate(route, { tab });
    } else {
      navigation.navigate(route);
    }
  };

  return (
    <View style={styles.container}>
      {/* ── Background Image & Gradient Splash Screen 2 (Layer Belakang Selaras Guru & TU) ── */}
      <View style={styles.bgBackdrop} pointerEvents="none">
        <Image
          source={PARENT_HOME_BG}
          style={styles.bgImage}
          resizeMode="cover"
        />
        {/* Overlay gradien transparan berbasis warna #18A165 identik dengan Guru & TU */}
        <LinearGradient
          colors={[
            'rgba(24, 161, 101, 0.18)',
            'rgba(24, 161, 101, 0.40)',
            'rgba(240, 253, 244, 0.95)',
            '#F0FDF4',
          ]}
          locations={[0, 0.28, 0.65, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* ── Top Header Bar (Selaras Guru & Tata Usaha) ── */}
      <View style={[styles.topBar, { paddingTop: topInset + 6 }]}>
        {/* Sisi Kiri: Logo DARELIMANEDU + "Musyrif & Asrama" + Subtitle Unit */}
        <View style={styles.topBarLeft}>
          <View style={styles.logoBadgeOuter}>
            <Image
              source={SPLASH_LOGO}
              style={styles.logoBadgeImg}
              resizeMode="contain"
            />
          </View>
          <View style={styles.titleCol}>
            <Text style={styles.roleTitleText}>Musyrif & Asrama</Text>
            <Text style={styles.unitSubtitleText} numberOfLines={1}>
              {unitName}
            </Text>
          </View>
        </View>

        {/* Sisi Kanan: Lonceng Notifikasi ber-Badge + Avatar Pengguna */}
        <View style={styles.topBarRight}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation?.navigate('Notifikasi')}
            style={styles.notificationBtn}
            accessibilityLabel="Notifikasi"
          >
            <MaterialCommunityIcons name="bell" size={24} color="#064E3B" />
            {unreadNotificationCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>
                  {unreadNotificationCount > 9 ? '9+' : unreadNotificationCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => navigation?.navigate('Profil')}
            style={styles.avatarBtn}
            accessibilityLabel="Profil Pengguna"
          >
            {resolvedProfileImg ? (
              <Image
                source={{ uri: String(resolvedProfileImg) }}
                style={styles.avatarImg}
                resizeMode="cover"
                onError={() => setAvatarError(true)}
              />
            ) : (
              <Image
                source={DEFAULT_PARENT_AVATAR}
                style={styles.avatarImg}
                resizeMode="cover"
              />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Segmented Role Switcher 1-Tap (Khusus Akun Rangkap Guru + Musyrif) ── */}
      {isDualRole && onSwitchDualRole && (
        <View style={styles.dualRoleSwitchContainer}>
          <View
            style={{
              flexDirection: 'row',
              backgroundColor: 'rgba(255,255,255,0.92)',
              borderRadius: 14,
              padding: 4,
              borderWidth: 1,
              borderColor: '#A7F3D0',
              gap: 4,
            }}
          >
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onSwitchDualRole}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: 'transparent',
                paddingVertical: 8,
                borderRadius: 10,
              }}
            >
              <MaterialCommunityIcons name="school-outline" size={15} color="#065F46" />
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#065F46' }}>Guru & Akademik</Text>
            </TouchableOpacity>
            <View
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: '#059669',
                paddingVertical: 8,
                borderRadius: 10,
              }}
            >
              <MaterialCommunityIcons name="home-account" size={15} color="#FFFFFF" />
              <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>Musyrif Asrama</Text>
            </View>
          </View>
        </View>
      )}

      {/* ── Greeting Banner (Selaras Guru & Tata Usaha) ── */}
      <View style={styles.greetingSection}>
        <Text style={styles.greetingLabel}>Ahlan wa Sahlan,</Text>
        <Text style={styles.greetingUserName} numberOfLines={1}>
          {userName}
        </Text>
        <Text style={styles.greetingUserRole} numberOfLines={1}>
          {userPosition} • {unitName}
        </Text>

        {/* Pill Tanggal Format Bahasa Indonesia Dinamis */}
        <View style={styles.datePill}>
          <MaterialCommunityIcons
            name="calendar-month-outline"
            size={16}
            color="#064E3B"
            style={{ marginRight: 6 }}
          />
          <Text style={styles.datePillText}>{getIndonesianCurrentDate()}</Text>
        </View>
      </View>

      {/* ── BODY SHEET PUTIH / SLATE ── */}
      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {/* CARD PUSAT ASRAMA & KEPULANGAN CEPAT */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => navigation.navigate('Absensi', { tab: 'boarding' })}
          style={styles.heroBoardingCard}
        >
          <LinearGradient
            colors={['#ECFDF5', '#F0FDF4']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.heroBoardingGradient}
          >
            <LinearGradient
              colors={['#059669', '#0D9488']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroIconBadge}
            >
              <MaterialCommunityIcons name="home-account" size={26} color="#FFFFFF" />
            </LinearGradient>

            <View style={{ flex: 1 }}>
              <View style={styles.heroCardHeaderRow}>
                <Text style={styles.heroCardTitle}>Pusat Asrama & Kepulangan</Text>
                <View style={styles.heroPondokBadge}>
                  <Text style={styles.heroPondokBadgeText}>PESANTREN</Text>
                </View>
              </View>
              <Text style={styles.heroCardSubtitle}>
                Presensi sholat 5 waktu, izin kepulangan santri & check-in
              </Text>
              <View style={styles.heroActionTagRow}>
                <View style={[styles.heroActionTag, { backgroundColor: '#D1FAE5' }]}>
                  <Text style={[styles.heroActionTagText, { color: '#065F46' }]}>Absensi Sholat</Text>
                </View>
                <View style={[styles.heroActionTag, { backgroundColor: '#E0F2FE' }]}>
                  <Text style={[styles.heroActionTagText, { color: '#0369A1' }]}>Izin Santri</Text>
                </View>
                <View style={[styles.heroActionTag, { backgroundColor: '#FEF3C7' }]}>
                  <Text style={[styles.heroActionTagText, { color: '#92400E' }]}>Kamar Binaan</Text>
                </View>
              </View>
            </View>

            <View style={styles.heroChevronBtn}>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#059669" />
            </View>
          </LinearGradient>
        </TouchableOpacity>

        {/* ── SECTION: CAROUSEL KPI METRIK KESANTRIAN ── */}
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleCol}>
            <Text style={styles.sectionTitle}>Indikator Kunci Kesantrian</Text>
            <Text style={styles.sectionSubtitle}>{tahunAjaran}</Text>
          </View>

          {/* Filter Kategori KPI */}
          <View style={styles.kpiCategoryFilterRow}>
            {['semua', 'asrama', 'ibadah', 'santri'].map((cat) => {
              const isActive = activeKpiCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  activeOpacity={0.8}
                  onPress={() => handleKpiCategoryPress(cat)}
                  style={[
                    styles.kpiCategoryPill,
                    isActive && styles.kpiCategoryPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.kpiCategoryText,
                      isActive && styles.kpiCategoryTextActive,
                    ]}
                  >
                    {cat.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Carousel Container */}
        <ScrollView
          ref={kpiScrollRef}
          horizontal
          pagingEnabled
          snapToInterval={KPI_SNAP_INTERVAL}
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          onScroll={handleKpiScroll}
          scrollEventThrottle={16}
          contentContainerStyle={styles.kpiCarouselContent}
        >
          {filteredKpiItems.map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={item.onPressAction}
              style={[
                styles.kpiCardItem,
                { borderColor: item.borderColor, width: KPI_CARD_WIDTH },
              ]}
            >
              <LinearGradient
                colors={item.gradientColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.kpiCardGradient}
              >
                <View style={styles.kpiCardTopRow}>
                  <View
                    style={[
                      styles.kpiCategoryBadge,
                      { backgroundColor: item.categoryBadgeBg },
                    ]}
                  >
                    <Text
                      style={[
                        styles.kpiCategoryBadgeText,
                        { color: item.categoryTextColor },
                      ]}
                    >
                      {item.categoryLabel}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.kpiIconCircle,
                      { backgroundColor: item.iconBg },
                    ]}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={20}
                      color={item.iconColor}
                    />
                  </View>
                </View>

                <Text style={styles.kpiCardTitle}>{item.title}</Text>
                <Text style={styles.kpiCardSubtitle} numberOfLines={1}>
                  {item.subtitle}
                </Text>

                <View style={styles.kpiValueRow}>
                  <Text style={[styles.kpiValueText, { color: item.valueColor }]}>
                    {item.value}
                  </Text>
                  <Text style={styles.kpiUnitText}>{item.unit}</Text>
                </View>

                <View style={styles.kpiDivider} />

                <View style={styles.kpiCardBottomRow}>
                  <Text style={styles.kpiSubDetailText} numberOfLines={1}>
                    {item.subDetail}
                  </Text>
                  <View style={styles.kpiActionBtn}>
                    <Text style={styles.kpiActionBtnText}>{item.actionLabel}</Text>
                    <MaterialCommunityIcons name="arrow-right" size={13} color="#059669" />
                  </View>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Carousel Pagination Dots */}
        {filteredKpiItems.length > 1 && (
          <View style={styles.carouselDotsRow}>
            {filteredKpiItems.map((_, dotIdx) => (
              <View
                key={`dot-${dotIdx}`}
                style={[
                  styles.carouselDot,
                  dotIdx === activeKpiSlide && styles.carouselDotActive,
                ]}
              />
            ))}
          </View>
        )}

        {/* ── SECTION: MENU UTAMA MUSYRIF (Identik dengan Kartu Putih & Grid 3 Kolom Guru) ── */}
        <View style={styles.menuWhiteCard}>
          <View style={styles.menuCardHeaderRow}>
            <View style={styles.menuCardTitleLeft}>
              <View style={styles.menuGridIconSquircle}>
                <MaterialCommunityIcons name="view-grid" size={18} color="#059669" />
              </View>
              <Text style={styles.menuCardTitleText}>Menu Utama</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setShowAllMenusModal(true)}
              style={styles.seeAllMenuHeaderBtn}
            >
              <Text style={styles.seeAllMenuHeaderText}>Lihat Semua</Text>
              <MaterialCommunityIcons name="chevron-right" size={15} color="#0284C7" />
            </TouchableOpacity>
          </View>

          <View style={styles.menuGridContainer}>
            {primaryMenuItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.78}
                onPress={() => handleMenuPress(item.route, (item as any).tab)}
                style={[
                  styles.menuGridTile,
                  {
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                  },
                ]}
              >
                <View style={[styles.sheetIconSquircle, { backgroundColor: item.color, marginBottom: 8 }]}>
                  <MaterialCommunityIcons
                    name={item.icon}
                    size={24}
                    color="#FFFFFF"
                  />
                </View>
                <Text numberOfLines={2} style={styles.menuTileLabel}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── SECTION: CARD ANALITIK SHOLAT & KEPULANGAN HARI INI ── */}
        <View style={styles.analyticsCardContainer}>
          <View style={styles.analyticsHeaderRow}>
            <View style={styles.analyticsIconBadge}>
              <MaterialCommunityIcons name="chart-bell-curve-cumulative" size={18} color="#0D9488" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.analyticsTitle}>Rekapitulasi Sholat Hari Ini</Text>
              <Text style={styles.analyticsSubtitle}>Kehadiran sholat 5 waktu santri asrama</Text>
            </View>
            <View style={styles.analyticsPill}>
              <Text style={styles.analyticsPillText}>Realtime</Text>
            </View>
          </View>

          {/* Sholat Breakdown Multi-segment (100% Dinamis dari Database) */}
          <View style={styles.sholatBarContainer}>
            {todaySholatBreakdown.totalCount > 0 ? (
              todaySholatBreakdown.items
                .filter((s) => s.count > 0)
                .map((s) => (
                  <View
                    key={s.name}
                    style={[styles.sholatSegment, { flex: s.count, backgroundColor: s.color }]}
                  />
                ))
            ) : (
              <View style={[styles.sholatSegment, { flex: 1, backgroundColor: '#E2E8F0' }]} />
            )}
          </View>

          <View style={styles.sholatLegendGrid}>
            {todaySholatBreakdown.items.map((s, idx) => (
              <View key={idx} style={styles.sholatLegendItem}>
                <View style={[styles.sholatDot, { backgroundColor: s.color }]} />
                <Text style={styles.sholatLegendText}>
                  {s.name} ({s.count})
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── SECTION: PENGUMUMAN & INFORMASI PESANTREN ── */}
        {announcements.length > 0 && (
          <View style={styles.announcementSection}>
            <View style={styles.announcementHeader}>
              <Text style={styles.sectionTitle}>Pengumuman & Informasi Pesantren</Text>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => navigation.navigate('Informasi')}
              >
                <Text style={styles.seeAllMenuHeaderText}>Semua</Text>
              </TouchableOpacity>
            </View>

            {announcements.slice(0, 3).map((item, idx) => {
              const title =
                item?.judul_pengumuman ||
                item?.judul ||
                item?.title ||
                'Pengumuman Asrama';
              const body =
                item?.data_tambahan?.ringkasan ||
                item?.isi_pengumuman ||
                item?.isi ||
                '';
              return (
                <TouchableOpacity
                  key={`ann-${idx}`}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('Informasi', { item })}
                  style={styles.announcementCard}
                >
                  <View style={styles.announcementIconBox}>
                    <MaterialCommunityIcons name="bullhorn-outline" size={20} color="#059669" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.announcementTitle}>
                      {title}
                    </Text>
                    {body ? (
                      <Text numberOfLines={2} style={styles.announcementBody}>
                        {body}
                      </Text>
                    ) : null}
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={18} color="#94A3B8" />
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Bottom Spacer agar tidak tertutup bottom tab bar */}
        <View style={{ height: 120 }} />
      </ScrollView>

      {/* ── BOTTOM SHEET SEMUA MENU MUSYRIF (Identik dengan Bottom Sheet 4 Kolom Solid Guru) ── */}
      <Modal
        visible={showAllMenusModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAllMenusModal(false)}
      >
        <View style={styles.sheetBackdrop}>
          <TouchableOpacity
            style={{ flex: 1 }}
            activeOpacity={1}
            onPress={() => setShowAllMenusModal(false)}
          />
          <View style={[styles.sheetCard, { paddingHorizontal: 0, paddingTop: 0, overflow: 'hidden' }]}>
            <LinearGradient
              colors={['#047857', '#059669', '#10B981']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, marginBottom: 14 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.sheetTitle, { color: '#FFFFFF' }]}>Semua Menu</Text>
                <Text style={[styles.sheetSubtitle, { color: '#D1FAE5' }]}>Pilih layanan & modul asrama terpadu</Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowAllMenusModal(false)}
                style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' }}
              >
                <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </LinearGradient>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.sheetGrid4Col, { paddingHorizontal: 16 }]}
            >
              {allCatalogMenus.flatMap((cat) => cat.items as any[]).map((m: any, mIdx: number) => (
                <TouchableOpacity
                  key={`${m.label}-${mIdx}`}
                  activeOpacity={0.8}
                  onPress={() => {
                    setShowAllMenusModal(false);
                    handleMenuPress(m.route, (m as any).tab);
                  }}
                  style={styles.sheetItem4Col}
                >
                  <View style={[styles.sheetIconSquircle, { backgroundColor: m.color }]}>
                    <MaterialCommunityIcons name={m.icon} size={24} color="#FFFFFF" />
                  </View>
                  <Text numberOfLines={2} style={styles.sheetItemLabel}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Modal Transaksi Poin Kedisiplinan Santri (Sanksi & Prestasi Tata Tertib TU) ── */}
      <MusyrifDisciplineModal
        visible={showDisciplineModal}
        onClose={() => setShowDisciplineModal(false)}
      />

      {/* ── Modal Penilaian Shalat & Ibadah 5 Waktu Santri (Selaras Web /dashboard/absensi-ibadah-siswa) ── */}
      <MusyrifWorshipModal
        visible={showWorshipModal}
        onClose={() => setShowWorshipModal(false)}
        onSaved={() => void fetchLiveMusyrifDashboard(true)}
      />

      {/* ── Modal Target KPI Tahfizh (Selaras Web /dashboard/tahfizh/pengaturan-target) ── */}
      <MusyrifTahfizhTargetModal
        visible={showTahfizhTargetModal}
        onClose={() => setShowTahfizhTargetModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0FDF4',
  },

  /* Background Layer (Selaras Guru & Tata Usaha) */
  bgBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 440,
    width: '100%',
  },
  bgImage: {
    width: '100%',
    height: '100%',
  },

  /* Top Bar */
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  logoBadgeOuter: {
    width: 44,
    height: 44,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  logoBadgeImg: {
    width: 44,
    height: 44,
  },
  titleCol: {
    flex: 1,
  },
  roleTitleText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#064E3B',
    letterSpacing: -0.2,
  },
  unitSubtitleText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0D9488',
    marginTop: 1,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  notificationBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(6, 78, 59, 0.12)',
  },
  notifBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#E11D48',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },

  /* Dual Role Switch */
  dualRoleSwitchContainer: {
    paddingHorizontal: 16,
    marginTop: 6,
  },
  dualRoleSwitchBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 8,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  dualRoleSwitchText: {
    fontSize: 12,
    color: '#065F46',
    flex: 1,
  },
  dualRoleSwitchBadge: {
    backgroundColor: '#059669',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  dualRoleSwitchBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },

  /* Greeting Section */
  greetingSection: {
    paddingHorizontal: 16,
    marginTop: 12,
    marginBottom: 14,
  },
  greetingLabel: {
    fontSize: 15.5,
    fontWeight: '600',
    color: '#065F46',
  },
  greetingUserName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#064E3B',
    marginTop: 2,
    letterSpacing: -0.3,
  },
  greetingUserRole: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0D9488',
    marginTop: 2,
  },
  datePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderColor: 'rgba(6, 78, 59, 0.15)',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5.5,
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  datePillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#065F46',
  },

  scrollBody: {
    paddingTop: 4,
  },
  heroBoardingCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  heroBoardingGradient: {
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroIconBadge: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  heroCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  heroCardTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#064E3B',
    letterSpacing: -0.2,
  },
  heroPondokBadge: {
    backgroundColor: '#059669',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 7,
  },
  heroPondokBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroCardSubtitle: {
    fontSize: 11.5,
    color: '#047857',
    fontWeight: '500',
    lineHeight: 15,
  },
  heroActionTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  heroActionTag: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  heroActionTagText: {
    fontSize: 9.5,
    fontWeight: '700',
  },
  heroChevronBtn: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(5, 150, 105, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  sectionTitleCol: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  sectionSubtitle: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  kpiCategoryFilterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  kpiCategoryPill: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 7,
    backgroundColor: '#F1F5F9',
  },
  kpiCategoryPillActive: {
    backgroundColor: '#059669',
  },
  kpiCategoryText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  kpiCategoryTextActive: {
    color: '#FFFFFF',
  },
  kpiCarouselContent: {
    paddingHorizontal: 16,
    gap: KPI_CARD_GAP,
  },
  kpiCardItem: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  kpiCardGradient: {
    padding: 15,
  },
  kpiCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiCategoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 8,
  },
  kpiCategoryBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  kpiIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiCardSubtitle: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
  },
  kpiValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginVertical: 8,
  },
  kpiValueText: {
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  kpiUnitText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  kpiDivider: {
    height: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.06)',
    marginVertical: 8,
  },
  kpiCardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kpiSubDetailText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#475569',
    flex: 1,
    marginRight: 8,
  },
  kpiActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiActionBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#059669',
  },
  carouselDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
    marginBottom: 16,
  },
  carouselDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  carouselDotActive: {
    width: 18,
    backgroundColor: '#059669',
  },
  menuSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  seeAllMenuHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllMenuHeaderText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0284C7',
  },
  menuWhiteCard: {
    marginHorizontal: 14,
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  menuCardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  menuCardTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  menuGridIconSquircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuCardTitleText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  menuGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  menuGridTile: {
    width: '31%',
    flexGrow: 1,
    maxWidth: '32%',
    minHeight: 102,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  catalogCategoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  catalogCategoryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  catalogGrid3Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  catalogTile3Col: {
    width: '30.5%',
    minHeight: 96,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  catalogTileLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 15,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 22,
    paddingHorizontal: 18,
    paddingBottom: 28,
    maxHeight: '78%',
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  sheetSubtitle: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  sheetCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGrid4Col: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingBottom: 10,
  },
  sheetItem4Col: {
    width: '25%',
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  sheetIconSquircle: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  sheetItemLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 15,
  },
  menuIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  menuTileLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  menuTileSub: {
    fontSize: 9,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 1,
  },
  analyticsCardContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: HERO_COLORS.cardBg,
    borderRadius: HERO_RADII.card,
    padding: 14,
    borderWidth: 2,
    borderColor: HERO_COLORS.mintBorder,
    ...HERO_CARD_SHADOW,
  },
  analyticsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  analyticsIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  analyticsTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  analyticsSubtitle: {
    fontSize: 10,
    color: '#64748B',
  },
  analyticsPill: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  analyticsPillText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#065F46',
  },
  sholatBarContainer: {
    flexDirection: 'row',
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    gap: 2,
    marginBottom: 8,
  },
  sholatSegment: {
    borderRadius: 4,
  },
  sholatLegendGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sholatLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sholatDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  sholatLegendText: {
    fontSize: 9.5,
    fontWeight: '600',
    color: '#475569',
  },
  announcementSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  announcementHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  announcementCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 8,
    gap: 10,
  },
  announcementIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  announcementTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  announcementBody: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  modalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
    padding: 0,
  },
  catalogCategoryBlock: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  catalogCategoryTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 8,
  },
  catalogGrid: {
    gap: 8,
  },
  catalogItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  catalogIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catalogItemTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  catalogItemDesc: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
  },
});

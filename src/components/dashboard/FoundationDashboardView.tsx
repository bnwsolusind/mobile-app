import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import DivisiDisciplineModal from './DivisiDisciplineModal';
import { isSuperAdminRole } from '../../utils/roles';
import { DEFAULT_PARENT_AVATAR, getProfileImageUrl } from '../../utils/profile';

const PARENT_HOME_BG = require('../../../assets/parent_home_bg.jpg');
const SPLASH_LOGO = require('../../../assets/launcher_source.png');

function getIndonesianCurrentDate(): string {
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  const d = new Date();
  return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

interface FoundationDashboardViewProps {
  user?: any;
  dashboard: Record<string, any>;
  roles?: string[];
  navigation: any;
  announcements?: any[];
  topInset?: number;
  unreadNotificationCount?: number;
  onOpenAllMenus?: () => void;
}

export default function FoundationDashboardView({
  user,
  dashboard,
  roles = [],
  navigation,
  announcements = [],
  topInset = 12,
  unreadNotificationCount = 0,
  onOpenAllMenus,
}: FoundationDashboardViewProps) {
  const [isDisciplineModalOpen, setIsDisciplineModalOpen] = useState(false);
  const [avatarError, setAvatarError] = useState(false);

  const superAdmin = isSuperAdminRole(roles);
  const roleTitle = superAdmin ? 'Super Admin' : 'Pengurus Yayasan';
  const userName =
    user?.name ||
    user?.nama_lengkap ||
    (superAdmin ? 'Super Admin' : 'Pengurus Yayasan');
  const unitName =
    user?.unit_pendidikan?.name ||
    user?.unit_pendidikan?.nama ||
    user?.education_unit?.name ||
    'Yayasan Dar El-Iman';

  const resolvedProfileImg = useMemo(() => {
    if (avatarError) return null;
    return getProfileImageUrl(user);
  }, [user, avatarError]);

  const data = dashboard?.overview || dashboard?.data || dashboard || {};
  const totalStudents = data?.total_students ?? dashboard?.total_students ?? data?.totalStudents ?? '-';
  const totalEmployees = data?.total_employees ?? dashboard?.total_employees ?? data?.totalEmployees ?? '-';
  const totalUnits = data?.total_units ?? dashboard?.total_units ?? data?.totalUnits ?? '-';
  const totalClasses = data?.total_classes ?? dashboard?.total_classes ?? data?.totalClasses ?? data?.total_rombel ?? '-';

  const formatMetric = (val: any) => {
    if (val === null || val === undefined || val === '' || val === '-') return '-';
    const n = Number(val);
    return Number.isFinite(n) ? n.toLocaleString('id-ID') : String(val);
  };

  const quickServices = [
    {
      id: 'data',
      label: 'Pusat Data',
      icon: 'monitor-dashboard',
      bg: '#059669',
      onPress: () => navigation?.navigate('Data'),
    },
    {
      id: 'absensi',
      label: 'Absensi Gerbang',
      icon: 'gate',
      bg: '#0D9488',
      onPress: () => navigation?.navigate('Absensi'),
    },
    {
      id: 'tahfizh',
      label: 'Tahfizh Al-Qur\'an',
      icon: 'book-open-page-variant',
      bg: '#10B981',
      onPress: () => navigation?.navigate('Tahfizh'),
    },
    {
      id: 'mutabaah',
      label: 'Mutaba\'ah',
      icon: 'clipboard-check-outline',
      bg: '#D97706',
      onPress: () => navigation?.navigate('Mutabaah'),
    },
    {
      id: 'tatib',
      label: 'Tata Tertib',
      icon: 'shield-alert-outline',
      bg: '#DC2626',
      onPress: () => setIsDisciplineModalOpen(true),
    },
    {
      id: 'kalender',
      label: 'Kalender',
      icon: 'calendar-month-outline',
      bg: '#2563EB',
      onPress: () => navigation?.navigate('Kalender'),
    },
    {
      id: 'informasi',
      label: 'Informasi',
      icon: 'bullhorn-outline',
      bg: '#7C3AED',
      onPress: () => navigation?.navigate('Informasi'),
    },
    {
      id: 'lainnya',
      label: 'Semua Menu',
      icon: 'view-grid-plus-outline',
      bg: '#047857',
      onPress: () => {
        if (typeof onOpenAllMenus === 'function') {
          onOpenAllMenus();
        } else {
          navigation?.navigate('Lainnya');
        }
      },
    },
  ];

  const recentNews = Array.isArray(announcements) ? announcements.slice(0, 3) : [];

  return (
    <View style={styles.container}>
      {/* ── Background Image & Gradient Full-Bleed Cerah (Selaras Divisi, Kepsek, TU, Guru & Musyrif) ── */}
      <View style={styles.bgBackdrop} pointerEvents="none">
        <Image
          source={PARENT_HOME_BG}
          style={styles.bgImage}
          resizeMode="cover"
        />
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

      {/* ── Top Header Bar ── */}
      <View style={[styles.topBar, { paddingTop: topInset + 6 }]}>
        <View style={styles.topBarLeft}>
          <View style={styles.logoBadgeOuter}>
            <Image
              source={SPLASH_LOGO}
              style={styles.logoBadgeImg}
              resizeMode="contain"
            />
          </View>
          <View style={styles.titleCol}>
            <Text style={styles.roleTitleText} numberOfLines={1}>
              {roleTitle}
            </Text>
            <Text style={styles.unitSubtitleText} numberOfLines={1}>
              {unitName}
            </Text>
          </View>
        </View>

        <View style={styles.topBarRight}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation?.navigate('Notifikasi')}
            style={styles.notifBtn}
            accessibilityLabel="Notifikasi"
          >
            <MaterialCommunityIcons name="bell" size={20} color="#064E3B" />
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

      {/* ── Greeting Banner & Date Pill ── */}
      <View style={styles.greetingSection}>
        <Text style={styles.greetingLabel}>Selamat datang,</Text>
        <Text style={styles.greetingUserName} numberOfLines={1}>
          {userName}
        </Text>
        <Text style={styles.greetingUserRole} numberOfLines={1}>
          {roleTitle} • {unitName}
        </Text>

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

      {/* ── Konten Scroll Utama ── */}
      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. Kartu Konsolidasi Yayasan Terpadu (Putih Solid + Top Accent Bar) */}
        <View style={styles.sectionCard}>
          <LinearGradient
            colors={['#059669', '#10B981', '#34D399']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.cardTopAccentBar}
          />
          <View style={styles.sectionCardInner}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithIcon}>
                <View style={styles.sectionIconBadgeRound}>
                  <MaterialCommunityIcons name="domain" size={17} color="#059669" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.sectionTitleBold}>
                    Konsolidasi Yayasan Terpadu
                  </Text>
                  <Text numberOfLines={1} style={styles.sectionSubtitleText}>
                    Monitoring lintas unit & tata kelola pendidikan
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => navigation?.navigate('Data')}
                style={styles.headerLinkBtn}
              >
                <Text style={styles.headerLinkText}>Pusat Data</Text>
                <MaterialCommunityIcons name="chevron-right" size={13} color="#059669" />
              </TouchableOpacity>
            </View>

            {/* 2x2 Grid KPI Bersih */}
            <View style={styles.kpiGrid}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation?.navigate('Data')}
                style={styles.kpiCard}
              >
                <View style={styles.kpiTopRow}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: '#059669' }]}>
                    <MaterialCommunityIcons name="account-group" size={15} color="#FFFFFF" />
                  </View>
                  <View style={styles.kpiPillTag}>
                    <Text style={styles.kpiPillTagText}>Siswa</Text>
                  </View>
                </View>
                <Text style={[styles.kpiCount, { color: '#047857' }]}>
                  {formatMetric(totalStudents)}
                </Text>
                <Text numberOfLines={1} style={styles.kpiLabel}>Total Peserta Didik</Text>
                <Text numberOfLines={1} style={styles.kpiSub}>Semua unit terpadu</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation?.navigate('Data')}
                style={styles.kpiCard}
              >
                <View style={styles.kpiTopRow}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: '#0284C7' }]}>
                    <MaterialCommunityIcons name="briefcase-account" size={15} color="#FFFFFF" />
                  </View>
                  <View style={styles.kpiPillTag}>
                    <Text style={styles.kpiPillTagText}>SDM</Text>
                  </View>
                </View>
                <Text style={[styles.kpiCount, { color: '#0369A1' }]}>
                  {formatMetric(totalEmployees)}
                </Text>
                <Text numberOfLines={1} style={styles.kpiLabel}>SDM & Pendidik</Text>
                <Text numberOfLines={1} style={styles.kpiSub}>Guru dan tenaga TU</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation?.navigate('Data')}
                style={styles.kpiCard}
              >
                <View style={styles.kpiTopRow}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: '#D97706' }]}>
                    <MaterialCommunityIcons name="domain" size={15} color="#FFFFFF" />
                  </View>
                  <View style={styles.kpiPillTag}>
                    <Text style={styles.kpiPillTagText}>Unit</Text>
                  </View>
                </View>
                <Text style={[styles.kpiCount, { color: '#B45309' }]}>
                  {formatMetric(totalUnits)}
                </Text>
                <Text numberOfLines={1} style={styles.kpiLabel}>Unit Pendidikan</Text>
                <Text numberOfLines={1} style={styles.kpiSub}>TK, SD, SMP, SMA, Ponpes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => navigation?.navigate('Data')}
                style={styles.kpiCard}
              >
                <View style={styles.kpiTopRow}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: '#7C3AED' }]}>
                    <MaterialCommunityIcons name="door-open" size={15} color="#FFFFFF" />
                  </View>
                  <View style={styles.kpiPillTag}>
                    <Text style={styles.kpiPillTagText}>Rombel</Text>
                  </View>
                </View>
                <Text style={[styles.kpiCount, { color: '#6D28D9' }]}>
                  {formatMetric(totalClasses)}
                </Text>
                <Text numberOfLines={1} style={styles.kpiLabel}>Rombel & Asrama</Text>
                <Text numberOfLines={1} style={styles.kpiSub}>Kapasitas terkelola</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* 2. Layanan & Operasional (Grid 4x2 Ikon Solid Cerah — Selaras Kepsek/Divisi/Guru) */}
        <View style={styles.sectionCard}>
          <LinearGradient
            colors={['#059669', '#10B981', '#34D399']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.cardTopAccentBar}
          />
          <View style={styles.sectionCardInner}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithIcon}>
                <View style={styles.sectionIconBadgeRound}>
                  <MaterialCommunityIcons name="view-grid-outline" size={17} color="#059669" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.sectionTitleBold}>
                    Layanan & Operasional
                  </Text>
                  <Text numberOfLines={1} style={styles.sectionSubtitleText}>
                    Akses cepat monitoring, absensi, data & informasi
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => {
                  if (typeof onOpenAllMenus === 'function') {
                    onOpenAllMenus();
                  } else {
                    navigation?.navigate('Lainnya');
                  }
                }}
                style={styles.headerLinkBtn}
              >
                <Text style={styles.headerLinkText}>Semua</Text>
                <MaterialCommunityIcons name="chevron-right" size={13} color="#059669" />
              </TouchableOpacity>
            </View>

            <View style={styles.menuGrid}>
              {quickServices.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  activeOpacity={0.82}
                  onPress={item.onPress}
                  style={styles.menuTile}
                >
                  <View style={[styles.menuIconSquare, { backgroundColor: item.bg }]}>
                    <MaterialCommunityIcons name={item.icon as any} size={22} color="#FFFFFF" />
                  </View>
                  <Text numberOfLines={2} style={styles.menuTileLabel}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        {/* 3. Supervisi Disiplin & SP Yayasan */}
        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => setIsDisciplineModalOpen(true)}
          style={styles.disciplineCard}
        >
          <View style={styles.disciplineLeft}>
            <View style={styles.disciplineIconWrap}>
              <MaterialCommunityIcons name="shield-alert-outline" size={22} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.disciplineTitleRow}>
                <Text numberOfLines={1} style={styles.disciplineTitle}>
                  Supervisi Disiplin & SP
                </Text>
                <View style={styles.disciplineUnitBadge}>
                  <Text style={styles.disciplineUnitBadgeText}>
                    {totalUnits && totalUnits !== '-' ? `${totalUnits} UNIT` : 'SEMUA UNIT'}
                  </Text>
                </View>
              </View>
              <Text numberOfLines={2} style={styles.disciplineSub}>
                Pemantauan surat peringatan, catatan pelanggaran & pembinaan adab
              </Text>
            </View>
          </View>
          <View style={styles.disciplineCtaBtn}>
            <Text style={styles.disciplineCtaText}>Audit</Text>
            <MaterialCommunityIcons name="chevron-right" size={14} color="#FFFFFF" />
          </View>
        </TouchableOpacity>

        {/* 4. Berita & Informasi Terbaru */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionCardInner}>
            <View style={styles.sectionHeaderRow}>
              <View style={styles.sectionTitleWithIcon}>
                <View style={styles.sectionIconBadgeRound}>
                  <MaterialCommunityIcons name="newspaper-variant-outline" size={17} color="#059669" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.sectionTitleBold}>
                    Berita & Informasi
                  </Text>
                  <Text numberOfLines={1} style={styles.sectionSubtitleText}>
                    Kabar terkini & pengumuman resmi yayasan
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => navigation?.navigate('Informasi')}
                style={styles.headerLinkBtn}
              >
                <Text style={styles.headerLinkText}>Semua</Text>
                <MaterialCommunityIcons name="chevron-right" size={13} color="#059669" />
              </TouchableOpacity>
            </View>

            {recentNews.length === 0 ? (
              <View style={styles.emptyNewsBox}>
                <MaterialCommunityIcons name="newspaper-variant-outline" size={20} color="#059669" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.emptyNewsTitle}>Belum Ada Berita Terbaru</Text>
                  <Text style={styles.emptyNewsSub}>
                    Pengumuman dan agenda resmi yayasan akan tampil di sini.
                  </Text>
                </View>
              </View>
            ) : (
              recentNews.map((item: any, idx: number) => (
                <TouchableOpacity
                  key={String(item?.id ?? idx)}
                  activeOpacity={0.8}
                  onPress={() => navigation?.navigate('Informasi')}
                  style={styles.newsItemRow}
                >
                  <View style={styles.newsBulletIcon}>
                    <MaterialCommunityIcons name="bullhorn-outline" size={16} color="#059669" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={styles.newsItemTitle}>
                      {item?.title || item?.judul || 'Pengumuman Yayasan'}
                    </Text>
                    <Text numberOfLines={1} style={styles.newsItemSub}>
                      {item?.excerpt || item?.content || item?.isi || 'Ketuk untuk membaca selengkapnya'}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={16} color="#64748B" />
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modal Supervisi Disiplin & SP Yayasan */}
      <DivisiDisciplineModal
        visible={isDisciplineModalOpen}
        onClose={() => setIsDisciplineModalOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F0FDF4',
    position: 'relative',
  },
  bgBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
    zIndex: 0,
  },
  bgImage: {
    width: '100%',
    height: '100%',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    zIndex: 2,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  logoBadgeOuter: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  logoBadgeImg: {
    width: 30,
    height: 30,
  },
  titleCol: {
    flex: 1,
  },
  roleTitleText: {
    fontSize: 17,
    fontWeight: '900',
    color: '#064E3B',
    letterSpacing: -0.2,
  },
  unitSubtitleText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#047857',
    marginTop: 1,
  },
  topBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  notifBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  notifBadgeText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  avatarBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    backgroundColor: '#E2E8F0',
  },
  avatarImg: {
    width: '100%',
    height: '100%',
  },
  greetingSection: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 14,
    zIndex: 2,
  },
  greetingLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#065F46',
  },
  greetingUserName: {
    fontSize: 22,
    fontWeight: '900',
    color: '#064E3B',
    letterSpacing: -0.4,
    marginTop: 1,
  },
  greetingUserRole: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#047857',
    marginTop: 2,
  },
  datePill: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.8)',
  },
  datePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#064E3B',
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingBottom: 110,
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  cardTopAccentBar: {
    height: 4,
    width: '100%',
  },
  sectionCardInner: {
    padding: 15,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 9,
  },
  sectionIconBadgeRound: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#DEF7EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitleBold: {
    fontSize: 14.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  sectionSubtitleText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  headerLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  headerLinkText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  kpiCard: {
    width: '48.2%',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  kpiTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiPillTag: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiPillTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#475569',
  },
  kpiCount: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.5,
    marginBottom: 2,
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  kpiSub: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  menuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  menuTile: {
    width: '23.5%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  menuIconSquare: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  menuTileLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 13.5,
  },
  disciplineCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  disciplineLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  disciplineIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#D97706',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 11,
  },
  disciplineTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  disciplineTitle: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  disciplineUnitBadge: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  disciplineUnitBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#B45309',
  },
  disciplineSub: {
    fontSize: 11,
    color: '#475569',
    marginTop: 2,
    lineHeight: 15,
  },
  disciplineCtaBtn: {
    backgroundColor: '#059669',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  disciplineCtaText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  emptyNewsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
  },
  emptyNewsTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptyNewsSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  newsItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 11,
    marginBottom: 8,
  },
  newsBulletIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#DEF7EC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newsItemTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  newsItemSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
});

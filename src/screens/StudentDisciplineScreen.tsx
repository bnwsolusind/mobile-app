import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { mobileApiService, unwrapApiData } from '../services/mobileApiService';
import { useActiveChildStore } from '../stores/activeChildStore';
import { useNavigationHistoryStore } from '../stores/navigationHistoryStore';
import ChildSelectorModal from '../components/ChildSelectorModal';
import { getStudentAvatarSource } from '../utils/profile';

const PARENT_HOME_BG = require('../../assets/parent_home_bg.jpg');

export default function StudentDisciplineScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const activeChildId = useActiveChildStore((s) => s.activeChildId);
  const childrenList = useActiveChildStore((s) => s.children);
  const activeChild = useMemo(
    () => childrenList.find((c) => String(c.id) === String(activeChildId)) || childrenList[0] || null,
    [childrenList, activeChildId]
  );
  const student = activeChild || route?.params?.student || null;
  const scrollY = useRef(new Animated.Value(0)).current;
  const stickyBackdropOpacity = useMemo(
    () =>
      scrollY.interpolate({
        inputRange: [260, 350],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [scrollY],
  );
  const handleMainScroll = useMemo(
    () =>
      Animated.event(
        [{ nativeEvent: { contentOffset: { y: scrollY } } }],
        { useNativeDriver: true },
      ),
    [scrollY],
  );

  const [showChildSelectorModal, setShowChildSelectorModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | 'violation' | 'achievement'>('all');

  const sObj: any = student;
  const sId = sObj?.id || sObj?.student_id;
  const sName = sObj?.full_name || sObj?.nama_lengkap || sObj?.name || 'Ananda';
  const sKelas =
    (typeof sObj?.kelas === 'string' ? sObj.kelas : sObj?.kelas?.nama_kelas || sObj?.kelas?.name) ||
    sObj?.class_name ||
    sObj?.kelas_name ||
    '';
  const sUnit =
    sObj?.educationUnit?.name ||
    sObj?.kelas?.unit_pendidikan?.name ||
    sObj?.unit_name ||
    '';
  const studentAvatarSource = getStudentAvatarSource(sObj);

  const fetchDiscipline = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');
    try {
      const res = await mobileApiService.getPortalDisciplineSummary(sId ? String(sId) : undefined);
      const payload = unwrapApiData<any>(res) || res?.data || null;
      setSummary(payload);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal memuat catatan tata tertib.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sId]);

  useEffect(() => {
    void fetchDiscipline(false);
  }, [fetchDiscipline]);

  const handleBack = () => {
    const handled = useNavigationHistoryStore.getState().goBackDynamic(navigation, route?.params);
    if (!handled) {
      navigation.goBack();
    }
  };

  const transactions = useMemo(
    () => (Array.isArray(summary?.transactions) ? summary.transactions : []),
    [summary?.transactions]
  );

  const violationsCount = useMemo(() => {
    if (typeof summary?.total_violations_count === 'number') return summary.total_violations_count;
    return transactions.filter((t: any) => Number(t.points) < 0).length;
  }, [summary?.total_violations_count, transactions]);

  const achievementsCount = useMemo(() => {
    if (typeof summary?.total_achievements_count === 'number') return summary.total_achievements_count;
    return transactions.filter((t: any) => Number(t.points) > 0).length;
  }, [summary?.total_achievements_count, transactions]);

  const totalNotesCount = violationsCount + achievementsCount;
  const achievementPct = totalNotesCount > 0 ? Math.round((achievementsCount / totalNotesCount) * 100) : 100;
  const violationPct = totalNotesCount > 0 ? 100 - achievementPct : 0;

  const isClean = violationsCount === 0;
  const isGoodStatus = violationsCount <= 2;
  const statusLabel = isClean ? 'Sangat Baik' : isGoodStatus ? 'Baik' : 'Perlu Perhatian';

  const filteredTransactions = useMemo(() => {
    return transactions.filter((t: any) => {
      const pts = Number(t.points);
      if (filterType === 'violation' && pts >= 0) return false;
      if (filterType === 'achievement' && pts <= 0) return false;
      return true;
    });
  }, [transactions, filterType]);

  return (
    <View style={styles.rootContainer}>
      {/* Background Ilustrasi Foliage Identik MutabaahScreen */}
      <View style={[styles.topFoliageWrapper, { height: 380 }]} pointerEvents="none">
        <Image
          source={PARENT_HOME_BG}
          style={styles.topFoliageBgImage}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['rgba(236, 253, 245, 0)', 'rgba(236, 253, 245, 0.45)', '#ECFDF5']}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Top Header Identik MutabaahScreen */}
      <View style={[styles.cleanTopHeader, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleBack}
          style={styles.cleanHeaderIconBtn}
          accessibilityRole="button"
          accessibilityLabel="Kembali"
        >
          <MaterialCommunityIcons name="arrow-left" size={22} color="#004D32" />
        </TouchableOpacity>

        <Text numberOfLines={1} style={styles.cleanHeaderTitle}>
          Adab &amp; Tata Tertib
        </Text>

        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => void fetchDiscipline(true)}
          style={styles.cleanHeaderIconBtn}
          accessibilityRole="button"
          accessibilityLabel="Muat Ulang"
        >
          <MaterialCommunityIcons name="refresh" size={20} color="#004D32" />
        </TouchableOpacity>
      </View>

      <Animated.ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.cleanMainScrollContent,
          { paddingBottom: Math.max(insets.bottom + 110, 128) },
        ]}
        stickyHeaderIndices={[1]}
        onScroll={handleMainScroll}
        scrollEventThrottle={16}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void fetchDiscipline(true)}
            colors={['#18A165']}
            tintColor="#18A165"
          />
        }
      >
        <View>
        {/* Student Profile Section Identik MutabaahScreen */}
        <View style={styles.studentProfileRow}>
          <TouchableOpacity
            activeOpacity={childrenList.length > 1 ? 0.75 : 1}
            onPress={childrenList.length > 1 ? () => setShowChildSelectorModal(true) : undefined}
            style={{ position: 'relative' }}
          >
            <View style={styles.studentAvatarRing}>
              <Image
                source={studentAvatarSource}
                style={styles.studentAvatarImg}
                resizeMode="cover"
              />
            </View>
            {childrenList.length > 1 && (
              <View
                style={{
                  position: 'absolute',
                  right: -2,
                  bottom: -2,
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: '#059669',
                  borderWidth: 2,
                  borderColor: '#FFFFFF',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <MaterialCommunityIcons name="swap-horizontal" size={13} color="#FFFFFF" />
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.studentProfileInfoCol}>
            <TouchableOpacity
              activeOpacity={childrenList.length > 1 ? 0.75 : 1}
              onPress={childrenList.length > 1 ? () => setShowChildSelectorModal(true) : undefined}
              style={styles.studentNameRow}
            >
              <Text numberOfLines={1} style={styles.studentProfileName}>
                {sName}
              </Text>
            </TouchableOpacity>

            {sUnit ? (
              <View style={styles.studentMetaRow}>
                <MaterialCommunityIcons name="school-outline" size={12} color="#047857" style={{ marginRight: 4 }} />
                <Text numberOfLines={1} style={styles.studentProfileUnitText}>
                  {sUnit}
                </Text>
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
              {sKelas ? (
                <View style={styles.studentMetaRow}>
                  <MaterialCommunityIcons name="door-open" size={12} color="#065F46" style={{ marginRight: 4 }} />
                  <Text numberOfLines={1} style={styles.studentProfileClassText}>
                    {sKelas}
                  </Text>
                </View>
              ) : null}

              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: isGoodStatus ? '#DCFCE7' : '#FEE2E2',
                    borderColor: isGoodStatus ? '#86EFAC' : '#FCA5A5',
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={isGoodStatus ? 'check-circle-outline' : 'alert-circle-outline'}
                  size={12}
                  color={isGoodStatus ? '#047857' : '#DC2626'}
                  style={{ marginRight: 4 }}
                />
                <Text style={[styles.statusBadgeText, { color: isGoodStatus ? '#047857' : '#DC2626' }]}>
                  {statusLabel}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.bodyContentWrapper}>
          {loading && !summary ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#18A165" />
              <Text style={styles.loadingText}>Memuat catatan tata tertib...</Text>
            </View>
          ) : error && !summary ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="alert-circle-outline" size={44} color="#E11D48" />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={() => void fetchDiscipline(false)} style={styles.retryBtn}>
                <Text style={styles.retryBtnText}>Coba Lagi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {/* Hero Group Card: Progres Pelanggaran & Prestasi (Tanpa Poin) */}
              <View style={styles.groupCard}>
                <View style={styles.groupCardHeader}>
                  <View style={styles.groupCardHeaderLeft}>
                    <View style={styles.groupIconBox}>
                      <MaterialCommunityIcons name="shield-check-outline" size={16} color="#FFFFFF" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={styles.groupCardTitle}>
                        Progres Pelanggaran &amp; Prestasi
                      </Text>
                      <Text numberOfLines={1} style={styles.groupCardSub}>
                        Rekapitulasi catatan adab dan prestasi ananda
                      </Text>
                    </View>
                  </View>
                  <View style={styles.groupActionBadge}>
                    <Text style={styles.groupActionBadgeText}>
                      {totalNotesCount} Catatan
                    </Text>
                  </View>
                </View>

                <View style={styles.groupCardBody}>
                  <View style={styles.progressGrid}>
                    <View style={[styles.progressStatBox, { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' }]}>
                      <View style={styles.progressStatHead}>
                        <MaterialCommunityIcons name="alert-circle-outline" size={15} color="#E11D48" />
                        <Text style={[styles.progressStatLabel, { color: '#BE123C' }]}>Pelanggaran</Text>
                      </View>
                      <Text style={[styles.progressStatValue, { color: '#E11D48' }]}>
                        {violationsCount}
                      </Text>
                      <Text style={styles.progressStatSub}>Catatan</Text>
                    </View>

                    <View style={[styles.progressStatBox, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                      <View style={styles.progressStatHead}>
                        <MaterialCommunityIcons name="trophy-outline" size={15} color="#059669" />
                        <Text style={[styles.progressStatLabel, { color: '#047857' }]}>Prestasi</Text>
                      </View>
                      <Text style={[styles.progressStatValue, { color: '#059669' }]}>
                        {achievementsCount}
                      </Text>
                      <Text style={styles.progressStatSub}>Apresiasi</Text>
                    </View>
                  </View>

                  <View style={styles.progressTrackWrap}>
                    <View style={styles.progressLabelRow}>
                      <Text style={styles.progressCaption}>
                        {totalNotesCount === 0
                          ? 'Belum ada catatan pelanggaran maupun prestasi'
                          : `Prestasi ${achievementPct}% · Pelanggaran ${violationPct}%`}
                      </Text>
                    </View>
                    <View style={styles.progressTrack}>
                      {totalNotesCount === 0 ? (
                        <View style={[styles.progressFill, { width: '100%', backgroundColor: '#10B981' }]} />
                      ) : (
                        <>
                          {achievementsCount > 0 && (
                            <View style={[styles.progressFill, { width: `${achievementPct}%`, backgroundColor: '#10B981' }]} />
                          )}
                          {violationsCount > 0 && (
                            <View style={[styles.progressFill, { width: `${violationPct}%`, backgroundColor: '#F43F5E' }]} />
                          )}
                        </>
                      )}
                    </View>
                  </View>
                </View>
              </View>
            </>
          )}
        </View>
        </View>

              {/* Sticky Segmented Capsule Tabs */}
              <View style={styles.stickyDisciplineHeaderShell}>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.stickyDisciplineBackdrop,
                    { opacity: stickyBackdropOpacity },
                  ]}
                />
                <View style={styles.stickyDisciplineHeaderCard}>
              <View style={[styles.periodTabsCapsule, { marginBottom: 0 }]}>
                <TouchableOpacity
                  onPress={() => setFilterType('all')}
                  style={[styles.periodTabBtn, filterType === 'all' && styles.periodTabBtnActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.periodTabText, filterType === 'all' && styles.periodTabTextActive]}>
                    Semua ({transactions.length})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setFilterType('violation')}
                  style={[styles.periodTabBtn, filterType === 'violation' && styles.periodTabBtnActiveRose]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.periodTabText, filterType === 'violation' && styles.periodTabTextActive]}>
                    Pelanggaran ({violationsCount})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setFilterType('achievement')}
                  style={[styles.periodTabBtn, filterType === 'achievement' && styles.periodTabBtnActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.periodTabText, filterType === 'achievement' && styles.periodTabTextActive]}>
                    Prestasi ({achievementsCount})
                  </Text>
                </TouchableOpacity>
              </View>
                </View>
              </View>

              {/* Transaction List */}
              {(!loading || Boolean(summary)) && !(error && !summary) && (
              <View style={[styles.transactionSection, styles.stickyDisciplineContentWrapper]}>
                {filteredTransactions.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <MaterialCommunityIcons name="check-decagram" size={44} color="#10B981" />
                    <Text style={styles.emptyTitle}>
                      {filterType === 'all'
                        ? 'Alhamdulillah, Nihil Catatan Pelanggaran'
                        : 'Tidak Ada Catatan Sesuai Filter'}
                    </Text>
                    <Text style={styles.emptySub}>
                      Santri menjaga adab dan tata tertib dengan sangat baik.
                    </Text>
                  </View>
                ) : (
                  filteredTransactions.map((item: any) => {
                    const pts = Number(item.points);
                    const isV = pts < 0;
                    return (
                      <View key={item.id} style={styles.transactionCard}>
                        <View style={styles.txTopRow}>
                          <View
                            style={[
                              styles.txIconBadge,
                              { backgroundColor: isV ? '#FFF1F2' : '#ECFDF5' },
                            ]}
                          >
                            <MaterialCommunityIcons
                              name={isV ? 'alert-circle-outline' : 'trophy-outline'}
                              size={18}
                              color={isV ? '#E11D48' : '#059669'}
                            />
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={styles.txCategory}>
                              {item.category?.code ? `[${item.category.code}] ` : ''}
                              {item.category?.name || 'Catatan Kedisiplinan'}
                            </Text>
                            <Text style={styles.txDate}>
                              {item.transaction_date || '-'} • Oleh: {item.reported_by?.name || 'Guru / Musyrif'}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.txTypeBadge,
                              {
                                backgroundColor: isV ? '#FFF1F2' : '#ECFDF5',
                                borderColor: isV ? '#FECDD3' : '#A7F3D0',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.txTypeText,
                                { color: isV ? '#E11D48' : '#059669' },
                              ]}
                            >
                              {isV ? 'Pelanggaran' : 'Prestasi'}
                            </Text>
                          </View>
                        </View>

                        {Boolean(item.description) && (
                          <Text style={styles.txDesc}>{item.description}</Text>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
              )}
      </Animated.ScrollView>

      <ChildSelectorModal
        visible={showChildSelectorModal}
        childrenList={childrenList}
        selectedChildId={activeChildId ? String(activeChildId) : undefined}
        onSelectChild={(childId) => {
          if (childId) {
            useActiveChildStore.getState().setActiveChildId(String(childId));
          }
          setShowChildSelectorModal(false);
        }}
        onClose={() => setShowChildSelectorModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#ECFDF5',
  },
  topFoliageWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 0,
    overflow: 'hidden',
  },
  topFoliageBgImage: {
    ...(StyleSheet.absoluteFill as any),
    opacity: 1,
  },
  cleanTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  cleanHeaderIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  cleanHeaderTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#004D32',
    letterSpacing: -0.2,
  },
  screen: {
    flex: 1,
  },
  cleanMainScrollContent: {
    flexGrow: 1,
    paddingTop: 4,
  },
  studentProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    marginBottom: 6,
  },
  studentAvatarRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  studentAvatarImg: {
    width: '100%',
    height: '100%',
  },
  studentProfileInfoCol: {
    flex: 1,
    marginLeft: 14,
    justifyContent: 'center',
  },
  studentNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'nowrap',
  },
  studentProfileName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#004D32',
    letterSpacing: -0.2,
    lineHeight: 24,
    flexShrink: 1,
  },
  studentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  studentProfileUnitText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#047857',
    flexShrink: 1,
  },
  studentProfileClassText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#065F46',
    flexShrink: 1,
  },
  studentActionBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  parentGantiAnakBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#004D32',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
  },
  parentGantiAnakBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  bodyContentWrapper: {
    paddingHorizontal: 16,
  },
  stickyDisciplineHeaderShell: {
    backgroundColor: 'transparent',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
    zIndex: 20,
  },
  stickyDisciplineBackdrop: {
    ...(StyleSheet.absoluteFill as any),
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(182, 246, 217, 0.75)',
  },
  stickyDisciplineHeaderCard: {
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#B6F6D9',
    padding: 6,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 5,
  },
  stickyDisciplineContentWrapper: {
    paddingHorizontal: 16,
    minHeight: 420,
    paddingTop: 4,
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    fontWeight: '600',
    color: '#047857',
  },
  errorText: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    color: '#BE123C',
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 14,
    backgroundColor: '#059669',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
    marginBottom: 14,
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  groupCardHeader: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  groupIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupCardTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#064E3B',
  },
  groupCardSub: {
    fontSize: 11,
    fontWeight: '600',
    color: '#059669',
    marginTop: 1,
  },
  groupActionBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  groupActionBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
  },
  groupCardBody: {
    padding: 14,
  },
  progressGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  progressStatBox: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
  },
  progressStatHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  progressStatLabel: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  progressStatValue: {
    fontSize: 24,
    fontWeight: '900',
    marginTop: 4,
  },
  progressStatSub: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  progressTrackWrap: {
    marginTop: 12,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  progressTrack: {
    height: 9,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    flexDirection: 'row',
  },
  progressFill: {
    height: '100%',
  },
  periodTabsCapsule: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    marginBottom: 14,
    gap: 4,
  },
  periodTabBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  periodTabBtnActive: {
    backgroundColor: '#059669',
  },
  periodTabBtnActiveRose: {
    backgroundColor: '#E11D48',
  },
  periodTabText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#065F46',
  },
  periodTabTextActive: {
    color: '#FFFFFF',
  },
  transactionSection: {
    gap: 10,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySub: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
  },
  transactionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
  },
  txTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  txIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txCategory: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  txDate: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  txTypeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  txTypeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  txDesc: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '500',
    color: '#475569',
    lineHeight: 17,
  },
});

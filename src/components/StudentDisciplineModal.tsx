import React, { useEffect, useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { mobileApiService, unwrapApiData } from '../services/mobileApiService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface StudentDisciplineModalProps {
  visible: boolean;
  student: any;
  onClose: () => void;
}

export const StudentDisciplineModal: React.FC<StudentDisciplineModalProps> = ({
  visible,
  student,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<any>(null);
  const [error, setError] = useState<string>('');
  const [filterType, setFilterType] = useState<'all' | 'violation' | 'achievement'>('all');

  const sId = student?.id || student?.student_id;
  const sName = student?.full_name || student?.nama_lengkap || student?.name || 'Ananda';
  const sNis = student?.nis || student?.student_nis || '-';
  const sKelas =
    student?.kelas?.nama_kelas ||
    student?.kelas?.name ||
    student?.class_name ||
    student?.kelas_name ||
    '-';
  const sUnit =
    student?.educationUnit?.name ||
    student?.kelas?.unit_pendidikan?.name ||
    student?.unit_name ||
    'Sekolah';

  const fetchDiscipline = async () => {
    if (!visible) return;
    setLoading(true);
    setError('');
    try {
      const res = await mobileApiService.getPortalDisciplineSummary(sId ? String(sId) : undefined);
      const payload = unwrapApiData<any>(res) || res?.data || null;
      setSummary(payload);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Gagal memuat rekapitulasi poin tata tertib.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible && student) {
      void fetchDiscipline();
    }
  }, [visible, student]);

  const maxStandardPoints = summary?.max_standard_points ?? 250;
  const cumulativePoints = summary?.cumulative_points ?? summary?.violation_points ?? 0;
  const violationPoints = summary?.violation_points ?? 0;
  const achievementPoints = summary?.achievement_points ?? 0;
  const safePointsRemaining = summary?.safe_points_remaining ?? Math.max(0, maxStandardPoints - cumulativePoints);
  const isClean = cumulativePoints === 0;
  const isHealthy = cumulativePoints < 31;
  const statusLabel = summary?.status_label || (isClean ? 'Sangat Baik' : isHealthy ? 'Baik' : 'Peringatan');

  const filteredTransactions = useMemo(() => {
    const list = summary?.transactions;
    if (!Array.isArray(list)) return [];
    return list.filter((t: any) => {
      const pts = Number(t.points);
      if (filterType === 'violation' && pts >= 0) return false;
      if (filterType === 'achievement' && pts <= 0) return false;
      return true;
    });
  }, [summary?.transactions, filterType]);

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <LinearGradient
            colors={['#E11D48', '#BE123C']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.modalHeader}
          >
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIconWrapper}>
                <MaterialCommunityIcons name="shield-alert-outline" size={22} color="#FFF" />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.headerTitle}>Buku Poin & Tata Tertib</Text>
                <Text style={styles.headerSubtitle}>Standar Master 122 Pasal TU</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#E11D48" />
              <Text style={styles.loadingText}>Memuat Buku Poin Santri...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <MaterialCommunityIcons name="alert-circle-outline" size={40} color="#E11D48" />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={fetchDiscipline} style={styles.retryBtn}>
                <Text style={styles.retryBtnText}>Coba Lagi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Identity & Poin Disiplin Hero Card */}
              <View style={styles.heroCard}>
                <View style={styles.heroTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.studentName}>{sName}</Text>
                    <Text style={styles.studentMeta}>
                      NIS: {sNis} • {sKelas} • {sUnit}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      { backgroundColor: isClean ? '#ECFDF5' : isHealthy ? '#F0FDFA' : '#FEF2F2' },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: isClean ? '#059669' : isHealthy ? '#0D9488' : '#DC2626' },
                      ]}
                    >
                      {statusLabel}
                    </Text>
                  </View>
                </View>

                {/* Score Big Display */}
                <View style={styles.scoreBox}>
                  <View>
                    <Text style={styles.scoreLabel}>Poin Disiplin</Text>
                    <View style={styles.scoreValueRow}>
                      <Text
                        style={[
                          styles.scoreNumber,
                          { color: isClean ? '#059669' : isHealthy ? '#0D9488' : '#DC2626' },
                        ]}
                      >
                        {cumulativePoints}
                      </Text>
                      <Text style={styles.scoreDenom}>/ {maxStandardPoints} Poin Maksimal TU</Text>
                    </View>
                  </View>
                  <MaterialCommunityIcons
                    name={isClean ? 'shield-check' : isHealthy ? 'shield-check-outline' : 'alert-rhombus'}
                    size={46}
                    color={isClean ? '#059669' : isHealthy ? '#0D9488' : '#DC2626'}
                  />
                </View>

                {/* Progress Bar Akumulasi Pelanggaran */}
                <View style={styles.progressContainer}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${Math.min(100, Math.max(0, (cumulativePoints / maxStandardPoints) * 100))}%`,
                        backgroundColor: isClean ? '#10B981' : isHealthy ? '#0D9488' : '#F59E0B',
                      },
                    ]}
                  />
                </View>
              </View>

              {/* 4 Stats Grid */}
              <View style={styles.statsGrid}>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Batas Sanksi</Text>
                  <Text style={styles.statValue}>{maxStandardPoints}</Text>
                  <Text style={styles.statSub}>Level 6 TU</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: '#FFF1F2' }]}>
                  <Text style={[styles.statLabel, { color: '#BE123C' }]}>Pelanggaran</Text>
                  <Text style={[styles.statValue, { color: '#E11D48' }]}>
                    -{violationPoints}
                  </Text>
                  <Text style={styles.statSub}>
                    {summary?.total_violations_count || 0} kasus
                  </Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: '#ECFDF5' }]}>
                  <Text style={[styles.statLabel, { color: '#047857' }]}>Prestasi</Text>
                  <Text style={[styles.statValue, { color: '#059669' }]}>
                    +{achievementPoints}
                  </Text>
                  <Text style={styles.statSub}>
                    {summary?.total_achievements_count || 0} apresiasi
                  </Text>
                </View>
                <View style={styles.statBox}>
                  <Text style={styles.statLabel}>Surat SP</Text>
                  <Text style={styles.statValue}>
                    {summary?.warning_letters?.length || 0}
                  </Text>
                  <Text style={styles.statSub}>
                    {summary?.warning_letters?.length ? 'Ada SP' : 'Nihil SP'}
                  </Text>
                </View>
              </View>

              {/* Ambang Batas Sanksi TU */}
              {Array.isArray(summary?.all_thresholds) && summary.all_thresholds.length > 0 && (
                <View style={styles.thresholdCard}>
                  <View style={styles.thresholdHeader}>
                    <MaterialCommunityIcons name="information-outline" size={16} color="#E11D48" />
                    <Text style={styles.thresholdTitle}>Ambang Batas Sanksi Resmi TU</Text>
                  </View>
                  <View style={styles.thresholdList}>
                    {summary.all_thresholds.map((th: any) => {
                      const isReached = violationPoints >= th.min_points;
                      return (
                        <View
                          key={th.id}
                          style={[
                            styles.thresholdPill,
                            isReached && styles.thresholdPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.thresholdPillStage,
                              isReached && styles.thresholdPillTextActive,
                            ]}
                          >
                            {th.stage_name}
                          </Text>
                          <Text
                            style={[
                              styles.thresholdPillPoints,
                              isReached && styles.thresholdPillTextActive,
                            ]}
                          >
                            ≥ {th.min_points} Poin
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Filter Tabs */}
              <View style={styles.filterRow}>
                <TouchableOpacity
                  onPress={() => setFilterType('all')}
                  style={[styles.filterBtn, filterType === 'all' && styles.filterBtnActive]}
                >
                  <Text
                    style={[
                      styles.filterBtnText,
                      filterType === 'all' && styles.filterBtnTextActive,
                    ]}
                  >
                    Semua ({summary?.transactions?.length || 0})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setFilterType('violation')}
                  style={[
                    styles.filterBtn,
                    filterType === 'violation' && styles.filterBtnActiveRose,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterBtnText,
                      filterType === 'violation' && styles.filterBtnTextActiveRose,
                    ]}
                  >
                    Pelanggaran ({summary?.total_violations_count || 0})
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setFilterType('achievement')}
                  style={[
                    styles.filterBtn,
                    filterType === 'achievement' && styles.filterBtnActiveEmerald,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterBtnText,
                      filterType === 'achievement' && styles.filterBtnTextActiveEmerald,
                    ]}
                  >
                    Prestasi ({summary?.total_achievements_count || 0})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Transaction List */}
              <View style={styles.transactionSection}>
                {filteredTransactions.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <MaterialCommunityIcons
                      name="check-decagram"
                      size={44}
                      color="#10B981"
                    />
                    <Text style={styles.emptyTitle}>
                      {filterType === 'all'
                        ? 'Alhamdulillah, Nihil Catatan Pelanggaran'
                        : 'Tidak Ada Transaksi Sesuai Filter'}
                    </Text>
                    <Text style={styles.emptySub}>
                      Santri menjaga adab dan tata tertib madrasah dengan sangat baik.
                    </Text>
                  </View>
                ) : (
                  filteredTransactions.map((item: any) => {
                    const pts = Number(item.points);
                    const isV = pts < 0;
                    return (
                      <View key={item.id} style={styles.transactionCard}>
                        <View style={styles.txTopRow}>
                          <View style={styles.txIconBadge}>
                            <MaterialCommunityIcons
                              name={isV ? 'alert-circle-outline' : 'trophy-outline'}
                              size={18}
                              color={isV ? '#E11D48' : '#059669'}
                            />
                          </View>
                          <View style={{ flex: 1, marginLeft: 8 }}>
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
                              styles.txPointsBadge,
                              { backgroundColor: isV ? '#FFF1F2' : '#ECFDF5' },
                            ]}
                          >
                            <Text
                              style={[
                                styles.txPointsText,
                                { color: isV ? '#E11D48' : '#059669' },
                              ]}
                            >
                              {pts > 0 ? `+${pts}` : pts} Poin
                            </Text>
                          </View>
                        </View>

                        {Boolean(item.description) && (
                          <Text style={styles.txDesc}>{item.description}</Text>
                        )}

                        {Boolean(item.follow_up) && (
                          <View style={styles.txFollowUpBox}>
                            <Text style={styles.txFollowUpText}>
                              Tindak Lanjut: {item.follow_up}
                            </Text>
                          </View>
                        )}
                      </View>
                    );
                  })
                )}
              </View>
              <View style={{ height: 30 }} />
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#F8FAFC',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: SCREEN_HEIGHT * 0.9,
    minHeight: SCREEN_HEIGHT * 0.65,
    overflow: 'hidden',
  },
  modalHeader: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconWrapper: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#FFF',
  },
  headerSubtitle: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.85)',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    padding: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  errorContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: '#E11D48',
    textAlign: 'center',
    fontWeight: '600',
  },
  retryBtn: {
    marginTop: 14,
    backgroundColor: '#E11D48',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
  },
  modalBody: {
    padding: 16,
  },
  heroCard: {
    backgroundColor: '#FFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  studentName: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  studentMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
    fontWeight: '500',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  scoreBox: {
    marginTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  scoreLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  scoreValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 2,
  },
  scoreNumber: {
    fontSize: 28,
    fontWeight: '900',
  },
  scoreDenom: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '700',
    marginLeft: 4,
  },
  progressContainer: {
    height: 6,
    backgroundColor: '#E2E8F0',
    borderRadius: 3,
    marginTop: 12,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 2,
  },
  statSub: {
    fontSize: 8,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 1,
  },
  thresholdCard: {
    marginTop: 12,
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  thresholdHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  thresholdTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F172A',
  },
  thresholdList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  thresholdPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  thresholdPillActive: {
    backgroundColor: '#FFE4E6',
  },
  thresholdPillStage: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  thresholdPillPoints: {
    fontSize: 9,
    fontWeight: '800',
    color: '#64748B',
  },
  thresholdPillTextActive: {
    color: '#BE123C',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 14,
  },
  filterBtn: {
    flex: 1,
    backgroundColor: '#E2E8F0',
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  filterBtnActive: {
    backgroundColor: '#0F172A',
  },
  filterBtnActiveRose: {
    backgroundColor: '#E11D48',
  },
  filterBtnActiveEmerald: {
    backgroundColor: '#059669',
  },
  filterBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  filterBtnTextActive: {
    color: '#FFF',
  },
  filterBtnTextActiveRose: {
    color: '#FFF',
  },
  filterBtnTextActiveEmerald: {
    color: '#FFF',
  },
  transactionSection: {
    marginTop: 12,
    gap: 8,
  },
  emptyCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptySub: {
    marginTop: 4,
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
  },
  transactionCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  txTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  txIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  txCategory: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  txDate: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 1,
  },
  txPointsBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  txPointsText: {
    fontSize: 11,
    fontWeight: '900',
  },
  txDesc: {
    marginTop: 8,
    fontSize: 11,
    color: '#334155',
    lineHeight: 16,
  },
  txFollowUpBox: {
    marginTop: 6,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  txFollowUpText: {
    fontSize: 10,
    color: '#475569',
    fontWeight: '600',
  },
});

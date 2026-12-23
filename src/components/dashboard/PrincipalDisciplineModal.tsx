import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { mobileApiService, unwrapApiData } from '../../services/mobileApiService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface PrincipalDisciplineModalProps {
  visible: boolean;
  onClose: () => void;
  unitId?: string;
  unitName?: string;
}

export default function PrincipalDisciplineModal({
  visible,
  onClose,
  unitId,
  unitName,
}: PrincipalDisciplineModalProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'radar' | 'sp' | 'kelas'>('radar');

  const fetchOverview = async () => {
    if (!visible) return;
    setLoading(true);
    setError('');
    try {
      const res = await mobileApiService.getPrincipalDisciplineOverview(unitId);
      const payload = unwrapApiData<any>(res) || res?.data || null;
      setData(payload);
    } catch (err: any) {
      console.error('Failed to fetch principal discipline overview in mobile:', err);
      setError(err?.response?.data?.message || 'Gagal memuat catatan kedisiplinan unit.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      void fetchOverview();
    }
  }, [visible, unitId]);

  if (!visible) return null;

  const kpi = data?.kpi || {
    total_students: 0,
    clean_students: 0,
    compliance_rate: 100,
    high_risk_count: 0,
    total_sp_count: 0,
    total_violation_points: 0,
  };
  const earlyWarningStudents = data?.early_warning_students || [];
  const warningLetters = data?.warning_letters || [];
  const violationsByClass = data?.violations_by_class || [];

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
                <MaterialCommunityIcons name="scale-balance" size={22} color="#FFF" />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.headerTitle}>Catatan Kedisiplinan & SP</Text>
                <Text style={styles.headerSubtitle}>
                  {unitName || data?.unit?.name || 'Satuan Pendidikan'} • Standar 250 Poin TU
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#E11D48" />
              <Text style={styles.loadingText}>Memuat catatan kedisiplinan...</Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <MaterialCommunityIcons name="alert-circle-outline" size={40} color="#E11D48" />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={fetchOverview} style={styles.retryBtn}>
                <Text style={styles.retryBtnText}>Coba Lagi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* 4 KPI Grid Cards */}
              <View style={styles.kpiGrid}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Kepatuhan Unit</Text>
                  <Text style={[styles.kpiValue, { color: '#059669' }]}>
                    {kpi.compliance_rate}%
                  </Text>
                  <Text style={styles.kpiSub}>{kpi.clean_students}/{kpi.total_students} Tertib</Text>
                </View>

                <View style={[styles.kpiCard, { backgroundColor: '#FFF1F2' }]}>
                  <Text style={[styles.kpiLabel, { color: '#BE123C' }]}>Rawan (≥100)</Text>
                  <Text style={[styles.kpiValue, { color: '#E11D48' }]}>
                    {kpi.high_risk_count}
                  </Text>
                  <Text style={styles.kpiSub}>Ambang ST/SP</Text>
                </View>

                <View style={[styles.kpiCard, { backgroundColor: '#FFFBEB' }]}>
                  <Text style={[styles.kpiLabel, { color: '#B45309' }]}>Surat SP</Text>
                  <Text style={[styles.kpiValue, { color: '#D97706' }]}>
                    {kpi.total_sp_count}
                  </Text>
                  <Text style={styles.kpiSub}>Tercatat TU</Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Poin Pelanggaran</Text>
                  <Text style={styles.kpiValue}>{kpi.total_violation_points}</Text>
                  <Text style={styles.kpiSub}>Skala 250 Poin</Text>
                </View>
              </View>

              {/* Segmented Tab Switcher */}
              <View style={styles.tabSwitcher}>
                <TouchableOpacity
                  onPress={() => setActiveTab('radar')}
                  style={[styles.tabBtn, activeTab === 'radar' && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabBtnText,
                      activeTab === 'radar' && styles.tabBtnTextActive,
                    ]}
                  >
                    Catatan Siswa ({earlyWarningStudents.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setActiveTab('sp')}
                  style={[styles.tabBtn, activeTab === 'sp' && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabBtnText,
                      activeTab === 'sp' && styles.tabBtnTextActive,
                    ]}
                  >
                    Surat SP ({warningLetters.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setActiveTab('kelas')}
                  style={[styles.tabBtn, activeTab === 'kelas' && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabBtnText,
                      activeTab === 'kelas' && styles.tabBtnTextActive,
                    ]}
                  >
                    Per Kelas
                  </Text>
                </TouchableOpacity>
              </View>

              {/* TAB 1: RADAR SISWA RAWAN */}
              {activeTab === 'radar' && (
                <View style={styles.sectionContainer}>
                  {earlyWarningStudents.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <MaterialCommunityIcons name="shield-check" size={44} color="#10B981" />
                      <Text style={styles.emptyTitle}>Alhamdulillah, Nihil Siswa Rawan</Text>
                      <Text style={styles.emptySub}>
                        Seluruh santri di unit ini menjaga adab dan kedisiplinan dengan sangat baik.
                      </Text>
                    </View>
                  ) : (
                    earlyWarningStudents.map((st: any) => (
                      <View key={st.id} style={styles.studentCard}>
                        <View style={styles.studentCardHeader}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.studentCardName}>{st.full_name}</Text>
                            <Text style={styles.studentCardMeta}>
                              NIS: {st.nis} • {st.kelas}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.stageBadge,
                              {
                                backgroundColor:
                                  st.total_points >= 150
                                    ? '#FEE2E2'
                                    : st.total_points >= 100
                                    ? '#FEF3C7'
                                    : '#E0E7FF',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.stageBadgeText,
                                {
                                  color:
                                    st.total_points >= 150
                                      ? '#DC2626'
                                      : st.total_points >= 100
                                      ? '#D97706'
                                      : '#4F46E5',
                                },
                              ]}
                            >
                              {st.stage_name}
                            </Text>
                          </View>
                        </View>

                        {/* Speedometer Bar 0-250 */}
                        <View style={styles.speedometerWrapper}>
                          <View style={styles.speedometerTrack}>
                            <View
                              style={[
                                styles.speedometerFill,
                                {
                                  width: `${Math.min(100, (st.total_points / 250) * 100)}%`,
                                  backgroundColor:
                                    st.total_points >= 150
                                      ? '#E11D48'
                                      : st.total_points >= 100
                                      ? '#F59E0B'
                                      : '#10B981',
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.speedometerText}>
                            {st.total_points} / 250 Poin Maksimal TU
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* TAB 2: SURAT PERINGATAN */}
              {activeTab === 'sp' && (
                <View style={styles.sectionContainer}>
                  {warningLetters.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <MaterialCommunityIcons name="check-circle-outline" size={44} color="#10B981" />
                      <Text style={styles.emptyTitle}>Nihil Surat Peringatan</Text>
                      <Text style={styles.emptySub}>Belum ada siswa yang diterbitkan ST atau SP di unit ini.</Text>
                    </View>
                  ) : (
                    warningLetters.map((wl: any) => (
                      <View key={wl.id} style={styles.spCard}>
                        <View style={styles.spHeader}>
                          <Text style={styles.spStudentName}>{wl.student?.full_name}</Text>
                          <View style={styles.spBadge}>
                            <Text style={styles.spBadgeText}>{wl.letter_type?.toUpperCase()}</Text>
                          </View>
                        </View>
                        <Text style={styles.spMeta}>
                          No: {wl.letter_number} • {wl.student?.kelas?.nama_kelas || '-'}
                        </Text>
                        <Text style={styles.spDate}>
                          Tanggal Terbit: {wl.issue_date} • Akumulasi: {wl.cumulative_points} Poin
                        </Text>
                        <View style={styles.spStatusRow}>
                          <Text style={styles.spStatusLabel}>Status Pemanggilan:</Text>
                          <Text style={styles.spStatusVal}>
                            {wl.parent_summon_status === 'selesai_konseling'
                              ? 'Konseling Selesai'
                              : 'Menunggu Kehadiran Ortu'}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* TAB 3: KASUS PER KELAS */}
              {activeTab === 'kelas' && (
                <View style={styles.sectionContainer}>
                  {violationsByClass.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <Text style={styles.emptyTitle}>Nihil Kasus per Kelas</Text>
                    </View>
                  ) : (
                    violationsByClass.map((c: any, idx: number) => (
                      <View key={idx} style={styles.classRow}>
                        <Text style={styles.className}>{c.class_name}</Text>
                        <View style={styles.classStats}>
                          <Text style={styles.classCount}>{c.count} Kasus</Text>
                          <Text style={styles.classPoints}>+{c.total_points} Poin</Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.75)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  modalHeader: {
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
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
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  loadingContainer: {
    paddingVertical: 50,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748B',
  },
  errorContainer: {
    padding: 30,
    alignItems: 'center',
  },
  errorText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#E11D48',
    textAlign: 'center',
    marginTop: 8,
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  retryBtnText: {
    color: '#E11D48',
    fontWeight: 'bold',
    fontSize: 12,
  },
  modalBody: {
    padding: 16,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    minWidth: (SCREEN_WIDTH - 48) / 2,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '900',
    color: '#0F172A',
    marginVertical: 4,
  },
  kpiSub: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94A3B8',
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  tabBtnActive: {
    backgroundColor: '#FFF',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  tabBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#64748B',
  },
  tabBtnTextActive: {
    color: '#E11D48',
  },
  sectionContainer: {
    paddingBottom: 20,
  },
  emptyBox: {
    padding: 30,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  studentCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  studentCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  studentCardName: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
  },
  studentCardMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  stageBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  stageBadgeText: {
    fontSize: 9,
    fontWeight: '900',
  },
  speedometerWrapper: {
    marginTop: 10,
  },
  speedometerTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  speedometerFill: {
    height: '100%',
    borderRadius: 3,
  },
  speedometerText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#475569',
    marginTop: 4,
    textAlign: 'right',
  },
  spCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FDE68A',
    marginBottom: 10,
  },
  spHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  spStudentName: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
  },
  spBadge: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  spBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
  },
  spMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 2,
  },
  spDate: {
    fontSize: 10,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 4,
  },
  spStatusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  spStatusLabel: {
    fontSize: 10,
    color: '#92400E',
    fontWeight: '600',
  },
  spStatusVal: {
    fontSize: 10,
    color: '#B45309',
    fontWeight: '900',
  },
  classRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
  },
  className: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
  },
  classStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  classCount: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  classPoints: {
    fontSize: 11,
    color: '#E11D48',
    fontWeight: '900',
    backgroundColor: '#FFE4E6',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
});

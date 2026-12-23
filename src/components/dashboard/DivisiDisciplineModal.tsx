import React, { useState, useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardSafeModal as Modal } from '../KeyboardSafeModal';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { mobileApiService, unwrapApiData } from '../../services/mobileApiService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface DivisiDisciplineModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function DivisiDisciplineModal({
  visible,
  onClose,
}: DivisiDisciplineModalProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'benchmarks' | 'rankings' | 'audit'>('benchmarks');

  // Filter & Sorting states
  const [selectedUnitId, setSelectedUnitId] = useState<string>('');
  const [sortBy, setSortBy] = useState<'points_desc' | 'points_asc'>('points_desc');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchOverview = async (unitId = selectedUnitId, sort = sortBy) => {
    if (!visible) return;
    setLoading(true);
    setError('');
    try {
      const res = await mobileApiService.getDivisiDisciplineOverview({
        unit_id: unitId || undefined,
        sort_by: sort,
      });
      const payload = unwrapApiData<any>(res) || res?.data || null;
      setData(payload);
    } catch (err: any) {
      console.error('Failed to fetch divisi discipline overview in mobile:', err);
      setError(err?.response?.data?.message || 'Gagal memuat supervisi kedisiplinan divisi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      void fetchOverview(selectedUnitId, sortBy);
    }
  }, [visible, selectedUnitId, sortBy]);

  const handleUnitSelect = (unitId: string) => {
    setSelectedUnitId(unitId);
  };

  const toggleSort = () => {
    const nextSort = sortBy === 'points_desc' ? 'points_asc' : 'points_desc';
    setSortBy(nextSort);
  };

  const macro = data?.macro_kpi || {
    overall_compliance_rate: 100,
    clean_students: 0,
    total_students: 0,
    total_high_risk_students: 0,
    total_warning_letters: 0,
    unissued_sp_count: 0,
  };
  const unitBenchmarks = data?.unit_benchmarks || [];
  const complianceAudit = data?.compliance_audit || [];
  const studentRankings = data?.student_rankings || [];

  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return studentRankings;
    const q = searchQuery.toLowerCase().trim();
    return studentRankings.filter(
      (st: any) =>
        (st.full_name || '').toLowerCase().includes(q) ||
        (st.nis || '').toLowerCase().includes(q) ||
        (st.unit_name || '').toLowerCase().includes(q) ||
        (st.kelas_name || '').toLowerCase().includes(q)
    );
  }, [studentRankings, searchQuery]);

  if (!visible) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <LinearGradient
            colors={['#0D9488', '#0F766E']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.modalHeader}
          >
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIconWrapper}>
                <MaterialCommunityIcons name="office-building" size={22} color="#FFF" />
              </View>
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.headerTitle}>Supervisi Disiplin Lintas Unit</Text>
                <Text style={styles.headerSubtitle}>
                  Benchmarking Adab, Filter Poin & Supervisi SP
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <MaterialCommunityIcons name="close" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {loading && !data ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#0D9488" />
              <Text style={styles.loadingText}>Menghubungkan ke Supervisi Lintas Unit...</Text>
            </View>
          ) : error && !data ? (
            <View style={styles.errorContainer}>
              <MaterialCommunityIcons name="alert-circle-outline" size={40} color="#E11D48" />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={() => fetchOverview(selectedUnitId, sortBy)} style={styles.retryBtn}>
                <Text style={styles.retryBtnText}>Coba Lagi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              {/* Macro KPIs */}
              <View style={styles.kpiGrid}>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Kepatuhan</Text>
                  <Text style={[styles.kpiValue, { color: '#0D9488' }]}>
                    {macro.overall_compliance_rate}%
                  </Text>
                  <Text style={styles.kpiSub}>
                    {macro.clean_students}/{macro.total_students} Santri
                  </Text>
                </View>

                <View style={[styles.kpiCard, { backgroundColor: '#FFF1F2' }]}>
                  <Text style={[styles.kpiLabel, { color: '#BE123C' }]}>Rawan (≥100)</Text>
                  <Text style={[styles.kpiValue, { color: '#E11D48' }]}>
                    {macro.total_high_risk_students}
                  </Text>
                  <Text style={styles.kpiSub}>Santri Rawan</Text>
                </View>

                <View style={[styles.kpiCard, { backgroundColor: '#FFFBEB' }]}>
                  <Text style={[styles.kpiLabel, { color: '#B45309' }]}>Surat SP</Text>
                  <Text style={[styles.kpiValue, { color: '#D97706' }]}>
                    {macro.total_warning_letters}
                  </Text>
                  <Text style={styles.kpiSub}>Semua Unit</Text>
                </View>

                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Periksa SP</Text>
                  <Text
                    style={[
                      styles.kpiValue,
                      { color: macro.unissued_sp_count > 0 ? '#E11D48' : '#059669' },
                    ]}
                  >
                    {macro.unissued_sp_count}
                  </Text>
                  <Text style={styles.kpiSub}>Belum SP</Text>
                </View>
              </View>

              {/* Segmented Switcher (3 Tabs) */}
              <View style={styles.tabSwitcher}>
                <TouchableOpacity
                  onPress={() => setActiveTab('benchmarks')}
                  style={[styles.tabBtn, activeTab === 'benchmarks' && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabBtnText,
                      activeTab === 'benchmarks' && styles.tabBtnTextActive,
                    ]}
                  >
                    Unit ({unitBenchmarks.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setActiveTab('rankings')}
                  style={[styles.tabBtn, activeTab === 'rankings' && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabBtnText,
                      activeTab === 'rankings' && styles.tabBtnTextActive,
                    ]}
                  >
                    Rincian Poin ({studentRankings.length})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setActiveTab('audit')}
                  style={[styles.tabBtn, activeTab === 'audit' && styles.tabBtnActive]}
                >
                  <Text
                    style={[
                      styles.tabBtnText,
                      activeTab === 'audit' && styles.tabBtnTextActive,
                    ]}
                  >
                    Periksa SP ({complianceAudit.length})
                  </Text>
                </TouchableOpacity>
              </View>

              {/* TAB 1: KOMPARASI ANTAR-UNIT */}
              {activeTab === 'benchmarks' && (
                <View style={styles.sectionContainer}>
                  {unitBenchmarks.map((u: any) => (
                    <TouchableOpacity
                      key={u.unit_id}
                      onPress={() => {
                        setSelectedUnitId(u.unit_id);
                        setActiveTab('rankings');
                      }}
                      style={[
                        styles.unitCard,
                        selectedUnitId === u.unit_id && styles.unitCardSelected,
                      ]}
                      activeOpacity={0.8}
                    >
                      <View style={styles.unitCardHeader}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.unitName}>{u.unit_name}</Text>
                          <Text style={styles.unitMeta}>
                            {u.program_type === 'boarding' ? 'Boarding (Pesantren)' : 'Fullday School'} •{' '}
                            {u.total_students} Santri
                          </Text>
                        </View>
                        <View style={styles.complianceChip}>
                          <Text style={styles.complianceChipText}>{u.compliance_rate}% Tertib</Text>
                        </View>
                      </View>

                      {/* Mini Progress */}
                      <View style={styles.progressBarBg}>
                        <View
                          style={[
                            styles.progressBarFill,
                            { width: `${u.compliance_rate}%` },
                          ]}
                        />
                      </View>

                      <View style={styles.unitStatsRow}>
                        <Text style={styles.unitStatText}>
                          Santri 0 Poin:{' '}
                          <Text style={{ fontWeight: 'bold', color: '#0D9488' }}>
                            {u.clean_students}
                          </Text>
                        </Text>
                        <Text style={styles.unitStatText}>
                          Rawan:{' '}
                          <Text
                            style={{
                              fontWeight: 'bold',
                              color: u.high_risk_count > 0 ? '#DC2626' : '#64748B',
                            }}
                          >
                            {u.high_risk_count}
                          </Text>
                        </Text>
                        <Text style={styles.unitStatText}>
                          SP:{' '}
                          <Text style={{ fontWeight: 'bold', color: '#B45309' }}>
                            {u.sp_count}
                          </Text>
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* TAB 2: RINCIAN SANTRI & RANKING POIN (HERO UI) */}
              {activeTab === 'rankings' && (
                <View style={styles.sectionContainer}>
                  {/* Horizontal Unit Filter Chips */}
                  <Text style={styles.filterSectionTitle}>Filter Satuan Pendidikan:</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.unitChipsContainer}
                  >
                    <TouchableOpacity
                      onPress={() => handleUnitSelect('')}
                      style={[
                        styles.unitFilterChip,
                        !selectedUnitId && styles.unitFilterChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.unitFilterChipText,
                          !selectedUnitId && styles.unitFilterChipTextActive,
                        ]}
                      >
                        Semua Unit
                      </Text>
                    </TouchableOpacity>

                    {unitBenchmarks.map((u: any) => (
                      <TouchableOpacity
                        key={u.unit_id}
                        onPress={() => handleUnitSelect(u.unit_id)}
                        style={[
                          styles.unitFilterChip,
                          selectedUnitId === u.unit_id && styles.unitFilterChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.unitFilterChipText,
                            selectedUnitId === u.unit_id && styles.unitFilterChipTextActive,
                          ]}
                        >
                          {u.unit_name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>

                  {/* Search and Sort Toolbar */}
                  <View style={styles.rankingToolbar}>
                    <View style={styles.searchBox}>
                      <MaterialCommunityIcons name="magnify" size={18} color="#94A3B8" />
                      <TextInput
                        style={styles.searchInput}
                        placeholder="Cari santri/NIS/kelas..."
                        placeholderTextColor="#94A3B8"
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                      />
                    </View>

                    <TouchableOpacity onPress={toggleSort} style={styles.sortToggleBtn}>
                      <MaterialCommunityIcons
                        name={sortBy === 'points_desc' ? 'sort-descending' : 'sort-ascending'}
                        size={18}
                        color="#0D9488"
                      />
                      <Text style={styles.sortToggleBtnText}>
                        {sortBy === 'points_desc' ? 'Poin Tertinggi' : 'Poin Terendah'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Student List Cards */}
                  {filteredStudents.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <MaterialCommunityIcons name="account-search-outline" size={44} color="#94A3B8" />
                      <Text style={styles.emptyTitle}>Data Santri Tidak Ditemukan</Text>
                      <Text style={styles.emptySub}>
                        Tidak ada catatan santri yang sesuai kriteria pencarian atau filter unit terpilih.
                      </Text>
                    </View>
                  ) : (
                    filteredStudents.map((st: any) => (
                      <View key={st.id} style={styles.studentCard}>
                        <View style={styles.studentCardTop}>
                          <View style={styles.studentAvatar}>
                            <Text style={styles.studentAvatarText}>
                              {st.full_name?.charAt(0) || 'S'}
                            </Text>
                          </View>
                          <View style={{ flex: 1, marginLeft: 10 }}>
                            <Text style={styles.studentName} numberOfLines={1}>
                              {st.full_name}
                            </Text>
                            <Text style={styles.studentMeta}>
                              NIS: {st.nis} • {st.kelas_name}
                            </Text>
                            <Text style={styles.studentUnitMeta}>
                              {st.unit_name}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.pointBadge,
                              st.total_points >= 100
                                ? styles.pointBadgeCritical
                                : st.total_points >= 31
                                ? styles.pointBadgeWarning
                                : st.total_points > 0
                                ? styles.pointBadgeMedium
                                : styles.pointBadgeClean,
                            ]}
                          >
                            <Text
                              style={[
                                styles.pointBadgeText,
                                st.total_points >= 100
                                  ? styles.pointBadgeTextCritical
                                  : st.total_points >= 31
                                  ? styles.pointBadgeTextWarning
                                  : st.total_points > 0
                                  ? styles.pointBadgeTextMedium
                                  : styles.pointBadgeTextClean,
                              ]}
                            >
                              {st.total_points} Poin
                            </Text>
                          </View>
                        </View>

                        <View style={styles.studentCardBottom}>
                          <View style={styles.riskChip}>
                            <Text style={styles.riskChipText}>{st.risk_status}</Text>
                          </View>

                          {st.has_sp ? (
                            <View style={styles.spAlertChip}>
                              <MaterialCommunityIcons name="file-document" size={12} color="#FFF" />
                              <Text style={styles.spAlertChipText}>
                                {st.latest_sp_type || 'SP'} Terbit
                              </Text>
                            </View>
                          ) : (
                            <Text style={styles.noSpText}>Tanpa SP</Text>
                          )}
                        </View>
                      </View>
                    ))
                  )}
                </View>
              )}

              {/* TAB 3: AUDIT KEPATUHAN SP */}
              {activeTab === 'audit' && (
                <View style={styles.sectionContainer}>
                  {complianceAudit.length === 0 ? (
                    <View style={styles.emptyBox}>
                      <MaterialCommunityIcons name="check-decagram" size={44} color="#10B981" />
                      <Text style={styles.emptyTitle}>SOP Penanganan 100% Tertib</Text>
                      <Text style={styles.emptySub}>
                        Seluruh santri yang melampaui batas sanksi telah ditindaklanjuti dengan penerbitan SP resmi oleh masing-masing unit.
                      </Text>
                    </View>
                  ) : (
                    complianceAudit.map((st: any) => (
                      <View key={st.id} style={styles.auditCard}>
                        <View style={styles.auditHeader}>
                          <Text style={styles.auditName}>{st.full_name}</Text>
                          <View style={styles.auditBadge}>
                            <Text style={styles.auditBadgeText}>{st.total_points} Poin</Text>
                          </View>
                        </View>
                        <Text style={styles.auditMeta}>
                          {st.unit_name} • Rombel: {st.kelas}
                        </Text>
                        <Text style={styles.auditAlertText}>
                          Rekomendasi: Perlu segera diterbitkan Surat Teguran/SP resmi oleh Kepala Sekolah & TU.
                        </Text>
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
    maxHeight: '92%',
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
    padding: 24,
    alignItems: 'center',
  },
  errorText: {
    marginTop: 8,
    fontSize: 13,
    color: '#E11D48',
    textAlign: 'center',
    fontWeight: '600',
  },
  retryBtn: {
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#FFE4E6',
    borderRadius: 10,
  },
  retryBtnText: {
    color: '#BE123C',
    fontWeight: 'bold',
    fontSize: 12,
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 30,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  kpiCard: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '900',
    marginTop: 4,
  },
  kpiSub: {
    fontSize: 10,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 2,
  },
  tabSwitcher: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    padding: 4,
    marginBottom: 16,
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
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  tabBtnTextActive: {
    color: '#0D9488',
    fontWeight: '900',
  },
  sectionContainer: {
    paddingBottom: 24,
  },
  unitCard: {
    backgroundColor: '#FFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  unitCardSelected: {
    borderColor: '#0D9488',
    backgroundColor: '#F0FDFA',
  },
  unitCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  unitName: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  unitMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  complianceChip: {
    backgroundColor: '#CCFBF1',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  complianceChipText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#0F766E',
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginVertical: 10,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: '#0D9488',
  },
  unitStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  unitStatText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  filterSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 8,
  },
  unitChipsContainer: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 10,
  },
  unitFilterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  unitFilterChipActive: {
    backgroundColor: '#0D9488',
    borderColor: '#0D9488',
  },
  unitFilterChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  unitFilterChipTextActive: {
    color: '#FFF',
  },
  rankingToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 38,
  },
  searchInput: {
    flex: 1,
    fontSize: 11,
    color: '#0F172A',
    marginLeft: 6,
    padding: 0,
  },
  sortToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDFA',
    borderWidth: 1,
    borderColor: '#CCFBF1',
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 38,
    gap: 4,
  },
  sortToggleBtnText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F766E',
  },
  studentCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  studentCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  studentAvatar: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentAvatarText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#475569',
  },
  studentName: {
    fontSize: 13,
    fontWeight: '900',
    color: '#0F172A',
  },
  studentMeta: {
    fontSize: 10,
    color: '#64748B',
    marginTop: 1,
  },
  studentUnitMeta: {
    fontSize: 9,
    color: '#0D9488',
    fontWeight: '700',
    marginTop: 1,
  },
  pointBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pointBadgeText: {
    fontWeight: '900',
    fontSize: 11,
  },
  pointBadgeCritical: {
    backgroundColor: '#FFE4E6',
  },
  pointBadgeTextCritical: {
    color: '#E11D48',
    fontWeight: '900',
    fontSize: 11,
  },
  pointBadgeWarning: {
    backgroundColor: '#FEF3C7',
  },
  pointBadgeTextWarning: {
    color: '#D97706',
    fontWeight: '900',
    fontSize: 11,
  },
  pointBadgeMedium: {
    backgroundColor: '#DBEAFE',
  },
  pointBadgeTextMedium: {
    color: '#2563EB',
    fontWeight: '900',
    fontSize: 11,
  },
  pointBadgeClean: {
    backgroundColor: '#DCFCE7',
  },
  pointBadgeTextClean: {
    color: '#16A34A',
    fontWeight: '900',
    fontSize: 11,
  },
  studentCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  riskChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  riskChipText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#475569',
  },
  spAlertChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E11D48',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    gap: 3,
  },
  spAlertChipText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFF',
  },
  noSpText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#94A3B8',
  },
  auditCard: {
    backgroundColor: '#FFF1F2',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FECDD3',
    marginBottom: 10,
  },
  auditHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  auditName: {
    fontSize: 12,
    fontWeight: '900',
    color: '#0F172A',
  },
  auditBadge: {
    backgroundColor: '#E11D48',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  auditBadgeText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '900',
  },
  auditMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  auditAlertText: {
    fontSize: 10,
    color: '#BE123C',
    fontWeight: '600',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#FECDD3',
  },
  emptyBox: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
  },
  emptyTitle: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '900',
    color: '#334155',
  },
  emptySub: {
    marginTop: 4,
    fontSize: 11,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 20,
    lineHeight: 16,
  },
});

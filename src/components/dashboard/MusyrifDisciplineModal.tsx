import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  Platform,
  RefreshControl,
  KeyboardAvoidingView,
} from 'react-native';
import { KeyboardSafeModal as Modal } from '../KeyboardSafeModal';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { mobileApiService } from '../../services/mobileApiService';
import { appFeedback } from '../../stores/feedbackStore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface StudentItem {
  id: string | number;
  full_name?: string;
  nama_lengkap?: string;
  name?: string;
  nis?: string;
  kamar?: string;
  room_name?: string;
  kelas?: { nama_kelas?: string };
}

interface CategoryItem {
  id: string | number;
  code?: string;
  name: string;
  point_weight: number;
  cluster?: string;
  level?: string;
  type?: 'violation' | 'achievement' | string;
  direct_consequence?: string;
}

interface TransactionItem {
  id: string | number;
  student?: { full_name?: string; name?: string; nis?: string };
  category?: { code?: string; name?: string; cluster?: string };
  points: number;
  type?: 'violation' | 'achievement';
  status?: string;
  transaction_date?: string;
  created_at?: string;
  notes?: string;
  reported_by?: { name?: string };
}

interface MusyrifDisciplineModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

export default function MusyrifDisciplineModal({
  visible,
  onClose,
  onSuccess,
}: MusyrifDisciplineModalProps) {
  const [activeTab, setActiveTab] = useState<'input' | 'history'>('input');

  // Master Data States (Zero Hardcode - 100% Dynamic)
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [loadingStudents, setLoadingStudents] = useState<boolean>(false);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(false);

  // Form States
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [transactionType, setTransactionType] = useState<'violation' | 'achievement'>('violation');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [points, setPoints] = useState<string>('-10');
  const [status, setStatus] = useState<string>('tercatat');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Sub-Pickers
  const [showStudentPicker, setShowStudentPicker] = useState<boolean>(false);
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [showCategoryPicker, setShowCategoryPicker] = useState<boolean>(false);
  const [categorySearch, setCategorySearch] = useState<string>('');

  // History State
  const [historyTransactions, setHistoryTransactions] = useState<TransactionItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [refreshingHistory, setRefreshingHistory] = useState<boolean>(false);

  // Fetch Master Santri Binaan
  const fetchStudents = useCallback(async () => {
    try {
      setLoadingStudents(true);
      const res = await mobileApiService.getMusyrifStudents();
      const list = res?.data || res || [];
      if (Array.isArray(list) && list.length > 0) {
        setStudents(list);
        if (!selectedStudentId && list[0]?.id) {
          setSelectedStudentId(String(list[0].id));
        }
      }
    } catch (e) {
      console.warn('Gagal memuat daftar santri binaan:', e);
    } finally {
      setLoadingStudents(false);
    }
  }, [selectedStudentId]);

  // Fetch Semua Kategori Tata Tertib Resmi (Pelanggaran + Prestasi / Kebaikan)
  const fetchCategories = useCallback(async () => {
    try {
      setLoadingCategories(true);
      const res = await mobileApiService.getMusyrifDisciplineCategories();
      const list = res?.data || res || [];
      if (Array.isArray(list) && list.length > 0) {
        setCategories(list);
      }
    } catch (e) {
      console.warn('Gagal memuat kategori tata tertib:', e);
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  // Fetch Riwayat Poin Santri
  const fetchHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const res = await mobileApiService.getMusyrifPointTransactions({ per_page: 30 });
      const list = res?.data || res || [];
      setHistoryTransactions(Array.isArray(list) ? list : []);
    } catch (e) {
      console.warn('Gagal memuat riwayat transaksi poin:', e);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      if (students.length === 0) fetchStudents();
      if (categories.length === 0) fetchCategories();
      fetchHistory();
    }
  }, [visible, students.length, categories.length, fetchStudents, fetchCategories, fetchHistory]);

  const selectedStudent = useMemo(() => {
    return students.find((s) => String(s.id) === String(selectedStudentId)) || students[0];
  }, [students, selectedStudentId]);

  const selectedCategory = useMemo(() => {
    return categories.find((c) => String(c.id) === String(selectedCategoryId));
  }, [categories, selectedCategoryId]);

  const filteredStudents = useMemo(() => {
    if (!studentSearch.trim()) return students;
    const q = studentSearch.toLowerCase();
    return students.filter(
      (s) =>
        (s.full_name && s.full_name.toLowerCase().includes(q)) ||
        (s.nama_lengkap && s.nama_lengkap.toLowerCase().includes(q)) ||
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.nis && s.nis.toLowerCase().includes(q)) ||
        (s.kamar && s.kamar.toLowerCase().includes(q))
    );
  }, [students, studentSearch]);

  const filteredCategories = useMemo(() => {
    const byType = categories.filter((c) => {
      const t = String(c.type || 'violation').toLowerCase();
      return t === transactionType;
    });
    if (!categorySearch.trim()) return byType;
    const q = categorySearch.toLowerCase();
    return byType.filter(
      (c) =>
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.code && c.code.toLowerCase().includes(q)) ||
        (c.cluster && c.cluster.toLowerCase().includes(q)) ||
        (c.direct_consequence && c.direct_consequence.toLowerCase().includes(q))
    );
  }, [categories, categorySearch, transactionType]);

  const handleSelectCategory = (cat: CategoryItem | null) => {
    if (cat) {
      setSelectedCategoryId(String(cat.id));
      const isPositive = String(cat.type || transactionType).toLowerCase() === 'achievement';
      const w = Number(cat.point_weight || 10);
      setPoints(String(isPositive ? Math.abs(w) : -Math.abs(w)));
      const baseNote = `[${cat.code || (isPositive ? 'Prestasi' : 'Pasal')}] ${cat.name || ''}.${cat.direct_consequence ? ` Konsekuensi: ${cat.direct_consequence}` : ''}`;
      setNotes((prev) => (prev ? prev : baseNote.trim()));
    } else {
      setSelectedCategoryId('');
    }
    setShowCategoryPicker(false);
  };

  const handleTypeChange = (newType: 'violation' | 'achievement') => {
    setTransactionType(newType);
    setSelectedCategoryId('');
    setPoints(newType === 'violation' ? '-10' : '10');
  };

  const handleSubmit = async () => {
    if (!selectedStudent) {
      appFeedback.warning('Data Belum Lengkap', 'Silakan pilih santri binaan terlebih dahulu.');
      return;
    }

    const numPoints = Number(points);
    if (isNaN(numPoints) || numPoints === 0) {
      appFeedback.warning('Bobot Poin Tidak Valid', 'Silakan isi bobot poin yang valid.');
      return;
    }

    try {
      setSubmitting(true);
      const finalPoints = transactionType === 'violation' ? -Math.abs(numPoints) : Math.abs(numPoints);
      const payload = {
        student_id: String(selectedStudent.id),
        category_id: selectedCategoryId || undefined,
        type: transactionType,
        points: finalPoints,
        transaction_date: new Date().toISOString().slice(0, 10),
        status,
        notes: notes.trim() || undefined,
      };

      await mobileApiService.storeMusyrifPointTransaction(payload);
      const sName = selectedStudent.full_name || selectedStudent.nama_lengkap || selectedStudent.name || 'Santri';
      onSuccess?.(`Catatan poin (${finalPoints} Poin) untuk ${sName} berhasil disimpan.`);
      
      // Reset form
      setSelectedCategoryId('');
      setNotes('');
      setPoints('-10');
      fetchHistory();
      setActiveTab('history');
    } catch (err: any) {
      console.error('Gagal mencatat transaksi poin:', err);
      appFeedback.error('Gagal Menyimpan', err?.response?.data?.message || 'Gagal menyimpan transaksi poin kedisiplinan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' }}>
      <KeyboardAvoidingView
        style={[styles.container, { flex: undefined, height: '90%', borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* ── Header Modal Cerah Primary Emerald ── */}
        <LinearGradient
          colors={['#047857', '#059669', '#10B981']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.headerRow, { paddingTop: 16, paddingBottom: 16, borderBottomWidth: 0 }]}
        >
          <View style={[styles.headerIconSquircle, { backgroundColor: '#EA580C', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)' }]}>
            <MaterialCommunityIcons name="shield-alert-outline" size={24} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.headerTitle, { color: '#FFFFFF' }]}>Transaksi Poin Kedisiplinan</Text>
            <Text style={[styles.headerSubtitle, { color: '#D1FAE5' }]}>Sanksi pelanggaran & prestasi santri asrama</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: 'rgba(255,255,255,0.22)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)' }]}
          >
            <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </LinearGradient>

        {/* ── Tab Switcher: Input Poin vs Riwayat Ledger ── */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('input')}
            style={[styles.tabButton, activeTab === 'input' && styles.tabButtonActive]}
          >
            <MaterialCommunityIcons
              name="plus-circle-outline"
              size={18}
              color={activeTab === 'input' ? '#059669' : '#64748B'}
            />
            <Text style={[styles.tabText, activeTab === 'input' && styles.tabTextActive]}>
              Catat Poin (+/-)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setActiveTab('history')}
            style={[styles.tabButton, activeTab === 'history' && styles.tabButtonActive]}
          >
            <MaterialCommunityIcons
              name="history"
              size={18}
              color={activeTab === 'history' ? '#059669' : '#64748B'}
            />
            <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
              Buku Catatan Poin
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── TAB 1: FORM INPUT POIN ── */}
        {activeTab === 'input' ? (
          <>
          <ScrollView
            style={styles.scrollContent}
            contentContainerStyle={styles.scrollInner}
            showsVerticalScrollIndicator={false}
          >
            {/* 1. Pemilihan Santri Binaan */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Pilih Santri Binaan</Text>
                {selectedStudent?.kamar && (
                  <Text style={styles.kamarBadge}>Kamar: {selectedStudent.kamar}</Text>
                )}
              </View>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setShowStudentPicker(true)}
                style={styles.selectBox}
              >
                <View style={styles.selectInner}>
                  <MaterialCommunityIcons name="account-school-outline" size={20} color="#059669" />
                  <Text style={styles.selectText} numberOfLines={1}>
                    {selectedStudent
                      ? `${selectedStudent.full_name || selectedStudent.nama_lengkap || selectedStudent.name} (NIS: ${selectedStudent.nis || '-'})`
                      : loadingStudents
                      ? 'Memuat data santri...'
                      : 'Pilih Santri Binaan'}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* 2. Jenis Transaksi (Pelanggaran vs Prestasi) */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Jenis Transaksi</Text>
              <View style={styles.segmentedRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleTypeChange('violation')}
                  style={[
                    styles.segmentOption,
                    transactionType === 'violation' && styles.segmentViolationActive,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="alert-octagon-outline"
                    size={18}
                    color={transactionType === 'violation' ? '#BE123C' : '#64748B'}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      transactionType === 'violation' && styles.segmentTextViolation,
                    ]}
                  >
                    Pelanggaran (Poin Minus)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleTypeChange('achievement')}
                  style={[
                    styles.segmentOption,
                    transactionType === 'achievement' && styles.segmentAchievementActive,
                  ]}
                >
                  <MaterialCommunityIcons
                    name="star-circle-outline"
                    size={18}
                    color={transactionType === 'achievement' ? '#047857' : '#64748B'}
                  />
                  <Text
                    style={[
                      styles.segmentText,
                      transactionType === 'achievement' && styles.segmentTextAchievement,
                    ]}
                  >
                    Prestasi (Poin Plus)
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 3. Dropdown Tata Tertib TU (Hanya jika Pelanggaran) */}
            {transactionType === 'violation' && (
              <View style={styles.formGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Pasal Pelanggaran (Tata Tertib TU)</Text>
                  {categories.length > 0 && (
                    <View style={styles.pasalCountPill}>
                      <Text style={styles.pasalCountText}>{categories.length} Pasal Tersedia</Text>
                    </View>
                  )}
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setShowCategoryPicker(true)}
                  style={[styles.selectBox, selectedCategory && styles.selectBoxActive]}
                >
                  <View style={styles.selectInner}>
                    <MaterialCommunityIcons
                      name="book-check-outline"
                      size={20}
                      color={selectedCategory ? '#D97706' : '#94A3B8'}
                    />
                    <Text
                      style={[styles.selectText, selectedCategory && { color: '#0F172A', fontWeight: '800' }]}
                      numberOfLines={1}
                    >
                      {selectedCategory
                        ? `[${selectedCategory.code || 'Pasal'}] ${selectedCategory.name} (-${selectedCategory.point_weight} Poin)`
                        : loadingCategories
                        ? 'Memuat daftar pasal tata tertib...'
                        : 'Cari & Pilih Pasal Regulasi TU...'}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
                </TouchableOpacity>
              </View>
            )}

            {/* 4. Bobot Poin & Status Kasus Grid */}
            <View style={styles.twoColRow}>
              <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.label}>
                  Bobot Poin {transactionType === 'violation' ? '(Minus)' : '(Plus)'}
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    {
                      color: transactionType === 'violation' ? '#BE123C' : '#047857',
                      fontWeight: '900',
                      fontSize: 14,
                    },
                  ]}
                  value={points}
                  onChangeText={setPoints}
                  keyboardType="numeric"
                  placeholder={transactionType === 'violation' ? '-10' : '10'}
                  placeholderTextColor="#94A3B8"
                />
                {selectedCategory && (
                  <Text style={styles.tuVerifiedText}>✓ Terkoneksi regulasi resmi TU</Text>
                )}
              </View>

              <View style={[styles.formGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.label}>Status Kasus</Text>
                <View style={styles.statusPillsWrap}>
                  {[
                    { key: 'tercatat', label: 'Tercatat' },
                    { key: 'dalam_pengawasan', label: 'Pantau' },
                    { key: 'dirujuk_bk', label: 'Rujuk BK' },
                  ].map((st) => (
                    <TouchableOpacity
                      key={st.key}
                      activeOpacity={0.8}
                      onPress={() => setStatus(st.key)}
                      style={[
                        styles.statusPill,
                        status === st.key && styles.statusPillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          status === st.key && styles.statusPillTextActive,
                        ]}
                      >
                        {st.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* 5. Keterangan Kejadian */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Keterangan Kejadian / Kronologi</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={notes}
                onChangeText={setNotes}
                placeholder="Catatan kronologi kejadian, saksi, atau sanksi..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>
          </ScrollView>
          <View
            style={{
              paddingHorizontal: 16,
              paddingTop: 10,
              paddingBottom: Platform.OS === 'ios' ? 24 : 14,
              backgroundColor: '#FFFFFF',
              borderTopWidth: 1,
              borderTopColor: '#E2E8F0',
            }}
          >
            {/* ── Tombol Simpan (Sticky Footer — Thumb-Zone) ── */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSubmit}
              disabled={submitting}
              style={[styles.submitButton, { marginTop: 0 }, submitting && { opacity: 0.6 }]}
            >
              <LinearGradient
                colors={['#059669', '#047857', '#065F46']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitGradient}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="check-circle-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.submitText}>Simpan Catatan Poin</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
          </>
        ) : (
          /* ── TAB 2: RIWAYAT LEDGER POIN SANTRI ── */
          <ScrollView
            style={styles.scrollContent}
            contentContainerStyle={styles.scrollInner}
            refreshControl={
              <RefreshControl
                refreshing={refreshingHistory}
                onRefresh={async () => {
                  setRefreshingHistory(true);
                  await fetchHistory();
                  setRefreshingHistory(false);
                }}
                colors={['#D97706']}
              />
            }
          >
            {loadingHistory ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color="#D97706" />
                <Text style={styles.loadingText}>Memuat riwayat transaksi poin santri...</Text>
              </View>
            ) : historyTransactions.length === 0 ? (
              <View style={styles.emptyBox}>
                <MaterialCommunityIcons name="clipboard-text-outline" size={48} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>Belum Ada Catatan Poin</Text>
                <Text style={styles.emptySubtitle}>
                  Transaksi pelanggaran & prestasi santri yang dicatat akan muncul di sini secara real-time.
                </Text>
              </View>
            ) : (
              historyTransactions.map((tx, idx) => {
                const isViolation = tx.points < 0 || tx.type === 'violation';
                const sName = tx.student?.full_name || tx.student?.name || 'Santri';
                const sNis = tx.student?.nis ? `(NIS: ${tx.student.nis})` : '';
                const catName = tx.category?.name || 'Input Mandiri / Kustom';
                const dateDisplay = tx.transaction_date || (tx.created_at ? new Date(tx.created_at).toLocaleDateString('id-ID') : '-');

                return (
                  <View key={tx.id || idx} style={styles.historyCard}>
                    <View style={styles.historyCardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.historyStudentName} numberOfLines={1}>
                          {sName} {sNis}
                        </Text>
                        <Text style={styles.historyCategoryName} numberOfLines={1}>
                          {catName}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.pointBadge,
                          {
                            backgroundColor: isViolation ? '#FFE4E6' : '#D1FAE5',
                            borderColor: isViolation ? '#FECDD3' : '#A7F3D0',
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.pointBadgeText,
                            { color: isViolation ? '#BE123C' : '#047857' },
                          ]}
                        >
                          {isViolation ? `${tx.points} Poin` : `+${tx.points} Poin`}
                        </Text>
                      </View>
                    </View>

                    {tx.notes ? (
                      <Text style={styles.historyNotes} numberOfLines={2}>
                        "{tx.notes}"
                      </Text>
                    ) : null}

                    <View style={styles.historyFooter}>
                      <Text style={styles.historyDate}>
                        <MaterialCommunityIcons name="clock-outline" size={12} color="#94A3B8" /> {dateDisplay}
                      </Text>
                      {tx.status && (
                        <View style={styles.statusBadge}>
                          <Text style={styles.statusBadgeText}>
                            {tx.status.replace('_', ' ').toUpperCase()}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}

        {/* ── SUB-MODAL 1: PICKER SANTRI BINAAN DENGAN SEARCH ── */}
        <Modal
          visible={showStudentPicker}
          animationType="fade"
          transparent
          onRequestClose={() => setShowStudentPicker(false)}
        >
          <View style={styles.pickerBackdrop}>
            <View style={styles.pickerCard}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Pilih Santri Binaan</Text>
                <TouchableOpacity onPress={() => setShowStudentPicker(false)}>
                  <MaterialCommunityIcons name="close" size={20} color="#475569" />
                </TouchableOpacity>
              </View>

              {/* Search Box Santri */}
              <View style={styles.pickerSearchBox}>
                <MaterialCommunityIcons name="magnify" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.pickerSearchInput}
                  placeholder="Ketik nama atau NIS santri..."
                  placeholderTextColor="#94A3B8"
                  value={studentSearch}
                  onChangeText={setStudentSearch}
                  clearButtonMode="while-editing"
                />
              </View>

              <ScrollView style={{ maxHeight: 380 }}>
                {filteredStudents.map((s) => {
                  const isSel = String(s.id) === String(selectedStudentId);
                  const name = s.full_name || s.nama_lengkap || s.name || 'Santri';
                  return (
                    <TouchableOpacity
                      key={s.id}
                      activeOpacity={0.75}
                      onPress={() => {
                        setSelectedStudentId(String(s.id));
                        setShowStudentPicker(false);
                      }}
                      style={[styles.pickerItem, isSel && styles.pickerItemActive]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.pickerItemName, isSel && styles.pickerItemNameActive]}>
                          {name}
                        </Text>
                        <Text style={styles.pickerItemSub}>
                          NIS: {s.nis || '-'} • Kamar: {s.kamar || 'Asrama'}
                        </Text>
                      </View>
                      {isSel && (
                        <MaterialCommunityIcons name="check-circle" size={18} color="#059669" />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* ── SUB-MODAL 2: PICKER 122 PASAL TATA TERTIB TU DENGAN SEARCH ── */}
        <Modal
          visible={showCategoryPicker}
          animationType="fade"
          transparent
          onRequestClose={() => setShowCategoryPicker(false)}
        >
          <View style={styles.pickerBackdrop}>
            <View style={styles.pickerCard}>
              <View style={styles.pickerHeader}>
                <View>
                  <Text style={styles.pickerTitle}>Tata Tertib & Regulasi TU</Text>
                  <Text style={styles.pickerSubtitle}>
                    {categories.length > 0 ? `${categories.length} Pasal` : 'Daftar Pasal'} Resmi Asrama & Sekolah
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setShowCategoryPicker(false)}>
                  <MaterialCommunityIcons name="close" size={20} color="#475569" />
                </TouchableOpacity>
              </View>

              {/* Search Box Tata Tertib */}
              <View style={styles.pickerSearchBox}>
                <MaterialCommunityIcons name="magnify" size={18} color="#94A3B8" />
                <TextInput
                  style={styles.pickerSearchInput}
                  placeholder="Cari pasal: tidur, rokok, kabur, hp..."
                  placeholderTextColor="#94A3B8"
                  value={categorySearch}
                  onChangeText={setCategorySearch}
                  clearButtonMode="while-editing"
                />
              </View>

              <ScrollView style={{ maxHeight: 420 }}>
                {/* Opsi Mandiri */}
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={() => handleSelectCategory(null)}
                  style={[
                    styles.pickerItem,
                    !selectedCategoryId && styles.pickerItemActive,
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.pickerItemName, !selectedCategoryId && styles.pickerItemNameActive]}>
                      -- Input Mandiri / Kustom (Di Luar Daftar) --
                    </Text>
                    <Text style={styles.pickerItemSub}>
                      Pilih jika kasus tidak tercantum di pasal baku TU
                    </Text>
                  </View>
                  {!selectedCategoryId && (
                    <MaterialCommunityIcons name="check-circle" size={18} color="#D97706" />
                  )}
                </TouchableOpacity>

                {/* 122 Pasal Hasil Query Real */}
                {filteredCategories.map((c) => {
                  const isSel = String(c.id) === String(selectedCategoryId);
                  return (
                    <TouchableOpacity
                      key={c.id}
                      activeOpacity={0.75}
                      onPress={() => handleSelectCategory(c)}
                      style={[styles.pickerItem, isSel && styles.pickerItemActive]}
                    >
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={styles.pasalCode}>[{c.code || 'Pasal'}]</Text>
                          <Text style={[styles.pickerItemName, isSel && styles.pickerItemNameActive, { flex: 1 }]}>
                            {c.name}
                          </Text>
                        </View>
                        <Text style={styles.pickerItemSub}>
                          Bobot: -{c.point_weight} Poin{c.direct_consequence ? ` • Sanksi: ${c.direct_consequence}` : ''}
                        </Text>
                      </View>
                      <View style={styles.pasalBadgeRight}>
                        <Text style={styles.pasalBadgeRightText}>-{c.point_weight}</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topAccent: {
    height: 5,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerIconSquircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  headerSubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 4,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    gap: 6,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  tabButtonActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#065F46',
    fontWeight: '900',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: 18,
    paddingBottom: 40,
  },
  formGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#334155',
  },
  kamarBadge: {
    fontSize: 11,
    fontWeight: '700',
    color: '#059669',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  pasalCountPill: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  pasalCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#065F46',
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  selectBoxActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFDF7',
  },
  selectInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  selectText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  segmentOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  segmentViolationActive: {
    backgroundColor: '#FFF1F2',
    borderColor: '#FECDD3',
  },
  segmentAchievementActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  segmentText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  segmentTextViolation: {
    color: '#BE123C',
    fontWeight: '900',
  },
  segmentTextAchievement: {
    color: '#047857',
    fontWeight: '900',
  },
  twoColRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  textInput: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 12.5,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    minHeight: 70,
  },
  tuVerifiedText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#059669',
    marginTop: 4,
  },
  statusPillsWrap: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusPillActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  statusPillTextActive: {
    color: '#065F46',
    fontWeight: '900',
  },
  submitButton: {
    borderRadius: 16,
    overflow: 'hidden',
    marginTop: 8,
    shadowColor: '#059669',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  submitText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  loadingBox: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  loadingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#475569',
  },
  emptySubtitle: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#94A3B8',
    textAlign: 'center',
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  historyCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyStudentName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  historyCategoryName: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#475569',
    marginTop: 2,
  },
  pointBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  pointBadgeText: {
    fontSize: 11,
    fontWeight: '900',
  },
  historyNotes: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 6,
    fontStyle: 'italic',
  },
  historyFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  historyDate: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  statusBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#64748B',
  },

  /* Sub-Modal Pickers */
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  pickerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    maxHeight: '85%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  pickerSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 1,
  },
  pickerSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
    gap: 6,
  },
  pickerSearchInput: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 12,
    color: '#0F172A',
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pickerItemActive: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  pickerItemName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  pickerItemNameActive: {
    color: '#B45309',
    fontWeight: '900',
  },
  pickerItemSub: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  pasalCode: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D97706',
  },
  pasalBadgeRight: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginLeft: 8,
  },
  pasalBadgeRightText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#E11D48',
  },
});

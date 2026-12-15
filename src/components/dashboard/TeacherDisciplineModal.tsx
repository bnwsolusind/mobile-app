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
import { mobileApiService, unwrapCollection } from '../../services/mobileApiService';
import { appFeedback } from '../../stores/feedbackStore';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface StudentItem {
  id: string | number;
  full_name?: string;
  nama_lengkap?: string;
  name?: string;
  nis?: string;
  nisn?: string;
  kelas?: { nama_kelas?: string; name?: string };
  class_name?: string;
  unit_name?: string;
  education_unit?: { name?: string };
}

interface CategoryItem {
  id: string | number;
  code?: string;
  name: string;
  point_weight: number;
  cluster?: string;
  level?: string;
  direct_consequence?: string;
  type?: string;
}

interface TransactionItem {
  id: string | number;
  student?: { full_name?: string; name?: string; nis?: string; kelas?: { nama_kelas?: string } };
  category?: { code?: string; name?: string; cluster?: string; level?: string };
  points: number;
  type?: 'violation' | 'achievement';
  status?: string;
  transaction_date?: string;
  created_at?: string;
  description?: string;
  notes?: string;
  reported_by?: { name?: string };
}

interface TeacherDisciplineModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess?: (message: string) => void;
  initialStudentId?: string;
}

export default function TeacherDisciplineModal({
  visible,
  onClose,
  onSuccess,
  initialStudentId,
}: TeacherDisciplineModalProps) {
  const [activeTab, setActiveTab] = useState<'input' | 'history'>('input');

  // Master Data States (Zero Hardcode - 100% Dynamic)
  const [students, setStudents] = useState<StudentItem[]>([]);
  const [loadingStudents, setLoadingStudents] = useState<boolean>(false);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loadingCategories, setLoadingCategories] = useState<boolean>(false);

  // Form States
  const [recordType, setRecordType] = useState<'violation' | 'achievement'>('violation');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [points, setPoints] = useState<string>('-10');
  const [status, setStatus] = useState<string>('tercatat');
  const [description, setDescription] = useState<string>('');
  const [incidentLocation, setIncidentLocation] = useState<string>('');
  const [followUp, setFollowUp] = useState<string>('');
  const [transactionDate, setTransactionDate] = useState<string>(
    new Date().toISOString().slice(0, 10)
  );
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Sub-Pickers (Modal Search HeroUI)
  const [showStudentPicker, setShowStudentPicker] = useState<boolean>(false);
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [showCategoryPicker, setShowCategoryPicker] = useState<boolean>(false);
  const [categorySearch, setCategorySearch] = useState<string>('');

  // History State
  const [historyTransactions, setHistoryTransactions] = useState<TransactionItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState<boolean>(false);
  const [refreshingHistory, setRefreshingHistory] = useState<boolean>(false);

  // Fetch Daftar Siswa Guru
  const fetchStudents = useCallback(async () => {
    try {
      setLoadingStudents(true);
      const res = await mobileApiService.getTeacherStudents({ per_page: 150 });
      const list = unwrapCollection<StudentItem>(res);
      if (Array.isArray(list) && list.length > 0) {
        setStudents(list);
        if (initialStudentId) {
          setSelectedStudentId(String(initialStudentId));
        } else if (!selectedStudentId && list[0]?.id) {
          setSelectedStudentId(String(list[0].id));
        }
      }
    } catch (e) {
      console.warn('Gagal memuat daftar siswa bimbingan guru:', e);
    } finally {
      setLoadingStudents(false);
    }
  }, [initialStudentId, selectedStudentId]);

  // Fetch Semua Kategori Tata Tertib Resmi (Pelanggaran + Prestasi / Kebaikan)
  const fetchCategories = useCallback(async () => {
    try {
      setLoadingCategories(true);
      const res = await mobileApiService.getDisciplineCategories();
      const list = unwrapCollection<CategoryItem>(res);
      if (Array.isArray(list) && list.length > 0) {
        setCategories(list);
      }
    } catch (e) {
      console.warn('Gagal memuat kategori tata tertib:', e);
    } finally {
      setLoadingCategories(false);
    }
  }, []);

  // Fetch Riwayat Pelanggaran di Kelas Guru
  const fetchHistory = useCallback(async () => {
    try {
      setLoadingHistory(true);
      const res = await mobileApiService.getDisciplineViolations({ per_page: 30 });
      const list = unwrapCollection<TransactionItem>(res);
      setHistoryTransactions(Array.isArray(list) ? list : []);
    } catch (e) {
      console.warn('Gagal memuat riwayat pelanggaran tata tertib:', e);
    } finally {
      setLoadingHistory(false);
      setRefreshingHistory(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      if (initialStudentId) {
        setSelectedStudentId(String(initialStudentId));
      }
      if (students.length === 0) fetchStudents();
      if (categories.length === 0) fetchCategories();
      fetchHistory();
    }
  }, [visible, initialStudentId, students.length, categories.length, fetchStudents, fetchCategories, fetchHistory]);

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
        (s.kelas?.nama_kelas && s.kelas.nama_kelas.toLowerCase().includes(q))
    );
  }, [students, studentSearch]);

  const filteredCategories = useMemo(() => {
    const byType = categories.filter((c) => {
      const t = String(c.type || 'violation').toLowerCase();
      return t === recordType;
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
  }, [categories, categorySearch, recordType]);

  const handleSelectCategory = (cat: CategoryItem | null) => {
    if (cat) {
      setSelectedCategoryId(String(cat.id));
      const isPositive = String(cat.type || recordType).toLowerCase() === 'achievement';
      const w = Number(cat.point_weight || 10);
      setPoints(String(isPositive ? Math.abs(w) : -Math.abs(w)));
      const baseDesc = `[${cat.code || (isPositive ? 'Prestasi' : 'Pasal')}] ${cat.name || ''}.${cat.direct_consequence ? ` Konsekuensi: ${cat.direct_consequence}` : ''}`;
      setDescription((prev) => (prev ? prev : baseDesc.trim()));
      if (!isPositive && cat.level === 'berat') {
        setStatus('dirujuk_bk');
        setFollowUp('Rujukan penanganan ke Guru BK dan Wali Kelas.');
      }
    } else {
      setSelectedCategoryId('');
    }
    setShowCategoryPicker(false);
  };

  const handleSubmit = async () => {
    if (!selectedStudent) {
      appFeedback.warning('Data Belum Lengkap', 'Silakan pilih siswa/santri terlebih dahulu.');
      return;
    }

    if (!selectedCategoryId) {
      appFeedback.warning('Data Belum Lengkap', 'Silakan pilih pasal tata tertib terlebih dahulu.');
      return;
    }

    if (!description.trim()) {
      appFeedback.warning('Data Belum Lengkap', 'Silakan isi kronologi / catatan kejadian terlebih dahulu.');
      return;
    }

    const numPoints = Number(points);
    if (isNaN(numPoints) || numPoints === 0) {
      appFeedback.warning('Bobot Poin Tidak Valid', 'Silakan isi bobot poin yang valid.');
      return;
    }

    try {
      setSubmitting(true);
      const isPositive = recordType === 'achievement';
      const finalPoints = isPositive ? Math.abs(numPoints) : -Math.abs(numPoints);
      const payload = {
        student_id: String(selectedStudent.id),
        category_id: String(selectedCategoryId),
        points: finalPoints,
        transaction_date: transactionDate,
        incident_location: incidentLocation.trim() || undefined,
        description: description.trim(),
        status,
        follow_up: followUp.trim() || undefined,
      };

      await mobileApiService.storeDisciplineViolation(payload);
      const sName = selectedStudent.full_name || selectedStudent.nama_lengkap || selectedStudent.name || 'Siswa';
      onSuccess?.(
        `Pencatatan ${isPositive ? 'prestasi / kebaikan' : 'pelanggaran'} (${finalPoints > 0 ? `+${finalPoints}` : finalPoints} Poin) untuk ${sName} berhasil disimpan.`
      );

      // Reset form
      setSelectedCategoryId('');
      setDescription('');
      setIncidentLocation('');
      setFollowUp('');
      setPoints(isPositive ? '10' : '-10');
      setStatus('tercatat');
      fetchHistory();
      setActiveTab('history');
    } catch (err: any) {
      console.error('Gagal mencatat pelanggaran tata tertib:', err);
      appFeedback.error('Gagal Menyimpan', err?.response?.data?.message || 'Gagal menyimpan catatan pelanggaran tata tertib.');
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
          <View style={[styles.headerIconSquircle, { backgroundColor: '#F59E0B', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.45)' }]}>
            <MaterialCommunityIcons name="scale-balance" size={24} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.headerTitle, { color: '#FFFFFF' }]}>Tata Tertib & Poin</Text>
            <Text style={[styles.headerSubtitle, { color: '#D1FAE5' }]}>Pencatatan pelanggaran &amp; prestasi/kebaikan santri</Text>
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
              color={activeTab === 'input' ? '#B45309' : '#64748B'}
            />
            <Text style={[styles.tabText, activeTab === 'input' && styles.tabTextActive]}>
              Catat Poin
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
              color={activeTab === 'history' ? '#B45309' : '#64748B'}
            />
            <Text style={[styles.tabText, activeTab === 'history' && styles.tabTextActive]}>
              Riwayat Kasus ({historyTransactions.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── TAB 1: FORM INPUT PELANGGARAN & PRESTASI ── */}
        {activeTab === 'input' ? (
          <>
          <ScrollView
            style={styles.scrollContent}
            contentContainerStyle={styles.scrollInner}
            showsVerticalScrollIndicator={false}
          >
            {/* 0. Jenis Poin: Pelanggaran (-) vs Prestasi / Kebaikan (+) */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setRecordType('violation');
                  setSelectedCategoryId('');
                  setPoints('-10');
                }}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  backgroundColor: recordType === 'violation' ? '#DC2626' : '#F8FAFC',
                  borderColor: recordType === 'violation' ? '#DC2626' : '#E2E8F0',
                }}
              >
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={16}
                  color={recordType === 'violation' ? '#FFFFFF' : '#64748B'}
                />
                <Text style={{ fontSize: 12, fontWeight: '800', color: recordType === 'violation' ? '#FFFFFF' : '#334155' }}>
                  Pelanggaran (-)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => {
                  setRecordType('achievement');
                  setSelectedCategoryId('');
                  setPoints('10');
                }}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 10,
                  borderRadius: 12,
                  borderWidth: 1,
                  backgroundColor: recordType === 'achievement' ? '#059669' : '#F8FAFC',
                  borderColor: recordType === 'achievement' ? '#059669' : '#E2E8F0',
                }}
              >
                <MaterialCommunityIcons
                  name="trophy-outline"
                  size={16}
                  color={recordType === 'achievement' ? '#FFFFFF' : '#64748B'}
                />
                <Text style={{ fontSize: 12, fontWeight: '800', color: recordType === 'achievement' ? '#FFFFFF' : '#334155' }}>
                  Prestasi / Positif (+)
                </Text>
              </TouchableOpacity>
            </View>

            {/* 1. Pemilihan Siswa / Santri */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Pilih Siswa / Santri</Text>
                {Boolean(selectedStudent?.kelas?.nama_kelas || selectedStudent?.class_name) && (
                  <Text style={styles.kamarBadge}>
                    Kelas: {selectedStudent.kelas?.nama_kelas || selectedStudent.class_name}
                  </Text>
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
                      ? 'Memuat data siswa...'
                      : 'Pilih Siswa / Santri'}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* 2. Pemilihan Pasal Pelanggaran (122 Regulasi Resmi TU) */}
            <View style={styles.formGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Pasal Tata Tertib (Buku Saku Resmi)</Text>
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
                      ? `[${selectedCategory.code || (recordType === 'achievement' ? 'Prestasi' : 'Pasal')}] ${selectedCategory.name} (${recordType === 'achievement' ? '+' : '-'}${selectedCategory.point_weight} Poin)`
                      : loadingCategories
                      ? 'Memuat daftar kategori...'
                      : recordType === 'achievement'
                      ? 'Cari & Pilih Kategori Prestasi / Kebaikan...'
                      : 'Cari & Pilih Pasal Tata Tertib...'}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-down" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            {/* 3. Bobot Poin & Status Kasus Grid */}
            <View style={styles.twoColRow}>
              <View style={[styles.formGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.label}>
                  {recordType === 'achievement' ? 'Bobot Poin Positif (+)' : 'Bobot Poin Negatif (-)'}
                </Text>
                <TextInput
                  style={[
                    styles.textInput,
                    { color: recordType === 'achievement' ? '#059669' : '#BE123C', fontWeight: '900', fontSize: 14 },
                  ]}
                  value={points}
                  onChangeText={(val) => {
                    if (val === '' || val === '-') {
                      setPoints(val);
                    } else {
                      const num = parseInt(val.replace(/[^-0-9]/g, ''), 10);
                      if (isNaN(num)) {
                        setPoints(recordType === 'achievement' ? '10' : '-10');
                      } else {
                        setPoints(String(recordType === 'achievement' ? Math.abs(num) : -Math.abs(num)));
                      }
                    }
                  }}
                  keyboardType="numeric"
                  placeholder={recordType === 'achievement' ? '10' : '-10'}
                  placeholderTextColor="#94A3B8"
                />
              </View>

              <View style={[styles.formGroup, { flex: 1.2 }]}>
                <Text style={styles.label}>Status Tindak Lanjut</Text>
                <View style={styles.statusOptionsRow}>
                  {[
                    { key: 'tercatat', label: 'Tercatat', icon: 'file-document-edit-outline' },
                    { key: 'dalam_pengawasan', label: 'Dipantau', icon: 'eye-outline' },
                    { key: 'dirujuk_bk', label: 'Ke BK', icon: 'account-supervisor-outline' },
                    { key: 'selesai_sanksi', label: 'Tuntas', icon: 'check-circle-outline' },
                  ].map((s) => (
                    <TouchableOpacity
                      key={s.key}
                      onPress={() => setStatus(s.key)}
                      style={[
                        styles.statusPillBtn,
                        status === s.key && styles.statusPillBtnActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusPillText,
                          status === s.key && styles.statusPillTextActive,
                        ]}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* 4. Tanggal Kejadian */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Tanggal Kejadian (YYYY-MM-DD)</Text>
              <TextInput
                style={styles.textInput}
                value={transactionDate}
                onChangeText={setTransactionDate}
                placeholder="2026-11-08"
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* 4b. Lokasi Kejadian (Selaras Web) */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Lokasi Kejadian (Opsional)</Text>
              <TextInput
                style={styles.textInput}
                value={incidentLocation}
                onChangeText={setIncidentLocation}
                placeholder="Contoh: Ruang Kelas, Masjid, Asrama, Lapangan..."
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* 5. Kronologi / Catatan Kejadian */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>
                {recordType === 'achievement' ? 'Keterangan Prestasi / Kebaikan *' : 'Kronologi Kejadian / Keterangan Pelanggaran *'}
              </Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={description}
                onChangeText={setDescription}
                placeholder="Contoh: Terlambat masuk kelas jam ke-3 tanpa surat izin guru piket..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>

            {/* 6. Pembinaan / Tindak Lanjut Guru */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>Tindak Lanjut / Bentuk Pembinaan (Opsional)</Text>
              <TextInput
                style={[styles.textInput, { height: 42 }]}
                value={followUp}
                onChangeText={setFollowUp}
                placeholder="Contoh: Diberi nasihat & teguran lisan di hadapan wali kelas..."
                placeholderTextColor="#94A3B8"
              />
            </View>

            {/* Notice Callout Box HeroUI */}
            <View style={styles.noticeBox}>
              <MaterialCommunityIcons name="information-outline" size={18} color="#D97706" />
              <Text style={styles.noticeText}>
                Data poin yang dicatat akan langsung terhubung ke buku penghubung orang tua dan buku saku kedisiplinan siswa secara real-time.
              </Text>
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
            {/* Tombol Simpan (Sticky Footer — Thumb-Zone) */}
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSubmit}
              disabled={submitting}
              style={[styles.submitBtn, { marginTop: 0 }, submitting && { opacity: 0.6 }]}
            >
              <LinearGradient
                colors={['#059669', '#047857']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.submitGradient}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <MaterialCommunityIcons name="content-save-check-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>Simpan Catatan Poin</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
          </>
        ) : (
          /* ── TAB 2: RIWAYAT KASUS LEDGER ── */
          <ScrollView
            style={styles.scrollContent}
            contentContainerStyle={styles.scrollInner}
            refreshControl={
              <RefreshControl
                refreshing={refreshingHistory}
                onRefresh={() => {
                  setRefreshingHistory(true);
                  fetchHistory();
                }}
                colors={['#D97706']}
              />
            }
          >
            {loadingHistory ? (
              <View style={styles.emptyState}>
                <ActivityIndicator size="large" color="#D97706" />
                <Text style={styles.emptyStateText}>Memuat riwayat transaksi poin...</Text>
              </View>
            ) : historyTransactions.length === 0 ? (
              <View style={styles.emptyState}>
                <MaterialCommunityIcons name="shield-check-outline" size={48} color="#10B981" />
                <Text style={styles.emptyStateTitle}>Belum Ada Kasus Pelanggaran</Text>
                <Text style={styles.emptyStateText}>
                  Seluruh siswa binaan berada dalam catatan tertib dan bersih.
                </Text>
              </View>
            ) : (
              historyTransactions.map((tx, idx) => {
                const sName = tx.student?.full_name || tx.student?.name || 'Siswa';
                const cName = tx.category?.name || 'Pelanggaran Umum';
                const code = tx.category?.code || '';
                const pVal = tx.points || -10;
                const dateStr = tx.transaction_date || tx.created_at?.slice(0, 10) || '-';
                const desc = tx.description || tx.notes || '-';
                const reporter = tx.reported_by?.name || 'Guru';

                return (
                  <View key={`hist-${tx.id || idx}`} style={styles.historyCard}>
                    <View style={styles.historyCardHeader}>
                      <View style={styles.historyStudentCol}>
                        <Text style={styles.historyStudentName} numberOfLines={1}>
                          {sName}
                        </Text>
                        <Text style={styles.historyMetaText}>
                          {dateStr} • Oleh: {reporter}
                        </Text>
                      </View>
                      <View style={styles.historyPointBadge}>
                        <Text style={styles.historyPointText}>{pVal} Poin</Text>
                      </View>
                    </View>

                    <View style={styles.historyCategoryRow}>
                      {Boolean(code) && (
                        <View style={styles.historyCodePill}>
                          <Text style={styles.historyCodeText}>{code}</Text>
                        </View>
                      )}
                      <Text style={styles.historyCategoryName} numberOfLines={2}>
                        {cName}
                      </Text>
                    </View>

                    {Boolean(desc) && (
                      <Text style={styles.historyDescText} numberOfLines={3}>
                        "{desc}"
                      </Text>
                    )}

                    <View style={styles.historyStatusRow}>
                      <View style={[
                        styles.historyStatusPill,
                        tx.status === 'selesai_sanksi' ? styles.statusSelesai : styles.statusAktif
                      ]}>
                        <Text style={styles.historyStatusText}>
                          Status: {tx.status === 'selesai_sanksi' ? 'Selesai Sanksi' : tx.status === 'dirujuk_bk' ? 'Rujukan BK' : 'Tercatat'}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}

        {/* ── SUB-MODAL 1: PICKER SANTRI SEARCHABLE ── */}
        <Modal
          visible={showStudentPicker}
          animationType="slide"
          transparent
          onRequestClose={() => setShowStudentPicker(false)}
        >
          <View style={styles.pickerBackdrop}>
            <View style={styles.pickerSheet}>
              <View style={styles.pickerHeader}>
                <Text style={styles.pickerTitle}>Pilih Siswa / Santri Bimbingan</Text>
                <TouchableOpacity onPress={() => setShowStudentPicker(false)}>
                  <MaterialCommunityIcons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>

              <View style={styles.searchBar}>
                <MaterialCommunityIcons name="magnify" size={20} color="#94A3B8" />
                <TextInput
                  style={styles.searchBarInput}
                  placeholder="Ketik nama santri atau NIS..."
                  placeholderTextColor="#94A3B8"
                  value={studentSearch}
                  onChangeText={setStudentSearch}
                />
              </View>

              <ScrollView style={{ maxHeight: SCREEN_HEIGHT * 0.55 }} showsVerticalScrollIndicator={false}>
                {filteredStudents.length === 0 ? (
                  <View style={{ padding: 24, alignItems: 'center' }}>
                    <Text style={{ color: '#94A3B8', fontSize: 13 }}>Tidak ada santri yang cocok.</Text>
                  </View>
                ) : (
                  filteredStudents.map((st) => {
                    const isSelected = String(st.id) === String(selectedStudentId);
                    const sName = st.full_name || st.nama_lengkap || st.name || 'Santri';
                    const sClass = st.kelas?.nama_kelas || st.class_name || 'Rombel';

                    return (
                      <TouchableOpacity
                        key={`pick-st-${st.id}`}
                        onPress={() => {
                          setSelectedStudentId(String(st.id));
                          setShowStudentPicker(false);
                        }}
                        style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                      >
                        <View style={styles.pickerItemIconWrap}>
                          <MaterialCommunityIcons
                            name="account"
                            size={18}
                            color={isSelected ? '#059669' : '#64748B'}
                          />
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <Text style={[styles.pickerItemName, isSelected && { color: '#047857', fontWeight: '800' }]}>
                            {sName}
                          </Text>
                          <Text style={styles.pickerItemSub}>
                            NIS: {st.nis || '-'} • Kelas: {sClass}
                          </Text>
                        </View>
                        {isSelected && (
                          <MaterialCommunityIcons name="check-circle" size={20} color="#059669" />
                        )}
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* ── SUB-MODAL 2: PICKER 122 PASAL TATA TERTIB TU ── */}
        <Modal
          visible={showCategoryPicker}
          animationType="slide"
          transparent
          onRequestClose={() => setShowCategoryPicker(false)}
        >
          <View style={styles.pickerBackdrop}>
            <View style={styles.pickerSheet}>
              <View style={styles.pickerHeader}>
                <View>
                  <Text style={styles.pickerTitle}>Katalog Tata Tertib Resmi</Text>
                  <Text style={styles.pickerSubTitle}>{categories.length} Pasal Regulasi Berlaku</Text>
                </View>
                <TouchableOpacity onPress={() => setShowCategoryPicker(false)}>
                  <MaterialCommunityIcons name="close" size={22} color="#64748B" />
                </TouchableOpacity>
              </View>

              <View style={styles.searchBar}>
                <MaterialCommunityIcons name="magnify" size={20} color="#94A3B8" />
                <TextInput
                  style={styles.searchBarInput}
                  placeholder={recordType === 'achievement' ? 'Cari kategori prestasi / kebaikan...' : 'Cari kode pasal, nama pelanggaran...'}
                  placeholderTextColor="#94A3B8"
                  value={categorySearch}
                  onChangeText={setCategorySearch}
                />
              </View>

              <ScrollView style={{ maxHeight: SCREEN_HEIGHT * 0.55 }} showsVerticalScrollIndicator={false}>
                {filteredCategories.length === 0 ? (
                  <View style={{ padding: 24, alignItems: 'center' }}>
                    <Text style={{ color: '#94A3B8', fontSize: 13 }}>Tidak ada pasal yang cocok.</Text>
                  </View>
                ) : (
                  filteredCategories.map((cat) => {
                    const isSelected = String(cat.id) === String(selectedCategoryId);

                    return (
                      <TouchableOpacity
                        key={`pick-cat-${cat.id}`}
                        onPress={() => handleSelectCategory(cat)}
                        style={[styles.pickerItem, isSelected && styles.pickerItemActive]}
                      >
                        <View style={[styles.pickerItemIconWrap, { backgroundColor: recordType === 'achievement' ? '#ECFDF5' : '#FEF3C7' }]}>
                          <MaterialCommunityIcons
                            name={recordType === 'achievement' ? 'trophy-outline' : 'alert-circle-outline'}
                            size={18}
                            color={recordType === 'achievement' ? '#059669' : '#D97706'}
                          />
                        </View>
                        <View style={{ flex: 1, marginLeft: 10 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                            {Boolean(cat.code) && (
                              <View style={styles.categoryCodePill}>
                                <Text style={styles.categoryCodeText}>{cat.code}</Text>
                              </View>
                            )}
                            <Text
                              style={[
                                styles.pickerItemName,
                                { flex: 1 },
                                isSelected && { color: '#B45309', fontWeight: '800' },
                              ]}
                              numberOfLines={1}
                            >
                              {cat.name}
                            </Text>
                          </View>
                          <Text style={styles.pickerItemSub} numberOfLines={2}>
                            Bobot: -{cat.point_weight} Poin • {cat.cluster || 'Tata Tertib'}
                            {cat.direct_consequence ? ` • ${cat.direct_consequence}` : ''}
                          </Text>
                        </View>
                        <View style={styles.pointMinusBadge}>
                          <Text style={styles.pointMinusText}>-{cat.point_weight}</Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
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
    backgroundColor: '#F8FAFC',
  },
  topAccent: {
    height: 4,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  headerIconSquircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFBEB',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FDE68A',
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
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContainer: {
    flexDirection: 'row',
    padding: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 8,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#92400E',
    fontWeight: '900',
  },
  scrollContent: {
    flex: 1,
  },
  scrollInner: {
    padding: 16,
    paddingBottom: 40,
  },
  formGroup: {
    marginBottom: 14,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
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
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  pasalCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#B45309',
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectBoxActive: {
    borderColor: '#F59E0B',
    backgroundColor: '#FFFDF9',
  },
  selectInner: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
    gap: 8,
  },
  selectText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#334155',
  },
  twoColRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  textInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 12.5,
    color: '#0F172A',
  },
  textArea: {
    minHeight: 70,
  },
  statusOptionsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  statusPillBtn: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    alignItems: 'center',
  },
  statusPillBtnActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#D97706',
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },
  statusPillTextActive: {
    color: '#92400E',
    fontWeight: '900',
  },
  noticeBox: {
    flexDirection: 'row',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 10,
    gap: 8,
    marginBottom: 16,
    alignItems: 'flex-start',
  },
  noticeText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
    lineHeight: 16,
  },
  submitBtn: {
    borderRadius: 14,
    overflow: 'hidden',
    marginTop: 4,
  },
  submitGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  submitBtnText: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
    marginTop: 12,
  },
  emptyStateText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 280,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  historyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  historyStudentCol: {
    flex: 1,
    marginRight: 8,
  },
  historyStudentName: {
    fontSize: 13.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  historyMetaText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 2,
  },
  historyPointBadge: {
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  historyPointText: {
    fontSize: 11.5,
    fontWeight: '900',
    color: '#E11D48',
  },
  historyCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  historyCodePill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  historyCodeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#475569',
  },
  historyCategoryName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    flex: 1,
  },
  historyDescText: {
    fontSize: 11.5,
    color: '#64748B',
    fontStyle: 'italic',
    marginBottom: 8,
  },
  historyStatusRow: {
    flexDirection: 'row',
  },
  historyStatusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusAktif: {
    backgroundColor: '#FFF7ED',
  },
  statusSelesai: {
    backgroundColor: '#ECFDF5',
  },
  historyStatusText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#475569',
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    maxHeight: SCREEN_HEIGHT * 0.75,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  pickerTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  pickerSubTitle: {
    fontSize: 11,
    fontWeight: '500',
    color: '#64748B',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    gap: 8,
  },
  searchBarInput: {
    flex: 1,
    fontSize: 12.5,
    color: '#0F172A',
    padding: 0,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerItemActive: {
    backgroundColor: '#F0FDF4',
  },
  pickerItemIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerItemName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  pickerItemSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  categoryCodePill: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    marginRight: 6,
  },
  categoryCodeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
  },
  pointMinusBadge: {
    backgroundColor: '#FFF1F2',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pointMinusText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#E11D48',
  },
});

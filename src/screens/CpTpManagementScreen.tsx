import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardSafeModal as Modal } from '../components/KeyboardSafeModal';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../stores/authStore';
import { getApiErrorMessage } from '../services/api';
import { mobileApiService, unwrapApiData } from '../services/mobileApiService';
import { useNavigationHistoryStore } from '../stores/navigationHistoryStore';
import { AppFeedbackModal, FeedbackType } from '../components/AppFeedbackModal';
import {
  isDivisiRole,
  isFoundationRole,
  isPrincipalRole,
  isSuperAdminRole,
  isTeacherRole,
  isTuRole,
} from '../utils/roles';

type TabMode = 'cp' | 'tp';

type CpItem = {
  id: string;
  unit_pendidikan_id?: string;
  tahun_ajaran_id?: string;
  kurikulum_id?: string;
  mata_pelajaran_id?: string;
  kode_cp?: string;
  nama_cp?: string;
  deskripsi?: string;
  fase?: string;
  kelas_target?: string;
  urutan?: number;
  status?: boolean;
  unit_pendidikan?: { id?: string; name?: string; code?: string };
  kurikulum?: { id?: string; nama_kurikulum?: string; kode_kurikulum?: string };
  mata_pelajaran?: { id?: string; nama_mapel?: string; name?: string; kode_mapel?: string };
};

type TpItem = {
  id: string;
  unit_pendidikan_id?: string;
  tahun_ajaran_id?: string;
  kurikulum_id?: string;
  mata_pelajaran_id?: string;
  cp_id?: string;
  kode_tp?: string;
  deskripsi_tp?: string;
  alokasi_waktu_jp?: number;
  urutan?: number;
  status?: boolean;
  capaian_pembelajaran?: { id?: string; kode_cp?: string; nama_cp?: string };
  cp?: { id?: string; kode_cp?: string; nama_cp?: string };
  kurikulum?: { id?: string; nama_kurikulum?: string };
  mata_pelajaran?: { id?: string; nama_mapel?: string; name?: string };
};

export default function CpTpManagementScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const user = useAuthStore((s) => s.user);
  const navigationHistory = useNavigationHistoryStore();

  const roles = user?.roles || [];
  const canManage =
    isTeacherRole(roles) ||
    isPrincipalRole(roles) ||
    isDivisiRole(roles) ||
    isFoundationRole(roles) ||
    isSuperAdminRole(roles) ||
    isTuRole(roles);

  const [activeTab, setActiveTab] = useState<TabMode>('cp');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const [cpList, setCpList] = useState<CpItem[]>([]);
  const [tpList, setTpList] = useState<TpItem[]>([]);

  // Dropdown Options
  const [units, setUnits] = useState<any[]>([]);
  const [tahunAjarans, setTahunAjarans] = useState<any[]>([]);
  const [kurikulums, setKurikulums] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [cpDropdown, setCpDropdown] = useState<CpItem[]>([]);

  // Modal Form
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCp, setEditingCp] = useState<CpItem | null>(null);
  const [editingTp, setEditingTp] = useState<TpItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [cpForm, setCpForm] = useState({
    unit_pendidikan_id: '',
    tahun_ajaran_id: '',
    kurikulum_id: '',
    mata_pelajaran_id: '',
    kode_cp: '',
    nama_cp: '',
    deskripsi: '',
    fase: 'Fase A',
    kelas_target: 'Semua',
    urutan: '1',
    status: true,
  });

  const [tpForm, setTpForm] = useState({
    unit_pendidikan_id: '',
    tahun_ajaran_id: '',
    kurikulum_id: '',
    mata_pelajaran_id: '',
    cp_id: '',
    kode_tp: '',
    deskripsi_tp: '',
    alokasi_waktu_jp: '2',
    urutan: '1',
    status: true,
  });

  const [feedbackModal, setFeedbackModal] = useState<{
    visible: boolean;
    type?: FeedbackType;
    title: string;
    message?: string;
    confirmText?: string;
    cancelText?: string;
    onConfirm?: () => void;
  } | null>(null);

  const handleBack = () => {
    const handled = navigationHistory.goBackDynamic(navigation);
    if (!handled) {
      if (navigation?.canGoBack?.()) {
        navigation.goBack();
      } else {
        navigation?.navigate?.('Beranda');
      }
    }
  };

  const loadOptions = useCallback(async () => {
    try {
      const [uRes, tRes, kRes, sRes, cpDropRes] = await Promise.all([
        mobileApiService.getEducationUnits({ per_page: 50 }).catch(() => null),
        mobileApiService.getAcademicYears().catch(() => null),
        mobileApiService.getKurikulumDropdown().catch(() => null),
        mobileApiService.getSubjectDropdown({ per_page: 100 }).catch(() => null),
        mobileApiService.getLmsCpDropdown({ status: 1 }).catch(() => null),
      ]);

      const extractArr = (res: any) => {
        const d = unwrapApiData<any>(res);
        if (Array.isArray(d)) return d;
        if (Array.isArray(d?.data)) return d.data;
        return [];
      };

      setUnits(extractArr(uRes));
      setTahunAjarans(extractArr(tRes));
      setKurikulums(extractArr(kRes));
      setSubjects(extractArr(sRes));
      setCpDropdown(extractArr(cpDropRes));
    } catch {
      // non-blocking
    }
  }, []);

  const loadList = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const params: Record<string, string | number | boolean | undefined> = { per_page: 50 };
      if (search.trim()) params.search = search.trim();

      const [cpRes, tpRes] = await Promise.all([
        mobileApiService.getLmsCpList(params),
        mobileApiService.getLmsTpList(params),
      ]);

      const extractArr = (res: any) => {
        const d = unwrapApiData<any>(res);
        if (Array.isArray(d)) return d;
        if (Array.isArray(d?.data)) return d.data;
        return [];
      };

      setCpList(extractArr(cpRes));
      setTpList(extractArr(tpRes));
    } catch (err) {
      setFeedbackModal({
        visible: true,
        type: 'error',
        title: 'Gagal Memuat Data CP/TP',
        message: getApiErrorMessage(err, 'Gagal memproses data CP/TP.'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const openCreateModal = () => {
    const defUnit = units[0]?.id ? String(units[0].id) : '';
    const activeTa = tahunAjarans.find((t) => t.is_active) || tahunAjarans[0];
    const defTa = activeTa?.id ? String(activeTa.id) : '';
    const defKur = kurikulums[0]?.id ? String(kurikulums[0].id) : '';
    const defSub = subjects[0]?.id ? String(subjects[0].id) : '';

    if (activeTab === 'cp') {
      setEditingCp(null);
      setCpForm({
        unit_pendidikan_id: defUnit,
        tahun_ajaran_id: defTa,
        kurikulum_id: defKur,
        mata_pelajaran_id: defSub,
        kode_cp: '',
        nama_cp: '',
        deskripsi: '',
        fase: 'Fase A',
        kelas_target: 'Semua',
        urutan: String(cpList.length + 1),
        status: true,
      });
    } else {
      setEditingTp(null);
      const firstCp = cpDropdown[0] || cpList[0];
      setTpForm({
        unit_pendidikan_id: firstCp?.unit_pendidikan_id ? String(firstCp.unit_pendidikan_id) : defUnit,
        tahun_ajaran_id: firstCp?.tahun_ajaran_id ? String(firstCp.tahun_ajaran_id) : defTa,
        kurikulum_id: firstCp?.kurikulum_id ? String(firstCp.kurikulum_id) : defKur,
        mata_pelajaran_id: firstCp?.mata_pelajaran_id ? String(firstCp.mata_pelajaran_id) : defSub,
        cp_id: firstCp?.id ? String(firstCp.id) : '',
        kode_tp: '',
        deskripsi_tp: '',
        alokasi_waktu_jp: '2',
        urutan: String(tpList.length + 1),
        status: true,
      });
    }
    setModalOpen(true);
  };

  const openEditCp = (item: CpItem) => {
    setActiveTab('cp');
    setEditingCp(item);
    setCpForm({
      unit_pendidikan_id: item.unit_pendidikan_id ? String(item.unit_pendidikan_id) : '',
      tahun_ajaran_id: item.tahun_ajaran_id ? String(item.tahun_ajaran_id) : '',
      kurikulum_id: item.kurikulum_id ? String(item.kurikulum_id) : '',
      mata_pelajaran_id: item.mata_pelajaran_id ? String(item.mata_pelajaran_id) : '',
      kode_cp: item.kode_cp || '',
      nama_cp: item.nama_cp || '',
      deskripsi: item.deskripsi || '',
      fase: item.fase || 'Fase A',
      kelas_target: item.kelas_target || 'Semua',
      urutan: String(item.urutan || 1),
      status: item.status !== false,
    });
    setModalOpen(true);
  };

  const openEditTp = (item: TpItem) => {
    setActiveTab('tp');
    setEditingTp(item);
    setTpForm({
      unit_pendidikan_id: item.unit_pendidikan_id ? String(item.unit_pendidikan_id) : '',
      tahun_ajaran_id: item.tahun_ajaran_id ? String(item.tahun_ajaran_id) : '',
      kurikulum_id: item.kurikulum_id ? String(item.kurikulum_id) : '',
      mata_pelajaran_id: item.mata_pelajaran_id ? String(item.mata_pelajaran_id) : '',
      cp_id: item.cp_id ? String(item.cp_id) : '',
      kode_tp: item.kode_tp || '',
      deskripsi_tp: item.deskripsi_tp || '',
      alokasi_waktu_jp: String(item.alokasi_waktu_jp || 2),
      urutan: String(item.urutan || 1),
      status: item.status !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (activeTab === 'cp') {
      if (!cpForm.kurikulum_id || !cpForm.mata_pelajaran_id || !cpForm.kode_cp.trim() || !cpForm.nama_cp.trim()) {
        setFeedbackModal({
          visible: true,
          type: 'warning',
          title: 'Lengkapi Data CP',
          message: 'Kurikulum, Mata Pelajaran, Kode CP, dan Nama CP wajib diisi.',
        });
        return;
      }
      setSubmitting(true);
      try {
        const payload = {
          ...cpForm,
          unit_pendidikan_id: cpForm.unit_pendidikan_id || null,
          tahun_ajaran_id: cpForm.tahun_ajaran_id || null,
          urutan: parseInt(cpForm.urutan, 10) || 1,
        };
        if (editingCp) {
          await mobileApiService.updateLmsCp(editingCp.id, payload);
        } else {
          await mobileApiService.createLmsCp(payload);
        }
        setModalOpen(false);
        loadList(true);
        loadOptions();
      } catch (err) {
        setFeedbackModal({
          visible: true,
          type: 'error',
          title: 'Gagal Menyimpan CP',
          message: getApiErrorMessage(err, 'Gagal memproses data CP/TP.'),
        });
      } finally {
        setSubmitting(false);
      }
    } else {
      if (!tpForm.cp_id || !tpForm.deskripsi_tp.trim()) {
        setFeedbackModal({
          visible: true,
          type: 'warning',
          title: 'Lengkapi Data TP',
          message: 'Capaian Pembelajaran (CP) dan Deskripsi TP wajib diisi.',
        });
        return;
      }
      setSubmitting(true);
      try {
        const payload = {
          ...tpForm,
          unit_pendidikan_id: tpForm.unit_pendidikan_id || null,
          tahun_ajaran_id: tpForm.tahun_ajaran_id || null,
          alokasi_waktu_jp: parseInt(tpForm.alokasi_waktu_jp, 10) || 1,
          urutan: parseInt(tpForm.urutan, 10) || 1,
        };
        if (editingTp) {
          await mobileApiService.updateLmsTp(editingTp.id, payload);
        } else {
          await mobileApiService.createLmsTp(payload);
        }
        setModalOpen(false);
        loadList(true);
      } catch (err) {
        setFeedbackModal({
          visible: true,
          type: 'error',
          title: 'Gagal Menyimpan TP',
          message: getApiErrorMessage(err, 'Gagal memproses data CP/TP.'),
        });
      } finally {
        setSubmitting(false);
      }
    }
  };

  const handleDelete = (type: TabMode, id: string, label: string) => {
    setFeedbackModal({
      visible: true,
      type: 'confirm',
      title: `Hapus ${type === 'cp' ? 'Capaian' : 'Tujuan'} Pembelajaran?`,
      message: `Data "${label}" akan dihapus dari kurikulum.`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      onConfirm: async () => {
        setFeedbackModal(null);
        try {
          if (type === 'cp') {
            await mobileApiService.deleteLmsCp(id);
          } else {
            await mobileApiService.deleteLmsTp(id);
          }
          loadList(true);
          loadOptions();
        } catch (err) {
          setFeedbackModal({
            visible: true,
            type: 'error',
            title: 'Gagal Menghapus',
            message: getApiErrorMessage(err, 'Gagal memproses data CP/TP.'),
          });
        }
      },
    });
  };

  const stats = useMemo(
    () => ({
      totalCp: cpList.length,
      activeCp: cpList.filter((c) => c.status !== false).length,
      totalTp: tpList.length,
    }),
    [cpList, tpList]
  );

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#047857', '#059669', '#0D9488']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}
      >
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.headerIconBtn} onPress={handleBack} activeOpacity={0.8}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerTitleBox}>
            <Text style={styles.headerTitle}>Capaian & Tujuan (CP / TP)</Text>
            <Text style={styles.headerSubtitle}>Fondasi kurikulum untuk Bahan Ajar & Kisi-kisi Ujian</Text>
          </View>
          {canManage && (
            <TouchableOpacity style={styles.headerAddBtn} onPress={openCreateModal} activeOpacity={0.85}>
              <MaterialCommunityIcons name="plus" size={20} color="#047857" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{stats.totalCp}</Text>
            <Text style={styles.statLabel}>Total CP</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{stats.activeCp}</Text>
            <Text style={styles.statLabel}>CP Aktif</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{stats.totalTp}</Text>
            <Text style={styles.statLabel}>Total TP</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Segmented Tabs + Search */}
      <View style={styles.controlsBox}>
        <View style={styles.segmentedContainer}>
          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'cp' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('cp')}
          >
            <MaterialCommunityIcons
              name="book-open-page-variant"
              size={16}
              color={activeTab === 'cp' ? '#FFFFFF' : '#047857'}
            />
            <Text style={[styles.segmentText, activeTab === 'cp' && styles.segmentTextActive]}>
              Capaian (CP)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, activeTab === 'tp' && styles.segmentBtnActive]}
            onPress={() => setActiveTab('tp')}
          >
            <MaterialCommunityIcons
              name="target"
              size={16}
              color={activeTab === 'tp' ? '#FFFFFF' : '#047857'}
            />
            <Text style={[styles.segmentText, activeTab === 'tp' && styles.segmentTextActive]}>
              Tujuan (TP)
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.searchBox}>
          <MaterialCommunityIcons name="magnify" size={20} color="#059669" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={activeTab === 'cp' ? 'Cari kode atau nama CP...' : 'Cari kode atau deskripsi TP...'}
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#059669" />
          <Text style={styles.loadingText}>Memuat data kurikulum...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.listContent, { paddingBottom: Math.max(insets.bottom + 120, 130) }]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadList(true);
              }}
              colors={['#059669']}
            />
          }
        >
          {activeTab === 'cp' ? (
            cpList.length === 0 ? (
              <View style={styles.emptyCard}>
                <MaterialCommunityIcons name="book-open-outline" size={42} color="#10B981" />
                <Text style={styles.emptyTitle}>Belum Ada Capaian Pembelajaran</Text>
                <Text style={styles.emptyDesc}>Tambahkan CP agar TP, Bahan Ajar, dan Kisi-kisi dapat disusun.</Text>
              </View>
            ) : (
              cpList.map((cp) => (
                <View key={cp.id} style={styles.card}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.codeBadge}>
                      <Text style={styles.codeBadgeText}>{cp.kode_cp || 'CP'}</Text>
                    </View>
                    <View style={[styles.statusBadge, cp.status !== false ? styles.statusActive : styles.statusInactive]}>
                      <Text style={[styles.statusText, cp.status !== false ? { color: '#047857' } : { color: '#DC2626' }]}>
                        {cp.status !== false ? 'Aktif' : 'Nonaktif'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitle}>{cp.nama_cp}</Text>
                  {Boolean(cp.deskripsi) && (
                    <Text style={styles.cardDesc} numberOfLines={3}>
                      {cp.deskripsi}
                    </Text>
                  )}

                  <View style={styles.metaRow}>
                    {Boolean(cp.mata_pelajaran?.nama_mapel || cp.mata_pelajaran?.name) && (
                      <View style={styles.metaPill}>
                        <Text style={styles.metaPillText}>
                          {cp.mata_pelajaran?.nama_mapel || cp.mata_pelajaran?.name}
                        </Text>
                      </View>
                    )}
                    {Boolean(cp.fase) && (
                      <View style={styles.metaPill}>
                        <Text style={styles.metaPillText}>
                          {cp.fase} ({cp.kelas_target || 'Semua'})
                        </Text>
                      </View>
                    )}
                  </View>

                  {canManage && (
                    <View style={styles.cardFooter}>
                      <Text style={styles.kurikulumText} numberOfLines={1}>
                        {cp.kurikulum?.nama_kurikulum || 'Kurikulum'}
                      </Text>
                      <View style={styles.actionRow}>
                        <TouchableOpacity onPress={() => openEditCp(cp)} style={styles.miniActionBtn}>
                          <MaterialCommunityIcons name="pencil-outline" size={16} color="#059669" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDelete('cp', cp.id, cp.nama_cp || cp.kode_cp || 'CP')}
                          style={styles.miniActionBtn}
                        >
                          <MaterialCommunityIcons name="trash-can-outline" size={16} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              ))
            )
          ) : tpList.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="target" size={42} color="#10B981" />
              <Text style={styles.emptyTitle}>Belum Ada Tujuan Pembelajaran</Text>
              <Text style={styles.emptyDesc}>Turunkan TP dari Capaian Pembelajaran (CP) yang tersedia.</Text>
            </View>
          ) : (
            tpList.map((tp) => (
              <View key={tp.id} style={styles.card}>
                <View style={styles.cardTopRow}>
                  <View style={styles.codeBadge}>
                    <Text style={styles.codeBadgeText}>{tp.kode_tp || 'TP'}</Text>
                  </View>
                  <View style={styles.metaPill}>
                    <Text style={styles.metaPillText}>{tp.alokasi_waktu_jp || 2} JP</Text>
                  </View>
                </View>

                <Text style={styles.cardTitle}>{tp.deskripsi_tp}</Text>

                {(tp.capaian_pembelajaran?.nama_cp || tp.cp?.nama_cp) && (
                  <View style={styles.cpRefBox}>
                    <MaterialCommunityIcons name="link-variant" size={13} color="#047857" />
                    <Text style={styles.cpRefText} numberOfLines={2}>
                      CP: {tp.capaian_pembelajaran?.nama_cp || tp.cp?.nama_cp}
                    </Text>
                  </View>
                )}

                {canManage && (
                  <View style={styles.cardFooter}>
                    <Text style={styles.kurikulumText} numberOfLines={1}>
                      {tp.mata_pelajaran?.nama_mapel || tp.mata_pelajaran?.name || 'Mata Pelajaran'}
                    </Text>
                    <View style={styles.actionRow}>
                      <TouchableOpacity onPress={() => openEditTp(tp)} style={styles.miniActionBtn}>
                        <MaterialCommunityIcons name="pencil-outline" size={16} color="#059669" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleDelete('tp', tp.id, tp.kode_tp || 'TP')}
                        style={styles.miniActionBtn}
                      >
                        <MaterialCommunityIcons name="trash-can-outline" size={16} color="#DC2626" />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* Form Modal CP / TP */}
      <Modal visible={modalOpen} animationType="slide" transparent onRequestClose={() => setModalOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetBox}>
            <LinearGradient colors={['#047857', '#059669']} style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>
                {activeTab === 'cp'
                  ? editingCp
                    ? 'Edit Capaian Pembelajaran'
                    : 'Tambah Capaian Pembelajaran'
                  : editingTp
                  ? 'Edit Tujuan Pembelajaran'
                  : 'Tambah Tujuan Pembelajaran'}
              </Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </LinearGradient>

            <ScrollView style={{ padding: 16 }}>
              {activeTab === 'cp' ? (
                <>
                  <Text style={styles.inputLabel}>Kurikulum *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    {kurikulums.map((k) => {
                      const active = cpForm.kurikulum_id === String(k.id);
                      return (
                        <TouchableOpacity
                          key={k.id}
                          onPress={() => setCpForm((p) => ({ ...p, kurikulum_id: String(k.id) }))}
                          style={[styles.selectChip, active && styles.selectChipActive]}
                        >
                          <Text style={[styles.selectChipText, active && styles.selectChipTextActive]}>
                            {k.nama_kurikulum || k.kode_kurikulum}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.inputLabel}>Mata Pelajaran *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    {subjects.slice(0, 20).map((s) => {
                      const active = cpForm.mata_pelajaran_id === String(s.id);
                      return (
                        <TouchableOpacity
                          key={s.id}
                          onPress={() => setCpForm((p) => ({ ...p, mata_pelajaran_id: String(s.id) }))}
                          style={[styles.selectChip, active && styles.selectChipActive]}
                        >
                          <Text style={[styles.selectChipText, active && styles.selectChipTextActive]}>
                            {s.nama_mapel || s.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.inputLabel}>Kode CP *</Text>
                  <TextInput
                    value={cpForm.kode_cp}
                    onChangeText={(t) => setCpForm((p) => ({ ...p, kode_cp: t }))}
                    placeholder="Contoh: CP-MTK-01"
                    placeholderTextColor="#94A3B8"
                    style={styles.formInput}
                  />

                  <Text style={styles.inputLabel}>Nama Capaian Pembelajaran *</Text>
                  <TextInput
                    value={cpForm.nama_cp}
                    onChangeText={(t) => setCpForm((p) => ({ ...p, nama_cp: t }))}
                    placeholder="Judul ringkas capaian pembelajaran..."
                    placeholderTextColor="#94A3B8"
                    style={styles.formInput}
                  />

                  <Text style={styles.inputLabel}>Fase & Kelas Target</Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <TextInput
                      value={cpForm.fase}
                      onChangeText={(t) => setCpForm((p) => ({ ...p, fase: t }))}
                      placeholder="Fase A"
                      placeholderTextColor="#94A3B8"
                      style={[styles.formInput, { flex: 1 }]}
                    />
                    <TextInput
                      value={cpForm.kelas_target}
                      onChangeText={(t) => setCpForm((p) => ({ ...p, kelas_target: t }))}
                      placeholder="Kelas 1 / Semua"
                      placeholderTextColor="#94A3B8"
                      style={[styles.formInput, { flex: 1 }]}
                    />
                  </View>

                  <Text style={styles.inputLabel}>Deskripsi CP</Text>
                  <TextInput
                    value={cpForm.deskripsi}
                    onChangeText={(t) => setCpForm((p) => ({ ...p, deskripsi: t }))}
                    placeholder="Uraian lengkap CP..."
                    placeholderTextColor="#94A3B8"
                    multiline
                    numberOfLines={3}
                    style={[styles.formInput, { minHeight: 84, textAlignVertical: 'top' }]}
                  />
                </>
              ) : (
                <>
                  <Text style={styles.inputLabel}>Capaian Pembelajaran (CP Induk) *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    {(cpDropdown.length > 0 ? cpDropdown : cpList).map((cp) => {
                      const active = tpForm.cp_id === String(cp.id);
                      return (
                        <TouchableOpacity
                          key={cp.id}
                          onPress={() =>
                            setTpForm((p) => ({
                              ...p,
                              cp_id: String(cp.id),
                              kurikulum_id: cp.kurikulum_id ? String(cp.kurikulum_id) : p.kurikulum_id,
                              mata_pelajaran_id: cp.mata_pelajaran_id
                                ? String(cp.mata_pelajaran_id)
                                : p.mata_pelajaran_id,
                              unit_pendidikan_id: cp.unit_pendidikan_id
                                ? String(cp.unit_pendidikan_id)
                                : p.unit_pendidikan_id,
                              tahun_ajaran_id: cp.tahun_ajaran_id
                                ? String(cp.tahun_ajaran_id)
                                : p.tahun_ajaran_id,
                            }))
                          }
                          style={[styles.selectChip, active && styles.selectChipActive]}
                        >
                          <Text style={[styles.selectChipText, active && styles.selectChipTextActive]}>
                            [{cp.kode_cp}] {cp.nama_cp}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>

                  <Text style={styles.inputLabel}>Deskripsi Tujuan Pembelajaran *</Text>
                  <TextInput
                    value={tpForm.deskripsi_tp}
                    onChangeText={(t) => setTpForm((p) => ({ ...p, deskripsi_tp: t }))}
                    placeholder="Peserta didik mampu..."
                    placeholderTextColor="#94A3B8"
                    multiline
                    numberOfLines={3}
                    style={[styles.formInput, { minHeight: 90, textAlignVertical: 'top' }]}
                  />

                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Alokasi Waktu (JP)</Text>
                      <TextInput
                        value={tpForm.alokasi_waktu_jp}
                        onChangeText={(t) => setTpForm((p) => ({ ...p, alokasi_waktu_jp: t }))}
                        keyboardType="numeric"
                        style={styles.formInput}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.inputLabel}>Urutan</Text>
                      <TextInput
                        value={tpForm.urutan}
                        onChangeText={(t) => setTpForm((p) => ({ ...p, urutan: t }))}
                        keyboardType="numeric"
                        style={styles.formInput}
                      />
                    </View>
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.sheetFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, submitting && { opacity: 0.6 }]}
                disabled={submitting}
                onPress={handleSave}
              >
                <Text style={styles.submitBtnText}>{submitting ? 'Menyimpan...' : 'Simpan'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {feedbackModal && (
        <AppFeedbackModal
          visible={feedbackModal.visible}
          type={feedbackModal.type}
          title={feedbackModal.title}
          message={feedbackModal.message}
          confirmText={feedbackModal.confirmText}
          cancelText={feedbackModal.cancelText}
          onConfirm={feedbackModal.onConfirm}
          onClose={() => setFeedbackModal(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { paddingHorizontal: 16, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBox: { flex: 1 },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  headerSubtitle: { fontSize: 12, color: '#D1FAE5', marginTop: 2 },
  statsRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  statPill: {
    flex: 1,
    backgroundColor: '#065F46',
    borderWidth: 1,
    borderColor: '#10B981',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  statValue: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  statLabel: { fontSize: 11, color: '#ECFDF5', fontWeight: '600' },
  controlsBox: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
  segmentedContainer: {
    flexDirection: 'row',
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    gap: 6,
  },
  segmentBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  segmentBtnActive: { backgroundColor: '#059669' },
  segmentText: { fontSize: 13, fontWeight: '800', color: '#047857' },
  segmentTextActive: { color: '#FFFFFF' },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#B6F6D9',
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 13, fontWeight: '600', color: '#0F172A' },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  loadingText: { marginTop: 10, fontSize: 13, color: '#64748B', fontWeight: '600' },
  listContent: { padding: 16, paddingBottom: 32, gap: 12 },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D1FAE5',
  },
  emptyTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginTop: 10 },
  emptyDesc: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  codeBadge: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 8,
  },
  codeBadgeText: { fontSize: 11, fontWeight: '800', color: '#047857', fontFamily: 'monospace' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusActive: { backgroundColor: '#D1FAE5' },
  statusInactive: { backgroundColor: '#FEE2E2' },
  statusText: { fontSize: 10, fontWeight: '800' },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', lineHeight: 20 },
  cardDesc: { fontSize: 12, color: '#475569', marginTop: 4, lineHeight: 18 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  metaPill: { backgroundColor: '#F1F5F9', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  metaPillText: { fontSize: 11, fontWeight: '700', color: '#334155' },
  cpRefBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    marginTop: 8,
  },
  cpRefText: { flex: 1, fontSize: 11, fontWeight: '700', color: '#047857' },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  kurikulumText: { flex: 1, fontSize: 11, fontWeight: '700', color: '#64748B', marginRight: 8 },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.6)', justifyContent: 'flex-end' },
  sheetBox: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '88%' },
  sheetHeader: {
    padding: 16,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  inputLabel: { fontSize: 12, fontWeight: '800', color: '#334155', marginBottom: 6 },
  formInput: {
    borderWidth: 2,
    borderColor: '#B6F6D9',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  selectChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginRight: 8,
  },
  selectChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  selectChipText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  selectChipTextActive: { color: '#FFFFFF' },
  sheetFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 16,
    backgroundColor: '#F1F5F9',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  cancelBtn: {
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '800', color: '#334155' },
  submitBtn: {
    paddingHorizontal: 20,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
});


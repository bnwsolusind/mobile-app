import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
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
  isStudentRole,
  isSuperAdminRole,
  isTeacherRole,
  isTuRole,
} from '../utils/roles';

type DiskusiKomentar = {
  id: string;
  diskusi_id?: string;
  parent_id?: string | null;
  user_id?: string;
  nama_pengirim?: string;
  peran_pengirim?: string;
  konten?: string;
  is_solution?: boolean;
  created_at_formatted?: string;
  replies?: DiskusiKomentar[];
};

type DiskusiItem = {
  id: string;
  modul_ajar_id?: string | null;
  modul_ajar?: {
    id: string;
    judul?: string;
    judul_modul?: string;
    kode_modul?: string | null;
  } | null;
  judul: string;
  deskripsi?: string | null;
  kategori?: string;
  is_pinned?: boolean;
  is_closed?: boolean;
  status?: string;
  jumlah_komentar?: number;
  komentar?: DiskusiKomentar[];
  pembuat?: { id?: string; name?: string } | null;
  created_at_formatted?: string;
};

const KATEGORI_OPTIONS = ['Semua', 'Umum', 'Tanya Jawab', 'Tugas', 'Materi', 'Proyek', 'Refleksi'];

const getCategoryColor = (kategori?: string) => {
  switch (kategori) {
    case 'Tanya Jawab':
      return { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' };
    case 'Tugas':
      return { bg: '#FEF3C7', text: '#B45309', border: '#FDE68A' };
    case 'Materi':
      return { bg: '#ECFDF5', text: '#047857', border: '#A7F3D0' };
    case 'Proyek':
      return { bg: '#F5F3FF', text: '#6D28D9', border: '#DDD6FE' };
    case 'Refleksi':
      return { bg: '#FCE7F3', text: '#BE185D', border: '#FBCFE8' };
    default:
      return { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1' };
  }
};

export default function ForumDiskusiScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const user = useAuthStore((s) => s.user);
  const navigationHistory = useNavigationHistoryStore();

  const roles = user?.roles || [];
  const isTeacher = isTeacherRole(roles);
  const isPrincipal = isPrincipalRole(roles);
  const isDivisi = isDivisiRole(roles);
  const isFoundation = isFoundationRole(roles);
  const isSuperAdmin = isSuperAdminRole(roles);
  const isTu = isTuRole(roles);
  const isStudent = isStudentRole(roles);
  const canManage = isTeacher || isPrincipal || isDivisi || isFoundation || isSuperAdmin || isTu;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [items, setItems] = useState<DiskusiItem[]>([]);
  const [modulOptions, setModulOptions] = useState<Array<{ id: string; label: string }>>([]);
  const [search, setSearch] = useState('');
  const [selectedKategori, setSelectedKategori] = useState('Semua');

  // Detail & Komentar Modal
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeDiskusi, setActiveDiskusi] = useState<DiskusiItem | null>(null);
  const [komentarText, setKomentarText] = useState('');
  const [replyTo, setReplyTo] = useState<DiskusiKomentar | null>(null);
  const [sendingComment, setSendingComment] = useState(false);

  // Create / Edit Modal
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DiskusiItem | null>(null);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    modul_ajar_id: '',
    judul: '',
    deskripsi: '',
    kategori: 'Umum',
    status: 'aktif',
    is_pinned: false,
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

  const loadData = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const params: Record<string, string | number | boolean | undefined> = { per_page: 50 };
      if (search.trim()) params.search = search.trim();
      if (selectedKategori !== 'Semua') params.kategori = selectedKategori;

      const [listRes, optRes] = await Promise.all([
        mobileApiService.getLmsDiskusiList(params),
        mobileApiService.getLmsDiskusiOptions().catch(() => null),
      ]);

      const rawList = unwrapApiData<any>(listRes);
      const rows = Array.isArray(rawList)
        ? rawList
        : Array.isArray(rawList?.data)
          ? rawList.data
          : [];
      setItems(rows);

      if (optRes) {
        const opts = unwrapApiData<any>(optRes) || {};
        const moduls = opts.modul_ajar || opts.modul_ajar_options || [];
        if (Array.isArray(moduls)) {
          setModulOptions(
            moduls.map((m: any) => ({
              id: String(m.id),
              label: m.judul_modul || m.judul || m.kode_modul || 'Bahan Ajar',
            }))
          );
        }
      }
    } catch (err) {
      setFeedbackModal({
        visible: true,
        type: 'error',
        title: 'Gagal Memuat Diskusi',
        message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, selectedKategori]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDetail = async (item: DiskusiItem) => {
    setActiveDiskusi(item);
    setDetailModalOpen(true);
    setDetailLoading(true);
    setReplyTo(null);
    setKomentarText('');
    try {
      const res = await mobileApiService.getLmsDiskusiDetail(item.id);
      const data = unwrapApiData<DiskusiItem>(res);
      if (data) setActiveDiskusi(data);
    } catch (err) {
      setFeedbackModal({
        visible: true,
        type: 'error',
        title: 'Gagal Memuat Detail',
        message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
      });
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSendComment = async () => {
    if (!activeDiskusi || !komentarText.trim()) return;
    setSendingComment(true);
    try {
      await mobileApiService.addLmsDiskusiKomentar(activeDiskusi.id, {
        konten: komentarText.trim(),
        parent_id: replyTo?.id || null,
      });
      setKomentarText('');
      setReplyTo(null);
      const res = await mobileApiService.getLmsDiskusiDetail(activeDiskusi.id);
      const updated = unwrapApiData<DiskusiItem>(res);
      if (updated) setActiveDiskusi(updated);
      loadData(true);
    } catch (err) {
      setFeedbackModal({
        visible: true,
        type: 'error',
        title: 'Gagal Mengirim Komentar',
        message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
      });
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = (komentarId: string) => {
    if (!activeDiskusi) return;
    setFeedbackModal({
      visible: true,
      type: 'confirm',
      title: 'Hapus Komentar?',
      message: 'Komentar ini akan dihapus dari forum diskusi.',
      confirmText: 'Hapus',
      cancelText: 'Batal',
      onConfirm: async () => {
        setFeedbackModal(null);
        try {
          await mobileApiService.deleteLmsDiskusiKomentar(activeDiskusi.id, komentarId);
          const res = await mobileApiService.getLmsDiskusiDetail(activeDiskusi.id);
          const updated = unwrapApiData<DiskusiItem>(res);
          if (updated) setActiveDiskusi(updated);
          loadData(true);
        } catch (err) {
          setFeedbackModal({
            visible: true,
            type: 'error',
            title: 'Gagal Menghapus',
            message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
          });
        }
      },
    });
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setFormData({
      modul_ajar_id: modulOptions[0]?.id || '',
      judul: '',
      deskripsi: '',
      kategori: 'Umum',
      status: 'aktif',
      is_pinned: false,
    });
    setFormModalOpen(true);
  };

  const openEditModal = (item: DiskusiItem) => {
    setEditingItem(item);
    setFormData({
      modul_ajar_id: item.modul_ajar_id ? String(item.modul_ajar_id) : '',
      judul: item.judul || '',
      deskripsi: item.deskripsi || '',
      kategori: item.kategori || 'Umum',
      status: item.status || 'aktif',
      is_pinned: Boolean(item.is_pinned),
    });
    setFormModalOpen(true);
  };

  const handleSubmitForm = async () => {
    if (!formData.judul.trim()) {
      setFeedbackModal({
        visible: true,
        type: 'warning',
        title: 'Validasi Form',
        message: 'Judul diskusi wajib diisi.',
      });
      return;
    }
    setFormSubmitting(true);
    try {
      const payload = {
        ...formData,
        modul_ajar_id: formData.modul_ajar_id || null,
      };
      if (editingItem) {
        await mobileApiService.updateLmsDiskusi(editingItem.id, payload);
      } else {
        await mobileApiService.createLmsDiskusi(payload);
      }
      setFormModalOpen(false);
      setFeedbackModal({
        visible: true,
        type: 'success',
        title: editingItem ? 'Diskusi Diperbarui' : 'Diskusi Dibuat',
        message: editingItem
          ? 'Topik diskusi kelas berhasil diperbarui.'
          : 'Topik diskusi kelas baru berhasil dipublikasikan.',
      });
      loadData(true);
    } catch (err) {
      setFeedbackModal({
        visible: true,
        type: 'error',
        title: 'Gagal Menyimpan Diskusi',
        message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
      });
    } finally {
      setFormSubmitting(false);
    }
  };

  const handleTogglePin = async (item: DiskusiItem) => {
    try {
      await mobileApiService.togglePinLmsDiskusi(item.id);
      loadData(true);
    } catch (err) {
      setFeedbackModal({
        visible: true,
        type: 'error',
        title: 'Gagal Mengubah Sematkan',
        message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
      });
    }
  };

  const handleToggleClose = async (item: DiskusiItem) => {
    try {
      await mobileApiService.toggleCloseLmsDiskusi(item.id);
      loadData(true);
    } catch (err) {
      setFeedbackModal({
        visible: true,
        type: 'error',
        title: 'Gagal Mengubah Status',
        message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
      });
    }
  };

  const handleDeleteDiskusi = (item: DiskusiItem) => {
    setFeedbackModal({
      visible: true,
      type: 'confirm',
      title: 'Hapus Topik Diskusi?',
      message: `Topik "${item.judul}" beserta komentarnya akan dihapus.`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      onConfirm: async () => {
        setFeedbackModal(null);
        try {
          await mobileApiService.deleteLmsDiskusi(item.id);
          loadData(true);
        } catch (err) {
          setFeedbackModal({
            visible: true,
            type: 'error',
            title: 'Gagal Menghapus',
            message: getApiErrorMessage(err, 'Gagal memproses forum diskusi.'),
          });
        }
      },
    });
  };

  const stats = useMemo(() => {
    const total = items.length;
    const pinned = items.filter((i) => i.is_pinned).length;
    const open = items.filter((i) => !i.is_closed).length;
    return { total, pinned, open };
  }, [items]);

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
            <Text style={styles.headerTitle}>Forum Diskusi Kelas</Text>
            <Text style={styles.headerSubtitle}>
              {isStudent ? 'Tanya jawab & diskusi materi bersama guru' : 'Kelola topik diskusi & tanya jawab kelas'}
            </Text>
          </View>
          {canManage && (
            <TouchableOpacity style={styles.headerAddBtn} onPress={openCreateModal} activeOpacity={0.85}>
              <MaterialCommunityIcons name="plus" size={20} color="#047857" />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total Topik</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{stats.open}</Text>
            <Text style={styles.statLabel}>Terbuka</Text>
          </View>
          <View style={styles.statPill}>
            <Text style={styles.statValue}>{stats.pinned}</Text>
            <Text style={styles.statLabel}>Disematkan</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Search & Filter */}
      <View style={styles.filterSection}>
        <View style={styles.searchBox}>
          <MaterialCommunityIcons name="magnify" size={20} color="#059669" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari topik diskusi..."
            placeholderTextColor="#94A3B8"
            style={styles.searchInput}
          />
          {Boolean(search) && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <MaterialCommunityIcons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {KATEGORI_OPTIONS.map((kat) => {
            const active = selectedKategori === kat;
            return (
              <TouchableOpacity
                key={kat}
                onPress={() => setSelectedKategori(kat)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{kat}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#059669" />
          <Text style={styles.loadingText}>Memuat forum diskusi...</Text>
        </View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadData(true);
              }}
              colors={['#059669']}
            />
          }
        >
          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="forum-outline" size={44} color="#10B981" />
              <Text style={styles.emptyTitle}>Belum Ada Topik Diskusi</Text>
              <Text style={styles.emptyDesc}>
                {canManage
                  ? 'Tekan tombol + di kanan atas untuk memulai topik diskusi kelas baru.'
                  : 'Belum ada diskusi aktif untuk kelas Anda saat ini.'}
              </Text>
            </View>
          ) : (
            items.map((item) => {
              const cat = getCategoryColor(item.kategori);
              return (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.card, item.is_pinned && styles.cardPinned]}
                  onPress={() => openDetail(item)}
                  activeOpacity={0.85}
                >
                  <View style={styles.cardTopRow}>
                    <View style={styles.badgeGroup}>
                      {item.is_pinned && (
                        <View style={styles.pinBadge}>
                          <MaterialCommunityIcons name="pin" size={12} color="#B45309" />
                          <Text style={styles.pinBadgeText}>Disematkan</Text>
                        </View>
                      )}
                      <View style={[styles.catBadge, { backgroundColor: cat.bg, borderColor: cat.border }]}>
                        <Text style={[styles.catBadgeText, { color: cat.text }]}>{item.kategori || 'Umum'}</Text>
                      </View>
                      {item.is_closed && (
                        <View style={styles.closedBadge}>
                          <MaterialCommunityIcons name="lock" size={11} color="#DC2626" />
                          <Text style={styles.closedBadgeText}>Ditutup</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.timeText}>{item.created_at_formatted || ''}</Text>
                  </View>

                  <Text style={styles.cardTitle}>{item.judul}</Text>
                  {Boolean(item.modul_ajar?.judul_modul || item.modul_ajar?.judul) && (
                    <View style={styles.modulTag}>
                      <MaterialCommunityIcons name="book-open-variant" size={13} color="#047857" />
                      <Text style={styles.modulTagText} numberOfLines={1}>
                        {item.modul_ajar?.judul_modul || item.modul_ajar?.judul}
                      </Text>
                    </View>
                  )}
                  {Boolean(item.deskripsi) && (
                    <Text style={styles.cardDesc} numberOfLines={2}>
                      {item.deskripsi}
                    </Text>
                  )}

                  <View style={styles.cardFooter}>
                    <View style={styles.authorRow}>
                      <MaterialCommunityIcons name="account-circle-outline" size={16} color="#64748B" />
                      <Text style={styles.authorText}>{item.pembuat?.name || 'Guru'}</Text>
                      <View style={styles.dot} />
                      <MaterialCommunityIcons name="comment-text-outline" size={15} color="#059669" />
                      <Text style={styles.commentCountText}>{item.jumlah_komentar ?? 0} Komentar</Text>
                    </View>

                    {canManage && (
                      <View style={styles.actionRow}>
                        <TouchableOpacity onPress={() => handleTogglePin(item)} style={styles.miniActionBtn}>
                          <MaterialCommunityIcons
                            name={item.is_pinned ? 'pin-off' : 'pin'}
                            size={16}
                            color="#D97706"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleToggleClose(item)} style={styles.miniActionBtn}>
                          <MaterialCommunityIcons
                            name={item.is_closed ? 'lock-open-outline' : 'lock-outline'}
                            size={16}
                            color="#0284C7"
                          />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => openEditModal(item)} style={styles.miniActionBtn}>
                          <MaterialCommunityIcons name="pencil-outline" size={16} color="#059669" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDeleteDiskusi(item)} style={styles.miniActionBtn}>
                          <MaterialCommunityIcons name="trash-can-outline" size={16} color="#DC2626" />
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Detail & Thread Modal */}
      <Modal visible={detailModalOpen} animationType="slide" onRequestClose={() => setDetailModalOpen(false)}>
        <KeyboardAvoidingView
          style={styles.modalContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <LinearGradient
            colors={['#047857', '#059669']}
            style={[styles.modalHeader, { paddingTop: Math.max(insets.top, 12) + 8 }]}
          >
            <TouchableOpacity style={styles.headerIconBtn} onPress={() => setDetailModalOpen(false)}>
              <MaterialCommunityIcons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalHeaderTitle} numberOfLines={1}>
                {activeDiskusi?.judul || 'Detail Diskusi'}
              </Text>
              <Text style={styles.modalHeaderSub}>
                {activeDiskusi?.kategori || 'Umum'} • {activeDiskusi?.pembuat?.name || 'Guru'}
              </Text>
            </View>
          </LinearGradient>

          <ScrollView style={styles.modalBody} contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
            {activeDiskusi?.modul_ajar && (
              <View style={[styles.modulTag, { marginBottom: 10 }]}>
                <MaterialCommunityIcons name="book-open-variant" size={14} color="#047857" />
                <Text style={styles.modulTagText}>
                  {activeDiskusi.modul_ajar.judul_modul || activeDiskusi.modul_ajar.judul}
                </Text>
              </View>
            )}
            <Text style={styles.detailTitle}>{activeDiskusi?.judul}</Text>
            {Boolean(activeDiskusi?.deskripsi) && (
              <Text style={styles.detailDesc}>{activeDiskusi?.deskripsi}</Text>
            )}

            <View style={styles.divider} />
            <Text style={styles.sectionLabel}>
              Komentar & Tanggapan ({activeDiskusi?.komentar?.length ?? activeDiskusi?.jumlah_komentar ?? 0})
            </Text>

            {detailLoading ? (
              <ActivityIndicator color="#059669" style={{ marginVertical: 20 }} />
            ) : !activeDiskusi?.komentar || activeDiskusi.komentar.length === 0 ? (
              <Text style={styles.emptyCommentText}>Belum ada tanggapan. Jadilah yang pertama berkomentar.</Text>
            ) : (
              activeDiskusi.komentar.map((k) => (
                <View key={k.id} style={styles.commentCard}>
                  <View style={styles.commentHeader}>
                    <View style={styles.commentAuthorRow}>
                      <Text style={styles.commentAuthor}>{k.nama_pengirim || 'Pengguna'}</Text>
                      <View
                        style={[
                          styles.rolePill,
                          k.peran_pengirim === 'Guru' ? styles.rolePillGuru : styles.rolePillSiswa,
                        ]}
                      >
                        <Text
                          style={[
                            styles.rolePillText,
                            k.peran_pengirim === 'Guru' ? { color: '#047857' } : { color: '#1D4ED8' },
                          ]}
                        >
                          {k.peran_pengirim || 'Guru'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.commentTime}>{k.created_at_formatted || ''}</Text>
                  </View>
                  <Text style={styles.commentBody}>{k.konten}</Text>
                  <View style={styles.commentActions}>
                    {!activeDiskusi.is_closed && (
                      <TouchableOpacity onPress={() => setReplyTo(k)}>
                        <Text style={styles.replyBtnText}>Balas</Text>
                      </TouchableOpacity>
                    )}
                    {(canManage || String(k.user_id) === String(user?.id)) && (
                      <TouchableOpacity onPress={() => handleDeleteComment(k.id)}>
                        <Text style={styles.deleteBtnText}>Hapus</Text>
                      </TouchableOpacity>
                    )}
                  </View>

                  {Array.isArray(k.replies) && k.replies.length > 0 && (
                    <View style={styles.repliesContainer}>
                      {k.replies.map((rep) => (
                        <View key={rep.id} style={styles.replyCard}>
                          <View style={styles.commentHeader}>
                            <Text style={styles.commentAuthor}>
                              {rep.nama_pengirim} ({rep.peran_pengirim || 'Pengguna'})
                            </Text>
                            <Text style={styles.commentTime}>{rep.created_at_formatted || ''}</Text>
                          </View>
                          <Text style={styles.commentBody}>{rep.konten}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))
            )}
          </ScrollView>

          {!activeDiskusi?.is_closed ? (
            <View style={[styles.commentComposer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              {replyTo && (
                <View style={styles.replyBanner}>
                  <Text style={styles.replyBannerText} numberOfLines={1}>
                    Membalas {replyTo.nama_pengirim}: "{replyTo.konten}"
                  </Text>
                  <TouchableOpacity onPress={() => setReplyTo(null)}>
                    <MaterialCommunityIcons name="close" size={16} color="#64748B" />
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.composerRow}>
                <TextInput
                  value={komentarText}
                  onChangeText={setKomentarText}
                  placeholder="Tulis komentar atau pertanyaan..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  style={styles.composerInput}
                />
                <TouchableOpacity
                  style={[styles.sendBtn, (!komentarText.trim() || sendingComment) && { opacity: 0.5 }]}
                  disabled={!komentarText.trim() || sendingComment}
                  onPress={handleSendComment}
                >
                  {sendingComment ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.closedNotice, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              <MaterialCommunityIcons name="lock" size={16} color="#DC2626" />
              <Text style={styles.closedNoticeText}>Diskusi ini telah ditutup oleh guru/pengelola.</Text>
            </View>
          )}
        </KeyboardAvoidingView>
      </Modal>

      {/* Create / Edit Modal */}
      <Modal visible={formModalOpen} animationType="slide" transparent onRequestClose={() => setFormModalOpen(false)}>
        <View style={styles.sheetBackdrop}>
          <View style={styles.sheetBox}>
            <LinearGradient colors={['#047857', '#059669']} style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{editingItem ? 'Edit Topik Diskusi' : 'Buat Topik Diskusi'}</Text>
              <TouchableOpacity onPress={() => setFormModalOpen(false)}>
                <MaterialCommunityIcons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </LinearGradient>

            <ScrollView style={{ padding: 16 }}>
              <Text style={styles.inputLabel}>Judul Diskusi *</Text>
              <TextInput
                value={formData.judul}
                onChangeText={(t) => setFormData((p) => ({ ...p, judul: t }))}
                placeholder="Contoh: Tanya Jawab Bab 1 Pecahan"
                placeholderTextColor="#94A3B8"
                style={styles.formInput}
              />

              <Text style={styles.inputLabel}>Kategori</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                {KATEGORI_OPTIONS.filter((k) => k !== 'Semua').map((kat) => {
                  const active = formData.kategori === kat;
                  return (
                    <TouchableOpacity
                      key={kat}
                      onPress={() => setFormData((p) => ({ ...p, kategori: kat }))}
                      style={[styles.filterChip, active && styles.filterChipActive, { marginRight: 8 }]}
                    >
                      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{kat}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {modulOptions.length > 0 && (
                <>
                  <Text style={styles.inputLabel}>Bahan Ajar Terkait (Opsional)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
                    <TouchableOpacity
                      onPress={() => setFormData((p) => ({ ...p, modul_ajar_id: '' }))}
                      style={[styles.filterChip, !formData.modul_ajar_id && styles.filterChipActive, { marginRight: 8 }]}
                    >
                      <Text style={[styles.filterChipText, !formData.modul_ajar_id && styles.filterChipTextActive]}>
                        Umum (Tanpa Modul)
                      </Text>
                    </TouchableOpacity>
                    {modulOptions.slice(0, 12).map((m) => {
                      const active = formData.modul_ajar_id === m.id;
                      return (
                        <TouchableOpacity
                          key={m.id}
                          onPress={() => setFormData((p) => ({ ...p, modul_ajar_id: m.id }))}
                          style={[styles.filterChip, active && styles.filterChipActive, { marginRight: 8 }]}
                        >
                          <Text style={[styles.filterChipText, active && styles.filterChipTextActive]} numberOfLines={1}>
                            {m.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              <Text style={styles.inputLabel}>Deskripsi / Pemantik Diskusi</Text>
              <TextInput
                value={formData.deskripsi}
                onChangeText={(t) => setFormData((p) => ({ ...p, deskripsi: t }))}
                placeholder="Tuliskan pertanyaan pemantik atau instruksi diskusi..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={4}
                style={[styles.formInput, { minHeight: 96, textAlignVertical: 'top' }]}
              />

              <TouchableOpacity
                style={styles.pinToggleRow}
                onPress={() => setFormData((p) => ({ ...p, is_pinned: !p.is_pinned }))}
              >
                <MaterialCommunityIcons
                  name={formData.is_pinned ? 'checkbox-marked' : 'checkbox-blank-outline'}
                  size={22}
                  color="#059669"
                />
                <Text style={styles.pinToggleText}>Sematkan (Pin) di paling atas daftar diskusi</Text>
              </TouchableOpacity>
            </ScrollView>

            <View style={styles.sheetFooter}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setFormModalOpen(false)}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, formSubmitting && { opacity: 0.6 }]}
                disabled={formSubmitting}
                onPress={handleSubmitForm}
              >
                <Text style={styles.submitBtnText}>{formSubmitting ? 'Menyimpan...' : 'Simpan'}</Text>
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
  filterSection: { paddingHorizontal: 16, paddingTop: 12, gap: 10 },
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
  chipRow: { gap: 8, paddingBottom: 6 },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  filterChipActive: { backgroundColor: '#059669', borderColor: '#059669' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },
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
  emptyDesc: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 4, lineHeight: 18 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
  },
  cardPinned: { borderColor: '#FCD34D', backgroundColor: '#FFFDF5' },
  cardTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badgeGroup: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  pinBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pinBadgeText: { fontSize: 10, fontWeight: '800', color: '#B45309' },
  catBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
  catBadgeText: { fontSize: 10, fontWeight: '800' },
  closedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  closedBadgeText: { fontSize: 10, fontWeight: '800', color: '#DC2626' },
  timeText: { fontSize: 11, color: '#94A3B8', fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  modulTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  modulTagText: { fontSize: 11, fontWeight: '700', color: '#047857' },
  cardDesc: { fontSize: 12, color: '#475569', marginTop: 6, lineHeight: 18 },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  authorText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: '#CBD5E1', marginHorizontal: 2 },
  commentCountText: { fontSize: 11, fontWeight: '700', color: '#059669' },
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
  modalContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  modalHeader: { paddingHorizontal: 16, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalHeaderTitle: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  modalHeaderSub: { fontSize: 12, color: '#D1FAE5', marginTop: 2 },
  modalBody: { flex: 1 },
  detailTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  detailDesc: { fontSize: 13, color: '#334155', marginTop: 8, lineHeight: 20 },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 16 },
  sectionLabel: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 10 },
  emptyCommentText: { fontSize: 12, color: '#64748B', fontStyle: 'italic', textAlign: 'center', marginVertical: 16 },
  commentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  commentHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  commentAuthorRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  commentAuthor: { fontSize: 12, fontWeight: '800', color: '#0F172A' },
  rolePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  rolePillGuru: { backgroundColor: '#D1FAE5' },
  rolePillSiswa: { backgroundColor: '#DBEAFE' },
  rolePillText: { fontSize: 10, fontWeight: '800' },
  commentTime: { fontSize: 10, color: '#94A3B8' },
  commentBody: { fontSize: 13, color: '#334155', lineHeight: 19 },
  commentActions: { flexDirection: 'row', gap: 14, marginTop: 8 },
  replyBtnText: { fontSize: 11, fontWeight: '700', color: '#059669' },
  deleteBtnText: { fontSize: 11, fontWeight: '700', color: '#DC2626' },
  repliesContainer: { marginTop: 10, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: '#A7F3D0', gap: 8 },
  replyCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 8 },
  commentComposer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 8,
  },
  replyBannerText: { flex: 1, fontSize: 11, color: '#047857', fontWeight: '600' },
  composerRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 100,
    backgroundColor: '#F8FAFC',
    borderWidth: 2,
    borderColor: '#B6F6D9',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#FECACA',
  },
  closedNoticeText: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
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
  pinToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  pinToggleText: { fontSize: 13, fontWeight: '600', color: '#334155' },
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


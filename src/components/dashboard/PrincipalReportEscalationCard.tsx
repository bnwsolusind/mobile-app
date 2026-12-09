import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardSafeModal as Modal } from '../KeyboardSafeModal';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { mobileApiService } from '../../services/mobileApiService';
import AppFeedbackModal from '../AppFeedbackModal';

interface Props {
  unitId?: string | null;
  unitName?: string;
}

const TARGET_OPTIONS = [
  { value: 'divisi_pendidikan', label: 'Divisi Pendidikan' },
  { value: 'pengurus_yayasan', label: 'Pengurus Yayasan' },
  { value: 'keduanya', label: 'Divisi & Yayasan' },
];

const KATEGORI_OPTIONS = [
  'Laporan Bulanan Unit',
  'Laporan Kinerja Manajerial',
  'Eskalasi SDM & Guru',
  'Eskalasi Kedisiplinan / BK',
  'Pengajuan Program / Sarpras',
];

const PRIORITAS_OPTIONS = [
  { value: 'normal', label: 'Normal' },
  { value: 'penting', label: 'Penting' },
  { value: 'mendesak', label: 'Mendesak' },
];

const BULAN_LABELS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function getStatusBadgeStyle(status?: string) {
  const s = String(status || 'menunggu').toLowerCase();
  if (s === 'disetujui') {
    return { label: 'Disetujui', bg: '#ECFDF5', border: '#A7F3D0', text: '#047857' };
  }
  if (s === 'revisi') {
    return { label: 'Perlu Revisi', bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' };
  }
  if (s === 'draf') {
    return { label: 'Draf', bg: '#F1F5F9', border: '#CBD5E1', text: '#475569' };
  }
  return { label: 'Menunggu Reviu', bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' };
}

function resolveTargetLabel(target?: string) {
  return TARGET_OPTIONS.find((t) => t.value === target)?.label || 'Divisi Pendidikan';
}

export default function PrincipalReportEscalationCard({ unitId, unitName }: Props) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [detailItem, setDetailItem] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: 'success' | 'error' | 'info' | 'warning';
    title: string;
    message: string;
  } | null>(null);

  const now = new Date();
  const [judul, setJudul] = useState('');
  const [kategori, setKategori] = useState(KATEGORI_OPTIONS[0]);
  const [target, setTarget] = useState('divisi_pendidikan');
  const [prioritas, setPrioritas] = useState('normal');
  const [bulan, setBulan] = useState(now.getMonth() + 1);
  const [tahun, setTahun] = useState(String(now.getFullYear()));
  const [ringkasan, setRingkasan] = useState('');
  const [tindakLanjut, setTindakLanjut] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApiService.getUnitReports({
        unit_id: unitId || undefined,
      });
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setItems(list);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [unitId]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const filteredItems = useMemo(() => {
    if (statusFilter === 'all') return items;
    return items.filter((item) => String(item.status_validasi || 'menunggu').toLowerCase() === statusFilter);
  }, [items, statusFilter]);

  const counts = useMemo(() => {
    return items.reduce(
      (acc, item) => {
        const s = String(item.status_validasi || 'menunggu').toLowerCase();
        acc.all += 1;
        if (s === 'disetujui') acc.disetujui += 1;
        else if (s === 'revisi') acc.revisi += 1;
        else acc.menunggu += 1;
        return acc;
      },
      { all: 0, menunggu: 0, revisi: 0, disetujui: 0 }
    );
  }, [items]);

  const openCreateModal = () => {
    setEditingItem(null);
    setJudul('');
    setKategori(KATEGORI_OPTIONS[0]);
    setTarget('divisi_pendidikan');
    setPrioritas('normal');
    setBulan(now.getMonth() + 1);
    setTahun(String(now.getFullYear()));
    setRingkasan('');
    setTindakLanjut('');
    setFormOpen(true);
  };

  const openEditModal = (row: any) => {
    setEditingItem(row);
    setJudul(row.judul || row.judul_laporan || '');
    setKategori(row.kategori_laporan || KATEGORI_OPTIONS[0]);
    setTarget(row.data_tambahan?.target_penerima || 'divisi_pendidikan');
    setPrioritas(row.data_tambahan?.prioritas || 'normal');
    setBulan(Number(row.bulan || now.getMonth() + 1));
    setTahun(String(row.tahun || now.getFullYear()));
    setRingkasan(row.ringkasan_laporan || '');
    setTindakLanjut(row.tindak_lanjut || '');
    setFormOpen(true);
  };

  const handleSubmit = async () => {
    if (!judul.trim() || !ringkasan.trim()) {
      setFeedback({
        visible: true,
        type: 'warning',
        title: 'Data Belum Lengkap',
        message: 'Judul laporan dan ringkasan isi laporan wajib diisi.',
      });
      return;
    }

    setSaving(true);
    const bulanLabel = BULAN_LABELS[bulan - 1] || String(bulan);
    const payload = {
      unit_id: unitId || undefined,
      judul_laporan: judul.trim(),
      kategori_laporan: kategori,
      periode: `${bulanLabel} ${tahun}`,
      bulan: Number(bulan),
      tahun: Number(tahun),
      ringkasan_laporan: ringkasan.trim(),
      tindak_lanjut: tindakLanjut.trim() || null,
      status_validasi: 'menunggu',
      data_tambahan: {
        target_penerima: target,
        prioritas,
        unit_name: unitName || undefined,
      },
    };

    try {
      if (editingItem?.id) {
        await mobileApiService.updateUnitReport(editingItem.id, payload);
        setFeedback({
          visible: true,
          type: 'success',
          title: 'Laporan Dikirim Ulang',
          message: 'Perbaikan laporan unit berhasil dikirim ke Divisi Pendidikan / Pengurus Yayasan.',
        });
      } else {
        await mobileApiService.createUnitReport(payload);
        setFeedback({
          visible: true,
          type: 'success',
          title: 'Laporan Terkirim',
          message: 'Laporan unit berhasil dikirim dan notifikasi telah diteruskan ke tujuan.',
        });
      }
      setFormOpen(false);
      loadReports();
    } catch (err: any) {
      setFeedback({
        visible: true,
        type: 'error',
        title: 'Gagal Mengirim',
        message: err?.response?.data?.message || 'Terjadi kesalahan saat menyimpan laporan.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.sectionContainer}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={styles.iconBox}>
            <MaterialCommunityIcons name="send-check-outline" size={20} color="#FFFFFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>Laporan & Eskalasi ke Divisi / Yayasan</Text>
            <Text style={styles.sectionSub}>
              Kirim laporan bulanan unit & pantau status reviu ({items.length})
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            onPress={loadReports}
            activeOpacity={0.8}
            style={styles.refreshBtn}
            accessibilityLabel="Segarkan laporan unit"
          >
            <MaterialCommunityIcons name="refresh" size={18} color="#0284C7" />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={openCreateModal}
            activeOpacity={0.85}
            style={styles.addBtn}
            accessibilityLabel="Kirim laporan baru"
          >
            <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Kirim</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {[
          { key: 'all', label: `Semua (${counts.all})` },
          { key: 'menunggu', label: `Menunggu (${counts.menunggu})` },
          { key: 'revisi', label: `Revisi (${counts.revisi})` },
          { key: 'disetujui', label: `Disetujui (${counts.disetujui})` },
        ].map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setStatusFilter(tab.key)}
              activeOpacity={0.8}
              style={[styles.filterPill, active && styles.filterPillActive]}
            >
              <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Content */}
      {loading ? (
        <View style={styles.centerWrap}>
          <ActivityIndicator size="small" color="#059669" />
          <Text style={styles.mutedText}>Memuat laporan unit...</Text>
        </View>
      ) : filteredItems.length === 0 ? (
        <View style={styles.emptyBox}>
          <MaterialCommunityIcons name="file-document-outline" size={28} color="#94A3B8" />
          <Text style={styles.emptyTitle}>Belum Ada Laporan</Text>
          <Text style={styles.emptySub}>
            Tekan tombol "+ Kirim" di atas untuk mengirim laporan atau eskalasi ke Divisi Pendidikan / Pengurus Yayasan.
          </Text>
        </View>
      ) : (
        <View style={styles.listWrap}>
          {filteredItems.slice(0, 6).map((row) => {
            const badge = getStatusBadgeStyle(row.status_validasi);
            const target = row.data_tambahan?.target_penerima || 'divisi_pendidikan';
            const prior = row.data_tambahan?.prioritas || 'normal';
            return (
              <TouchableOpacity
                key={row.id}
                activeOpacity={0.85}
                onPress={() => setDetailItem(row)}
                style={styles.reportCard}
              >
                <View style={styles.reportTopRow}>
                  <Text style={styles.kodeText}>{row.kode_laporan}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg, borderColor: badge.border }]}>
                    <Text style={[styles.statusBadgeText, { color: badge.text }]}>{badge.label}</Text>
                  </View>
                </View>

                <Text numberOfLines={2} style={styles.reportTitle}>
                  {row.judul || row.judul_laporan}
                </Text>

                <View style={styles.metaChipRow}>
                  <View style={styles.targetChip}>
                    <Text style={styles.targetChipText}>{resolveTargetLabel(target)}</Text>
                  </View>
                  <Text style={styles.metaText}>{row.kategori_laporan}</Text>
                  {prior === 'mendesak' && (
                    <View style={[styles.targetChip, { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' }]}>
                      <Text style={[styles.targetChipText, { color: '#B91C1C' }]}>Mendesak</Text>
                    </View>
                  )}
                </View>

                {row.catatan_divisi ? (
                  <Text numberOfLines={2} style={styles.noteText}>
                    Catatan: {row.catatan_divisi}
                  </Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      )}

      {/* Modal Form Kirim / Revisi Laporan */}
      <Modal visible={formOpen} transparent animationType="slide" onRequestClose={() => !saving && setFormOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>
                  {editingItem ? 'Perbaiki & Kirim Ulang' : 'Kirim Laporan / Eskalasi'}
                </Text>
                <Text style={styles.modalSub}>
                  Terkirim langsung ke database & notifikasi Divisi / Yayasan
                </Text>
              </View>
              <TouchableOpacity onPress={() => !saving && setFormOpen(false)} style={styles.closeIconBtn}>
                <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} contentContainerStyle={{ paddingBottom: 16 }}>
              <Text style={styles.fieldLabel}>Judul Laporan / Eskalasi *</Text>
              <TextInput
                value={judul}
                onChangeText={setJudul}
                placeholder="Contoh: Laporan Kinerja Unit Bulan Ini"
                placeholderTextColor="#94A3B8"
                style={styles.textInput}
              />

              <Text style={styles.fieldLabel}>Tujuan Pengiriman</Text>
              <View style={styles.chipGroup}>
                {TARGET_OPTIONS.map((opt) => {
                  const active = target === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setTarget(opt.value)}
                      style={[styles.selectChip, active && styles.selectChipActive]}
                    >
                      <Text style={[styles.selectChipText, active && styles.selectChipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Kategori Laporan</Text>
              <View style={styles.chipGroup}>
                {KATEGORI_OPTIONS.map((opt) => {
                  const active = kategori === opt;
                  return (
                    <TouchableOpacity
                      key={opt}
                      onPress={() => setKategori(opt)}
                      style={[styles.selectChip, active && styles.selectChipActive]}
                    >
                      <Text style={[styles.selectChipText, active && styles.selectChipTextActive]}>
                        {opt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Prioritas</Text>
              <View style={styles.chipGroup}>
                {PRIORITAS_OPTIONS.map((opt) => {
                  const active = prioritas === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setPrioritas(opt.value)}
                      style={[styles.selectChip, active && styles.selectChipActive]}
                    >
                      <Text style={[styles.selectChipText, active && styles.selectChipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Ringkasan & Isi Laporan *</Text>
              <TextInput
                value={ringkasan}
                onChangeText={setRingkasan}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                placeholder="Tuliskan capaian unit, kondisi kehadiran guru/siswa, atau kendala..."
                placeholderTextColor="#94A3B8"
                style={[styles.textInput, styles.textArea]}
              />

              <Text style={styles.fieldLabel}>Usulan Tindak Lanjut (Opsional)</Text>
              <TextInput
                value={tindakLanjut}
                onChangeText={setTindakLanjut}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                placeholder="Rekomendasi atau dukungan yang dibutuhkan..."
                placeholderTextColor="#94A3B8"
                style={[styles.textInput, { minHeight: 68 }]}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                disabled={saving}
                onPress={() => setFormOpen(false)}
                style={styles.cancelBtn}
              >
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                onPress={handleSubmit}
                style={styles.submitBtn}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    {editingItem ? 'Kirim Ulang' : 'Kirim Laporan'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Detail Laporan */}
      <Modal visible={Boolean(detailItem)} transparent animationType="fade" onRequestClose={() => setDetailItem(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle} numberOfLines={2}>
                  {detailItem?.judul || detailItem?.judul_laporan || 'Detail Laporan'}
                </Text>
                <Text style={styles.modalSub}>
                  {detailItem?.kode_laporan} • {detailItem?.periode}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDetailItem(null)} style={styles.closeIconBtn}>
                <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} contentContainerStyle={{ paddingBottom: 16 }}>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Tujuan & Kategori</Text>
                <Text style={styles.detailValue}>
                  {resolveTargetLabel(detailItem?.data_tambahan?.target_penerima)} — {detailItem?.kategori_laporan}
                </Text>
              </View>

              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Ringkasan Laporan</Text>
                <Text style={styles.detailValue}>{detailItem?.ringkasan_laporan || '-'}</Text>
              </View>

              {detailItem?.tindak_lanjut ? (
                <View style={styles.detailBox}>
                  <Text style={styles.detailLabel}>Usulan Tindak Lanjut</Text>
                  <Text style={styles.detailValue}>{detailItem.tindak_lanjut}</Text>
                </View>
              ) : null}

              <View style={[styles.detailBox, { backgroundColor: '#F8FAFC' }]}>
                <Text style={styles.detailLabel}>Catatan Tanggapan Divisi / Yayasan</Text>
                <Text style={styles.detailValue}>
                  {detailItem?.catatan_divisi || 'Belum ada catatan tanggapan.'}
                </Text>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity onPress={() => setDetailItem(null)} style={styles.cancelBtn}>
                <Text style={styles.cancelBtnText}>Tutup</Text>
              </TouchableOpacity>
              {detailItem && ['revisi', 'draf', 'menunggu'].includes(String(detailItem.status_validasi || '').toLowerCase()) && (
                <TouchableOpacity
                  onPress={() => {
                    const targetRow = detailItem;
                    setDetailItem(null);
                    openEditModal(targetRow);
                  }}
                  style={styles.submitBtn}
                >
                  <Text style={styles.submitBtnText}>Perbaiki / Kirim Ulang</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {feedback && (
        <AppFeedbackModal
          visible={feedback.visible}
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: '#6EE7B7',
    padding: 16,
    marginTop: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  sectionSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  refreshBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  filterRow: {
    gap: 8,
    paddingBottom: 10,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  filterPillActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  filterPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#065F46',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  centerWrap: {
    paddingVertical: 20,
    alignItems: 'center',
    gap: 6,
  },
  mutedText: {
    fontSize: 12,
    color: '#64748B',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 12,
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#334155',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 11.5,
    color: '#64748B',
    textAlign: 'center',
  },
  listWrap: {
    gap: 10,
  },
  reportCard: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#B6F6D9',
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 6,
  },
  reportTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kodeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#047857',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  reportTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  metaChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  targetChip: {
    backgroundColor: '#ECFEFF',
    borderWidth: 1,
    borderColor: '#A5F3FC',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  targetChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0E7490',
  },
  metaText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  noteText: {
    fontSize: 11.5,
    color: '#475569',
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#6EE7B7',
    overflow: 'hidden',
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#059669',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalSub: {
    fontSize: 11,
    color: '#D1FAE5',
    marginTop: 2,
  },
  closeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
    marginBottom: 6,
    marginTop: 10,
  },
  textInput: {
    borderWidth: 2,
    borderColor: '#B6F6D9',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  textArea: {
    minHeight: 92,
  },
  chipGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  selectChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#B6F6D9',
    backgroundColor: '#F8FAFC',
  },
  selectChipActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  selectChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#334155',
  },
  selectChipTextActive: {
    color: '#FFFFFF',
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#F1F5F9',
    borderTopWidth: 1,
    borderTopColor: '#A7F3D0',
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
  },
  cancelBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#334155',
  },
  submitBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#059669',
  },
  submitBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  detailBox: {
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#B6F6D9',
    padding: 12,
    marginBottom: 10,
  },
  detailLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 12.5,
    color: '#0F172A',
    lineHeight: 18,
  },
});

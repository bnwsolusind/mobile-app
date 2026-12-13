import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Image,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { mobileApiService, unwrapApiData } from '../services/mobileApiService';
import { useMobileConfigStore } from '../stores/mobileConfigStore';
import { useAuthStore } from '../stores/authStore';
import { appFeedback } from '../stores/feedbackStore';
import { getActiveBaseUrl } from '../services/api';

interface StudentWeeklyReportModalProps {
  visible: boolean;
  student: any;
  onClose: () => void;
}

export const StudentWeeklyReportModal: React.FC<StudentWeeklyReportModalProps> = ({
  visible,
  student,
  onClose,
}) => {
  const [loading, setLoading] = useState(false);
  const [reportData, setReportData] = useState<any>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [showOfficialTemplate, setShowOfficialTemplate] = useState(false);
  const [reportRange, setReportRange] = useState<'pekanan' | 'bulanan' | 'semester'>('pekanan');
  const [customFrom, setCustomFrom] = useState<string>('');
  const [customTo, setCustomTo] = useState<string>('');
  const [calendarTarget, setCalendarTarget] = useState<'from' | 'to' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());
  const [signingReport, setSigningReport] = useState(false);
  const mobileConfig = useMobileConfigStore((state) => state.config);
  const currentUser = useAuthStore((state) => state.user);

  const computeDefaultRange = (range: 'pekanan' | 'bulanan' | 'semester') => {
    const base = new Date();
    if (range === 'bulanan') {
      const end = new Date(base);
      const start = new Date(base);
      start.setDate(start.getDate() - 29);
      return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
    }
    if (range === 'semester') {
      const end = new Date(base);
      const start = new Date(base);
      start.setDate(start.getDate() - 182);
      return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
    }
    const day = base.getDay();
    const diffToMon = day === 0 ? -6 : 1 - day;
    const mon = new Date(base);
    mon.setDate(base.getDate() + diffToMon);
    const sun = new Date(mon);
    sun.setDate(mon.getDate() + 6);
    return { from: mon.toISOString().slice(0, 10), to: sun.toISOString().slice(0, 10) };
  };

  useEffect(() => {
    const def = computeDefaultRange(reportRange);
    setCustomFrom(def.from);
    setCustomTo(def.to);
  }, [reportRange]);

  const maxDaysForRange = reportRange === 'semester' ? 182 : reportRange === 'bulanan' ? 29 : 6;

  const shiftBoundaryDate = (which: 'from' | 'to', deltaDays: number) => {
    const f = new Date(`${customFrom || computeDefaultRange(reportRange).from}T12:00:00`);
    const t = new Date(`${customTo || computeDefaultRange(reportRange).to}T12:00:00`);
    if (which === 'from') {
      f.setDate(f.getDate() + deltaDays);
      if (f > t) {
        setCustomFrom(t.toISOString().slice(0, 10));
        return;
      }
      if ((t.getTime() - f.getTime()) / 86400000 > maxDaysForRange) {
        const cappedTo = new Date(f);
        cappedTo.setDate(cappedTo.getDate() + maxDaysForRange);
        setCustomTo(cappedTo.toISOString().slice(0, 10));
      }
      setCustomFrom(f.toISOString().slice(0, 10));
    } else {
      t.setDate(t.getDate() + deltaDays);
      if (t < f) {
        setCustomTo(f.toISOString().slice(0, 10));
        return;
      }
      if ((t.getTime() - f.getTime()) / 86400000 > maxDaysForRange) {
        const cappedTo = new Date(f);
        cappedTo.setDate(cappedTo.getDate() + maxDaysForRange);
        setCustomTo(cappedTo.toISOString().slice(0, 10));
        return;
      }
      setCustomTo(t.toISOString().slice(0, 10));
    }
  };

  const rangeDates = {
    from: customFrom || computeDefaultRange(reportRange).from,
    to: customTo || computeDefaultRange(reportRange).to,
  };
  const rangeTitleWord = reportRange === 'semester' ? 'Semester' : reportRange === 'bulanan' ? 'Bulanan' : 'Pekanan';

  const openCalendarFor = (target: 'from' | 'to') => {
    const initialIso = target === 'from' ? rangeDates.from : rangeDates.to;
    const parsed = new Date(`${initialIso}T12:00:00`);
    setCalendarMonth(Number.isNaN(parsed.getTime()) ? new Date() : parsed);
    setCalendarTarget(target);
  };

  const handleSelectCalendarDate = (isoDate: string) => {
    if (!calendarTarget) return;
    const f = new Date(`${(calendarTarget === 'from' ? isoDate : rangeDates.from)}T12:00:00`);
    const t = new Date(`${(calendarTarget === 'to' ? isoDate : rangeDates.to)}T12:00:00`);
    if (calendarTarget === 'from') {
      setCustomFrom(isoDate);
      if (t < f || (t.getTime() - f.getTime()) / 86400000 > maxDaysForRange) {
        const capped = new Date(f);
        capped.setDate(capped.getDate() + maxDaysForRange);
        setCustomTo(capped.toISOString().slice(0, 10));
      }
    } else {
      if (t >= f && (t.getTime() - f.getTime()) / 86400000 <= maxDaysForRange) {
        setCustomTo(isoDate);
      }
    }
    setCalendarTarget(null);
  };

  useEffect(() => {
    if (!visible) {
      setShowOfficialTemplate(false);
      return;
    }
    if (!student || !rangeDates.from || !rangeDates.to) return;

    let isMounted = true;
    const sId = student?.id || student?.student_id;

    const fetchReport = async () => {
      setLoading(true);
      try {
        const [dashRes, previewRes] = await Promise.allSettled([
          mobileApiService.getPortalDashboard(sId ? String(sId) : undefined),
          sId
            ? mobileApiService.getParentMutabaahReportPreview(String(sId), {
                range: reportRange,
                date: rangeDates.to,
                date_from: rangeDates.from,
                date_to: rangeDates.to,
              })
            : Promise.resolve(null),
        ]);
        if (isMounted) {
          if (dashRes.status === 'fulfilled') {
            setReportData(unwrapApiData<any>(dashRes.value) || {});
          }
          if (previewRes.status === 'fulfilled' && previewRes.value) {
            setPreviewData(unwrapApiData<any>(previewRes.value) || previewRes.value?.data || previewRes.value);
          }
        }
      } catch {
        if (isMounted) {
          setReportData(null);
          setPreviewData(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void fetchReport();

    return () => {
      isMounted = false;
    };
  }, [visible, student, reportRange, rangeDates.from, rangeDates.to]);

  const handlePrintPdf = async () => {
    const sId = student?.id || student?.student_id;
    if (!sId) return;
    try {
      const token = useAuthStore.getState().token;
      const baseUrl = (getActiveBaseUrl() || '').replace(/\/api\/?$/, '');
      const url = `${baseUrl}/api/parent/mutabaah/${sId}/weekly-pdf?range=${reportRange}&date=${rangeDates.to}&date_from=${rangeDates.from}&date_to=${rangeDates.to}&scope=all${token ? `&token=${encodeURIComponent(token)}` : ''}`;
      await Linking.openURL(url);
    } catch {
      appFeedback.error('Gagal Membuka PDF', 'Tidak dapat membuka dokumen PDF. Pastikan koneksi aktif.');
    }
  };

  const handleSignFromReportModal = async () => {
    const headerId = previewData?.latest_signable_header_id;
    const sId = student?.id || student?.student_id;
    if (!headerId || !sId || signingReport) return;
    setSigningReport(true);
    try {
      await mobileApiService.submitParentMutabaahSignature(String(headerId), {
        signature_status: 'approved',
        comment: `Disetujui melalui Laporan ${rangeTitleWord}`,
      });
      const refreshed = await mobileApiService.getParentMutabaahReportPreview(String(sId), {
        range: reportRange,
        date: rangeDates.to,
        date_from: rangeDates.from,
        date_to: rangeDates.to,
      });
      setPreviewData(unwrapApiData<any>(refreshed) || refreshed?.data || refreshed);
      appFeedback.success('Paraf Tersimpan', 'Paraf persetujuan orang tua berhasil disimpan.');
    } catch (err: any) {
      appFeedback.error('Gagal Menyimpan Paraf', err?.response?.data?.message || 'Pastikan minimal 1 amalan sudah diisi.');
    } finally {
      setSigningReport(false);
    }
  };

  if (!student) return null;

  const sName = student.full_name || student.nama_lengkap || student.name || 'Ananda';

  const weeklyAttList: any[] = Array.isArray(previewData?.weekly_attendance) ? previewData.weekly_attendance : [];
  const weeklyRecordedAtt = weeklyAttList.filter((a) => a?.status_label && a.status_label !== 'Libur');
  const weeklyPresentCount = weeklyRecordedAtt.filter((a) => a.status_label === 'Hadir' || a.status_label === 'Terlambat').length;
  const weeklyPermitCount = weeklyRecordedAtt.filter((a) => a.status_label === 'Izin' || a.status_label === 'Sakit').length;
  const weeklyAttRate = weeklyRecordedAtt.length > 0 ? Math.round((weeklyPresentCount / weeklyRecordedAtt.length) * 100) : null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Header Modal */}
          <View style={styles.headerRow}>
            <View style={styles.headerTitleWrap}>
              <View style={styles.iconBox}>
                <MaterialCommunityIcons name="file-document-check-outline" size={22} color="#059669" />
              </View>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={1} style={styles.titleText}>
                  {showOfficialTemplate ? `Template Laporan ${rangeTitleWord} Resmi` : `Laporan Perkembangan ${rangeTitleWord}`}
                </Text>
                <Text numberOfLines={1} style={styles.studentNameText}>
                  {sName}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {showOfficialTemplate ? (
                <TouchableOpacity
                  onPress={() => void handlePrintPdf()}
                  style={styles.closeBtn}
                  accessibilityLabel="Cetak PDF"
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="printer" size={20} color="#059669" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={() => setShowOfficialTemplate(true)}
                  style={styles.closeBtn}
                  accessibilityLabel="Lihat Laporan Pekanan"
                  activeOpacity={0.8}
                >
                  <MaterialCommunityIcons name="file-document-outline" size={20} color="#059669" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityLabel="Tutup Laporan"
                activeOpacity={0.8}
              >
                <MaterialCommunityIcons name="close" size={20} color="#64748B" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Filter Range Pekanan (7 Hari) / Bulanan (30 Hari) / Semester (6 Bulan) */}
          <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, backgroundColor: '#F8FAFC', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {[
                { key: 'pekanan', label: 'Pekanan (7 Hr)' },
                { key: 'bulanan', label: 'Bulanan (30 Hr)' },
                { key: 'semester', label: 'Semester (6 Bln)' },
              ].map((opt) => {
                const active = reportRange === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    onPress={() => setReportRange(opt.key as any)}
                    activeOpacity={0.8}
                    style={{
                      flex: 1,
                      paddingVertical: 7,
                      borderRadius: 10,
                      alignItems: 'center',
                      backgroundColor: active ? '#059669' : '#FFFFFF',
                      borderWidth: 1,
                      borderColor: active ? '#059669' : '#CBD5E1',
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : '#334155' }}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ECFDF5', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 5, borderWidth: 1, borderColor: '#BBF7D0' }}>
                <TouchableOpacity onPress={() => shiftBoundaryDate('from', -1)} style={{ padding: 3, backgroundColor: '#FFFFFF', borderRadius: 6 }}>
                  <MaterialCommunityIcons name="chevron-left" size={16} color="#047857" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => openCalendarFor('from')} activeOpacity={0.7} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 }}>
                  <MaterialCommunityIcons name="calendar" size={13} color="#047857" />
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#065F46' }}>
                    {rangeDates.from}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => shiftBoundaryDate('from', 1)} style={{ padding: 3, backgroundColor: '#FFFFFF', borderRadius: 6 }}>
                  <MaterialCommunityIcons name="chevron-right" size={16} color="#047857" />
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ECFDF5', borderRadius: 10, paddingHorizontal: 6, paddingVertical: 5, borderWidth: 1, borderColor: '#BBF7D0' }}>
                <TouchableOpacity onPress={() => shiftBoundaryDate('to', -1)} style={{ padding: 3, backgroundColor: '#FFFFFF', borderRadius: 6 }}>
                  <MaterialCommunityIcons name="chevron-left" size={16} color="#047857" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => openCalendarFor('to')} activeOpacity={0.7} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 }}>
                  <MaterialCommunityIcons name="calendar" size={13} color="#047857" />
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#065F46' }}>
                    {rangeDates.to}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => shiftBoundaryDate('to', 1)} style={{ padding: 3, backgroundColor: '#FFFFFF', borderRadius: 6 }}>
                  <MaterialCommunityIcons name="chevron-right" size={16} color="#047857" />
                </TouchableOpacity>
              </View>
            </View>
            {calendarTarget && (() => {
              const year = calendarMonth.getFullYear();
              const month = calendarMonth.getMonth();
              const firstDay = new Date(year, month, 1);
              const startOffset = (firstDay.getDay() + 6) % 7; // Senin = 0
              const daysInMonth = new Date(year, month + 1, 0).getDate();
              const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
              const cells: Array<number | null> = Array.from({ length: startOffset }, () => null);
              for (let d = 1; d <= daysInMonth; d++) cells.push(d);
              while (cells.length % 7 !== 0) cells.push(null);

              const fromMs = new Date(`${rangeDates.from}T12:00:00`).getTime();
              const maxToMs = fromMs + maxDaysForRange * 86400000;

              return (
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1.5, borderColor: '#A7F3D0', padding: 10, marginTop: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <TouchableOpacity onPress={() => setCalendarMonth(new Date(year, month - 1, 1))} style={{ padding: 4, backgroundColor: '#ECFDF5', borderRadius: 6 }}>
                      <MaterialCommunityIcons name="chevron-left" size={16} color="#047857" />
                    </TouchableOpacity>
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#065F46' }}>
                      {calendarTarget === 'from' ? 'Pilih Tanggal Awal' : 'Pilih Tanggal Akhir'} • {monthNames[month]} {year}
                    </Text>
                    <TouchableOpacity onPress={() => setCalendarMonth(new Date(year, month + 1, 1))} style={{ padding: 4, backgroundColor: '#ECFDF5', borderRadius: 6 }}>
                      <MaterialCommunityIcons name="chevron-right" size={16} color="#047857" />
                    </TouchableOpacity>
                  </View>
                  <View style={{ flexDirection: 'row', marginBottom: 4 }}>
                    {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((dn) => (
                      <Text key={dn} style={{ flex: 1, textAlign: 'center', fontSize: 9, fontWeight: '800', color: '#64748B' }}>{dn}</Text>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {cells.map((dayNum, idx) => {
                      if (!dayNum) return <View key={`e-${idx}`} style={{ width: '14.28%', height: 30 }} />;
                      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                      const cellMs = new Date(`${iso}T12:00:00`).getTime();
                      const isDisabled = calendarTarget === 'to' && (cellMs < fromMs || cellMs > maxToMs);
                      const isSelected = iso === (calendarTarget === 'from' ? rangeDates.from : rangeDates.to);
                      const isInRange = cellMs >= fromMs && cellMs <= new Date(`${rangeDates.to}T12:00:00`).getTime();
                      return (
                        <TouchableOpacity
                          key={iso}
                          disabled={isDisabled}
                          onPress={() => handleSelectCalendarDate(iso)}
                          style={{
                            width: '14.28%',
                            height: 30,
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: 6,
                            backgroundColor: isSelected ? '#059669' : isInRange ? '#D1FAE5' : 'transparent',
                            opacity: isDisabled ? 0.3 : 1,
                          }}
                        >
                          <Text style={{ fontSize: 11, fontWeight: isSelected ? '900' : '600', color: isSelected ? '#FFFFFF' : '#0F172A' }}>
                            {dayNum}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TouchableOpacity onPress={() => setCalendarTarget(null)} style={{ marginTop: 6, alignSelf: 'flex-end', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, backgroundColor: '#F1F5F9' }}>
                    <Text style={{ fontSize: 10, fontWeight: '700', color: '#475569' }}>Tutup Kalender</Text>
                  </TouchableOpacity>
                </View>
              );
            })()}
          </View>

          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.loadingText}>
                Memuat data perkembangan ananda...
              </Text>
            </View>
          ) : showOfficialTemplate ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
              {/* Kop Surat Resmi di Dalam Modal */}
              <View style={{ backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1.5, borderColor: '#CBD5E1', padding: 14, marginBottom: 12 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#047857', textAlign: 'center', letterSpacing: 0.6 }}>
                  {(previewData?.foundation_name || mobileConfig?.branding?.school_name || 'YAYASAN DAREL IMAN').toUpperCase()}
                </Text>
                <Text style={{ fontSize: 13, fontWeight: '900', color: '#0F172A', textAlign: 'center', marginTop: 2 }}>
                  {(previewData?.unit_name || student?.education_unit?.name || 'UNIT PENDIDIKAN').toUpperCase()}
                </Text>
                {Boolean(previewData?.unit_address) && (
                  <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                    {previewData.unit_address}{previewData?.unit_phone ? ` • Telp: ${previewData.unit_phone}` : ''}
                  </Text>
                )}
                <View style={{ height: 2, backgroundColor: '#059669', marginVertical: 10 }} />
                <Text style={{ fontSize: 12, fontWeight: '900', color: '#0F172A', textAlign: 'center' }}>
                  LAPORAN PERKEMBANGAN {rangeTitleWord.toUpperCase()} SISWA
                </Text>
                <Text style={{ fontSize: 11, fontWeight: '700', color: '#059669', textAlign: 'center', marginTop: 2 }}>
                  Periode: {previewData?.period_text || reportData?.academic_context?.date || '-'}
                </Text>
                {Boolean(previewData?.doc_number) && (
                  <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center', marginTop: 2 }}>
                    No. Dok: {previewData.doc_number}
                  </Text>
                )}

                {/* Identitas Santri */}
                <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#E2E8F0', gap: 4 }}>
                  <Text style={{ fontSize: 11, color: '#334155' }}>
                    <Text style={{ fontWeight: '700' }}>Nama: </Text>{previewData?.student?.name || sName} ({previewData?.student?.nis || student?.nis || '-'})
                  </Text>
                  <Text style={{ fontSize: 11, color: '#334155' }}>
                    <Text style={{ fontWeight: '700' }}>Kelas: </Text>{previewData?.class_name || student?.kelas?.nama_kelas || '-'} • <Text style={{ fontWeight: '700' }}>Wali Kelas: </Text>{previewData?.wali_kelas_name || '-'}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#334155' }}>
                    <Text style={{ fontWeight: '700' }}>Orang Tua: </Text>{previewData?.parent_name || '-'} • <Text style={{ fontWeight: '700' }}>Program: </Text>{String(previewData?.program_type || 'Fullday').toUpperCase()}
                  </Text>
                </View>
              </View>

              {/* 1. KEDISIPLINAN & KEHADIRAN PAGI (TABEL RESMI) */}
              <View style={{ marginBottom: 14 }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#047857', marginBottom: 6, letterSpacing: 0.4 }}>
                  1. KEDISIPLINAN &amp; KEHADIRAN PAGI
                </Text>
                <View style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
                  <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderBottomWidth: 1, borderBottomColor: '#CBD5E1' }}>
                    <Text style={{ width: '40%', padding: 7, fontSize: 10, fontWeight: '800', color: '#1E293B' }}>Hari, Tanggal</Text>
                    <Text style={{ width: '30%', padding: 7, fontSize: 10, fontWeight: '800', color: '#1E293B', textAlign: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#CBD5E1' }}>Kehadiran</Text>
                    <Text style={{ width: '30%', padding: 7, fontSize: 10, fontWeight: '800', color: '#1E293B', textAlign: 'center' }}>Jam / Ket.</Text>
                  </View>
                  {(previewData?.weekly_attendance || []).length === 0 ? (
                    <View style={{ padding: 12 }}>
                      <Text style={{ fontSize: 11, color: '#64748B', textAlign: 'center' }}>Belum ada catatan kedisiplinan pada periode ini.</Text>
                    </View>
                  ) : (
                    (previewData.weekly_attendance || []).map((att: any, idx: number) => (
                      <View key={idx} style={{ flexDirection: 'row', borderBottomWidth: idx < previewData.weekly_attendance.length - 1 ? 1 : 0, borderBottomColor: '#E2E8F0' }}>
                        <Text style={{ width: '40%', padding: 7, fontSize: 10, fontWeight: '700', color: '#0F172A' }}>{att.day_date}</Text>
                        <Text style={{ width: '30%', padding: 7, fontSize: 10, fontWeight: '700', textAlign: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2E8F0', color: att.status_label === 'Hadir' ? '#059669' : '#64748B' }}>
                          {att.status_label}
                        </Text>
                        <Text style={{ width: '30%', padding: 7, fontSize: 10, textAlign: 'center', color: '#475569' }}>{att.time || att.note || '—'}</Text>
                      </View>
                    ))
                  )}
                  {/* Ringkasan Catatan Kedisiplinan Periode Ini */}
                  {previewData?.discipline_summary && Number(previewData.discipline_summary.total ?? 0) > 0 && (
                    <View style={{ marginTop: 8, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 8 }}>
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#0F172A', marginBottom: 4 }}>
                        Catatan Kedisiplinan ({previewData.discipline_summary.positive_count ?? 0} Baik · {previewData.discipline_summary.violation_count ?? 0} Pembinaan)
                      </Text>
                      {(previewData.discipline_summary.items || []).slice(0, 4).map((dItem: any, dIdx: number) => (
                        <Text key={dIdx} style={{ fontSize: 9.5, color: dItem.type === 'baik' ? '#047857' : '#B45309', marginTop: 2 }}>
                          • [{dItem.date}] {dItem.description}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              </View>

              {/* 2. ABSENSI SHALAT & RINCIAN MUTABA'AH (TABEL RESMI) */}
              <View style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={{ fontSize: 11, fontWeight: '900', color: '#047857', letterSpacing: 0.4 }}>
                    2. ABSENSI SHALAT &amp; MUTABA&apos;AH
                  </Text>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#059669' }}>
                    Skor: {Math.round(Number(previewData?.summary?.score ?? 0))}% ({previewData?.summary?.filled_days ?? 0}/{previewData?.summary?.total_days ?? 7} hr)
                  </Text>
                </View>
                <View style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, overflow: 'hidden', backgroundColor: '#FFFFFF', marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', backgroundColor: '#F1F5F9', borderBottomWidth: 1, borderBottomColor: '#CBD5E1' }}>
                    <Text style={{ width: '25%', padding: 6, fontSize: 9, fontWeight: '800', color: '#1E293B' }}>Hari</Text>
                    <Text style={{ width: '15%', padding: 6, fontSize: 9, fontWeight: '800', color: '#1E293B', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>Sbh</Text>
                    <Text style={{ width: '15%', padding: 6, fontSize: 9, fontWeight: '800', color: '#1E293B', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>Zhr</Text>
                    <Text style={{ width: '15%', padding: 6, fontSize: 9, fontWeight: '800', color: '#1E293B', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>Ash</Text>
                    <Text style={{ width: '15%', padding: 6, fontSize: 9, fontWeight: '800', color: '#1E293B', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>Mgr</Text>
                    <Text style={{ width: '15%', padding: 6, fontSize: 9, fontWeight: '800', color: '#1E293B', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>Isy</Text>
                  </View>
                  {(previewData?.weekly_worship || []).map((w: any, idx: number) => (
                    <View key={idx} style={{ flexDirection: 'row', borderBottomWidth: idx < (previewData?.weekly_worship?.length || 0) - 1 ? 1 : 0, borderBottomColor: '#E2E8F0' }}>
                      <Text style={{ width: '25%', padding: 6, fontSize: 9, fontWeight: '700', color: '#0F172A' }}>{w.day_name} {w.date_short}</Text>
                      <Text style={{ width: '15%', padding: 6, fontSize: 9, textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0', color: '#334155' }}>{w.subuh_label}</Text>
                      <Text style={{ width: '15%', padding: 6, fontSize: 9, textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0', color: '#334155' }}>{w.zuhur_label}</Text>
                      <Text style={{ width: '15%', padding: 6, fontSize: 9, textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0', color: '#334155' }}>{w.ashar_label}</Text>
                      <Text style={{ width: '15%', padding: 6, fontSize: 9, textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0', color: '#334155' }}>{w.maghrib_label}</Text>
                      <Text style={{ width: '15%', padding: 6, fontSize: 9, textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0', color: '#334155' }}>{w.isya_label}</Text>
                    </View>
                  ))}
                </View>

                {Array.isArray(previewData?.item_breakdown) && previewData.item_breakdown.length > 0 && (
                  <View style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
                    <View style={{ flexDirection: 'row', backgroundColor: '#ECFDF5', borderBottomWidth: 1, borderBottomColor: '#CBD5E1' }}>
                      <Text style={{ width: '12%', padding: 6, fontSize: 9, fontWeight: '800', color: '#065F46', textAlign: 'center' }}>No</Text>
                      <Text style={{ width: '63%', padding: 6, fontSize: 9, fontWeight: '800', color: '#065F46', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#CBD5E1' }}>Rincian Agenda ({previewData.item_breakdown.length} Butir)</Text>
                      <Text style={{ width: '25%', padding: 6, fontSize: 9, fontWeight: '800', color: '#065F46', textAlign: 'center' }}>Capaian</Text>
                    </View>
                    {previewData.item_breakdown.map((it: any, idx: number) => (
                      <View key={it.agenda_item_id || idx} style={{ flexDirection: 'row', borderBottomWidth: idx < previewData.item_breakdown.length - 1 ? 1 : 0, borderBottomColor: '#E2E8F0' }}>
                        <Text style={{ width: '12%', padding: 6, fontSize: 9, fontWeight: '700', color: '#475569', textAlign: 'center' }}>{idx + 1}</Text>
                        <Text style={{ width: '63%', padding: 6, fontSize: 9, fontWeight: '600', color: '#0F172A', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2E8F0' }} numberOfLines={2}>{it.name}</Text>
                        <Text style={{ width: '25%', padding: 6, fontSize: 9, fontWeight: '800', textAlign: 'center', color: it.total_filled > 0 ? '#059669' : '#94A3B8' }}>
                          {it.total_filled > 0 ? `${it.good_count}/${it.target_days ?? it.total_filled} (${it.percentage}%)` : '—'}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* 3. CAPAIAN TAHSIN & TAHFIZH (TABEL RESMI) */}
              <View style={{ marginBottom: 14 }}>
                <View style={{ backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FED7AA', borderTopLeftRadius: 8, borderTopRightRadius: 8, paddingVertical: 6, paddingHorizontal: 10 }}>
                  <Text style={{ fontSize: 10, fontWeight: '900', color: '#C2410C' }}>3. CAPAIAN TAHSIN &amp; TAHFIZH</Text>
                </View>
                <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: '#CBD5E1', borderBottomLeftRadius: 8, borderBottomRightRadius: 8, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
                  <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
                    <Text style={{ width: '42%', padding: 7, fontSize: 10, fontWeight: '700', color: '#475569', backgroundColor: '#F8FAFC' }}>Hafalan Terakhir</Text>
                    <Text style={{ width: '58%', padding: 7, fontSize: 10, fontWeight: '700', color: '#0F172A', borderLeftWidth: 1, borderColor: '#E2E8F0' }}>{previewData?.tahfizh_data?.last_surah || '-'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' }}>
                    <Text style={{ width: '42%', padding: 7, fontSize: 10, fontWeight: '700', color: '#475569', backgroundColor: '#F8FAFC' }}>Tanggal Setoran</Text>
                    <Text style={{ width: '58%', padding: 7, fontSize: 10, color: '#0F172A', borderLeftWidth: 1, borderColor: '#E2E8F0' }}>{previewData?.tahfizh_data?.last_date || '-'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row' }}>
                    <Text style={{ width: '42%', padding: 7, fontSize: 10, fontWeight: '700', color: '#475569', backgroundColor: '#F8FAFC' }}>Total Baris / Status</Text>
                    <Text style={{ width: '58%', padding: 7, fontSize: 10, fontWeight: '700', color: '#059669', borderLeftWidth: 1, borderColor: '#E2E8F0' }}>{previewData?.tahfizh_data?.total_lines || '0 Baris'} • {previewData?.tahfizh_data?.status || '-'}</Text>
                  </View>
                </View>
              </View>

              {/* 4. KEHADIRAN MATA PELAJARAN (TABEL RESMI) */}
              <View style={{ marginBottom: 14 }}>
                <Text style={{ fontSize: 11, fontWeight: '900', color: '#4338CA', marginBottom: 6, letterSpacing: 0.4 }}>
                  4. KEHADIRAN MATA PELAJARAN
                </Text>
                <View style={{ borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, overflow: 'hidden', backgroundColor: '#FFFFFF' }}>
                  <View style={{ flexDirection: 'row', backgroundColor: '#EEF2FF', borderBottomWidth: 1, borderBottomColor: '#CBD5E1' }}>
                    <Text style={{ width: '46%', padding: 6, fontSize: 9.5, fontWeight: '800', color: '#312E81' }}>Mata Pelajaran</Text>
                    <Text style={{ width: '13%', padding: 6, fontSize: 9.5, fontWeight: '800', color: '#312E81', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>H</Text>
                    <Text style={{ width: '13%', padding: 6, fontSize: 9.5, fontWeight: '800', color: '#312E81', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>I/S</Text>
                    <Text style={{ width: '13%', padding: 6, fontSize: 9.5, fontWeight: '800', color: '#312E81', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>A</Text>
                    <Text style={{ width: '15%', padding: 6, fontSize: 9.5, fontWeight: '800', color: '#312E81', textAlign: 'center', borderLeftWidth: 1, borderColor: '#CBD5E1' }}>%</Text>
                  </View>
                  {(!Array.isArray(previewData?.subject_attendance) || previewData.subject_attendance.length === 0) ? (
                    <View style={{ padding: 10 }}>
                      <Text style={{ fontSize: 10, color: '#64748B', textAlign: 'center' }}>
                        Belum ada catatan presensi mata pelajaran pada periode ini.
                      </Text>
                    </View>
                  ) : (
                    previewData.subject_attendance.map((sa: any, sIdx: number) => (
                      <View key={sIdx} style={{ flexDirection: 'row', borderBottomWidth: sIdx < previewData.subject_attendance.length - 1 ? 1 : 0, borderBottomColor: '#E2E8F0' }}>
                        <Text style={{ width: '46%', padding: 6, fontSize: 9.5, fontWeight: '700', color: '#0F172A' }} numberOfLines={2}>{sa.subject_name}</Text>
                        <Text style={{ width: '13%', padding: 6, fontSize: 9.5, fontWeight: '700', color: '#059669', textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0' }}>{(sa.hadir || 0) + (sa.terlambat || 0)}</Text>
                        <Text style={{ width: '13%', padding: 6, fontSize: 9.5, color: '#D97706', textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0' }}>{(sa.izin || 0) + (sa.sakit || 0)}</Text>
                        <Text style={{ width: '13%', padding: 6, fontSize: 9.5, color: '#DC2626', textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0' }}>{sa.alpa || 0}</Text>
                        <Text style={{ width: '15%', padding: 6, fontSize: 9.5, fontWeight: '800', color: '#4338CA', textAlign: 'center', borderLeftWidth: 1, borderColor: '#E2E8F0' }}>{sa.percentage ?? 0}%</Text>
                      </View>
                    ))
                  )}
                </View>
              </View>

              {/* 5. CATATAN & TANDA TANGAN */}
              <View style={{ backgroundColor: '#FFFBEB', borderRadius: 10, borderWidth: 1, borderColor: '#FDE68A', padding: 10, marginBottom: 12 }}>
                <Text style={{ fontSize: 10, fontWeight: '800', color: '#B45309', marginBottom: 4 }}>
                  5. CATATAN PEMBIMBING &amp; KEMITRAAN
                </Text>
                <Text style={{ fontSize: 10, color: '#334155', fontStyle: 'italic' }}>
                  {previewData?.supervisor_notes || reportData?.latest_note?.content || 'Terus tingkatkan pembiasaan ibadah harian ananda.'}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
                <View style={{ flex: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, alignItems: 'center', backgroundColor: '#F8FAFC' }}>
                  <Text style={{ fontSize: 9, fontWeight: '700', color: '#64748B' }}>Wali Kelas / Pembimbing</Text>
                  <Text style={{ fontSize: 9, fontStyle: 'italic', color: '#94A3B8', marginVertical: 10 }}>( Terverifikasi Digital )</Text>
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#0F172A' }} numberOfLines={1}>{previewData?.wali_kelas_name || '-'}</Text>
                </View>
                <View style={{ flex: 1, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, padding: 8, alignItems: 'center', backgroundColor: '#F8FAFC' }}>
                  <Text style={{ fontSize: 9, fontWeight: '700', color: '#64748B' }}>Orang Tua / Wali</Text>
                  <Text style={{ fontSize: 9, fontStyle: 'italic', color: previewData?.latest_signable_header_signed ? '#059669' : '#D97706', marginVertical: 6 }}>
                    {previewData?.latest_signable_header_signed ? '( Sudah Diparaf )' : '( Menunggu Paraf )'}
                  </Text>
                  {!previewData?.latest_signable_header_signed && Boolean(previewData?.latest_signable_header_id) && Boolean(currentUser) && (
                    <TouchableOpacity
                      onPress={() => void handleSignFromReportModal()}
                      disabled={signingReport}
                      activeOpacity={0.85}
                      style={{ backgroundColor: '#059669', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, marginBottom: 4 }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: '800', color: '#FFFFFF' }}>
                        {signingReport ? 'Menyimpan...' : 'Beri Paraf'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <Text style={{ fontSize: 10, fontWeight: '800', color: '#0F172A' }} numberOfLines={1}>{previewData?.parent_name || 'Orang Tua / Wali'}</Text>
                </View>
              </View>

              {/* Tombol Aksi Dalam Modal */}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => setShowOfficialTemplate(false)}
                  activeOpacity={0.82}
                  style={[styles.closeBottomBtn, { flex: 1, marginTop: 0 }]}
                >
                  <Text style={styles.closeBottomBtnText}>Kembali</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void handlePrintPdf()}
                  activeOpacity={0.85}
                  style={{
                    flex: 1,
                    backgroundColor: '#059669',
                    paddingVertical: 12,
                    borderRadius: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <MaterialCommunityIcons name="printer" size={18} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>Cetak PDF</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollBody}>
              {/* Kop & Info Card */}
              <View style={styles.schoolInfoCard}>
                <View style={styles.schoolHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Image
                      source={require('../../assets/logo.png')}
                      style={{ width: 22, height: 22, resizeMode: 'contain' }}
                    />
                    <Text style={styles.schoolName}>
                      {mobileConfig?.branding?.school_name?.toUpperCase() || student?.education_unit?.name?.toUpperCase() || 'LEMBAGA PENDIDIKAN'}
                    </Text>
                  </View>
                  <View style={styles.accreditationBadge}>
                    <Text style={styles.accreditationText}>
                      {student?.education_unit?.metadata?.akreditasi
                        ? `Terakreditasi ${student.education_unit.metadata.akreditasi}`
                        : (student?.education_unit?.level ? `Jenjang ${student.education_unit.level}` : 'Terakreditasi Resmi')}
                    </Text>
                  </View>
                </View>

                <Text style={styles.unitNameText}>
                  {student?.education_unit?.name || student?.unit || 'Unit Pendidikan'}
                </Text>
                <Text style={styles.periodText}>
                  {previewData?.period_text
                    ? `Periode: ${previewData.period_text}`
                    : (reportData?.academic_context?.date
                      ? `Periode: ${reportData.academic_context.date}`
                      : (reportData?.academic_context?.academic_year
                        ? `Tahun Ajaran ${reportData.academic_context.academic_year}`
                        : 'Periode Berjalan'))}
                </Text>

                <View style={styles.classInfoRow}>
                  <Text style={styles.classInfoText}>
                    Kelas: <Text style={{ fontWeight: '800' }}>{typeof student?.kelas === 'object' ? (student?.kelas?.nama_kelas || student?.kelas?.name || '-') : (typeof student?.kelas === 'string' ? student?.kelas : (typeof student?.rombel === 'object' ? (student?.rombel?.nama_kelas || student?.rombel?.name || '-') : (student?.rombel || reportData?.student?.kelas?.nama_kelas || '-')))}</Text>
                  </Text>
                  <Text style={styles.classInfoText}>
                    Wali Kelas: <Text style={{ fontWeight: '800' }}>{student?.wali_kelas || student?.homeroom_teacher || reportData?.student?.wali_kelas || reportData?.latest_note?.teacher_name || '-'}</Text>
                  </Text>
                </View>
              </View>

              {/* 1. KEDISIPLINAN & KEHADIRAN */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionTitleRow}>
                  <MaterialCommunityIcons name="alarm-check" size={16} color="#059669" />
                  <Text style={styles.sectionTitle}>
                    1. Kedisiplinan & Kehadiran Pagi
                  </Text>
                </View>
                <View style={styles.attendanceBox}>
                  <View>
                    <Text style={styles.attendanceLabel}>Tingkat Kehadiran</Text>
                    <Text style={styles.attendanceValue}>
                      {weeklyRecordedAtt.length > 0
                        ? `${weeklyAttRate}% (${weeklyPresentCount}/${weeklyRecordedAtt.length} Hari)`
                        : (reportData?.kpi?.attendance_summary?.total_days > 0
                          ? `${reportData.kpi.attendance_rate}% (${reportData.kpi.attendance_summary.present_days}/${reportData.kpi.attendance_summary.total_days} Hari)`
                          : (reportData?.kpi?.attendance_rate != null
                              ? `${reportData.kpi.attendance_rate}% Hadir`
                              : (reportData?.attendance_today || 'Tercatat Hadir')))}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.attendanceLabel}>Perizinan Resmi</Text>
                    <Text style={styles.attendancePermit}>
                      {weeklyRecordedAtt.length > 0
                        ? (weeklyPermitCount > 0 ? `${weeklyPermitCount} Izin/Sakit` : 'Nihil (-)')
                        : (reportData?.parent_summary?.perizinan?.count ? `${reportData.parent_summary.perizinan.count} Izin` : 'Nihil (-)')}
                    </Text>
                  </View>
                </View>
                {previewData?.discipline_summary && Number(previewData.discipline_summary.total ?? 0) > 0 && (
                  <View style={{ marginTop: 8, backgroundColor: '#F8FAFC', borderRadius: 10, padding: 9, borderWidth: 1, borderColor: '#E2E8F0' }}>
                    <Text style={{ fontSize: 10.5, fontWeight: '800', color: '#0F172A' }}>
                      Kedisiplinan: {previewData.discipline_summary.positive_count ?? 0} Catatan Baik · {previewData.discipline_summary.violation_count ?? 0} Pembinaan
                    </Text>
                    {(previewData.discipline_summary.items || []).slice(0, 2).map((dItem: any, dIdx: number) => (
                      <Text key={dIdx} numberOfLines={2} style={{ fontSize: 10.5, color: dItem.type === 'baik' ? '#047857' : '#B45309', marginTop: 2 }}>
                        • {dItem.description}
                      </Text>
                    ))}
                  </View>
                )}
              </View>

              {/* 2. AKTIVITAS IBADAH & MUTABA'AH */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionTitleRow}>
                  <MaterialCommunityIcons name="mosque" size={16} color="#0284C7" />
                  <Text style={styles.sectionTitle}>
                    2. Absensi Shalat Berjamaah &amp; Mutaba&apos;ah
                  </Text>
                </View>
                <View style={styles.mutabaahBox}>
                  <Text style={styles.mutabaahLabel}>
                    Rekap Shalat &amp; Mutaba&apos;ah ({rangeTitleWord})
                  </Text>
                  <Text style={styles.mutabaahValue}>
                    {(() => {
                      const worshipRows: any[] = Array.isArray(previewData?.weekly_worship) ? previewData.weekly_worship : [];
                      let berjamaahCnt = 0;
                      let filledPrayerCnt = 0;
                      worshipRows.forEach((w) => {
                        ['subuh_label', 'zuhur_label', 'ashar_label', 'maghrib_label', 'isya_label'].forEach((k) => {
                          const v = w?.[k];
                          if (v && v !== '—') {
                            filledPrayerCnt++;
                            if (v === 'Berjamaah') berjamaahCnt++;
                          }
                        });
                      });
                      const mutabaahFilled = Number(previewData?.summary?.filled_days ?? 0);
                      if (filledPrayerCnt > 0) {
                        return `${berjamaahCnt} Shalat Berjamaah (${filledPrayerCnt} waktu tercatat)` + (mutabaahFilled > 0 ? ` · Mutaba'ah ${Math.round(Number(previewData?.summary?.score ?? 0))}%` : '');
                      }
                      if (mutabaahFilled > 0) {
                        return `${Math.round(Number(previewData.summary.score ?? 0))}% (${mutabaahFilled}/${previewData.summary.total_days ?? 7} hari terisi) · ${previewData.summary.status_label || 'Tercatat'}`;
                      }
                      return `Belum ada catatan shalat/mutaba'ah pada periode ${rangeTitleWord.toLowerCase()} ini`;
                    })()}
                  </Text>
                </View>
              </View>

              {/* 3. CAPAIAN TAHSIN & TAHFIZH */}
              <View style={[styles.sectionCard, styles.tahfizhCard]}>
                <View style={styles.tahfizhHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <MaterialCommunityIcons name="book-open-page-variant" size={16} color="#EA580C" />
                    <Text style={styles.tahfizhTitle}>
                      3. Capaian Tahsin & Tahfizh
                    </Text>
                  </View>
                  <View style={styles.tahfizhStatusBadge}>
                    <Text style={styles.tahfizhStatusText}>
                      {previewData?.tahfizh_data?.status && previewData.tahfizh_data.status !== '-'
                        ? String(previewData.tahfizh_data.status).toUpperCase()
                        : (reportData?.latest_tahfizh?.status ? String(reportData.latest_tahfizh.status).toUpperCase() : 'AKTIF')}
                    </Text>
                  </View>
                </View>
                <View>
                  <Text style={styles.tahfizhDetailText}>
                    Hafalan Terakhir:{' '}
                    <Text style={{ fontWeight: '800' }}>
                      {previewData?.tahfizh_data?.last_surah && previewData.tahfizh_data.last_surah !== '-'
                        ? previewData.tahfizh_data.last_surah
                        : (reportData?.latest_tahfizh
                          ? `${reportData.latest_tahfizh.surah_name || 'Al-Qur\'an'}${reportData.latest_tahfizh.ayah_start != null && reportData.latest_tahfizh.ayah_end != null ? ` (Ayat ${reportData.latest_tahfizh.ayah_start}-${reportData.latest_tahfizh.ayah_end})` : ''}`
                          : 'Belum ada setoran terbaru pekan ini')}
                    </Text>
                  </Text>
                  <Text style={styles.tahfizhSubText}>
                    {previewData?.tahfizh_data?.last_surah && previewData.tahfizh_data.last_surah !== '-'
                      ? `Tanggal: ${previewData.tahfizh_data.last_date || '-'} · Total: ${previewData.tahfizh_data.total_lines || '0 Baris'}`
                      : (reportData?.latest_tahfizh
                        ? `Capaian: Juz ${reportData.latest_tahfizh.juz != null ? reportData.latest_tahfizh.juz : '-'} · Skor ${reportData.latest_tahfizh.score != null ? reportData.latest_tahfizh.score : '-'}`
                        : 'Terjadwal pada sesi halaqah tahfizh berikutnya')}
                  </Text>
                </View>
              </View>

              {/* 4. KEHADIRAN MATA PELAJARAN & TUGAS */}
              <View style={styles.sectionCard}>
                <View style={styles.sectionTitleRow}>
                  <MaterialCommunityIcons name="notebook-outline" size={16} color="#4F46E5" />
                  <Text style={styles.sectionTitle}>
                    4. Kehadiran Mata Pelajaran &amp; Akademik
                  </Text>
                </View>
                {Array.isArray(previewData?.subject_attendance) && previewData.subject_attendance.length > 0 ? (
                  <View style={{ gap: 6, marginBottom: 8 }}>
                    {previewData.subject_attendance.slice(0, 5).map((sa: any, sIdx: number) => (
                      <View
                        key={sIdx}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1,
                          borderColor: '#E2E8F0',
                          borderRadius: 10,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                        }}
                      >
                        <Text numberOfLines={1} style={{ flex: 1, fontSize: 11.5, fontWeight: '700', color: '#0F172A', marginRight: 8 }}>
                          {sa.subject_name}
                        </Text>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#4338CA' }}>
                          {(sa.hadir || 0) + (sa.terlambat || 0)}/{sa.total || 0} Hadir ({sa.percentage ?? 0}%)
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.academicText}>
                    {reportData?.latest_grades && reportData.latest_grades.length > 0
                      ? `Tercatat ${reportData.latest_grades.length} rekaman evaluasi mata pelajaran terbaru.`
                      : 'Belum ada sesi presensi mata pelajaran tercatat pada periode ini.'}
                  </Text>
                )}
                <View style={styles.academicPresensiRow}>
                  <Text style={styles.academicPresensiLabel}>Status Presensi Akademik</Text>
                  <Text style={styles.academicPresensiValue}>
                    {weeklyAttRate != null
                      ? `${weeklyAttRate}% Hadir`
                      : (reportData?.kpi?.attendance_rate != null ? `${reportData.kpi.attendance_rate}% Hadir` : '—')}
                  </Text>
                </View>
              </View>

              {/* 5. CATATAN GURU */}
              <View style={styles.noteCard}>
                <View style={styles.sectionTitleRow}>
                  <MaterialCommunityIcons name="comment-text-outline" size={16} color="#CA8A04" />
                  <Text style={styles.noteTitle}>
                    5. Catatan Guru & Kemitraan
                  </Text>
                </View>
                <Text style={styles.noteContent}>
                  {previewData?.supervisor_notes ||
                    reportData?.latest_note?.content ||
                    reportData?.latest_note?.title ||
                    '🤝 Keberhasilan pendidikan Ananda merupakan hasil sinergi antara sekolah dan keluarga. Semoga Allah ﷻ senantiasa menjaga dan memberkahi ananda.'}
                </Text>
                {Boolean(reportData?.latest_note?.teacher_name) && (
                  <Text style={styles.noteTeacher}>
                    — {reportData.latest_note.teacher_name}
                  </Text>
                )}
                <Text style={styles.doaText}>
                  جَزَاكُمُ اللَّهُ خَيْرًا وَبَARAKALLAHU FIIKUM
                </Text>
              </View>

              {/* Tombol Aksi Bawah */}
              <View style={{ gap: 10 }}>
                <TouchableOpacity
                  onPress={() => setShowOfficialTemplate(true)}
                  activeOpacity={0.85}
                  style={{
                    backgroundColor: '#ECFDF5',
                    borderWidth: 1.5,
                    borderColor: '#A7F3D0',
                    paddingVertical: 12,
                    borderRadius: 14,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                  }}
                >
                  <MaterialCommunityIcons name="file-document-outline" size={18} color="#047857" />
                  <Text style={{ color: '#047857', fontSize: 13, fontWeight: '800' }}>
                    Lihat Laporan {rangeTitleWord}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={onClose}
                  activeOpacity={0.82}
                  style={styles.closeBottomBtn}
                >
                  <Text style={styles.closeBottomBtnText}>Tutup Pratinjau Perkembangan</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    width: '100%',
    maxHeight: '92%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#0F172A',
  },
  studentNameText: {
    fontSize: 11,
    color: '#059669',
    fontWeight: '700',
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  scrollBody: {
    padding: 16,
  },
  schoolInfoCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 14,
  },
  schoolHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  schoolName: {
    fontSize: 11,
    fontWeight: '800',
    color: '#064E3B',
  },
  accreditationBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  accreditationText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#047857',
  },
  unitNameText: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  periodText: {
    fontSize: 10.5,
    color: '#64748B',
    marginTop: 2,
  },
  classInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  classInfoText: {
    fontSize: 11,
    color: '#334155',
  },
  sectionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#0F172A',
  },
  attendanceBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  attendanceLabel: {
    fontSize: 10,
    color: '#047857',
    fontWeight: '600',
  },
  attendanceValue: {
    fontSize: 13,
    fontWeight: '900',
    color: '#064E3B',
  },
  attendancePermit: {
    fontSize: 13,
    fontWeight: '900',
    color: '#047857',
  },
  mutabaahBox: {
    backgroundColor: '#F0F9FF',
    borderRadius: 10,
    padding: 10,
  },
  mutabaahLabel: {
    fontSize: 10,
    color: '#0369A1',
    fontWeight: '600',
  },
  mutabaahValue: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#0C4A6E',
    marginTop: 2,
  },
  tahfizhCard: {
    backgroundColor: '#FFF7ED',
    borderColor: '#FED7AA',
  },
  tahfizhHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  tahfizhTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#9A3412',
  },
  tahfizhStatusBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tahfizhStatusText: {
    fontSize: 9.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  tahfizhDetailText: {
    fontSize: 11,
    color: '#7C2D12',
  },
  tahfizhSubText: {
    fontSize: 11,
    color: '#7C2D12',
    marginTop: 2,
  },
  academicText: {
    fontSize: 11,
    color: '#64748B',
    marginBottom: 6,
  },
  academicPresensiRow: {
    backgroundColor: '#EEF2FF',
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  academicPresensiLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#3730A3',
  },
  academicPresensiValue: {
    fontSize: 11,
    fontWeight: '900',
    color: '#4338CA',
  },
  noteCard: {
    backgroundColor: '#FEFCE8',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FEF08A',
    marginBottom: 14,
  },
  noteTitle: {
    fontSize: 12.5,
    fontWeight: '900',
    color: '#854D0E',
  },
  noteContent: {
    fontSize: 11,
    color: '#713F12',
    lineHeight: 16,
  },
  noteTeacher: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#A16207',
    marginTop: 4,
  },
  doaText: {
    fontSize: 13,
    fontWeight: '800',
    color: '#854D0E',
    textAlign: 'center',
    marginTop: 10,
  },
  closeBottomBtn: {
    backgroundColor: '#059669',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBottomBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
});

export default StudentWeeklyReportModal;

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mobileApiService, unwrapApiData } from '../../services/mobileApiService';
import { appFeedback } from '../../stores/feedbackStore';

interface MusyrifWorshipModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

const SESSION_PALETTE = [
  { color: '#059669', bg: '#D1FAE5', border: '#34D399' },
  { color: '#0D9488', bg: '#CCFBF1', border: '#2DD4BF' },
  { color: '#2563EB', bg: '#DBEAFE', border: '#60A5FA' },
  { color: '#D97706', bg: '#FEF3C7', border: '#FBBF24' },
  { color: '#7C3AED', bg: '#EDE9FE', border: '#A78BFA' },
  { color: '#4F46E5', bg: '#E0E7FF', border: '#818CF8' },
  { color: '#EA580C', bg: '#FFEDD5', border: '#FB923C' },
  { color: '#E11D48', bg: '#FFE4E6', border: '#FB7185' },
];

const STATUS_OPTIONS = [
  { key: 'hadir_berjamaah', label: 'Hadir Berjamaah', short: 'Jamaah', color: '#059669', bg: '#D1FAE5', border: '#34D399' },
  { key: 'hadir_sendiri', label: 'Hadir Sendiri', short: 'Sendiri', color: '#0284C7', bg: '#E0F2FE', border: '#38BDF8' },
  { key: 'terlambat', label: 'Terlambat / Masbuq', short: 'Telat', color: '#D97706', bg: '#FEF3C7', border: '#FBBF24' },
  { key: 'izin', label: 'Izin / Uzur', short: 'Izin', color: '#7C3AED', bg: '#EDE9FE', border: '#A78BFA' },
  { key: 'tidak_hadir', label: 'Tidak Hadir / Alpa', short: 'Alpa', color: '#E11D48', bg: '#FFE4E6', border: '#FB7185' },
];

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getShortSessionLabel(session: any): string {
  const rawName = String(session?.template?.nama || session?.nama || 'Sesi Ibadah');
  return rawName
    .replace(/^Shalat\s+/i, '')
    .replace(/^Sholat\s+/i, '')
    .replace(/\s+Berjamaah$/i, '')
    .replace(/\s+Bersama$/i, '')
    .trim();
}

export default function MusyrifWorshipModal({
  visible,
  onClose,
  onSaved,
}: MusyrifWorshipModalProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'android' ? 16 : 20);

  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [students, setStudents] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loadingInit, setLoadingInit] = useState(false);
  const [loadingSessionDetails, setLoadingSessionDetails] = useState(false);
  const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Map of studentId -> attendance_status for the currently selected session (loaded live from DB)
  const [sessionStatuses, setSessionStatuses] = useState<Record<string, string>>({});

  const loadSessionDetails = useCallback(async (sessionId: string) => {
    if (!sessionId) return;
    setLoadingSessionDetails(true);
    try {
      const res = await mobileApiService.getWorshipAttendanceSessionDetail(sessionId);
      const raw = unwrapApiData<any>(res);
      const details = Array.isArray(raw?.details) ? raw.details : [];
      const map: Record<string, string> = {};
      details.forEach((d: any) => {
        const sid = String(d?.student_id || d?.student?.id || '');
        if (sid && d?.attendance_status) {
          map[sid] = String(d.attendance_status);
        }
      });
      setSessionStatuses(map);
    } catch {
      setSessionStatuses({});
    } finally {
      setLoadingSessionDetails(false);
    }
  }, []);

  const loadInitialData = useCallback(async () => {
    setLoadingInit(true);
    setFeedbackBanner(null);
    try {
      const today = getTodayDateString();
      const [sessRes, studRes] = await Promise.all([
        mobileApiService.getWorshipAttendanceSessions({ date: today }),
        mobileApiService.getMusyrifStudents(),
      ]);

      const rawSess = unwrapApiData<any>(sessRes);
      const sessList: any[] = Array.isArray(rawSess)
        ? rawSess
        : Array.isArray(rawSess?.data)
          ? rawSess.data
          : [];

      // Filter out duplicate legacy SHOLAT_* templates when official *_BERJAMAAH session exists
      const hasOfficial = sessList.some((s) => !String(s?.template?.code || '').startsWith('SHOLAT_'));
      const cleanSessions = hasOfficial
        ? sessList.filter((s) => !String(s?.template?.code || '').startsWith('SHOLAT_'))
        : sessList;

      setSessions(cleanSessions);

      const rawStud = unwrapApiData<any>(studRes);
      const studList: any[] = Array.isArray(rawStud)
        ? rawStud
        : Array.isArray(rawStud?.data)
          ? rawStud.data
          : [];
      setStudents(studList);

      if (cleanSessions.length > 0) {
        const firstId = String(cleanSessions[0].id);
        setSelectedSessionId((prev) =>
          prev && cleanSessions.some((s) => String(s.id) === prev) ? prev : firstId,
        );
      }
    } catch (err: any) {
      setFeedbackBanner({
        type: 'error',
        text: err?.response?.data?.message || 'Gagal memuat sesi ibadah dari server.',
      });
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      void loadInitialData();
    }
  }, [visible, loadInitialData]);

  useEffect(() => {
    if (visible && selectedSessionId) {
      void loadSessionDetails(selectedSessionId);
    }
  }, [visible, selectedSessionId, loadSessionDetails]);

  const activeSession = useMemo(
    () => sessions.find((s) => String(s.id) === selectedSessionId) || sessions[0] || null,
    [sessions, selectedSessionId],
  );

  const activeSessionIdx = useMemo(
    () => Math.max(0, sessions.findIndex((s) => String(s.id) === selectedSessionId)),
    [sessions, selectedSessionId],
  );
  const activePalette = SESSION_PALETTE[activeSessionIdx % SESSION_PALETTE.length];

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter((s) => {
      const name = String(s.full_name || s.nama_lengkap || s.name || '').toLowerCase();
      const nis = String(s.nis || s.nisn || '').toLowerCase();
      return name.includes(q) || nis.includes(q);
    });
  }, [students, search]);

  const handleRecordStatus = async (student: any, statusKey: string) => {
    if (!activeSession?.id) {
      appFeedback.warning('Sesi Belum Tersedia', 'Pilih sesi ibadah terlebih dahulu.');
      return;
    }
    const sid = String(student.id);
    const sName = student.full_name || student.nama_lengkap || student.name || 'Santri';
    const statusLabel = STATUS_OPTIONS.find((o) => o.key === statusKey)?.label || statusKey;
    const sessLabel = activeSession?.template?.nama || getShortSessionLabel(activeSession);

    setSavingStudentId(sid);
    setFeedbackBanner(null);
    try {
      await mobileApiService.verifyWorshipAttendanceStudent(String(activeSession.id), {
        student_id: sid,
        attendance_status: statusKey,
      });
      setSessionStatuses((prev) => ({ ...prev, [sid]: statusKey }));
      const msg = `${sName} dicatat "${statusLabel}" pada ${sessLabel}.`;
      setFeedbackBanner({ type: 'success', text: msg });
      appFeedback.success('Presensi Ibadah Tersimpan', msg);
      onSaved?.();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || 'Tidak dapat menyimpan perubahan presensi ibadah.';
      setFeedbackBanner({ type: 'error', text: errMsg });
      appFeedback.error('Gagal Menyimpan', errMsg);
    } finally {
      setSavingStudentId(null);
    }
  };

  const handleBulkAllBerjamaah = async () => {
    if (!activeSession?.id || filteredStudents.length === 0) return;
    setBulkSaving(true);
    setFeedbackBanner(null);
    try {
      await Promise.all(
        filteredStudents.map((st) =>
          mobileApiService.verifyWorshipAttendanceStudent(String(activeSession.id), {
            student_id: String(st.id),
            attendance_status: 'hadir_berjamaah',
          }),
        ),
      );
      const updates: Record<string, string> = {};
      filteredStudents.forEach((st) => {
        updates[String(st.id)] = 'hadir_berjamaah';
      });
      setSessionStatuses((prev) => ({ ...prev, ...updates }));
      const sessLabel = activeSession?.template?.nama || getShortSessionLabel(activeSession);
      const msg = `Seluruh ${filteredStudents.length} santri ditandai Hadir Berjamaah pada ${sessLabel}.`;
      setFeedbackBanner({ type: 'success', text: msg });
      appFeedback.success('Berhasil Disimpan', msg);
      onSaved?.();
    } catch (err: any) {
      const errMsg = err?.response?.data?.message || 'Gagal menandai semua santri secara massal.';
      setFeedbackBanner({ type: 'error', text: errMsg });
      appFeedback.error('Sebagian Gagal', errMsg);
    } finally {
      setBulkSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <KeyboardAvoidingView
          style={[styles.sheet, { height: '90%' }]}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Header Gradien Emerald Primary Cerah */}
          <LinearGradient
            colors={['#047857', '#059669', '#0D9488']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.headerIconBox}>
              <MaterialCommunityIcons name="hands-pray" size={24} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.headerTitle}>Penilaian Shalat & Ibadah</Text>
              <Text style={styles.headerSubtitle}>
                Sesi ibadah dinamis dari database · ketuk status untuk simpan / ubah
              </Text>
            </View>
            <TouchableOpacity activeOpacity={0.75} onPress={onClose} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </LinearGradient>

          {/* Pilih Sesi Ibadah Dinamis dari Database */}
          <View style={styles.prayerSection}>
            {sessions.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.prayerRow}
              >
                {sessions.map((sess, idx) => {
                  const sid = String(sess.id);
                  const isActive = selectedSessionId === sid;
                  const pal = SESSION_PALETTE[idx % SESSION_PALETTE.length];
                  return (
                    <TouchableOpacity
                      key={sid}
                      activeOpacity={0.8}
                      onPress={() => {
                        setSelectedSessionId(sid);
                        setFeedbackBanner(null);
                      }}
                      style={[
                        styles.prayerChip,
                        isActive
                          ? { backgroundColor: pal.color, borderColor: pal.color }
                          : { backgroundColor: pal.bg, borderColor: pal.border },
                      ]}
                    >
                      <Text
                        style={[
                          styles.prayerChipText,
                          { color: isActive ? '#FFFFFF' : pal.color },
                        ]}
                      >
                        {getShortSessionLabel(sess)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : !loadingInit ? (
              <Text style={{ paddingHorizontal: 14, fontSize: 12, color: '#64748B' }}>
                Belum ada sesi ibadah aktif hari ini.
              </Text>
            ) : null}

            {/* Feedback Banner Konfirmasi Simpan/Ubah */}
            {feedbackBanner && (
              <View
                style={[
                  styles.feedbackBanner,
                  feedbackBanner.type === 'success'
                    ? { backgroundColor: '#D1FAE5', borderColor: '#34D399' }
                    : { backgroundColor: '#FFE4E6', borderColor: '#FB7185' },
                ]}
              >
                <MaterialCommunityIcons
                  name={feedbackBanner.type === 'success' ? 'check-circle' : 'alert-circle'}
                  size={16}
                  color={feedbackBanner.type === 'success' ? '#047857' : '#BE123C'}
                />
                <Text
                  style={{
                    flex: 1,
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: feedbackBanner.type === 'success' ? '#065F46' : '#9F1239',
                  }}
                >
                  {feedbackBanner.text}
                </Text>
              </View>
            )}

            {/* Search Bar */}
            <View style={styles.searchBar}>
              <MaterialCommunityIcons name="magnify" size={18} color="#059669" />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari nama santri atau NIS..."
                placeholderTextColor="#94A3B8"
                value={search}
                onChangeText={setSearch}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <MaterialCommunityIcons name="close-circle" size={16} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Daftar Santri Binaan */}
          {loadingInit || loadingSessionDetails ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.loadingText}>Memuat data sesi & status santri...</Text>
            </View>
          ) : filteredStudents.length === 0 ? (
            <View style={styles.centerBox}>
              <MaterialCommunityIcons name="account-group-outline" size={42} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Belum Ada Santri Binaan</Text>
              <Text style={styles.emptySub}>
                Data santri asrama untuk unit Anda belum ditemukan.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 14, gap: 10, paddingBottom: 20 }}
              showsVerticalScrollIndicator={false}
            >
              {filteredStudents.map((st) => {
                const sid = String(st.id);
                const sName = st.full_name || st.nama_lengkap || st.name || 'Santri';
                const sNis = st.nis || st.nisn || '-';
                const roomName = st.dormitory_room?.name || st.room_name || st.kelas?.nama_kelas || 'Asrama';
                const currentStatus = sessionStatuses[sid];
                const currentOpt = STATUS_OPTIONS.find((o) => o.key === currentStatus);
                const isSaving = savingStudentId === sid;

                return (
                  <View key={sid} style={styles.studentCard}>
                    <View style={styles.studentHeader}>
                      <View style={[styles.avatarBox, { backgroundColor: activePalette.color }]}>
                        <Text style={styles.avatarText}>
                          {String(sName).slice(0, 2).toUpperCase()}
                        </Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text numberOfLines={1} style={styles.studentName}>{sName}</Text>
                        <Text numberOfLines={1} style={styles.studentMeta}>
                          NIS: {sNis} · {roomName}
                        </Text>
                      </View>
                      {isSaving ? (
                        <ActivityIndicator size="small" color="#059669" />
                      ) : currentOpt ? (
                        <View style={[styles.savedPill, { backgroundColor: currentOpt.bg, borderColor: currentOpt.border, borderWidth: 1 }]}>
                          <MaterialCommunityIcons name="check-circle" size={13} color={currentOpt.color} />
                          <Text style={[styles.savedPillText, { color: currentOpt.color }]}>{currentOpt.short}</Text>
                        </View>
                      ) : (
                        <View style={[styles.savedPill, { backgroundColor: '#F1F5F9' }]}>
                          <Text style={[styles.savedPillText, { color: '#64748B' }]}>Belum Diisi</Text>
                        </View>
                      )}
                    </View>

                    <View style={styles.statusRow}>
                      {STATUS_OPTIONS.map((opt) => {
                        const isSelected = currentStatus === opt.key;
                        return (
                          <TouchableOpacity
                            key={opt.key}
                            activeOpacity={0.8}
                            disabled={isSaving}
                            onPress={() => void handleRecordStatus(st, opt.key)}
                            style={[
                              styles.statusChip,
                              isSelected
                                ? { backgroundColor: opt.color, borderColor: opt.color }
                                : { backgroundColor: opt.bg, borderColor: opt.border },
                            ]}
                          >
                            <Text
                              style={[
                                styles.statusChipText,
                                { color: isSelected ? '#FFFFFF' : opt.color },
                              ]}
                            >
                              {opt.short}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}

          {/* Sticky Footer Bulk Action */}
          <View style={[styles.footer, { paddingBottom: bottomPad }]}>
            <TouchableOpacity
              activeOpacity={0.85}
              disabled={bulkSaving || filteredStudents.length === 0 || !activeSession}
              onPress={() => void handleBulkAllBerjamaah()}
              style={[
                styles.bulkBtn,
                (bulkSaving || filteredStudents.length === 0 || !activeSession) && { opacity: 0.55 },
              ]}
            >
              {bulkSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <MaterialCommunityIcons name="check-all" size={18} color="#FFFFFF" />
                  <Text style={styles.bulkBtnText}>
                    Tandai Semua Berjamaah ({activeSession ? getShortSessionLabel(activeSession) : '-'})
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#F0FDF4',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  headerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#14B8A6',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 11.5,
    color: '#D1FAE5',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prayerSection: {
    backgroundColor: '#FFFFFF',
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
    gap: 10,
  },
  prayerRow: {
    paddingHorizontal: 14,
    gap: 8,
  },
  prayerChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.2,
  },
  prayerChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  feedbackBanner: {
    marginHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  searchBar: {
    marginHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
    paddingVertical: 0,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 10,
    fontWeight: '600',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  studentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1.2,
    borderColor: '#A7F3D0',
    shadowColor: '#059669',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  studentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  studentName: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  studentMeta: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  savedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  savedPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#047857',
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  statusChip: {
    flex: 1,
    minWidth: 58,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusChipText: {
    fontSize: 11,
    fontWeight: '800',
  },
  footer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#D1FAE5',
  },
  bulkBtn: {
    backgroundColor: '#059669',
    borderRadius: 14,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 2,
  },
  bulkBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

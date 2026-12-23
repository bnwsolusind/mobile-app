import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused, useNavigation, useRoute } from '@react-navigation/native';
import { mobileApiService, unwrapApiData } from '../services/mobileApiService';
import { getActiveBaseUrl } from '../services/api';
import { useActiveChildStore } from '../stores/activeChildStore';
import { useAuthStore } from '../stores/authStore';
import { useWalletStore } from '../stores/walletStore';
import ChildSelectorModal from '../components/ChildSelectorModal';
import { AppFeedbackModal, FeedbackType } from '../components/AppFeedbackModal';
import { getStudentAvatarSource } from '../utils/profile';
import { getStudentAttendanceStatus } from '../utils/studentAttendanceHelper';
import { subscribeRealtime } from '../services/realtimeClient';

const PARENT_HOME_BG = require('../../assets/parent_home_bg.jpg');
const NOMINAL_PRESETS = [50000, 100000, 150000, 200000, 250000];
const BANK_OPTIONS = [
  { id: 'BSI' as const, label: 'BSI', desc: 'Bank Syariah Indonesia' },
  { id: 'NAGARI' as const, label: 'Bank Nagari', desc: 'VA Bank Nagari' },
];

const formatRupiah = (amount?: number | null) =>
  `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;

const formatDateTime = (iso?: string | null) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export default function StudentWalletScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const isFocused = useIsFocused();
  const scrollRef = useRef<ScrollView>(null);

  const activeChildId = useActiveChildStore((s) => s.activeChildId);
  const childrenList = useActiveChildStore((s) => s.children);
  const setStudentBalance = useWalletStore((s) => s.setStudentBalance);
  const activeChild = useMemo(
    () => childrenList.find((c) => String(c.id) === String(activeChildId)) || childrenList[0] || null,
    [childrenList, activeChildId]
  );
  const student: any = activeChild || route?.params?.student || null;
  const sId = student?.id || student?.student_id;
  const attendanceStatus = useMemo(() => getStudentAttendanceStatus(student), [student]);

  const authUser = useAuthStore((s) => s.user);
  const isStudentAccount = useMemo(() => {
    const rawRoles: any[] = Array.isArray(authUser?.roles)
      ? authUser.roles
      : authUser?.role
        ? [authUser.role]
        : [];
    const normalized = rawRoles.map((r) => String(typeof r === 'string' ? r : r?.name || '').trim().toLowerCase());
    const hasParentOrAdmin = normalized.some((r) =>
      ['orang tua', 'orang_tua', 'orang-tua', 'orangtua', 'wali murid', 'parent', 'wali', 'super admin', 'super_admin', 'admin'].includes(r)
    );
    const hasStudent = normalized.some((r) => ['siswa', 'student'].includes(r));
    return hasStudent && !hasParentOrAdmin;
  }, [authUser]);

  const [showChildSelectorModal, setShowChildSelectorModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'mutasi' | 'topup' | 'limit' | 'pin'>(
    route?.params?.initialTab || 'topup'
  );
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [summary, setSummary] = useState<any>(null);

  const sName = student?.full_name || student?.nama_lengkap || student?.name || summary?.student?.full_name || 'Ananda';
  const sUnit =
    student?.unit_name ||
    student?.education_unit?.name ||
    student?.kelas?.unit_pendidikan?.name ||
    student?.kelas?.unitPendidikan?.name ||
    summary?.student?.unit_name ||
    '';
  const sKelas =
    (typeof student?.kelas === 'string'
      ? student?.kelas
      : student?.kelas?.nama_kelas || student?.kelas?.name) ||
    student?.class_name ||
    summary?.student?.class_name ||
    '';
  const [transactions, setTransactions] = useState<any[]>([]);
  const [topups, setTopups] = useState<any[]>([]);
  const [txFilter, setTxFilter] = useState<'ALL' | 'TOPUP' | 'PURCHASE'>('ALL');
  const [limitRequests, setLimitRequests] = useState<any[]>([]);
  const [error, setError] = useState('');

  // Topup form
  const [selectedBank, setSelectedBank] = useState<'BSI' | 'NAGARI'>('BSI');
  const [selectedNominal, setSelectedNominal] = useState<number>(50000);
  const [isCustomNominal, setIsCustomNominal] = useState(false);
  const [customNominalText, setCustomNominalText] = useState('');
  const [creatingTopup, setCreatingTopup] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [successModalData, setSuccessModalData] = useState<{ amount: number; balance: number } | null>(null);
  const [selectedTx, setSelectedTx] = useState<any>(null);

  // Limit request form
  const [reqDailyLimit, setReqDailyLimit] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [submittingLimit, setSubmittingLimit] = useState(false);

  // PIN 6-Digit form
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPinDigits, setShowPinDigits] = useState(false);
  const [submittingPin, setSubmittingPin] = useState(false);
  const [feedback, setFeedback] = useState<{
    visible: boolean;
    type: FeedbackType;
    title: string;
    message: string;
  }>({ visible: false, type: 'info', title: '', message: '' });

  const showFeedback = (type: FeedbackType, title: string, message: string) => {
    setFeedback({ visible: true, type, title, message });
  };

  const loadWalletData = useCallback(async () => {
    try {
      setError('');
      const sidParam = sId ? String(sId) : undefined;
      const [sumRes, txRes, reqRes] = await Promise.all([
        mobileApiService.getWalletSummary(sidParam),
        mobileApiService.getWalletTransactions({ student_id: sidParam, type: txFilter }),
        mobileApiService.getWalletLimitRequests(sidParam),
      ]);
      const sumData = unwrapApiData<any>(sumRes);
      const txData = unwrapApiData<any>(txRes);
      const reqData = unwrapApiData<any>(reqRes);
      setSummary(sumData);
      if (sumData && sumData.balance !== undefined) {
        setStudentBalance(sId || sumData?.student?.id, Number(sumData.balance || 0));
      }
      setTransactions(txData?.transactions || []);
      setTopups(Array.isArray(txData?.topups) ? txData.topups : []);
      setLimitRequests(Array.isArray(reqData) ? reqData : []);
    } catch (e: any) {
      setError(e?.response?.data?.message || 'Gagal memuat data dompet siswa.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [sId, txFilter]);

  useEffect(() => {
    setLoading(true);
    loadWalletData();
  }, [loadWalletData]);

  useEffect(() => {
    if (isFocused) {
      loadWalletData();
    }
  }, [isFocused, loadWalletData]);

  // Refresh instan saat ada broadcast WebSocket dompet/notifikasi
  useEffect(() => {
    return subscribeRealtime((event) => {
      if (event?.module === 'wallet' || event?.module === 'notification') {
        loadWalletData();
      }
    });
  }, [loadWalletData]);

  const effectiveNominal = useMemo(() => {
    if (!isCustomNominal) return selectedNominal;
    const parsed = Number(customNominalText.replace(/\D/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }, [isCustomNominal, selectedNominal, customNominalText]);

  const isCustomBelowMin = isCustomNominal && effectiveNominal < 10000;
  const isCustomAboveMax = isCustomNominal && effectiveNominal > 1000000;
  const isNominalInvalid = effectiveNominal < 10000 || effectiveNominal > 1000000;

  const handleCreateTopup = async () => {
    if (effectiveNominal < 10000 || effectiveNominal > 1000000) {
      showFeedback('warning', 'Nominal Tidak Valid', 'Nominal top up harus antara Rp 10.000 sampai Rp 1.000.000.');
      return;
    }
    try {
      setCreatingTopup(true);
      const res = await mobileApiService.createWalletTopup({
        student_id: sId ? String(sId) : undefined,
        nominal: effectiveNominal,
        bank: selectedBank,
      });
      if (res?.success) {
        await loadWalletData();
      } else {
        showFeedback('info', 'Informasi', res?.message || 'Tidak dapat membuat VA top up.');
      }
    } catch (e: any) {
      const msg = e?.response?.data?.message || `Gagal membuat Virtual Account ${selectedBank}.`;
      showFeedback('error', 'Gagal Membuat VA', msg);
      await loadWalletData();
    } finally {
      setCreatingTopup(false);
    }
  };

  const handleCheckStatus = async (topupId: string) => {
    try {
      setCheckingStatus(true);
      const prevBalance = Number(summary?.balance || 0);
      const res = await mobileApiService.checkWalletTopupStatus(topupId, sId ? String(sId) : undefined);
      await loadWalletData();
      const newBalance = Number(res?.balance ?? prevBalance);
      if (res?.balance !== undefined) {
        setStudentBalance(sId, newBalance);
      }
      if (res?.data?.status === 'SUKSES' && newBalance > prevBalance) {
        setSuccessModalData({
          amount: Number(res?.data?.nominal || newBalance - prevBalance),
          balance: newBalance,
        });
      } else {
        showFeedback('info', 'Status Top Up', `Status saat ini: ${res?.data?.status || 'MENUNGGU'}`);
      }
    } catch (e: any) {
      showFeedback('error', 'Gagal Cek Status', e?.response?.data?.message || 'Coba lagi beberapa saat.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSimulateWebhook = async (topupId: string, nominal: number) => {
    try {
      setCheckingStatus(true);
      const res = await mobileApiService.simulateWalletWebhook(topupId, sId ? String(sId) : undefined);
      const newSummary = unwrapApiData<any>(res);
      await loadWalletData();
      setSuccessModalData({
        amount: nominal,
        balance: Number(newSummary?.balance || 0),
      });
    } catch (e: any) {
      showFeedback('error', 'Simulasi Gagal', e?.response?.data?.message || 'Gagal mensimulasikan callback.');
    } finally {
      setCheckingStatus(false);
    }
  };

  const handleSubmitLimitRequest = async () => {
    const val = Number(reqDailyLimit.replace(/\D/g, ''));
    if (!val || val < 5000 || val > 1000000) {
      showFeedback('warning', 'Nominal Tidak Valid', 'Batas harian yang diajukan minimal Rp 5.000 dan maksimal Rp 1.000.000.');
      return;
    }
    try {
      setSubmittingLimit(true);
      const res = await mobileApiService.requestWalletLimit({
        student_id: sId ? String(sId) : undefined,
        requested_daily_limit: val,
        reason: reqReason.trim() || undefined,
      });
      showFeedback('success', 'Pengajuan Terkirim', res?.message || 'Menunggu verifikasi pihak sekolah.');
      setReqDailyLimit('');
      setReqReason('');
      await loadWalletData();
    } catch (e: any) {
      showFeedback('error', 'Gagal Mengajukan', e?.response?.data?.message || 'Tidak dapat mengirim pengajuan.');
    } finally {
      setSubmittingLimit(false);
    }
  };

  const activeTopup = summary?.active_topup;
  const limits = summary?.limits || {};
  const pinSecurity = summary?.pin_security || {};
  const spentToday = Number(limits.spent_today || 0);
  const dailyLimit = Number(limits.effective_daily_limit || 25000);
  const limitPct = dailyLimit > 0 ? Math.min(100, Math.round((spentToday / dailyLimit) * 100)) : 0;
  const requiresCurrentPin = Boolean(isStudentAccount && pinSecurity?.has_pin);

  const handleSubmitPin = async () => {
    const cleanNew = newPin.replace(/\D/g, '');
    const cleanConfirm = confirmPin.replace(/\D/g, '');
    const cleanCurrent = currentPin.replace(/\D/g, '');

    if (requiresCurrentPin && cleanCurrent.length !== 6) {
      showFeedback('warning', 'PIN Lama Wajib Diisi', 'Masukkan PIN lama yang terdiri dari 6 digit angka.');
      return;
    }
    if (cleanNew.length !== 6) {
      showFeedback('warning', 'Format PIN Tidak Valid', 'PIN baru harus terdiri dari tepat 6 digit angka.');
      return;
    }
    if (cleanNew !== cleanConfirm) {
      showFeedback('warning', 'Konfirmasi PIN Tidak Cocok', 'Pastikan konfirmasi PIN sama persis dengan PIN baru.');
      return;
    }

    try {
      setSubmittingPin(true);
      const res = await mobileApiService.setWalletPin({
        student_id: sId ? String(sId) : undefined,
        current_pin: requiresCurrentPin ? cleanCurrent : undefined,
        new_pin: cleanNew,
        confirm_pin: cleanConfirm,
      });
      showFeedback('success', 'PIN Belanja Tersimpan', res?.message || 'PIN 6-digit koperasi berhasil diperbarui.');
      setCurrentPin('');
      setNewPin('');
      setConfirmPin('');
      await loadWalletData();
    } catch (e: any) {
      const msg = e?.response?.data?.message || 'Gagal menyimpan PIN belanja. Periksa kembali input Anda.';
      showFeedback('error', 'Gagal Menyimpan PIN', msg);
    } finally {
      setSubmittingPin(false);
    }
  };

  // Auto-polling tiap 10 detik saat layar terbuka & masih ada top up MENUNGGU
  useEffect(() => {
    const activeStatus = String(activeTopup?.status || '').toUpperCase();
    if (!isFocused || !activeTopup?.id || (activeStatus !== 'MENUNGGU' && activeStatus !== 'PENDING')) {
      return;
    }

    let cancelled = false;
    const timer = setInterval(async () => {
      if (cancelled) return;
      try {
        const prevBalance = Number(summary?.balance || 0);
        const res = await mobileApiService.checkWalletTopupStatus(
          String(activeTopup.id),
          sId ? String(sId) : undefined
        );
        if (cancelled) return;
        const remoteStatus = String(res?.data?.status || '').toUpperCase();
        if (remoteStatus === 'SUKSES') {
          const newBalance = Number(res?.balance ?? prevBalance);
          setStudentBalance(sId, newBalance);
          await loadWalletData();
          if (!cancelled) {
            setSuccessModalData({
              amount: Number(res?.data?.nominal || Math.max(0, newBalance - prevBalance)),
              balance: newBalance,
            });
          }
        } else if (remoteStatus && remoteStatus !== 'MENUNGGU' && remoteStatus !== 'PENDING') {
          await loadWalletData();
        }
      } catch {
        // Silent retry pada siklus berikutnya
      }
    }, 10000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isFocused, activeTopup?.id, activeTopup?.status, sId, summary?.balance, loadWalletData, setStudentBalance]);

  return (
    <View style={styles.root}>
      <Image source={PARENT_HOME_BG} style={styles.bgImage} resizeMode="cover" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        {/* Fixed Top Navigation Bar */}
        <View style={[styles.topBar, { paddingTop: insets.top + 8, paddingHorizontal: 16, marginBottom: 6 }]}>
          <TouchableOpacity style={styles.circleBtn} onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#065F46" />
          </TouchableOpacity>
          <View style={{ alignItems: 'center' }}>
            <Text style={styles.pageTitle}>Dompet &amp; Saldo Belanja</Text>
            <Text style={styles.pageSubtitle}>Koperasi Dar el-Iman • VA BSI &amp; Bank Nagari</Text>
          </View>
          <TouchableOpacity style={styles.circleBtn} onPress={() => navigation.navigate('Beranda')}>
            <MaterialCommunityIcons name="home-outline" size={22} color="#065F46" />
          </TouchableOpacity>
        </View>

        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: 4, paddingBottom: insets.bottom + 140, paddingHorizontal: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadWalletData();
            }}
            tintColor="#059669"
          />
        }
      >

        {/* Student Profile Section */}
        <View style={styles.studentProfileRow}>
          <TouchableOpacity
            activeOpacity={childrenList.length > 1 ? 0.75 : 1}
            onPress={childrenList.length > 1 ? () => setShowChildSelectorModal(true) : undefined}
            style={{ position: 'relative' }}
          >
            <View style={styles.studentAvatarRing}>
              <Image source={getStudentAvatarSource(student)} style={styles.studentAvatarImg} resizeMode="cover" />
            </View>
            {childrenList.length > 1 && (
              <View style={styles.avatarSwitcherBadge}>
                <MaterialCommunityIcons name="swap-horizontal" size={13} color="#FFFFFF" />
              </View>
            )}
          </TouchableOpacity>

          <View style={styles.studentProfileInfoCol}>
            <TouchableOpacity
              activeOpacity={childrenList.length > 1 ? 0.75 : 1}
              onPress={childrenList.length > 1 ? () => setShowChildSelectorModal(true) : undefined}
              style={styles.studentNameRow}
            >
              <Text numberOfLines={1} style={styles.studentProfileName}>
                {sName}
              </Text>
            </TouchableOpacity>

            {sUnit ? (
              <View style={styles.studentMetaRow}>
                <MaterialCommunityIcons name="school-outline" size={12} color="#047857" style={{ marginRight: 4 }} />
                <Text numberOfLines={1} style={styles.studentProfileUnitText}>
                  {sUnit}
                </Text>
              </View>
            ) : null}

            <View style={styles.studentClassStatusRow}>
              {sKelas ? (
                <View style={styles.studentMetaRow}>
                  <MaterialCommunityIcons name="door-open" size={12} color="#065F46" style={{ marginRight: 4 }} />
                  <Text numberOfLines={1} style={styles.studentProfileClassText}>
                    {sKelas}
                  </Text>
                </View>
              ) : null}

              <View
                style={[
                  styles.walletStatusBadge,
                  {
                    backgroundColor: attendanceStatus.bg,
                    borderColor: attendanceStatus.border,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={attendanceStatus.icon as any}
                  size={12}
                  color={attendanceStatus.color}
                  style={{ marginRight: 4 }}
                />
                <Text style={{ fontSize: 10.5, fontWeight: '800', color: attendanceStatus.color }}>
                  {attendanceStatus.label}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Hero Balance Card */}
        <LinearGradient
          colors={['#059669', '#0D9488']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.balanceCard}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.walletIconCircle}>
                <MaterialCommunityIcons name="wallet-outline" size={26} color="#059669" />
              </View>
              <View>
                <Text style={styles.balanceLabel}>Saldo Saat Ini</Text>
                <Text style={styles.balanceValue}>{formatRupiah(summary?.balance)}</Text>
              </View>
            </View>
            {limits.is_frozen && (
              <View style={styles.frozenBadge}>
                <MaterialCommunityIcons name="lock" size={12} color="#FFF" />
                <Text style={styles.frozenBadgeText}>Dibekukan</Text>
              </View>
            )}
          </View>

          <View style={styles.limitProgressWrap}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={styles.limitProgressLabel}>
                Terpakai Hari Ini: {formatRupiah(spentToday)}
              </Text>
              <Text style={styles.limitProgressLabel}>
                Batas: {formatRupiah(dailyLimit)}
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${limitPct}%` }]} />
            </View>
          </View>
        </LinearGradient>

        {/* Segmented Sub-Tabs */}
        <View style={styles.tabBar}>
          {[
            { id: 'topup', label: 'Top Up', icon: 'wallet-plus-outline' },
            { id: 'mutasi', label: 'Transaksi', icon: 'format-list-bulleted' },
            { id: 'limit', label: 'Limit', icon: 'shield-check-outline' },
            { id: 'pin', label: 'PIN 6-Digit', icon: 'lock-outline' },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tabBtn, active && styles.tabBtnActive]}
                onPress={() => setActiveTab(tab.id as any)}
              >
                <MaterialCommunityIcons
                  name={tab.icon as any}
                  size={15}
                  color={active ? '#FFFFFF' : '#475569'}
                />
                <Text style={[styles.tabBtnText, active && styles.tabBtnTextActive]} numberOfLines={1}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.mutedText}>Memuat dompet siswa...</Text>
          </View>
        ) : error ? (
          <View style={styles.card}>
            <Text style={{ color: '#DC2626', fontWeight: '700', textAlign: 'center' }}>{error}</Text>
          </View>
        ) : (
          <>
            {/* TAB 1: TOP UP VA (BSI & NAGARI) */}
            {activeTab === 'topup' && (
              <View style={{ gap: 12 }}>
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <MaterialCommunityIcons name="bank-outline" size={18} color="#059669" />
                    <Text style={styles.cardTitle}>Pilih Bank Pembayaran (Virtual Account)</Text>
                  </View>

                  <View style={styles.bankGrid}>
                    {BANK_OPTIONS.map((b) => {
                      const activeBank = selectedBank === b.id;
                      return (
                        <TouchableOpacity
                          key={b.id}
                          style={[styles.bankCard, activeBank && styles.bankCardSelected]}
                          onPress={() => setSelectedBank(b.id)}
                          disabled={Boolean(activeTopup)}
                        >
                          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Text style={[styles.bankLabel, activeBank && styles.bankLabelSelected]}>
                              {b.label}
                            </Text>
                            <MaterialCommunityIcons
                              name={activeBank ? 'radiobox-marked' : 'radiobox-blank'}
                              size={18}
                              color={activeBank ? '#059669' : '#94A3B8'}
                            />
                          </View>
                          <Text style={styles.bankDesc}>{b.desc}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={[styles.cardHeaderRow, { marginTop: 14 }]}>
                    <MaterialCommunityIcons name="wallet-plus" size={18} color="#059669" />
                    <Text style={styles.cardTitle}>
                      Pilih Nominal Top Up ({selectedBank === 'NAGARI' ? 'VA Bank Nagari' : 'VA BSI'})
                    </Text>
                  </View>

                  <View style={styles.presetGrid}>
                    {NOMINAL_PRESETS.map((amt) => {
                      const selected = !isCustomNominal && selectedNominal === amt;
                      return (
                        <TouchableOpacity
                          key={amt}
                          style={[styles.presetBtn, selected && styles.presetBtnSelected]}
                          onPress={() => {
                            setIsCustomNominal(false);
                            setSelectedNominal(amt);
                          }}
                        >
                          <Text style={[styles.presetText, selected && styles.presetTextSelected]}>
                            {formatRupiah(amt)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                    <TouchableOpacity
                      style={[styles.presetBtn, isCustomNominal && styles.presetBtnSelected]}
                      onPress={() => setIsCustomNominal(true)}
                    >
                      <Text style={[styles.presetText, isCustomNominal && styles.presetTextSelected]}>
                        Nominal Lain
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {isCustomNominal && (
                    <View>
                      <TextInput
                        value={customNominalText}
                        onChangeText={(txt) => setCustomNominalText(txt.replace(/\D/g, ''))}
                        keyboardType="numeric"
                        placeholder="Masukkan nominal (Rp10.000 - Rp1.000.000)"
                        style={[
                          styles.input,
                          (isCustomBelowMin || isCustomAboveMax) && { borderColor: '#DC2626', backgroundColor: '#FEF2F2' },
                        ]}
                        onFocus={() => {
                          setTimeout(() => {
                            scrollRef.current?.scrollTo({ y: 260, animated: true });
                          }, 180);
                        }}
                      />
                      {isCustomBelowMin && (
                        <View style={styles.inlineErrorBox}>
                          <MaterialCommunityIcons name="alert-circle-outline" size={14} color="#DC2626" />
                          <Text style={styles.inlineErrorText}>
                            Nominal minimal top up adalah Rp 10.000. Tidak boleh lebih rendah dari Rp 10.000.
                          </Text>
                        </View>
                      )}
                      {isCustomAboveMax && (
                        <View style={styles.inlineErrorBox}>
                          <MaterialCommunityIcons name="alert-circle-outline" size={14} color="#DC2626" />
                          <Text style={styles.inlineErrorText}>
                            Nominal maksimal top up adalah Rp 1.000.000.
                          </Text>
                        </View>
                      )}
                    </View>
                  )}

                  {!activeTopup && (
                    <TouchableOpacity
                      style={[
                        styles.primaryBtn,
                        (creatingTopup || isNominalInvalid) && { opacity: 0.5, backgroundColor: isNominalInvalid ? '#94A3B8' : '#059669' },
                      ]}
                      onPress={handleCreateTopup}
                      disabled={creatingTopup || isNominalInvalid}
                    >
                      {creatingTopup ? (
                        <ActivityIndicator color="#FFF" />
                      ) : (
                        <>
                          <MaterialCommunityIcons name="bank-transfer" size={20} color="#FFF" />
                          <Text style={styles.primaryBtnText}>
                            {isCustomBelowMin
                              ? 'Minimal Top Up Rp 10.000'
                              : isCustomAboveMax
                              ? 'Maksimal Top Up Rp 1.000.000'
                              : `Buat Nomor VA ${selectedBank === 'NAGARI' ? 'Bank Nagari' : 'BSI'} (${formatRupiah(effectiveNominal)})`}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.infoBox}>
                  <MaterialCommunityIcons name="information" size={20} color="#059669" />
                  <Text style={styles.infoText}>
                    Pembayaran dilakukan melalui <Text style={{ fontWeight: '800' }}>VA BSI atau Bank Nagari SIPDEI</Text>. Saldo bertambah otomatis setelah pembayaran terkonfirmasi oleh SIPDEI.
                  </Text>
                </View>

                {activeTopup && (
                  <View style={styles.card}>
                    <View style={styles.cardHeaderRow}>
                      <MaterialCommunityIcons name="barcode-scan" size={18} color="#059669" />
                      <Text style={styles.cardTitle}>
                        Nomor Virtual Account ({activeTopup.bank === 'NAGARI' ? 'Bank Nagari' : 'BSI'})
                      </Text>
                    </View>

                    <View style={styles.vaBox}>
                      <Text style={styles.vaNumber}>{activeTopup.nomor_va || '-'}</Text>
                      <TouchableOpacity
                        style={styles.copyBtn}
                        onPress={() =>
                          Share.share({
                            message: `VA ${activeTopup.bank === 'NAGARI' ? 'Bank Nagari' : 'BSI'} Top Up Saldo ${sName}: ${activeTopup.nomor_va} (Nominal ${formatRupiah(activeTopup.nominal)})`,
                          })
                        }
                      >
                        <MaterialCommunityIcons name="content-copy" size={16} color="#059669" />
                        <Text style={styles.copyBtnText}>Salin</Text>
                      </TouchableOpacity>
                    </View>

                    <Text style={styles.expiryText}>
                      Nominal: {formatRupiah(activeTopup.nominal)} • Berlaku hingga: {formatDateTime(activeTopup.expired_at)}
                    </Text>

                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { flex: 1 }]}
                        onPress={() => handleCheckStatus(activeTopup.id)}
                        disabled={checkingStatus}
                      >
                        <MaterialCommunityIcons name="refresh" size={18} color="#059669" />
                        <Text style={styles.secondaryBtnText}>Cek Status</Text>
                      </TouchableOpacity>

                      {summary?.simulation_mode && (
                        <TouchableOpacity
                          style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                          onPress={() => handleSimulateWebhook(activeTopup.id, activeTopup.nominal)}
                          disabled={checkingStatus}
                        >
                          <MaterialCommunityIcons name="check-decagram" size={18} color="#FFF" />
                          <Text style={styles.primaryBtnText}>Simulasi Bayar</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* TAB 2: LIST TRANSAKSI */}
            {activeTab === 'mutasi' && (
              <View style={styles.card}>
                <View style={styles.filterRow}>
                  {[
                    { id: 'ALL', label: 'Semua' },
                    { id: 'TOPUP', label: 'Top Up' },
                    { id: 'PURCHASE', label: 'Belanja Koperasi' },
                  ].map((f) => (
                    <TouchableOpacity
                      key={f.id}
                      style={[styles.filterPill, txFilter === f.id && styles.filterPillActive]}
                      onPress={() => setTxFilter(f.id as any)}
                    >
                      <Text style={[styles.filterText, txFilter === f.id && styles.filterTextActive]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {txFilter !== 'PURCHASE' && topups.length > 0 && (
                  <View style={{ marginBottom: transactions.length > 0 ? 14 : 0 }}>
                    <Text style={styles.sectionSubTitle}>Tagihan & Riwayat Top Up VA</Text>
                    {topups.map((tp) => {
                      const st = String(tp.status || 'MENUNGGU').toUpperCase();
                      const isPending = st === 'MENUNGGU' || st === 'PENDING';
                      const isSuccess = st === 'SUKSES' || st === 'PAID';
                      const badgeBg = isSuccess ? '#D1FAE5' : isPending ? '#FEF3C7' : '#F1F5F9';
                      const badgeColor = isSuccess ? '#059669' : isPending ? '#D97706' : '#64748B';
                      return (
                        <View key={`tp-${tp.id}`} style={styles.txRow}>
                          <View style={[styles.txIcon, { backgroundColor: badgeBg }]}>
                            <MaterialCommunityIcons
                              name={isSuccess ? 'check-circle-outline' : isPending ? 'clock-outline' : 'close-circle-outline'}
                              size={18}
                              color={badgeColor}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.txDesc}>
                              Top Up VA {tp.bank || 'BSI'} {tp.nomor_va ? `• ${tp.nomor_va}` : ''}
                            </Text>
                            <Text style={styles.txMeta}>
                              {formatDateTime(tp.paid_at || tp.created_at)}
                            </Text>
                            {isPending && (
                              <TouchableOpacity
                                style={styles.inlineCheckBtn}
                                onPress={() => handleCheckStatus(String(tp.id))}
                                disabled={checkingStatus}
                              >
                                <MaterialCommunityIcons name="refresh" size={12} color="#059669" />
                                <Text style={styles.inlineCheckBtnText}>Cek Status</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                          <View style={{ alignItems: 'flex-end', gap: 4 }}>
                            <Text style={[styles.txAmount, { color: isSuccess ? '#059669' : '#0F172A' }]}>
                              {isSuccess ? '+ ' : ''}{formatRupiah(tp.nominal)}
                            </Text>
                            <View style={[styles.topupStatusPill, { backgroundColor: badgeBg }]}>
                              <Text style={[styles.topupStatusText, { color: badgeColor }]}>{st}</Text>
                            </View>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}

                {transactions.length === 0 ? (
                  (txFilter === 'PURCHASE' || topups.length === 0) ? (
                    <Text style={[styles.mutedText, { paddingVertical: 24 }]}>
                      Belum ada riwayat transaksi.
                    </Text>
                  ) : null
                ) : (
                  <>
                    {txFilter !== 'PURCHASE' && topups.length > 0 && (
                      <Text style={styles.sectionSubTitle}>Mutasi Saldo (Berhasil)</Text>
                    )}
                    {transactions.map((tx) => {
                      const isCredit = tx.direction === 'CREDIT';
                      const txItems: any[] = Array.isArray(tx.items) ? tx.items : [];
                      const itemSummary = txItems
                        .slice(0, 2)
                        .map((it) => `${it?.name || it?.product_name || 'Produk'} (${Number(it?.qty ?? it?.quantity ?? 1)}x)`)
                        .join(', ');
                      return (
                        <TouchableOpacity
                          key={tx.id}
                          style={styles.txRow}
                          activeOpacity={0.75}
                          onPress={() => setSelectedTx(tx)}
                        >
                          <View style={[styles.txIcon, { backgroundColor: isCredit ? '#D1FAE5' : '#FEE2E2' }]}>
                            <MaterialCommunityIcons
                              name={isCredit ? 'arrow-down-left' : 'cart-outline'}
                              size={18}
                              color={isCredit ? '#059669' : '#DC2626'}
                            />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.txDesc}>{tx.description}</Text>
                            <Text style={styles.txMeta}>
                              {formatDateTime(tx.transacted_at)}
                              {tx.scan_method ? ` • ${tx.scan_method}` : ''}
                            </Text>
                            {txItems.length > 0 && (
                              <Text style={styles.txItemsPreview} numberOfLines={1}>
                                {txItems.length} item: {itemSummary}
                                {txItems.length > 2 ? ` +${txItems.length - 2} lainnya` : ''}
                              </Text>
                            )}
                            <Text style={styles.txReceiptHint}>Ketuk untuk lihat struk ›</Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text style={[styles.txAmount, { color: isCredit ? '#059669' : '#DC2626' }]}>
                              {isCredit ? '+' : '-'} {formatRupiah(tx.amount)}
                            </Text>
                            <Text style={styles.txBalance}>Saldo: {formatRupiah(tx.balance_after)}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </>
                )}
              </View>
            )}

            {/* TAB 3: BATAS BELANJA & PENGAJUAN ORTU */}
            {activeTab === 'limit' && (
              <View style={{ gap: 12 }}>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Aturan Batas Belanja Anak</Text>
                  <View style={styles.limitGrid}>
                    <View style={styles.limitStatBox}>
                      <Text style={styles.limitStatLabel}>Batas Harian Aktif</Text>
                      <Text style={styles.limitStatValue}>{formatRupiah(dailyLimit)}</Text>
                    </View>
                    <View style={styles.limitStatBox}>
                      <Text style={styles.limitStatLabel}>Sisa Hari Ini</Text>
                      <Text style={styles.limitStatValue}>{formatRupiah(limits.remaining_daily_limit)}</Text>
                    </View>
                  </View>

                  <Text style={styles.sectionLabel}>Ajukan Perubahan Batas Maksimal Harian</Text>
                  <TextInput
                    value={reqDailyLimit}
                    onChangeText={setReqDailyLimit}
                    keyboardType="numeric"
                    placeholder="Contoh: 30000"
                    style={styles.input}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollRef.current?.scrollTo({ y: 260, animated: true });
                      }, 180);
                    }}
                  />
                  <TextInput
                    value={reqReason}
                    onChangeText={setReqReason}
                    placeholder="Alasan pengajuan (opsional)"
                    style={[styles.input, { marginTop: 8 }]}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollRef.current?.scrollTo({ y: 310, animated: true });
                      }, 180);
                    }}
                  />
                  <TouchableOpacity
                    style={[styles.primaryBtn, submittingLimit && { opacity: 0.7 }]}
                    onPress={handleSubmitLimitRequest}
                    disabled={submittingLimit}
                  >
                    <Text style={styles.primaryBtnText}>
                      {submittingLimit ? 'Mengirim...' : 'Kirim Pengajuan ke Sekolah'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Riwayat Pengajuan Limit</Text>
                  {limitRequests.length === 0 ? (
                    <Text style={[styles.mutedText, { paddingVertical: 12 }]}>
                      Belum ada pengajuan perubahan limit.
                    </Text>
                  ) : (
                    limitRequests.map((req) => (
                      <View key={req.id} style={styles.txRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.txDesc}>
                            Usulan: {formatRupiah(req.requested_daily_limit)} / hari
                          </Text>
                          <Text style={styles.txMeta}>
                            {req.reason || 'Tanpa catatan'} • {formatDateTime(req.created_at)}
                          </Text>
                          {req.review_notes && (
                            <Text style={{ fontSize: 11, color: '#059669', marginTop: 2 }}>
                              Catatan Sekolah: {req.review_notes}
                            </Text>
                          )}
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor:
                                req.status === 'APPROVED'
                                  ? '#D1FAE5'
                                  : req.status === 'REJECTED'
                                    ? '#FEE2E2'
                                    : '#FEF3C7',
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: '800',
                              color:
                                req.status === 'APPROVED'
                                  ? '#065F46'
                                  : req.status === 'REJECTED'
                                    ? '#991B1B'
                                    : '#92400E',
                            }}
                          >
                            {req.status}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </View>
            )}

            {/* TAB 4: KEAMANAN PIN 6-DIGIT KOPERASI */}
            {activeTab === 'pin' && (
              <View style={{ gap: 12 }}>
                <View style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <MaterialCommunityIcons name="shield-lock-outline" size={18} color="#059669" />
                    <Text style={styles.cardTitle}>Keamanan PIN Belanja Koperasi (6 Digit)</Text>
                  </View>

                  <View style={styles.limitGrid}>
                    <View style={styles.limitStatBox}>
                      <Text style={styles.limitStatLabel}>Status PIN</Text>
                      <Text
                        style={[
                          styles.limitStatValue,
                          {
                            color: pinSecurity?.is_pin_locked
                              ? '#DC2626'
                              : pinSecurity?.has_pin
                                ? '#059669'
                                : '#D97706',
                          },
                        ]}
                      >
                        {pinSecurity?.is_pin_locked
                          ? 'Terkunci'
                          : pinSecurity?.has_pin
                            ? 'Aktif'
                            : 'Belum Diatur'}
                      </Text>
                    </View>
                    <View style={styles.limitStatBox}>
                      <Text style={styles.limitStatLabel}>Kebijakan Unit</Text>
                      <Text style={styles.limitStatValue}>
                        {pinSecurity?.require_pin === false ? 'Opsional' : 'Wajib PIN'}
                      </Text>
                    </View>
                  </View>

                  {pinSecurity?.is_pin_locked && (
                    <View style={styles.inlineErrorBox}>
                      <MaterialCommunityIcons name="lock-alert-outline" size={15} color="#DC2626" />
                      <Text style={styles.inlineErrorText}>
                        PIN terkunci sementara karena salah memasukkan PIN berulang kali
                        {pinSecurity?.pin_locked_until ? ` (hingga ${formatDateTime(pinSecurity.pin_locked_until)})` : ''}.
                        {!isStudentAccount
                          ? ' Anda dapat langsung mengatur PIN baru di bawah ini untuk membuka kunci.'
                          : ' Hubungi Orang Tua atau Admin Unit untuk mereset PIN.'}
                      </Text>
                    </View>
                  )}

                  {Number(pinSecurity?.pin_free_max_amount || 0) > 0 && (
                    <View style={[styles.infoBox, { marginTop: 8 }]}>
                      <MaterialCommunityIcons name="information-outline" size={18} color="#059669" />
                      <Text style={styles.infoText}>
                        Transaksi hingga <Text style={{ fontWeight: '800' }}>{formatRupiah(pinSecurity.pin_free_max_amount)}</Text> tidak memerlukan PIN. Di atas nominal tersebut wajib memasukkan PIN 6 digit.
                      </Text>
                    </View>
                  )}

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 4 }}>
                    <Text style={[styles.sectionLabel, { marginTop: 0, marginBottom: 0 }]}>
                      {pinSecurity?.has_pin ? 'Ubah / Reset PIN 6-Digit' : 'Buat PIN Belanja Baru (6 Digit)'}
                    </Text>
                    <TouchableOpacity
                      onPress={() => setShowPinDigits((v) => !v)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 }}
                    >
                      <MaterialCommunityIcons
                        name={showPinDigits ? 'eye-off-outline' : 'eye-outline'}
                        size={15}
                        color="#059669"
                      />
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#059669' }}>
                        {showPinDigits ? 'Sembunyikan' : 'Lihat PIN'}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {requiresCurrentPin && (
                    <TextInput
                      value={currentPin}
                      onChangeText={(t) => setCurrentPin(t.replace(/\D/g, '').slice(0, 6))}
                      keyboardType="number-pad"
                      maxLength={6}
                      secureTextEntry={!showPinDigits}
                      placeholder="PIN Lama (6 digit angka)"
                      style={[styles.input, { marginBottom: 8, letterSpacing: showPinDigits ? 4 : 2 }]}
                    />
                  )}

                  <TextInput
                    value={newPin}
                    onChangeText={(t) => setNewPin(t.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    secureTextEntry={!showPinDigits}
                    placeholder="PIN Baru (6 digit angka)"
                    style={[styles.input, { letterSpacing: showPinDigits ? 4 : 2 }]}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollRef.current?.scrollTo({ y: 260, animated: true });
                      }, 180);
                    }}
                  />

                  <TextInput
                    value={confirmPin}
                    onChangeText={(t) => setConfirmPin(t.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad"
                    maxLength={6}
                    secureTextEntry={!showPinDigits}
                    placeholder="Konfirmasi PIN Baru (6 digit angka)"
                    style={[styles.input, { marginTop: 8, letterSpacing: showPinDigits ? 4 : 2 }]}
                    onFocus={() => {
                      setTimeout(() => {
                        scrollRef.current?.scrollTo({ y: 310, animated: true });
                      }, 180);
                    }}
                  />

                  <Text style={{ fontSize: 11, color: '#64748B', marginTop: 6 }}>
                    {!isStudentAccount
                      ? 'Sebagai Orang Tua, Anda dapat langsung membuat atau mereset PIN belanja anak tanpa perlu memasukkan PIN lama.'
                      : `Maksimal ${pinSecurity?.max_pin_attempts || 5}× salah memasukkan PIN di kasir koperasi sebelum dompet terkunci ${pinSecurity?.pin_lock_minutes || 15} menit.`}
                  </Text>

                  <TouchableOpacity
                    style={[
                      styles.primaryBtn,
                      (submittingPin || newPin.length !== 6 || confirmPin.length !== 6) && { opacity: 0.6 },
                    ]}
                    onPress={handleSubmitPin}
                    disabled={submittingPin || newPin.length !== 6 || confirmPin.length !== 6}
                  >
                    {submittingPin ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <>
                        <MaterialCommunityIcons name="lock-check-outline" size={18} color="#FFF" />
                        <Text style={styles.primaryBtnText}>
                          {pinSecurity?.has_pin ? 'Perbarui PIN 6-Digit' : 'Simpan PIN 6-Digit'}
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </>
        )}
          <Text
            style={{
              textAlign: 'center',
              fontSize: 11,
              color: '#94A3B8',
              marginTop: 12,
              marginBottom: 8,
            }}
          >
            Server: {getActiveBaseUrl().replace(/^https?:\/\//, '').replace(/\/api\/?$/, '')}
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Modal Top Up Berhasil */}
      <Modal visible={Boolean(successModalData)} transparent animationType="fade">
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalCheckCircle}>
              <MaterialCommunityIcons name="check" size={34} color="#FFF" />
            </View>
            <Text style={styles.modalTitle}>Top Up Berhasil!</Text>
            <Text style={styles.modalSubtitle}>
              Saldo anak Anda telah bertambah sebesar {formatRupiah(successModalData?.amount)}
            </Text>
            <View style={styles.modalBalanceBox}>
              <MaterialCommunityIcons name="wallet-outline" size={24} color="#059669" />
              <View>
                <Text style={{ fontSize: 11, color: '#64748B', fontWeight: '600' }}>Saldo Sekarang</Text>
                <Text style={{ fontSize: 18, color: '#065F46', fontWeight: '900' }}>
                  {formatRupiah(successModalData?.balance)}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.primaryBtn, { width: '100%' }]}
              onPress={() => setSuccessModalData(null)}
            >
              <Text style={styles.primaryBtnText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* MODAL STRUK BELANJA / RINCIAN TRANSAKSI */}
      <Modal
        visible={selectedTx !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTx(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.receiptCard}>
            <View style={styles.receiptHeader}>
              <View style={styles.receiptIconWrap}>
                <MaterialCommunityIcons name="receipt" size={22} color="#047857" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.receiptTitle}>
                  {selectedTx?.merchant_name || 'Struk Belanja Koperasi'}
                </Text>
                <Text style={styles.receiptSub}>
                  {formatDateTime(selectedTx?.transacted_at)}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setSelectedTx(null)} hitSlop={10}>
                <MaterialCommunityIcons name="close" size={22} color="#64748B" />
              </TouchableOpacity>
            </View>

            <View style={styles.receiptDivider} />

            <View style={styles.receiptMetaGrid}>
              <View style={styles.receiptMetaRow}>
                <Text style={styles.receiptMetaLabel}>No. Referensi</Text>
                <Text style={styles.receiptMetaValue}>{selectedTx?.reference_no || '-'}</Text>
              </View>
              {!!selectedTx?.cashier_name && (
                <View style={styles.receiptMetaRow}>
                  <Text style={styles.receiptMetaLabel}>Kasir</Text>
                  <Text style={styles.receiptMetaValue}>{selectedTx.cashier_name}</Text>
                </View>
              )}
              {!!selectedTx?.scan_method && (
                <View style={styles.receiptMetaRow}>
                  <Text style={styles.receiptMetaLabel}>Metode</Text>
                  <Text style={styles.receiptMetaValue}>{selectedTx.scan_method}</Text>
                </View>
              )}
            </View>

            <View style={styles.receiptDivider} />

            <Text style={styles.receiptSectionLabel}>Rincian Item Dibeli</Text>
            <ScrollView style={{ maxHeight: 220 }} showsVerticalScrollIndicator={false}>
              {Array.isArray(selectedTx?.items) && selectedTx.items.length > 0 ? (
                selectedTx.items.map((item: any, idx: number) => {
                  const qty = Number(item?.qty ?? item?.quantity ?? 1);
                  const price = Number(item?.price ?? 0);
                  const subtotal = Number(item?.subtotal ?? qty * price);
                  return (
                    <View key={idx} style={styles.receiptItemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.receiptItemName}>
                          {item?.name || item?.product_name || 'Produk Koperasi'}
                        </Text>
                        <Text style={styles.receiptItemSub}>
                          {qty}x @ {formatRupiah(price)}
                        </Text>
                      </View>
                      <Text style={styles.receiptItemTotal}>{formatRupiah(subtotal)}</Text>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.receiptEmptyItems}>
                  {selectedTx?.description || 'Tidak ada rincian item terlampir.'}
                </Text>
              )}
            </ScrollView>

            <View style={styles.receiptDivider} />

            <View style={styles.receiptTotalRow}>
              <Text style={styles.receiptTotalLabel}>Total</Text>
              <Text
                style={[
                  styles.receiptTotalValue,
                  { color: selectedTx?.direction === 'CREDIT' ? '#059669' : '#DC2626' },
                ]}
              >
                {selectedTx?.direction === 'CREDIT' ? '+' : '-'} {formatRupiah(selectedTx?.amount)}
              </Text>
            </View>
            <View style={styles.receiptMetaRow}>
              <Text style={styles.receiptMetaLabel}>Saldo Sebelum → Sesudah</Text>
              <Text style={styles.receiptMetaValue}>
                {formatRupiah(selectedTx?.balance_before)} → {formatRupiah(selectedTx?.balance_after)}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.receiptCloseBtn}
              onPress={() => setSelectedTx(null)}
            >
              <Text style={styles.receiptCloseText}>Tutup Struk</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <ChildSelectorModal
        visible={showChildSelectorModal}
        childrenList={childrenList}
        selectedChildId={activeChildId ? String(activeChildId) : undefined}
        onSelectChild={(childId) => {
          if (childId) {
            useActiveChildStore.getState().setActiveChildId(String(childId));
          }
          setShowChildSelectorModal(false);
        }}
        onClose={() => setShowChildSelectorModal(false)}
      />

      <AppFeedbackModal
        visible={feedback.visible}
        type={feedback.type}
        title={feedback.title}
        message={feedback.message}
        onClose={() => setFeedback((f) => ({ ...f, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ECFDF5' },
  bgImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%' },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#D1FAE5',
  },
  pageTitle: { fontSize: 17, fontWeight: '900', color: '#064E3B' },
  pageSubtitle: { fontSize: 11, fontWeight: '600', color: '#059669' },
  studentProfileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 6,
    paddingBottom: 14,
    marginBottom: 4,
  },
  studentAvatarRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#047857',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 5,
    elevation: 3,
  },
  studentAvatarImg: { width: '100%', height: '100%' },
  studentProfileInfoCol: { flex: 1, marginLeft: 14, justifyContent: 'center' },
  studentNameRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap' },
  studentProfileName: { fontSize: 18, fontWeight: '800', color: '#004D32', letterSpacing: -0.2, lineHeight: 24, flexShrink: 1 },
  studentMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  studentProfileUnitText: { fontSize: 11.5, fontWeight: '700', color: '#047857', flexShrink: 1 },
  studentProfileClassText: { fontSize: 11.5, fontWeight: '800', color: '#065F46', flexShrink: 1 },
  studentClassStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' },
  avatarSwitcherBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#059669',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  balanceCard: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
  },
  walletIconCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceLabel: { color: '#D1FAE5', fontSize: 12, fontWeight: '700' },
  balanceValue: { color: '#FFFFFF', fontSize: 26, fontWeight: '900' },
  frozenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DC2626',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  frozenBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
  limitProgressWrap: { marginTop: 14 },
  limitProgressLabel: { color: '#ECFDF5', fontSize: 11, fontWeight: '700' },
  progressTrack: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#FDE68A', borderRadius: 4 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#D1FAE5',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    marginBottom: 14,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    borderRadius: 10,
  },
  tabBtnActive: { backgroundColor: '#059669' },
  tabBtnText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  tabBtnTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#B6F6D9',
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#064E3B' },
  bankGrid: { flexDirection: 'row', gap: 10 },
  bankCard: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  bankCardSelected: { borderColor: '#059669', backgroundColor: '#ECFDF5' },
  bankLabel: { fontSize: 13, fontWeight: '900', color: '#334155' },
  bankLabelSelected: { color: '#059669' },
  bankDesc: { fontSize: 10.5, fontWeight: '600', color: '#64748B', marginTop: 3 },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetBtn: {
    width: '31.5%',
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  presetBtnSelected: { borderColor: '#059669', backgroundColor: '#ECFDF5' },
  presetText: { fontSize: 12, fontWeight: '800', color: '#334155' },
  presetTextSelected: { color: '#059669' },
  input: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#B6F6D9',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  primaryBtn: {
    marginTop: 14,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  secondaryBtn: {
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#059669',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryBtnText: { color: '#059669', fontSize: 13, fontWeight: '800' },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  infoText: { flex: 1, fontSize: 11.5, color: '#065F46', lineHeight: 16 },
  vaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderRadius: 14,
    padding: 14,
  },
  vaNumber: { fontSize: 19, fontWeight: '900', color: '#064E3B', letterSpacing: 1 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  copyBtnText: { fontSize: 12, fontWeight: '800', color: '#059669' },
  expiryText: { marginTop: 8, fontSize: 11.5, color: '#475569', fontWeight: '600' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  filterRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  filterPillActive: { backgroundColor: '#059669' },
  filterText: { fontSize: 11, fontWeight: '800', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  txIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  txDesc: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  txMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
  txAmount: { fontSize: 13, fontWeight: '900' },
  txBalance: { fontSize: 10.5, color: '#64748B', marginTop: 2 },
  txItemsPreview: { fontSize: 11, color: '#047857', fontWeight: '600', marginTop: 3 },
  txReceiptHint: { fontSize: 10.5, color: '#059669', fontWeight: '700', marginTop: 2 },
  receiptCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
  },
  receiptHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  receiptIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  receiptTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A' },
  receiptSub: { fontSize: 11, color: '#64748B', marginTop: 2 },
  receiptDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    borderBottomColor: '#CBD5E1',
    marginVertical: 12,
  },
  receiptMetaGrid: { gap: 4 },
  receiptMetaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  receiptMetaLabel: { fontSize: 11.5, color: '#64748B' },
  receiptMetaValue: { fontSize: 11.5, fontWeight: '700', color: '#0F172A', flexShrink: 1, textAlign: 'right' },
  receiptSectionLabel: { fontSize: 12, fontWeight: '800', color: '#065F46', marginBottom: 8 },
  receiptItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  receiptItemName: { fontSize: 12.5, fontWeight: '700', color: '#0F172A' },
  receiptItemSub: { fontSize: 11, color: '#64748B', marginTop: 1 },
  receiptItemTotal: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  receiptEmptyItems: { fontSize: 12, color: '#64748B', fontStyle: 'italic', paddingVertical: 8 },
  receiptTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  receiptTotalLabel: { fontSize: 14, fontWeight: '800', color: '#0F172A' },
  receiptTotalValue: { fontSize: 16, fontWeight: '900' },
  receiptCloseBtn: {
    marginTop: 14,
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
  },
  receiptCloseText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  sectionSubTitle: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#065F46',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  inlineCheckBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  inlineCheckBtnText: { fontSize: 10.5, fontWeight: '800', color: '#059669' },
  topupStatusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  topupStatusText: { fontSize: 10, fontWeight: '800' },
  inlineErrorBox: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  inlineErrorText: { flex: 1, fontSize: 11, fontWeight: '700', color: '#DC2626' },
  limitGrid: { flexDirection: 'row', gap: 10, marginTop: 10, marginBottom: 14 },
  limitStatBox: { flex: 1, backgroundColor: '#ECFDF5', borderRadius: 14, padding: 12 },
  limitStatLabel: { fontSize: 11, fontWeight: '700', color: '#065F46' },
  limitStatValue: { fontSize: 16, fontWeight: '900', color: '#047857', marginTop: 2 },
  sectionLabel: { fontSize: 12.5, fontWeight: '800', color: '#0F172A' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  centerBox: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  mutedText: { fontSize: 12, color: '#64748B', textAlign: 'center', fontWeight: '600' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  modalCheckCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#059669',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: { fontSize: 20, fontWeight: '900', color: '#0F172A' },
  modalSubtitle: { fontSize: 13, color: '#475569', textAlign: 'center', marginTop: 6 },
  modalBalanceBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
  },
});

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mobileApiService, unwrapApiData } from '../services/mobileApiService';
import { useAuthStore } from '../stores/authStore';
import { useActiveChildStore } from '../stores/activeChildStore';
import { isParentRole } from '../utils/roles';
import ChildSelectorModal from '../components/ChildSelectorModal';

type BoardingTab = 'kesehatan' | 'titipan';

function formatIndoDateTime(raw?: string | null): string {
  if (!raw) return '-';
  try {
    const dt = new Date(raw);
    if (Number.isNaN(dt.getTime())) return String(raw);
    const datePart = dt.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = dt.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${datePart} · ${timePart} WIB`;
  } catch {
    return String(raw);
  }
}

export default function BoardingServicesScreen({ route, navigation }: any) {
  const insets = useSafeAreaInsets();
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? 24 : 12);
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 24 : 16);

  const roles = useAuthStore((s) => s.roles);
  const user = useAuthStore((s) => s.user);
  const isParent = isParentRole(roles);

  const storeChildren = useActiveChildStore((s) => s.children);
  const globalActiveChildId = useActiveChildStore((s) => s.activeChildId);
  const setActiveChildId = useActiveChildStore((s) => s.setActiveChildId);

  const initialTab: BoardingTab =
    route?.params?.tab === 'titipan' ? 'titipan' : 'kesehatan';
  const [activeTab, setActiveTab] = useState<BoardingTab>(initialTab);
  const [showChildModal, setShowChildModal] = useState(false);

  const [clinicLogs, setClinicLogs] = useState<any[]>([]);
  const [deposits, setDeposits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const incomingTab = route?.params?.tab;
    if (incomingTab === 'kesehatan' || incomingTab === 'titipan') {
      setActiveTab(incomingTab);
    }
  }, [route?.params?.tab]);

  useEffect(() => {
    const incomingChild = route?.params?.child_id || route?.params?.student_id;
    if (incomingChild && String(incomingChild) !== String(globalActiveChildId || '')) {
      setActiveChildId(String(incomingChild));
    }
  }, [route?.params?.child_id, route?.params?.student_id]);

  const effectiveChildId = useMemo(() => {
    if (!isParent) return undefined;
    const raw =
      globalActiveChildId ||
      route?.params?.child_id ||
      route?.params?.student_id ||
      storeChildren[0]?.id ||
      storeChildren[0]?.student_id;
    return raw ? String(raw) : undefined;
  }, [isParent, globalActiveChildId, route?.params?.child_id, route?.params?.student_id, storeChildren]);

  const activeChild = useMemo(() => {
    if (!isParent) return (user as any)?.student || user || null;
    if (!storeChildren.length) return null;
    return (
      storeChildren.find(
        (c: any) => String(c?.id || c?.student_id) === String(effectiveChildId || '')
      ) || storeChildren[0]
    );
  }, [isParent, storeChildren, effectiveChildId, user]);

  const childName =
    activeChild?.full_name || activeChild?.nama_lengkap || activeChild?.name || 'Santri';
  const childUnit =
    activeChild?.unit_name ||
    activeChild?.education_unit?.name ||
    activeChild?.kelas?.unit_pendidikan?.name ||
    '';

  const loadData = useCallback(
    async (isPull = false) => {
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);

      try {
        const [clinicRes, depositRes] = await Promise.allSettled([
          mobileApiService.getPortalClinicLogs(effectiveChildId),
          mobileApiService.getPortalDeposits(effectiveChildId),
        ]);

        if (clinicRes.status === 'fulfilled') {
          const data = unwrapApiData<any[]>(clinicRes.value);
          setClinicLogs(Array.isArray(data) ? data : []);
        } else {
          setClinicLogs([]);
        }

        if (depositRes.status === 'fulfilled') {
          const data = unwrapApiData<any[]>(depositRes.value);
          setDeposits(Array.isArray(data) ? data : []);
        } else {
          setDeposits([]);
        }
      } catch {
        setErrorMsg('Gagal memuat data layanan asrama. Tarik ke bawah untuk memuat ulang.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [effectiveChildId]
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const activeDepositsCount = useMemo(
    () => deposits.filter((d) => d.status !== 'retrieved').length,
    [deposits]
  );

  const handleBack = () => {
    if (navigation?.canGoBack?.()) {
      navigation.goBack();
    } else {
      navigation?.navigate('Beranda');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#ECFDF5" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: topInset + 8 }]}>
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={handleBack}
          style={styles.backBtn}
          accessibilityLabel="Kembali"
        >
          <MaterialCommunityIcons name="arrow-left" size={22} color="#065F46" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Layanan Asrama</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {childName}
            {childUnit ? ` · ${childUnit}` : ''}
          </Text>
        </View>
        {isParent && storeChildren.length > 1 && (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShowChildModal(true)}
            style={styles.switchBtn}
            accessibilityLabel="Ganti Santri"
          >
            <MaterialCommunityIcons name="swap-horizontal" size={18} color="#047857" />
          </TouchableOpacity>
        )}
      </View>

      {/* Tab Switcher */}
      <View style={styles.tabRow}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('kesehatan')}
          style={[styles.tabBtn, activeTab === 'kesehatan' && styles.tabBtnActive]}
        >
          <MaterialCommunityIcons
            name="heart-pulse"
            size={16}
            color={activeTab === 'kesehatan' ? '#FFFFFF' : '#E11D48'}
          />
          <Text style={[styles.tabText, activeTab === 'kesehatan' && styles.tabTextActive]}>
            Kesehatan ({clinicLogs.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setActiveTab('titipan')}
          style={[styles.tabBtn, activeTab === 'titipan' && styles.tabBtnActive]}
        >
          <MaterialCommunityIcons
            name="cellphone-lock"
            size={16}
            color={activeTab === 'titipan' ? '#FFFFFF' : '#0284C7'}
          />
          <Text style={[styles.tabText, activeTab === 'titipan' && styles.tabTextActive]}>
            Penitipan Barang ({deposits.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: bottomInset + 28 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void loadData(true)}
            colors={['#059669']}
            tintColor="#059669"
          />
        }
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#059669" />
            <Text style={styles.centerSub}>Memuat riwayat layanan asrama...</Text>
          </View>
        ) : errorMsg ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="alert-circle-outline" size={34} color="#DC2626" />
            <Text style={styles.emptyTitle}>Gagal Memuat Data</Text>
            <Text style={styles.emptySub}>{errorMsg}</Text>
          </View>
        ) : activeTab === 'kesehatan' ? (
          clinicLogs.length === 0 ? (
            <View style={styles.emptyCard}>
              <MaterialCommunityIcons name="heart-pulse" size={36} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Belum Ada Log Kesehatan</Text>
              <Text style={styles.emptySub}>
                Riwayat pemeriksaan UKS / klinik asrama yang dicatat musyrif akan tampil otomatis di sini.
              </Text>
            </View>
          ) : (
            clinicLogs.map((item) => {
              const isHealed = item.status === 'sembuh';
              const isReferred = item.status === 'dirujuk_rs';
              const badgeBg = isHealed ? '#ECFDF5' : isReferred ? '#FEF2F2' : '#FFFBEB';
              const badgeColor = isHealed ? '#047857' : isReferred ? '#DC2626' : '#B45309';

              return (
                <View key={item.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={[styles.iconBox, { backgroundColor: '#FFF1F2' }]}>
                      <MaterialCommunityIcons name="heart-pulse" size={20} color="#E11D48" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>
                        {item.symptoms || 'Pemeriksaan Klinik Asrama'}
                      </Text>
                      <Text style={styles.cardDate}>{formatIndoDateTime(item.recorded_at)}</Text>
                    </View>
                    <View style={[styles.badge, { backgroundColor: badgeBg }]}>
                      <Text style={[styles.badgeText, { color: badgeColor }]}>
                        {item.status_label || 'Dirawat'}
                      </Text>
                    </View>
                  </View>

                  {!!item.medication && (
                    <View style={styles.metaRow}>
                      <MaterialCommunityIcons name="pill" size={14} color="#059669" />
                      <Text style={styles.metaText}>Obat / Tindakan: {item.medication}</Text>
                    </View>
                  )}
                  {!!item.notes && (
                    <View style={styles.metaRow}>
                      <MaterialCommunityIcons name="note-text-outline" size={14} color="#64748B" />
                      <Text style={styles.metaText}>{item.notes}</Text>
                    </View>
                  )}
                  {!!item.handled_by && (
                    <View style={styles.metaRow}>
                      <MaterialCommunityIcons name="account-check-outline" size={14} color="#64748B" />
                      <Text style={styles.metaText}>Ditangani oleh: {item.handled_by}</Text>
                    </View>
                  )}
                </View>
              );
            })
          )
        ) : deposits.length === 0 ? (
          <View style={styles.emptyCard}>
            <MaterialCommunityIcons name="cellphone-lock" size={36} color="#94A3B8" />
            <Text style={styles.emptyTitle}>Belum Ada Data Penitipan Barang</Text>
            <Text style={styles.emptySub}>
              Catatan barang elektronik atau barang berharga yang dititipkan ke musyrif asrama akan tampil di sini.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.summaryStrip}>
              <Text style={styles.summaryStripText}>
                Sedang dititipkan: <Text style={{ fontWeight: '800', color: '#0284C7' }}>{activeDepositsCount}</Text> barang · Total riwayat: {deposits.length}
              </Text>
            </View>
            {deposits.map((dep) => {
              const isRetrieved = dep.status === 'retrieved';
              return (
                <View key={dep.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={[styles.iconBox, { backgroundColor: '#E0F2FE' }]}>
                      <MaterialCommunityIcons name="cellphone-lock" size={20} color="#0284C7" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{dep.item_name || dep.item_type_label}</Text>
                      <Text style={styles.cardDate}>{dep.item_type_label}</Text>
                    </View>
                    <View
                      style={[
                        styles.badge,
                        { backgroundColor: isRetrieved ? '#ECFDF5' : '#EFF6FF' },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          { color: isRetrieved ? '#047857' : '#1D4ED8' },
                        ]}
                      >
                        {dep.status_label}
                      </Text>
                    </View>
                  </View>

                  {!!dep.serial_number && dep.serial_number !== '-' && (
                    <View style={styles.metaRow}>
                      <MaterialCommunityIcons name="barcode" size={14} color="#475569" />
                      <Text style={styles.metaText}>SN / Merk: {dep.serial_number}</Text>
                    </View>
                  )}
                  <View style={styles.metaRow}>
                    <MaterialCommunityIcons name="calendar-arrow-right" size={14} color="#059669" />
                    <Text style={styles.metaText}>
                      Dititipkan: {formatIndoDateTime(dep.deposited_at)}
                    </Text>
                  </View>
                  {!!dep.retrieved_at && (
                    <View style={styles.metaRow}>
                      <MaterialCommunityIcons name="calendar-check" size={14} color="#047857" />
                      <Text style={styles.metaText}>
                        Diambil kembali: {formatIndoDateTime(dep.retrieved_at)}
                      </Text>
                    </View>
                  )}
                  {!!dep.notes && (
                    <View style={styles.metaRow}>
                      <MaterialCommunityIcons name="note-text-outline" size={14} color="#64748B" />
                      <Text style={styles.metaText}>{dep.notes}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </>
        )}
      </ScrollView>

      <ChildSelectorModal
        visible={showChildModal}
        onClose={() => setShowChildModal(false)}
        childrenList={storeChildren}
        selectedChildId={effectiveChildId}
        routeName="BoardingServices"
        navigation={navigation}
        onSelectChild={(cId) => {
          setActiveChildId(cId);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: '#ECFDF5',
    borderBottomWidth: 1,
    borderBottomColor: '#D1FAE5',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  switchBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#064E3B',
  },
  headerSub: {
    fontSize: 12,
    fontWeight: '600',
    color: '#047857',
    marginTop: 1,
  },
  tabRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  tabBtnActive: {
    backgroundColor: '#059669',
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#334155',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  centerBox: {
    paddingVertical: 60,
    alignItems: 'center',
    gap: 10,
  },
  centerSub: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  emptySub: {
    fontSize: 12.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 18,
  },
  summaryStrip: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  summaryStripText: {
    fontSize: 12.5,
    color: '#1E3A8A',
    fontWeight: '600',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardDate: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 5,
  },
  metaText: {
    flex: 1,
    fontSize: 12.5,
    color: '#334155',
    lineHeight: 18,
  },
});


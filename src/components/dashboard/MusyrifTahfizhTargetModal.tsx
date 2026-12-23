import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mobileApiService, unwrapApiData } from '../../services/mobileApiService';

interface MusyrifTahfizhTargetModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function MusyrifTahfizhTargetModal({
  visible,
  onClose,
}: MusyrifTahfizhTargetModalProps) {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'android' ? 16 : 20);

  const [targets, setTargets] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const loadTargets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApiService.getTahfizhKpiTargets();
      const raw = unwrapApiData<any>(res);
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
      setTargets(list);
    } catch {
      setTargets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      void loadTargets();
    }
  }, [visible, loadTargets]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { height: '84%', paddingBottom: bottomPad }]}>
          <LinearGradient
            colors={['#047857', '#059669', '#0284C7']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.header}
          >
            <View style={styles.headerIconBox}>
              <MaterialCommunityIcons name="bullseye-arrow" size={24} color="#FFFFFF" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.headerTitle}>Target Hafalan Tahfizh</Text>
              <Text style={styles.headerSubtitle}>
                Standar target hafalan Al-Qur'an per jenjang & semester
              </Text>
            </View>
            <TouchableOpacity activeOpacity={0.75} onPress={onClose} style={styles.closeBtn}>
              <MaterialCommunityIcons name="close" size={20} color="#FFFFFF" />
            </TouchableOpacity>
          </LinearGradient>

          {loading ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color="#059669" />
              <Text style={styles.loadingText}>Memuat target hafalan Tahfizh...</Text>
            </View>
          ) : targets.length === 0 ? (
            <View style={styles.centerBox}>
              <MaterialCommunityIcons name="bullseye-arrow" size={44} color="#94A3B8" />
              <Text style={styles.emptyTitle}>Belum Ada Target Hafalan Tahfizh</Text>
              <Text style={styles.emptySub}>
                Target capaian hafalan per kelas/semester yang diatur di unit Anda akan tampil di sini.
              </Text>
            </View>
          ) : (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: 14, gap: 10 }}
              showsVerticalScrollIndicator={false}
            >
              {targets.map((t, idx) => {
                const title = t.title || t.nama || t.name || `Target Tahfizh #${idx + 1}`;
                const unitLabel = t.education_unit?.name || t.unit_name || 'Unit Pesantren';
                const gradeLabel = t.grade_level || t.tingkat || t.class_name || 'Semua Tingkat';
                const targetJuz = t.target_juz ?? t.juz_target ?? '-';
                const targetLines = t.target_lines_per_day ?? t.daily_lines_target ?? null;
                const period = t.semester || t.academic_year?.name || 'Semester Aktif';

                return (
                  <View key={String(t.id || idx)} style={styles.card}>
                    <View style={styles.cardTop}>
                      <View style={styles.cardIcon}>
                        <MaterialCommunityIcons name="book-open-variant" size={20} color="#FFFFFF" />
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text style={styles.cardTitle}>{title}</Text>
                        <Text style={styles.cardSub}>
                          {unitLabel} · {gradeLabel}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.pillRow}>
                      <View style={[styles.pill, { backgroundColor: '#D1FAE5', borderColor: '#34D399' }]}>
                        <Text style={[styles.pillText, { color: '#047857' }]}>
                          Target: {targetJuz} Juz
                        </Text>
                      </View>
                      {targetLines ? (
                        <View style={[styles.pill, { backgroundColor: '#DBEAFE', borderColor: '#60A5FA' }]}>
                          <Text style={[styles.pillText, { color: '#1D4ED8' }]}>
                            {targetLines} Baris/Hari
                          </Text>
                        </View>
                      ) : null}
                      <View style={[styles.pill, { backgroundColor: '#FEF3C7', borderColor: '#FBBF24' }]}>
                        <Text style={[styles.pillText, { color: '#B45309' }]}>{period}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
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
    backgroundColor: '#2563EB',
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
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1.2,
    borderColor: '#A7F3D0',
    elevation: 2,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardSub: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 2,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '800',
  },
});

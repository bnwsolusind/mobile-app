import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { mobileApiService } from '../services/mobileApiService';
import {
  checkPortalGateAccess,
  isNisMissingGate,
  isRouteLockedByGate,
  usePortalGateStore,
} from '../stores/portalGateStore';
import { getStudentAvatarSource } from '../utils/profile';

export interface ChildSelectorModalProps {
  visible: boolean;
  onClose: () => void;
  childrenList: any[];
  selectedChildId?: string | number | null;
  onSelectChild: (childId: string, index: number, child: any) => void;
  routeName?: string;
  navigation?: any;
  resolveUnitName?: (child: any) => string | null | undefined;
}

export function ChildSelectorModal({
  visible,
  onClose,
  childrenList,
  selectedChildId,
  onSelectChild,
  routeName = 'Jadwal',
  navigation,
  resolveUnitName,
}: ChildSelectorModalProps) {
  const gatesByStudent = usePortalGateStore((state) => state.gatesByStudent);
  const [loadingGates, setLoadingGates] = useState(false);

  useEffect(() => {
    if (!visible || !childrenList || childrenList.length === 0) {
      setLoadingGates(false);
      return;
    }
    let cancelled = false;
    const targetIds = childrenList
      .map((c: any) => String(c?.id || c?.student_id || ''))
      .filter((sid: string, _i: number, arr: string[]) => Boolean(sid) && arr.indexOf(sid) === _i);

    if (targetIds.length === 0) {
      setLoadingGates(false);
      return;
    }

    const currentGates = usePortalGateStore.getState().gatesByStudent;
    const hasMissing = targetIds.some((sid: string) => !currentGates[sid]);

    if (hasMissing) {
      setLoadingGates(true);
    }
    void mobileApiService
      .getPortalChildren()
      .then((res: any) => {
        if (cancelled) return;
        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.children)
          ? res.children
          : Array.isArray(res)
          ? res
          : [];
        const store = usePortalGateStore.getState();
        list.forEach((ch: any) => {
          const sid = ch?.id || ch?.student_id;
          if (sid && ch?.portal_gate && typeof ch.portal_gate === 'object') {
            store.setGate(sid, ch.portal_gate);
          }
        });
      })
      .catch(() => {
        // Fallback: biarkan state gate yang ada tetap dipakai
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingGates(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, childrenList]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.sheet}>
          <LinearGradient
            colors={['#047857', '#059669']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.header}
          >
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIconBadge}>
                <MaterialCommunityIcons name="account-group" size={18} color="#FFFFFF" />
              </View>
              <Text style={styles.title}>Pilih Ananda</Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialCommunityIcons name="close" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </LinearGradient>
          <ScrollView
            style={{ maxHeight: 360 }}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {loadingGates ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color="#059669" />
                <Text style={styles.loadingTitle}>Sedang proses pencarian data anak...</Text>
                <Text style={styles.loadingSub}>
                  Mohon tunggu sebentar.
                </Text>
              </View>
            ) : (childrenList || []).map((c: any, idx: number) => {
              const cId = String(c?.id || c?.student_id || idx);
              const isSelected = cId === String(selectedChildId);
              const cName =
                (typeof c?.name === 'string' && c.name) ||
                (typeof c?.nama_lengkap === 'string' && c.nama_lengkap) ||
                (typeof c?.full_name === 'string' && c.full_name) ||
                'Ananda';
              const cUnit =
                (typeof c?.unit?.name === 'string' && c.unit.name) ||
                (typeof c?.unit_name === 'string' && c.unit_name) ||
                (typeof c?.education_unit?.name === 'string' && c.education_unit.name) ||
                (typeof c?.education_unit_name === 'string' && c.education_unit_name) ||
                (typeof c?.kelas?.unit_pendidikan?.name === 'string' && c.kelas.unit_pendidikan.name) ||
                (resolveUnitName ? resolveUnitName(c) : '') ||
                '';
              const cClass =
                (typeof c?.class?.name === 'string' && c.class.name) ||
                (typeof c?.kelas?.nama_kelas === 'string' && c.kelas.nama_kelas) ||
                (typeof c?.kelas?.name === 'string' && c.kelas.name) ||
                (typeof c?.class_name === 'string' && c.class_name) ||
                (typeof c?.kelas === 'string' && c.kelas) ||
                '';

              const childGate = gatesByStudent[cId] || c?.portal_gate || null;
              const isLocked = isRouteLockedByGate(routeName, childGate);
              const isNisMissing = isNisMissingGate(childGate);

              return (
                <TouchableOpacity
                  key={cId || idx}
                  activeOpacity={0.82}
                  onPress={() => {
                    if (isLocked && childGate) {
                      checkPortalGateAccess(routeName, cId, childGate, navigation, onClose);
                      return;
                    }
                    onClose();
                    onSelectChild(cId, idx, c);
                  }}
                  style={[
                    styles.item,
                    isSelected && !isLocked && styles.itemActive,
                    isLocked && styles.itemLocked,
                  ]}
                >
                  <Image
                    source={getStudentAvatarSource(c)}
                    style={[styles.avatar, isLocked && { opacity: 0.72 }]}
                    resizeMode="cover"
                  />
                  <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                    <View style={styles.nameRow}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.itemName,
                          isSelected && !isLocked && { color: '#0D6B42', fontWeight: '800' },
                          isLocked && { color: '#881337', fontWeight: '800' },
                        ]}
                      >
                        {cName}
                      </Text>
                      {isLocked && (
                        <View style={styles.lockedBadge}>
                          <MaterialCommunityIcons name="lock" size={10} color="#E11D48" />
                          <Text style={styles.lockedBadgeText}>
                            {isNisMissing ? 'NIS Belum Terdaftar' : 'Tunggakan'}
                          </Text>
                        </View>
                      )}
                    </View>
                    {cUnit || cClass ? (
                      <Text
                        numberOfLines={1}
                        style={[styles.itemSub, isLocked && { color: '#BE123C' }]}
                      >
                        {[cUnit, cClass].filter(Boolean).join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                  {isLocked ? (
                    <View style={styles.lockCircle}>
                      <MaterialCommunityIcons name="lock" size={14} color="#FFFFFF" />
                    </View>
                  ) : (
                    isSelected && (
                      <MaterialCommunityIcons name="check-circle" size={20} color="#0D6B42" />
                    )
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 28,
  },
  loadingBox: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#047857',
  },
  loadingSub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    marginBottom: 10,
  },
  itemActive: {
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  itemLocked: {
    borderColor: '#FB7185',
    backgroundColor: '#FFF1F2',
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F1F5F9',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemName: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  itemSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  lockedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFE4E6',
    borderWidth: 1,
    borderColor: '#FDA4AF',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 999,
  },
  lockedBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#E11D48',
  },
  lockCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#E11D48',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default ChildSelectorModal;


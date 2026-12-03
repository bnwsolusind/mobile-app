import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { isLocalApiUrl } from '../services/api';
import { getSimNow, useSimulationClockStore } from '../stores/simulationClockStore';

export const SimulationClockBanner: React.FC = () => {
  const isLocal = isLocalApiUrl();
  const enabled = useSimulationClockStore((s) => s.enabled);
  const paused = useSimulationClockStore((s) => s.paused);
  const speed = useSimulationClockStore((s) => s.speed);
  const lastIso = useSimulationClockStore((s) => s.lastIso);
  const isLoading = useSimulationClockStore((s) => s.isLoading);
  const hasSyncedOnce = useSimulationClockStore((s) => s.hasSyncedOnce);
  const [displayTime, setDisplayTime] = useState<Date>(() => getSimNow());

  useEffect(() => {
    if (!isLocal || !enabled) return;
    setDisplayTime(getSimNow());
    const timer = setInterval(() => {
      setDisplayTime(getSimNow());
    }, 1000);
    return () => clearInterval(timer);
  }, [isLocal, enabled, paused, speed, lastIso]);

  if (!isLocal) {
    return null;
  }

  if (!enabled) {
    if (isLoading && !hasSyncedOnce) {
      return (
        <View style={styles.banner}>
          <Text style={styles.badge}>SIM CLOCK</Text>
          <Text style={styles.time}>Menyinkronkan waktu simulasi...</Text>
        </View>
      );
    }
    return null;
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const d = displayTime;
  const dateStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

  return (
    <View style={styles.banner}>
      <Text style={styles.badge}>SIM CLOCK</Text>
      <Text style={styles.time}>{dateStr} WIB</Text>
      <Text style={styles.status}>{paused ? 'PAUSED' : `${speed}x`}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 38,
    left: 12,
    right: 12,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#92400E',
    backgroundColor: '#FDE68A',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  time: {
    fontSize: 12,
    fontWeight: '700',
    color: '#78350F',
  },
  status: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
});

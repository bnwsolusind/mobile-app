import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VideoView, useVideoPlayer } from 'expo-video';

interface ChannelItem {
  id: 'surautv' | 'deikidstv';
  name: string;
  subtitle: string;
  description: string;
  url: string;
  icon: string;
  accent: string;
  bg: string;
  border: string;
}

const CHANNELS: ChannelItem[] = [
  {
    id: 'surautv',
    name: 'Surau TV',
    subtitle: 'Siaran Dakwah & Kajian Islam',
    description: 'Menayangkan kajian keislaman, murottal Al-Qur’an, dan program dakwah keluarga.',
    url: 'https://stream.nanobyte.web.id/hls/surautv.m3u8',
    icon: 'television-classic',
    accent: '#059669',
    bg: '#ECFDF5',
    border: '#A7F3D0',
  },
  {
    id: 'deikidstv',
    name: 'DEI Kids TV',
    subtitle: 'Siaran Edukasi Anak Islami',
    description: 'Tayangan edukatif, kisah teladan, dan hiburan ramah anak untuk santri & keluarga.',
    url: 'https://stream.nanobyte.web.id/hls/deikidstv.m3u8',
    icon: 'teddy-bear',
    accent: '#0284C7',
    bg: '#EFF6FF',
    border: '#BFDBFE',
  },
];

export default function SurauTvScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [selectedChannel, setSelectedChannel] = useState<ChannelItem>(CHANNELS[0]);
  const [isBuffering, setIsBuffering] = useState(true);
  const [streamError, setStreamError] = useState<string | null>(null);

  const player = useVideoPlayer(selectedChannel.url, (p) => {
    p.loop = false;
    p.play();
  });

  useEffect(() => {
    setIsBuffering(true);
    setStreamError(null);
    player.replaceAsync(selectedChannel.url).then(() => {
      player.play();
    }).catch(() => {
      setStreamError('Gagal memuat siaran live. Periksa koneksi internet Anda.');
      setIsBuffering(false);
    });
  }, [selectedChannel.url, player]);

  useEffect(() => {
    const sub = player.addListener('statusChange', (payload: any) => {
      const status = payload?.status;
      if (status === 'readyToPlay') {
        setIsBuffering(false);
        setStreamError(null);
      } else if (status === 'loading') {
        setIsBuffering(true);
      } else if (status === 'error') {
        setIsBuffering(false);
        setStreamError(payload?.error?.message || 'Siaran sedang tidak aktif atau belum dapat diputar.');
      }
    });
    return () => {
      sub.remove();
    };
  }, [player]);

  const handleReloadStream = () => {
    setIsBuffering(true);
    setStreamError(null);
    player.replaceAsync(selectedChannel.url).then(() => {
      player.play();
    }).catch(() => {
      setIsBuffering(false);
      setStreamError('Tidak dapat menyambung ke layanan siaran.');
    });
  };

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor="#004B3A" />

      {/* Header */}
      <LinearGradient
        colors={['#004B3A', '#046C55', '#059669']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}
      >
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            onPress={() => navigation?.goBack?.()}
            activeOpacity={0.8}
            style={styles.backBtn}
            accessibilityLabel="Kembali"
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color="#FFFFFF" />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <View style={styles.livePill}>
              <View style={styles.liveDot} />
              <Text style={styles.livePillText}>LIVE STREAMING</Text>
            </View>
            <Text style={styles.headerTitle}>Surau TV & DEI Kids TV</Text>
            <Text style={styles.headerSub}>Televisi Dakwah & Edukasi Keluarga</Text>
          </View>

          <TouchableOpacity
            onPress={handleReloadStream}
            activeOpacity={0.8}
            style={styles.reloadHeaderBtn}
            accessibilityLabel="Muat Ulang Siaran"
          >
            <MaterialCommunityIcons name="refresh" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      <ScrollView
        style={styles.body}
        contentContainerStyle={[styles.bodyContent, { paddingBottom: Math.max(insets.bottom, 24) + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Video Player Card */}
        <View style={styles.playerCard}>
          <View style={styles.playerWrap}>
            <VideoView
              player={player}
              style={styles.videoView}
              contentFit="contain"
              nativeControls
              fullscreenOptions={{ enable: true }}
              allowsPictureInPicture
            />

            {isBuffering && !streamError && (
              <View style={styles.overlayState} pointerEvents="none">
                <ActivityIndicator size="large" color="#34D399" />
                <Text style={styles.overlayText}>Menghubungkan ke {selectedChannel.name}...</Text>
              </View>
            )}

            {streamError && (
              <View style={styles.overlayState}>
                <MaterialCommunityIcons name="broadcast-off" size={34} color="#F87171" />
                <Text style={styles.overlayErrorTitle}>Siaran Terputus</Text>
                <Text style={styles.overlayErrorSub}>{streamError}</Text>
                <TouchableOpacity onPress={handleReloadStream} style={styles.retryBtn} activeOpacity={0.85}>
                  <MaterialCommunityIcons name="refresh" size={16} color="#FFFFFF" />
                  <Text style={styles.retryBtnText}>Coba Lagi</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={styles.nowPlayingBar}>
            <View style={{ flex: 1 }}>
              <View style={styles.nowPlayingTitleRow}>
                <MaterialCommunityIcons name={selectedChannel.icon as any} size={18} color={selectedChannel.accent} />
                <Text style={styles.nowPlayingTitle}>{selectedChannel.name}</Text>
                <View style={styles.hlsBadge}>
                  <Text style={styles.hlsBadgeText}>HLS LIVE</Text>
                </View>
              </View>
              <Text style={styles.nowPlayingDesc}>{selectedChannel.description}</Text>
            </View>
          </View>

          <View style={styles.playerFooterRow}>
            <TouchableOpacity
              onPress={handleReloadStream}
              activeOpacity={0.85}
              style={styles.footerActionBtn}
            >
              <MaterialCommunityIcons name="refresh" size={16} color="#059669" />
              <Text style={styles.footerActionText}>Segarkan Siaran</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => Linking.openURL(selectedChannel.url)}
              activeOpacity={0.85}
              style={[styles.footerActionBtn, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}
            >
              <MaterialCommunityIcons name="open-in-new" size={16} color="#2563EB" />
              <Text style={[styles.footerActionText, { color: '#1D4ED8' }]}>Buka Eksternal</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Channel Switcher */}
        <View style={styles.sectionHeader}>
          <View style={styles.greenDot} />
          <Text style={styles.sectionTitle}>Pilih Channel Siaran ({CHANNELS.length})</Text>
        </View>

        <View style={styles.channelList}>
          {CHANNELS.map((ch) => {
            const isActive = selectedChannel.id === ch.id;
            return (
              <TouchableOpacity
                key={ch.id}
                activeOpacity={0.85}
                onPress={() => setSelectedChannel(ch)}
                style={[
                  styles.channelCard,
                  isActive && {
                    borderColor: ch.accent,
                    backgroundColor: ch.bg,
                  },
                ]}
              >
                <View style={[styles.channelIconBox, { backgroundColor: isActive ? ch.accent : ch.bg, borderColor: ch.border }]}>
                  <MaterialCommunityIcons
                    name={ch.icon as any}
                    size={24}
                    color={isActive ? '#FFFFFF' : ch.accent}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.channelTitleRow}>
                    <Text style={styles.channelName}>{ch.name}</Text>
                    {isActive && (
                      <View style={[styles.activeTag, { backgroundColor: ch.accent }]}>
                        <Text style={styles.activeTagText}>Sedang Diputar</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.channelSub}>{ch.subtitle}</Text>
                </View>

                <MaterialCommunityIcons
                  name={isActive ? 'play-circle' : 'play-circle-outline'}
                  size={26}
                  color={isActive ? ch.accent : '#94A3B8'}
                />
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F0FDF4',
  },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reloadHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 4,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#F87171',
  },
  livePillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  headerSub: {
    fontSize: 12,
    color: '#D1FAE5',
    marginTop: 1,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 16,
  },
  playerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    overflow: 'hidden',
    marginBottom: 18,
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  playerWrap: {
    width: '100%',
    aspectRatio: 16 / 9,
    backgroundColor: '#0F172A',
    position: 'relative',
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  overlayState: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 8,
  },
  overlayText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#E2E8F0',
  },
  overlayErrorTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  overlayErrorSub: {
    fontSize: 11.5,
    color: '#CBD5E1',
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#059669',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 4,
  },
  retryBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  nowPlayingBar: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#ECFDF5',
  },
  nowPlayingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  nowPlayingTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: '#0F172A',
  },
  hlsBadge: {
    backgroundColor: '#FEE2E2',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  hlsBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#DC2626',
  },
  nowPlayingDesc: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 17,
  },
  playerFooterRow: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    backgroundColor: '#F8FAFC',
  },
  footerActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  footerActionText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#047857',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  greenDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#059669',
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  channelList: {
    gap: 10,
  },
  channelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#A7F3D0',
    padding: 14,
  },
  channelIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  channelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  channelName: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#0F172A',
  },
  activeTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  activeTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  channelSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
});

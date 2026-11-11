import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { api, getActiveBaseUrl } from '../services/api';

export type MobileThemeConfig = {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  background_color: string;
  background_gradient_enabled: boolean;
  background_gradient_start: string;
  background_gradient_end: string;
  background_gradient_direction: 'vertical' | 'horizontal' | 'diagonal';
  surface_color: string;
  text_color: string;
  muted_text_color: string;
  font_family: 'system' | 'Poppins' | 'Nunito';
  font_scale: 'compact' | 'normal' | 'large';
  button_radius: number;
  card_radius: number;
  welcome_text?: string;
  login_banner_url?: string | null;
  has_dedicated_login_banner?: boolean;
  news_gradient_start?: string;
  news_gradient_end?: string;
};

export type MobileBrandingConfig = {
  app_name: string;
  school_name: string;
  logo_url: string | null;
  logo_header_url?: string | null;
  logo_login_url?: string | null;
  logo_footer_url?: string | null;
  splash_background_color: string;
  has_dedicated_logo_header?: boolean;
  has_dedicated_logo_login?: boolean;
  has_dedicated_logo_footer?: boolean;
  fallback_logo_url?: string | null;
  address?: string;
  motto?: string;
  tagline?: string;
  contact?: {
    phone?: string;
    email?: string;
    website?: string;
  };
};

export type MobileNavigationItem = {
  key: string;
  label: string;
  icon: string;
  enabled: boolean;
  order: number;
};

export type MobileLayoutSection = {
  type: string;
  enabled: boolean;
  order: number;
};

export type MobileFeatureFlags = {
  qr_login: boolean;
  qr_attendance: boolean;
  chat: boolean;
  notifications: boolean;
  tahfizh: boolean;
  mutabaah: boolean;
  cbt: boolean;
  school_info: boolean;
  billing?: boolean;
};

export type MobileSystemConfig = {
  min_app_version: string;
  latest_app_version: string;
  maintenance_mode: boolean;
  maintenance_message: string;
  force_update: boolean;
  update_url: string;
  mapbox_token?: string;
};

export type OnboardingSlide = {
  id?: number;
  title: string;
  description?: string;
  desc?: string;
  image_url: string | null;
};

export type MobileOnboardingConfig = {
  enabled: boolean;
  slides: OnboardingSlide[];
};

export type MobileMenuItem = {
  id: string;
  label: string;
  label_web?: string;
  icon: string;
  icon_web?: string;
  color: string;
  bg: string;
  route: string;
  tab?: string;
  badge?: string;
  order: number;
  enabled: boolean;
  is_active?: boolean;
};

export type MobileAppConfig = {
  platform: 'android';
  version: number;
  mapbox_token?: string;
  theme: MobileThemeConfig;
  branding: MobileBrandingConfig;
  navigation: {
    style: 'bottom_tabs';
    show_labels: boolean;
    items: MobileNavigationItem[];
  };
  home_layout: {
    template: 'dashboard_default' | 'dashboard_compact';
    sections: MobileLayoutSection[];
  };
  role_home_layouts: Record<
    string,
    {
      template: string;
      sections: MobileLayoutSection[];
    }
  >;
  role_menus?: Record<string, MobileMenuItem[]>;
  features: MobileFeatureFlags;
  system: MobileSystemConfig;
  onboarding: MobileOnboardingConfig;
  updated_at?: string;
};

export const DEFAULT_MOBILE_CONFIG: MobileAppConfig = {
  platform: 'android',
  version: 1,
  mapbox_token: '',
  theme: {
    primary_color: '#0E5C44',
    secondary_color: '#10B981',
    accent_color: '#F59E0B',
    background_color: '#F7F9FC',
    background_gradient_enabled: true,
    background_gradient_start: '#F7FCFA',
    background_gradient_end: '#EAF8F2',
    background_gradient_direction: 'diagonal',
    surface_color: '#FFFFFF',
    text_color: '#0F172A',
    muted_text_color: '#64748B',
    font_family: 'system',
    font_scale: 'normal',
    button_radius: 14,
    card_radius: 18,
    welcome_text: 'Ahlan wa Sahlan di SIMSIT',
    login_banner_url: null,
    has_dedicated_login_banner: false,
    news_gradient_start: '#FFFFFF',
    news_gradient_end: '#E8F5E9',
  },
  branding: {
    app_name: 'Sistem Manajemen Sekolah Terpadu',
    school_name: 'Yayasan Dar el-Iman',
    logo_url: null,
    logo_header_url: null,
    logo_login_url: null,
    logo_footer_url: null,
    splash_background_color: '#004B3A',
    has_dedicated_logo_header: false,
    has_dedicated_logo_login: false,
    has_dedicated_logo_footer: false,
    fallback_logo_url: null,
  },
  navigation: {
    style: 'bottom_tabs',
    show_labels: true,
    items: [
      { key: 'home', label: 'Beranda', icon: 'view-dashboard-outline', enabled: true, order: 1 },
      { key: 'notifications', label: 'Chat', icon: 'chat-processing-outline', enabled: true, order: 2 },
      { key: 'qr', label: 'QR Code', icon: 'qrcode-scan', enabled: true, order: 3 },
      { key: 'profile', label: 'Profil', icon: 'account-circle-outline', enabled: true, order: 4 },
      { key: 'more', label: 'Lainnya', icon: 'menu', enabled: true, order: 5 },
    ],
  },
  home_layout: {
    template: 'dashboard_default',
    sections: [
      { type: 'announcements', enabled: true, order: 1 },
      { type: 'quick_menu', enabled: true, order: 2 },
      { type: 'metrics', enabled: true, order: 3 },
      { type: 'schedule', enabled: true, order: 4 },
    ],
  },
  role_home_layouts: Object.fromEntries(
    Object.entries({
      super_admin: ['announcements', 'quick_menu', 'metrics', 'schedule'],
      foundation: ['metrics', 'announcements', 'schedule', 'quick_menu'],
      principal: ['metrics', 'schedule', 'announcements', 'quick_menu'],
      teacher: ['schedule', 'quick_menu', 'metrics', 'announcements'],
      parent: ['announcements', 'quick_menu', 'schedule', 'metrics'],
      student: ['schedule', 'quick_menu', 'announcements', 'metrics'],
      staff: ['quick_menu', 'metrics', 'announcements', 'schedule'],
    }).map(([role, sections]) => [
      role,
      {
        template: 'dashboard_default',
        sections: sections.map((type, index) => ({ type, enabled: true, order: index + 1 })),
      },
    ])
  ) as MobileAppConfig['role_home_layouts'],
  features: {
    qr_login: true,
    qr_attendance: true,
    chat: true,
    notifications: true,
    tahfizh: true,
    mutabaah: true,
    cbt: true,
    school_info: true,
  },
  system: {
    min_app_version: '1.0.0',
    latest_app_version: '1.0.0',
    maintenance_mode: false,
    maintenance_message:
      'Sistem sedang dalam pemeliharaan rutin. Silakan coba beberapa saat lagi.',
    force_update: false,
    update_url: 'https://play.google.com/store/apps/details?id=id.sch.dareliman.simsit',
    mapbox_token: '',
  },
  onboarding: {
    enabled: true,
    slides: [
      {
        id: 1,
        title: 'Sistem Sekolah Terpadu',
        description: 'Akses seluruh informasi akademik, jadwal pelajaran, dan kegiatan harian siswa dalam satu aplikasi terintegrasi.',
        image_url: null,
      },
      {
        id: 2,
        title: "Mutaba'ah & Tahfizh Mandiri",
        description: "Pantau setoran hafalan Al-Qur'an dan amalan yaumiyyah ananda secara berkala dan real-time bersama ustadz/ustadzah.",
        image_url: null,
      },
      {
        id: 3,
        title: 'Presensi & Layanan Digital',
        description: 'Dapatkan notifikasi kedatangan gerbang sekolah, perizinan asrama, dan komunikasi cepat dengan pihak sekolah.',
        image_url: null,
      },
    ],
  },
};

const CACHE_KEY = 'sims-android-ui-config-v2';
const META_KEY = 'sims-android-config-meta-v2';

const resolveDynamicAssetUrl = (url: string | null | undefined): string | null => {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  const activeOrigin = getActiveBaseUrl().replace(/\/api\/?$/i, '');

  if (trimmed.startsWith('/storage/')) {
    return `${activeOrigin}${trimmed}`;
  }

  const storageMatch = trimmed.match(/^https?:\/\/[^/]+(\/storage\/mobile-config\/.+)$/i);
  if (storageMatch) {
    return `${activeOrigin}${storageMatch[1]}`;
  }

  return trimmed;
};

const normalizeOnboardingSlides = (slides?: OnboardingSlide[]): OnboardingSlide[] => {
  const source =
    Array.isArray(slides) && slides.length > 0 ? slides : DEFAULT_MOBILE_CONFIG.onboarding.slides;

  return source.map((slide, index) => {
    const text = slide?.description || slide?.desc || '';
    return {
      id: slide?.id ?? index + 1,
      title: slide?.title || '',
      description: text,
      desc: slide?.desc || text,
      image_url: resolveDynamicAssetUrl(slide?.image_url),
    };
  });
};

export const mergeConfig = (value?: Partial<MobileAppConfig>): MobileAppConfig => {
  const token =
    value?.mapbox_token ||
    value?.system?.mapbox_token ||
    (value as any)?.data?.mapbox_token ||
    DEFAULT_MOBILE_CONFIG.mapbox_token;

  return {
    ...DEFAULT_MOBILE_CONFIG,
    ...value,
    mapbox_token: token,
    theme: {
      ...DEFAULT_MOBILE_CONFIG.theme,
      ...(value?.theme || {}),
      login_banner_url: resolveDynamicAssetUrl(value?.theme?.login_banner_url),
    },
    branding: {
      ...DEFAULT_MOBILE_CONFIG.branding,
      ...(value?.branding || {}),
      logo_url: resolveDynamicAssetUrl(value?.branding?.logo_url) ?? value?.branding?.logo_url ?? null,
      logo_header_url:
        resolveDynamicAssetUrl(value?.branding?.logo_header_url) ?? value?.branding?.logo_header_url ?? null,
      logo_login_url:
        resolveDynamicAssetUrl(value?.branding?.logo_login_url) ?? value?.branding?.logo_login_url ?? null,
      logo_footer_url:
        resolveDynamicAssetUrl(value?.branding?.logo_footer_url) ?? value?.branding?.logo_footer_url ?? null,
      fallback_logo_url:
        resolveDynamicAssetUrl(value?.branding?.fallback_logo_url) ?? value?.branding?.fallback_logo_url ?? null,
    },
    system: {
      ...DEFAULT_MOBILE_CONFIG.system,
      ...(value?.system || {}),
      mapbox_token: token,
    },
    navigation: {
      ...DEFAULT_MOBILE_CONFIG.navigation,
      ...(value?.navigation || {}),
      items: (value?.navigation?.items || DEFAULT_MOBILE_CONFIG.navigation.items).map((it) => {
        if (it.key === 'notifications') {
          return { ...it, label: 'Chat', icon: 'chat-processing-outline' };
        }
        return it;
      }),
    },
    home_layout: {
      ...DEFAULT_MOBILE_CONFIG.home_layout,
      ...(value?.home_layout || {}),
      sections: value?.home_layout?.sections || DEFAULT_MOBILE_CONFIG.home_layout.sections,
    },
    role_home_layouts: {
      ...DEFAULT_MOBILE_CONFIG.role_home_layouts,
      ...(value?.role_home_layouts || {}),
    },
    role_menus: value?.role_menus ?? DEFAULT_MOBILE_CONFIG.role_menus,
    features: { ...DEFAULT_MOBILE_CONFIG.features, ...(value?.features || {}) },
    onboarding: {
      enabled: value?.onboarding?.enabled ?? DEFAULT_MOBILE_CONFIG.onboarding.enabled,
      slides: normalizeOnboardingSlides(value?.onboarding?.slides),
    },
  };
};

type ConfigState = {
  config: MobileAppConfig;
  etag: string | null;
  isHydrated: boolean;
  isRefreshing: boolean;
  isOffline: boolean;
  lastCheckedAt: string | null;
  hydrate: () => Promise<void>;
  refresh: () => Promise<void>;
  isFeatureEnabled: (feature: keyof MobileFeatureFlags) => boolean;
};

export const useMobileConfigStore = create<ConfigState>((set, get) => ({
  config: DEFAULT_MOBILE_CONFIG,
  etag: null,
  isHydrated: false,
  isRefreshing: false,
  isOffline: false,
  lastCheckedAt: null,

  hydrate: async () => {
    try {
      const [cached, meta] = await Promise.all([
        AsyncStorage.getItem(CACHE_KEY),
        AsyncStorage.getItem(META_KEY),
      ]);

      let etag: string | null = null;
      let lastCheckedAt: string | null = null;
      if (meta) {
        try {
          const parsedMeta = JSON.parse(meta);
          etag = parsedMeta.etag || null;
          lastCheckedAt = parsedMeta.lastCheckedAt || null;
        } catch {
          // ignore parse error
        }
      }

      if (cached) {
        const parsed = JSON.parse(cached);
        set({ config: mergeConfig(parsed), etag, lastCheckedAt });
      } else {
        set({ etag, lastCheckedAt });
      }
    } catch {
      // Safe fallback stays active
    } finally {
      set({ isHydrated: true });
    }
  },

  refresh: async () => {
    set({ isRefreshing: true });
    const currentEtag = get().etag;

    try {
      const headers: Record<string, string> = {};
      if (currentEtag) {
        headers['If-None-Match'] = currentEtag;
      }

      const response = await api.get('/mobile/config', {
        headers,
        validateStatus: (status: number) => (status >= 200 && status < 300) || status === 304,
      });

      if (response.status === 304) {
        // Server responded 304 Not Modified: Re-normalize cached config against current activeBaseUrl
        const now = new Date().toISOString();
        set({
          config: mergeConfig(get().config),
          isRefreshing: false,
          isOffline: false,
          lastCheckedAt: now,
        });
        try {
          await AsyncStorage.setItem(
            META_KEY,
            JSON.stringify({ etag: currentEtag, lastCheckedAt: now })
          );
        } catch (storageErr) {
          console.warn('Failed to save mobileConfig metadata:', storageErr);
        }
        return;
      }

      if (response.status === 200 && response.data?.data) {
        const newEtag =
          response.headers?.etag || response.headers?.ETag || response.headers?.['etag'] || null;
        const freshConfig = mergeConfig(response.data.data);
        const now = new Date().toISOString();

        set({
          config: freshConfig,
          etag: newEtag,
          isRefreshing: false,
          isOffline: false,
          lastCheckedAt: now,
        });

        try {
          await Promise.all([
            AsyncStorage.setItem(CACHE_KEY, JSON.stringify(freshConfig)),
            AsyncStorage.setItem(META_KEY, JSON.stringify({ etag: newEtag, lastCheckedAt: now })),
          ]);
        } catch (storageErr) {
          console.warn('Failed to persist mobileConfig cache:', storageErr);
        }
      }
    } catch (err) {
      // Keep cached or default configuration active, mark offline status
      set({ isRefreshing: false, isOffline: true });
    }
  },

  isFeatureEnabled: (feature: keyof MobileFeatureFlags): boolean => {
    const features = get().config.features;
    if (!features || typeof features[feature] === 'undefined') {
      return true; // default enabled
    }
    return Boolean(features[feature]);
  },
}));

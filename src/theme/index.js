import { Platform } from 'react-native';

// ============================================================================
// FIELD UNIT THEME
// ----------------------------------------------------------------------------
// A muted, rugged "field instrument" aesthetic: near-black matte surfaces,
// tight radii, a single reserved brass-amber accent for primary actions and
// active states, and strictly semantic status colours. Tuned for sunlight
// readability and a calm, professional, non-cartoon feel.
//
// Token NAMES are kept backward-compatible with the previous theme so every
// existing component is re-skinned without structural changes:
//   primary / primaryDark / primaryMuted  -> brass amber accent family
//   recording / recordingMuted            -> red "REC" family
//   success / successMuted                 -> green "OK" family
//   warning / warningMuted                 -> info/attention family
//   idle                                   -> faint neutral
//   background / surface / surfaceElevated / surfaceBorder -> matte greys
//   axisX / axisY / axisZ                  -> accelerometer trace colours
// New tokens (surface2, border2, accentDim, *Dim, info) are additive.
// ============================================================================

export const colors = {
  // --- Accent: muted brass amber. Reserved for PRIMARY actions + ACTIVE states only.
  primary: '#D9A938',
  primaryDark: '#B98E2A',
  primaryMuted: '#332A12', // dim amber wash for active tints / pressed fills
  accent: '#D9A938',
  accentDim: '#332A12',
  ink: '#0C0D0E', // near-black, used for text/icons on the amber CTA

  // --- Status colours (semantic only) ---
  recording: '#E5544F', // REC / error
  recordingMuted: '#33191A',
  success: '#5FAE7E', // OK / synced / active-good
  successMuted: '#16291F',
  warning: '#5A9FC4', // attention / info-leaning (cool, not alarming)
  warningMuted: '#142730',
  info: '#5A9FC4',
  infoMuted: '#142730',
  idle: '#5A5E62',

  // --- Accelerometer / multi-axis trace colours (muted, colourblind-aware) ---
  axisX: '#E07A6E',
  axisY: '#6FB286',
  axisZ: '#5A9FC4',

  // --- Surface hierarchy (darkest -> lightest), matte and near-black ---
  background: '#0C0D0E', // app canvas / inset wells
  backgroundElevated: '#151719',
  surface: '#151719', // card surface
  surfaceElevated: '#1C1F22', // raised chips / icon wells / tracks
  surface2: '#1C1F22',
  surfaceBorder: '#282B2F', // hairline borders
  border2: '#363A3F', // stronger borders / active outlines

  // --- Text hierarchy ---
  textPrimary: '#E8E9E8',
  textSecondary: '#8C9094',
  textMuted: '#5A5E62',
  textInverse: '#0C0D0E',
};

// Font families. We standardise on the platform UI font for display/body and
// the platform monospace for all numeric/data values (a core Field Unit rule:
// every measured value is monospaced so columns align and read like an
// instrument readout). System fonts keep the production build lean and avoid
// async font-loading flashes; the design language is carried by weight,
// uppercase casing and letter-spacing rather than a bespoke typeface.
const DISPLAY_FONT = Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' });
const MONO_FONT = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

export const fonts = {
  display: DISPLAY_FONT,
  body: DISPLAY_FONT,
  mono: MONO_FONT,
};

export const typography = {
  fontFamily: DISPLAY_FONT,

  // Headings — uppercase, heavy weight, slight positive tracking (instrument labels)
  heading1: {
    fontFamily: DISPLAY_FONT,
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 24,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  heading2: {
    fontFamily: DISPLAY_FONT,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  heading3: {
    fontFamily: DISPLAY_FONT,
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
    letterSpacing: 0.4,
  },

  // Body text
  body: { fontFamily: DISPLAY_FONT, fontSize: 15, fontWeight: '400', lineHeight: 22 },
  bodySmall: { fontFamily: DISPLAY_FONT, fontSize: 13, fontWeight: '400', lineHeight: 18 },

  // Labels and captions — uppercase micro labels
  label: {
    fontFamily: DISPLAY_FONT,
    fontSize: 11,
    fontWeight: '700',
    lineHeight: 14,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  caption: { fontFamily: DISPLAY_FONT, fontSize: 11, fontWeight: '500', lineHeight: 14 },

  // Monospace for ALL data values
  mono: { fontFamily: MONO_FONT, fontSize: 15, fontWeight: '500' },
  monoLarge: { fontFamily: MONO_FONT, fontSize: 20, fontWeight: '600', letterSpacing: -0.5 },
  monoSmall: { fontFamily: MONO_FONT, fontSize: 12, fontWeight: '500' },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

// Tight, hardware-like radii
export const borderRadius = {
  xs: 3,
  sm: 5,
  md: 6,
  lg: 8,
  full: 9999,
};

// Subtle elevation — surfaces lean on borders more than shadow on this theme
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.4,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 5,
  },
};

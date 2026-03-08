import { Platform } from 'react-native';

// Dark theme optimized for data logging applications
// Uses a deep blue-gray palette with high-contrast accent colors
export const colors = {
  // Primary accent - vibrant cyan for interactive elements
  primary: '#06B6D4',
  primaryDark: '#0891B2',
  primaryMuted: '#164E63',

  // Status colors - high visibility
  recording: '#F43F5E',
  recordingMuted: '#881337',
  idle: '#64748B',
  success: '#10B981',
  successMuted: '#064E3B',
  warning: '#F59E0B',
  warningMuted: '#78350F',

  // Accelerometer/Gyroscope axes - distinct, colorblind-friendly
  axisX: '#F87171',
  axisY: '#4ADE80',
  axisZ: '#60A5FA',

  // Background hierarchy (darkest to lightest)
  background: '#0F172A',
  backgroundElevated: '#1E293B',
  surface: '#1E293B',
  surfaceElevated: '#334155',
  surfaceBorder: '#334155',

  // Text hierarchy
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  textInverse: '#0F172A',
};

export const typography = {
  fontFamily: Platform.select({
    ios: 'System',
    android: 'Roboto',
    default: 'System',
  }),

  // Headings
  heading1: { fontSize: 22, fontWeight: '700', lineHeight: 28, letterSpacing: -0.5 },
  heading2: { fontSize: 15, fontWeight: '600', lineHeight: 20, letterSpacing: 0.2, textTransform: 'uppercase' },
  heading3: { fontSize: 14, fontWeight: '600', lineHeight: 18 },

  // Body text
  body: { fontSize: 15, fontWeight: '400', lineHeight: 22 },
  bodySmall: { fontSize: 13, fontWeight: '400', lineHeight: 18 },

  // Labels and captions
  label: { fontSize: 11, fontWeight: '600', lineHeight: 14, letterSpacing: 0.5, textTransform: 'uppercase' },
  caption: { fontSize: 11, fontWeight: '400', lineHeight: 14 },

  // Monospace for data values
  mono: {
    fontSize: 15,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: '500',
  },
  monoLarge: {
    fontSize: 18,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: '600',
  },
  monoSmall: {
    fontSize: 12,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: '500',
  },
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

export const borderRadius = {
  xs: 4,
  sm: 6,
  md: 10,
  lg: 14,
  full: 9999,
};

// Shadows for elevation (subtle on dark theme)
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 4,
    elevation: 4,
  },
};

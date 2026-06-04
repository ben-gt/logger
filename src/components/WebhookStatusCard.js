import React, { useEffect, useRef, useMemo, useState, memo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from './Card';
import { useSettings } from '../context/SettingsContext';
import { useDataCache } from '../context/DataCacheContext';
import { useWebhookPoster } from '../hooks';
import { colors, typography, spacing, borderRadius } from '../theme';

// Custom hook: Debounce rapidly changing values to reduce flickering
function useDebouncedValue(value, delay = 300) {
  const [debouncedValue, setDebouncedValue] = React.useState(value);
  const timeoutRef = useRef(null);

  useEffect(() => {
    // Update immediately if going to zero (sync complete feedback)
    if (value === 0) {
      setDebouncedValue(0);
      return;
    }

    // Debounce increasing values
    timeoutRef.current = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [value, delay]);

  return debouncedValue;
}

// Determine status type from state
function getStatusType(isPosting, pendingCount, lastPostSuccess) {
  if (isPosting) return 'syncing';
  if (lastPostSuccess === false) return 'error';  // Check error FIRST
  if (pendingCount === 0 && lastPostSuccess === true) return 'synced';  // Require explicit true
  if (pendingCount > 0) return 'pending';
  return 'idle';
}

// Status configuration
const STATUS_CONFIG = {
  syncing: { color: colors.primary, text: 'Syncing' },
  synced: { color: colors.success, text: 'Synced' },
  error: { color: colors.recording, text: 'Error' },
  pending: { color: colors.warning, text: 'Pending' },
  idle: { color: colors.idle, text: 'Idle' },
};

// Minimal status indicator - just a dot and text
const StatusIndicator = memo(function StatusIndicator({ statusType }) {
  const config = STATUS_CONFIG[statusType];

  return (
    <View style={styles.statusIndicator}>
      <View style={[styles.statusDot, { backgroundColor: config.color }]} />
      <Text style={[styles.statusText, { color: config.color }]}>
        {config.text}
      </Text>
    </View>
  );
});

// Smooth progress bar with continuous animation during sync
const SyncProgressBar = memo(function SyncProgressBar({
  pendingCount,
  isPosting,
  hasError,
  totalSent,
}) {
  // Track progress based on what we've sent vs what's pending
  // We use totalSent + pendingCount as a rough "session total"
  const sessionTotal = totalSent + pendingCount;
  const progress = sessionTotal > 0 ? totalSent / sessionTotal : 1;

  // Animated values
  const progressAnim = useRef(new Animated.Value(progress)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  // Determine bar color based on state
  const barColor = hasError ? colors.recording :
                   pendingCount === 0 ? colors.success :
                   colors.primary;

  // Smoothly animate progress changes
  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progress, progressAnim]);

  // Subtle pulse animation when actively syncing
  useEffect(() => {
    if (isPosting) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
          Animated.timing(pulseAnim, {
            toValue: 0,
            duration: 1200,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: false,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      // Reset pulse when not syncing
      Animated.timing(pulseAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: false,
      }).start();
    }
  }, [isPosting, pulseAnim]);

  // Interpolate progress to width percentage
  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
    extrapolate: 'clamp',
  });

  // Subtle brightness pulse during sync
  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.7],
  });

  // Show shimmer overlay during active sync
  const shimmerTranslate = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-50, 150],
  });

  return (
    <View style={styles.progressContainer}>
      <View style={styles.progressTrack}>
        <Animated.View
          style={[
            styles.progressBar,
            {
              width: progressWidth,
              backgroundColor: barColor,
              opacity: isPosting ? pulseOpacity : opacityAnim,
            },
          ]}
        >
          {/* Shimmer effect during sync */}
          {isPosting && (
            <Animated.View
              style={[
                styles.shimmer,
                {
                  transform: [{ translateX: shimmerTranslate }],
                },
              ]}
            />
          )}
        </Animated.View>
      </View>
    </View>
  );
});

// Compact stats display
const SyncStats = memo(function SyncStats({ pendingCount, totalSent, isPosting }) {
  return (
    <View style={styles.statsContainer}>
      <View style={styles.statItem}>
        <Text style={styles.statValue}>{pendingCount}</Text>
        <Text style={styles.statLabel}>pending</Text>
      </View>
      <View style={styles.statDivider} />
      <View style={styles.statItem}>
        <Text style={[styles.statValue, { color: colors.success }]}>{totalSent}</Text>
        <Text style={styles.statLabel}>sent</Text>
      </View>
      {isPosting && (
        <>
          <View style={styles.statDivider} />
          <View style={styles.syncingIndicator}>
            <ActivityDots />
          </View>
        </>
      )}
    </View>
  );
});

// Simple animated dots for syncing state
const ActivityDots = memo(function ActivityDots() {
  const dot1 = useRef(new Animated.Value(0.3)).current;
  const dot2 = useRef(new Animated.Value(0.3)).current;
  const dot3 = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    const animateDot = (dotAnim, delay) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dotAnim, {
            toValue: 1,
            duration: 400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(dotAnim, {
            toValue: 0.3,
            duration: 400,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.delay(600 - delay),
        ])
      );
    };

    const anim1 = animateDot(dot1, 0);
    const anim2 = animateDot(dot2, 200);
    const anim3 = animateDot(dot3, 400);

    anim1.start();
    anim2.start();
    anim3.start();

    return () => {
      anim1.stop();
      anim2.stop();
      anim3.stop();
    };
  }, [dot1, dot2, dot3]);

  return (
    <View style={styles.dotsContainer}>
      <Animated.View style={[styles.dot, { opacity: dot1 }]} />
      <Animated.View style={[styles.dot, { opacity: dot2 }]} />
      <Animated.View style={[styles.dot, { opacity: dot3 }]} />
    </View>
  );
});

// Error message display
const ErrorMessage = memo(function ErrorMessage({ message, visible }) {
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacityAnim, {
      toValue: visible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [visible, opacityAnim]);

  if (!message) return null;

  return (
    <Animated.View style={[styles.errorContainer, { opacity: opacityAnim }]}>
      <Ionicons
        name="alert-circle-outline"
        size={12}
        color={colors.recording}
        style={styles.errorIcon}
      />
      <Text style={styles.errorText} numberOfLines={1}>
        {message}
      </Text>
    </Animated.View>
  );
});

// Main component
function WebhookStatusCard() {
  const { webhookEnabled, webhookUrl } = useSettings();
  const { exportPendingToFile } = useDataCache();
  const {
    pendingCount: rawPendingCount,
    isPosting,
    lastPostSuccess,
    lastError,
    totalSent,
  } = useWebhookPoster();

  const [isExporting, setIsExporting] = useState(false);

  // Debounce pending count to reduce flicker during rapid updates
  const pendingCount = useDebouncedValue(rawPendingCount, 250);

  const handleExport = async () => {
    setIsExporting(true);
    const result = await exportPendingToFile();
    setIsExporting(false);

    if (result.success) {
      // When the share sheet opened, the user already got feedback there.
      if (!result.shared) {
        Alert.alert('Saved', `${result.count} readings saved to ${result.filename}`);
      }
    } else {
      Alert.alert('Export failed', result.error || 'Could not export readings');
    }
  };

  // Memoize status type to prevent unnecessary re-renders
  const statusType = useMemo(
    () => getStatusType(isPosting, pendingCount, lastPostSuccess),
    [isPosting, pendingCount, lastPostSuccess]
  );

  // Memoize URL formatting
  const formattedUrl = useMemo(() => {
    if (!webhookUrl) return 'No URL configured';
    try {
      const parsed = new URL(webhookUrl);
      const path =
        parsed.pathname.length > 20
          ? '...' + parsed.pathname.slice(-17)
          : parsed.pathname;
      return `${parsed.host}${path}`;
    } catch {
      return webhookUrl?.slice(0, 30) || 'Invalid URL';
    }
  }, [webhookUrl]);

  // Show error only when there's an actual failure
  const showError = statusType === 'error' && lastError;

  if (!webhookEnabled) {
    return (
      <Card
        title="Webhook"
        icon="cloud-offline-outline"
        iconColor={colors.textMuted}
        compact
      >
        <View style={styles.disabledContainer}>
          <Text style={styles.disabledText}>Webhook is disabled</Text>
          <Text style={styles.disabledHint}>Enable in settings to sync data</Text>
        </View>
      </Card>
    );
  }

  return (
    <Card
      title="Webhook"
      icon="cloud-upload-outline"
      iconColor={colors.primary}
      rightContent={<StatusIndicator statusType={statusType} />}
      compact
    >
      <View style={styles.container}>
        {/* URL row */}
        <View style={styles.urlRow}>
          <Ionicons name="link-outline" size={12} color={colors.textMuted} />
          <Text style={styles.urlText} numberOfLines={1}>
            {formattedUrl}
          </Text>
        </View>

        {/* Progress bar */}
        <SyncProgressBar
          pendingCount={pendingCount}
          isPosting={isPosting}
          hasError={statusType === 'error'}
          totalSent={totalSent}
        />

        {/* Stats row */}
        <View style={styles.statsRow}>
          <SyncStats
            pendingCount={pendingCount}
            totalSent={totalSent}
            isPosting={isPosting}
          />
          <ErrorMessage message={lastError} visible={showError} />
        </View>

        {/* Export fallback - save unsynced readings to a file when sync is failing */}
        {pendingCount > 0 && (
          <TouchableOpacity
            style={[styles.exportButton, showError && styles.exportButtonError]}
            onPress={handleExport}
            disabled={isExporting}
            activeOpacity={0.7}
          >
            {isExporting ? (
              <ActivityIndicator
                size="small"
                color={showError ? colors.recording : colors.primary}
              />
            ) : (
              <>
                <Ionicons
                  name="download-outline"
                  size={14}
                  color={showError ? colors.recording : colors.primary}
                />
                <Text
                  style={[styles.exportButtonText, showError && styles.exportButtonTextError]}
                >
                  Save {pendingCount} pending to device
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </Card>
  );
}

// Export memoized component to prevent unnecessary parent re-renders
export default memo(WebhookStatusCard);

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  disabledContainer: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  disabledText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  disabledHint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  urlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.xs,
  },
  urlText: {
    ...typography.monoSmall,
    color: colors.textSecondary,
    flex: 1,
  },

  // Status indicator
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    ...typography.label,
    fontSize: 10,
  },

  // Progress bar
  progressContainer: {
    paddingVertical: spacing.xs,
  },
  progressTrack: {
    height: 4,
    backgroundColor: colors.surfaceElevated,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    borderRadius: 2,
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },

  // Stats
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 24,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  statValue: {
    ...typography.monoSmall,
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  statDivider: {
    width: 1,
    height: 12,
    backgroundColor: colors.surfaceBorder,
  },

  // Syncing dots
  syncingIndicator: {
    paddingLeft: spacing.xs,
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },

  // Export button
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    backgroundColor: colors.background,
    minHeight: 34,
  },
  exportButtonError: {
    borderColor: colors.recording,
    backgroundColor: colors.recordingMuted,
  },
  exportButtonText: {
    ...typography.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  exportButtonTextError: {
    color: colors.recording,
  },

  // Error
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    justifyContent: 'flex-end',
  },
  errorIcon: {
    marginRight: spacing.xs,
  },
  errorText: {
    ...typography.caption,
    color: colors.recording,
    maxWidth: 150,
  },
});

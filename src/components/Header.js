import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';
import { useLogging } from '../context/LoggingContext';

function formatDuration(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const pad = (n) => n.toString().padStart(2, '0');
  return `${pad(hours)}:${pad(minutes % 60)}:${pad(seconds % 60)}`;
}

function PulsingDot({ isActive }) {
  const pulseAnim = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isActive) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.4,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isActive, pulseAnim]);

  return (
    <View style={styles.dotContainer}>
      {isActive && (
        <Animated.View
          style={[
            styles.dotPulse,
            { opacity: pulseAnim, transform: [{ scale: pulseAnim }] },
          ]}
        />
      )}
      <View style={[styles.dot, isActive && styles.dotActive]} />
    </View>
  );
}

export default function Header({ onSettingsPress }) {
  const { isLogging, loggingStartTime, readingCount } = useLogging();
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    let intervalId;
    if (isLogging && loggingStartTime) {
      intervalId = setInterval(() => {
        setDuration(Date.now() - loggingStartTime);
      }, 1000);
    } else {
      setDuration(0);
    }
    return () => clearInterval(intervalId);
  }, [isLogging, loggingStartTime]);

  return (
    <View style={styles.container}>
      <View style={styles.leftSection}>
        <Text style={styles.title}>SENSOR LOGGER</Text>
      </View>

      <View style={styles.centerSection}>
        <View style={[styles.statusBadge, isLogging && styles.statusBadgeActive]}>
          <PulsingDot isActive={isLogging} />
          <Text style={[styles.statusText, isLogging && styles.statusTextActive]}>
            {isLogging ? 'REC' : 'IDLE'}
          </Text>
        </View>
        {isLogging && (
          <Text style={styles.duration}>{formatDuration(duration)}</Text>
        )}
      </View>

      <View style={styles.rightSection}>
        <TouchableOpacity
          onPress={onSettingsPress}
          style={styles.settingsButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="settings-outline" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceBorder,
  },
  leftSection: {
    flex: 1,
  },
  centerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rightSection: {
    flex: 1,
    alignItems: 'flex-end',
  },
  title: {
    ...typography.heading1,
    color: colors.textPrimary,
    fontSize: 17,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: 'transparent',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  statusBadgeActive: {
    backgroundColor: colors.recordingMuted,
    borderColor: colors.recording,
  },
  dotContainer: {
    width: 10,
    height: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.idle,
  },
  dotActive: {
    backgroundColor: colors.recording,
  },
  dotPulse: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.recording,
  },
  statusText: {
    ...typography.label,
    color: colors.textMuted,
    fontSize: 10,
  },
  statusTextActive: {
    color: colors.recording,
  },
  duration: {
    ...typography.monoSmall,
    color: colors.textSecondary,
  },
  settingsButton: {
    padding: spacing.xs,
    borderRadius: borderRadius.sm,
  },
});

import React from 'react';
import { Pressable, Text, StyleSheet, View, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius, shadows } from '../theme';
import { useLogging } from '../context/LoggingContext';

export default function LoggingButton() {
  const { isLogging, toggleLogging } = useLogging();
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <Pressable
        style={[
          styles.button,
          isLogging ? styles.buttonRecording : styles.buttonIdle,
        ]}
        onPress={toggleLogging}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        accessibilityRole="button"
        accessibilityLabel={isLogging ? 'Stop logging sensor data' : 'Start logging sensor data'}
        accessibilityState={{ checked: isLogging }}
      >
        <View style={styles.content}>
          <View style={[styles.iconContainer, isLogging && styles.iconContainerRecording]}>
            <Ionicons
              name={isLogging ? 'stop' : 'play'}
              size={18}
              color={isLogging ? colors.recording : colors.primary}
            />
          </View>
          <View style={styles.textContainer}>
            <Text style={styles.buttonText}>
              {isLogging ? 'Stop Recording' : 'Start Recording'}
            </Text>
            <Text style={styles.buttonHint}>
              {isLogging ? 'Tap to stop sensor capture' : 'Tap to begin sensor capture'}
            </Text>
          </View>
        </View>
        <Ionicons
          name={isLogging ? 'pause-circle' : 'chevron-forward'}
          size={22}
          color={isLogging ? colors.recording : colors.primary}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    ...shadows.sm,
  },
  buttonIdle: {
    backgroundColor: colors.primaryMuted,
    borderColor: colors.primary,
  },
  buttonRecording: {
    backgroundColor: colors.recordingMuted,
    borderColor: colors.recording,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainerRecording: {
    backgroundColor: colors.recording + '20',
  },
  textContainer: {
    gap: 2,
  },
  buttonText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  buttonHint: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});

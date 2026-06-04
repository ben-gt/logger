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
      toValue: 0.97,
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

  // Idle  -> solid amber CTA (the one place amber is used as a fill: the primary action)
  // Active -> red, signalling a live recording that can be stopped
  const accent = isLogging ? colors.recording : colors.primary;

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
          <View
            style={[
              styles.iconContainer,
              { backgroundColor: isLogging ? 'rgba(12,13,14,0.25)' : 'rgba(12,13,14,0.18)' },
            ]}
          >
            <Ionicons
              name={isLogging ? 'stop' : 'play'}
              size={18}
              color={colors.ink || colors.background}
            />
          </View>
          <View style={styles.textContainer}>
            <Text style={styles.buttonText}>
              {isLogging ? 'STOP RECORDING' : 'START RECORDING'}
            </Text>
            <Text style={styles.buttonHint}>
              {isLogging ? 'Capturing sensor stream' : 'Begin sensor capture'}
            </Text>
          </View>
        </View>
        <Ionicons
          name={isLogging ? 'radio-button-on' : 'chevron-forward'}
          size={22}
          color={colors.background}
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
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: borderRadius.md,
    ...shadows.md,
  },
  buttonIdle: {
    backgroundColor: colors.primary,
  },
  buttonRecording: {
    backgroundColor: colors.recording,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconContainer: {
    width: 42,
    height: 42,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textContainer: {
    gap: 2,
  },
  buttonText: {
    fontFamily: typography.heading2.fontFamily,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: colors.background,
  },
  buttonHint: {
    ...typography.caption,
    color: 'rgba(12,13,14,0.7)',
    fontWeight: '600',
  },
});

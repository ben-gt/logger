import React from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Header,
  LoggingButton,
  AccelerometerCard,
  LocationCard,
  OtherSensorsCard,
  WebhookStatusCard,
  DeviceStatusCard,
  BluetoothCard,
} from '../components';
import { colors, spacing } from '../theme';

export default function MainScreen({ onSettingsPress }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Header onSettingsPress={onSettingsPress} />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + spacing.xxl },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Primary action - always visible at top */}
        <View style={styles.section}>
          <LoggingButton />
        </View>

        {/* Webhook status - compact card for quick glance */}
        <View style={styles.section}>
          <WebhookStatusCard />
        </View>

        {/* Device status - battery and network */}
        <View style={styles.section}>
          <DeviceStatusCard />
        </View>

        {/* Bluetooth devices and beacons */}
        <View style={styles.section}>
          <BluetoothCard />
        </View>

        {/* Primary sensor - accelerometer with chart */}
        <View style={styles.section}>
          <AccelerometerCard />
        </View>

        {/* Location data */}
        <View style={styles.section}>
          <LocationCard />
        </View>

        {/* Secondary sensors grid */}
        <View style={styles.section}>
          <OtherSensorsCard />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  section: {
    marginBottom: spacing.md,
  },
});

import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from './Card';
import { useBluetooth } from '../hooks';
import { colors, typography, spacing, borderRadius } from '../theme';

function DeviceRow({ device }) {
  const getSignalIcon = (rssi) => {
    if (rssi > -50) return 'cellular';
    if (rssi > -70) return 'cellular-outline';
    return 'cellular-outline';
  };

  const getSignalColor = (rssi) => {
    if (rssi > -50) return colors.success;
    if (rssi > -70) return colors.warning;
    return colors.textMuted;
  };

  const getProximityColor = (proximity) => {
    switch (proximity) {
      case 'immediate': return colors.success;
      case 'near': return colors.warning;
      case 'far': return colors.textMuted;
      default: return colors.textMuted;
    }
  };

  return (
    <View style={styles.deviceRow}>
      <View style={styles.deviceIcon}>
        <Ionicons
          name={device.isBeacon ? 'radio' : 'bluetooth'}
          size={14}
          color={device.isBeacon ? colors.primary : colors.textSecondary}
        />
      </View>
      <View style={styles.deviceInfo}>
        <Text style={styles.deviceName} numberOfLines={1}>
          {device.name}
        </Text>
        {device.macAddress && (
          <Text style={styles.deviceMac}>{device.macAddress}</Text>
        )}
        {device.isBeacon && device.beacon && (
          <Text style={styles.beaconInfo}>
            {device.beacon.major}:{device.beacon.minor}
          </Text>
        )}
      </View>
      <View style={styles.deviceStats}>
        <View style={styles.rssiContainer}>
          <Ionicons name={getSignalIcon(device.rssi)} size={12} color={getSignalColor(device.rssi)} />
          <Text style={[styles.rssiText, { color: getSignalColor(device.rssi) }]}>
            {device.rssi}
          </Text>
        </View>
        <Text style={[styles.proximityText, { color: getProximityColor(device.proximity) }]}>
          {device.proximity}
        </Text>
      </View>
    </View>
  );
}

export default function BluetoothCard() {
  const { devices, deviceCount, beaconCount, isScanning, isAvailable, error } = useBluetooth();

  if (!isAvailable) {
    return (
      <Card
        title="Bluetooth"
        icon="bluetooth-outline"
        iconColor={colors.textMuted}
        compact
      >
        <View style={styles.unavailableContainer}>
          <Text style={styles.unavailableText}>Bluetooth unavailable</Text>
          <Text style={styles.unavailableHint}>Enable Bluetooth to scan for devices</Text>
        </View>
      </Card>
    );
  }

  // Sort devices: beacons first, then by RSSI (strongest first)
  const sortedDevices = [...devices].sort((a, b) => {
    if (a.isBeacon && !b.isBeacon) return -1;
    if (!a.isBeacon && b.isBeacon) return 1;
    return b.rssi - a.rssi;
  });

  return (
    <Card
      title="Bluetooth"
      icon="bluetooth"
      iconColor={colors.primary}
      rightContent={
        isScanning ? (
          <View style={styles.scanningBadge}>
            <Ionicons name="scan" size={12} color={colors.primary} />
            <Text style={styles.scanningText}>Scanning</Text>
          </View>
        ) : null
      }
      compact
    >
      <View style={styles.container}>
        {/* Summary stats */}
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{deviceCount}</Text>
            <Text style={styles.statLabel}>devices</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{beaconCount}</Text>
            <Text style={styles.statLabel}>beacons</Text>
          </View>
        </View>

        {error && !isScanning && devices.length === 0 && (
          <Text style={styles.errorText}>{error}</Text>
        )}

        {/* Device list */}
        {sortedDevices.length > 0 ? (
          <ScrollView style={styles.deviceList} nestedScrollEnabled>
            {sortedDevices.slice(0, 10).map((device) => (
              <DeviceRow key={device.id} device={device} />
            ))}
            {sortedDevices.length > 10 && (
              <Text style={styles.moreText}>
                +{sortedDevices.length - 10} more devices
              </Text>
            )}
          </ScrollView>
        ) : (
          <Text style={styles.noDevicesText}>No devices found</Text>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  unavailableContainer: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  unavailableText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  unavailableHint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  statValue: {
    ...typography.monoLarge,
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  scanningBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primaryMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.xs,
  },
  scanningText: {
    ...typography.caption,
    color: colors.primary,
  },
  errorText: {
    ...typography.caption,
    color: colors.recording,
  },
  deviceList: {
    maxHeight: 200,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    gap: spacing.sm,
  },
  deviceIcon: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.xs,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  deviceInfo: {
    flex: 1,
    minWidth: 0,
  },
  deviceName: {
    ...typography.bodySmall,
    color: colors.textPrimary,
  },
  deviceMac: {
    ...typography.monoSmall,
    color: colors.textMuted,
    fontSize: 9,
  },
  beaconInfo: {
    ...typography.monoSmall,
    color: colors.primary,
    fontSize: 9,
  },
  deviceStats: {
    alignItems: 'flex-end',
    gap: 2,
  },
  rssiContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  rssiText: {
    ...typography.monoSmall,
    fontSize: 10,
  },
  proximityText: {
    ...typography.caption,
    fontSize: 9,
    textTransform: 'uppercase',
  },
  noDevicesText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.md,
  },
  moreText: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    paddingVertical: spacing.xs,
  },
});

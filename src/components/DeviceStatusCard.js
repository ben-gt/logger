import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from './Card';
import { useNetwork, useBattery } from '../hooks';
import { useLogging } from '../context/LoggingContext';
import { colors, typography, spacing, borderRadius } from '../theme';

function StatusRow({ icon, label, value, subValue, color = colors.textPrimary }) {
  return (
    <View style={styles.statusRow}>
      <View style={styles.statusIcon}>
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <View style={styles.statusContent}>
        <Text style={styles.statusLabel}>{label}</Text>
        <View style={styles.statusValues}>
          <Text style={[styles.statusValue, { color }]}>{value}</Text>
          {subValue && <Text style={styles.statusSubValue}>{subValue}</Text>}
        </View>
      </View>
    </View>
  );
}

function BatteryIcon({ level, isCharging }) {
  // Choose icon based on battery level and charging state
  if (isCharging) {
    return 'battery-charging';
  }
  if (level >= 0.9) return 'battery-full';
  if (level >= 0.5) return 'battery-half';
  if (level >= 0.2) return 'battery-half';
  return 'battery-dead';
}

function NetworkIcon({ type, isConnected }) {
  if (!isConnected) return 'cloud-offline-outline';
  switch (type) {
    case 'WIFI':
    case 'wifi':
      return 'wifi';
    case 'CELLULAR':
    case 'cellular':
      return 'cellular';
    case 'ETHERNET':
    case 'ethernet':
      return 'git-network-outline';
    default:
      return 'globe-outline';
  }
}

export default function DeviceStatusCard() {
  const { isLogging } = useLogging();
  const network = useNetwork();
  const battery = useBattery();

  const getBatteryColor = () => {
    if (battery.isCharging) return colors.success;
    if (battery.level >= 0.5) return colors.success;
    if (battery.level >= 0.2) return colors.warning;
    return colors.recording;
  };

  const getNetworkColor = () => {
    if (!network.isConnected) return colors.textMuted;
    if (!network.data.isInternetReachable) return colors.warning;
    return colors.success;
  };

  const formatNetworkType = (type) => {
    if (!network.isConnected) return 'Offline';
    switch (type?.toUpperCase()) {
      case 'WIFI':
        return 'WiFi';
      case 'CELLULAR':
        return 'Cellular';
      case 'ETHERNET':
        return 'Ethernet';
      case 'NONE':
        return 'None';
      default:
        return type || 'Unknown';
    }
  };

  const batteryPercent = battery.isAvailable
    ? `${Math.round(battery.level * 100)}%`
    : '--';

  const batteryStatus = battery.isCharging
    ? 'Charging'
    : battery.lowPowerMode
      ? 'Low Power'
      : '';

  return (
    <Card
      title="Device"
      icon="phone-portrait-outline"
      iconColor={colors.primary}
      compact
    >
      <View style={styles.container}>
        {/* Battery Status */}
        <StatusRow
          icon={BatteryIcon({ level: battery.level, isCharging: battery.isCharging })}
          label="Battery"
          value={batteryPercent}
          subValue={batteryStatus}
          color={getBatteryColor()}
        />

        {/* Network Status */}
        <StatusRow
          icon={NetworkIcon({ type: network.type, isConnected: network.isConnected })}
          label="Network"
          value={formatNetworkType(network.type)}
          subValue={network.data.isInternetReachable ? 'Connected' : network.isConnected ? 'No Internet' : ''}
          color={getNetworkColor()}
        />

        {/* IP Address (when connected) */}
        {network.isConnected && network.data.ipAddress && (
          <View style={styles.ipRow}>
            <Ionicons name="at-outline" size={12} color={colors.textMuted} />
            <Text style={styles.ipText}>{network.data.ipAddress}</Text>
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  statusIcon: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.sm,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statusContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  statusValues: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  statusValue: {
    ...typography.monoSmall,
    fontWeight: '600',
  },
  statusSubValue: {
    ...typography.caption,
    color: colors.textMuted,
  },
  ipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  ipText: {
    ...typography.monoSmall,
    color: colors.textMuted,
    fontSize: 11,
  },
});

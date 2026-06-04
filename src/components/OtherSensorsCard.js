import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Card from './Card';
import { useGyroscope, useMagnetometer, useBarometer, usePedometer } from '../hooks';
import { useLogging } from '../context/LoggingContext';
import { colors, typography, spacing, borderRadius } from '../theme';

function SensorTile({ name, icon, value, unit, available = true, active = false }) {
  return (
    <View style={[styles.tile, !available && styles.tileUnavailable]}>
      <View style={styles.tileHeader}>
        <View style={[styles.tileIconContainer, available && active && styles.tileIconActive]}>
          <Ionicons
            name={icon}
            size={14}
            color={available ? (active ? colors.primary : colors.textSecondary) : colors.textMuted}
          />
        </View>
        {available && active && <View style={styles.activeDot} />}
      </View>
      <View style={styles.tileContent}>
        <Text style={[styles.tileValue, !available && styles.textUnavailable]}>
          {available ? value : '--'}
        </Text>
        {available && unit && (
          <Text style={styles.tileUnit}>{unit}</Text>
        )}
      </View>
      <Text style={[styles.tileName, !available && styles.textUnavailable]}>
        {name}
      </Text>
    </View>
  );
}

export default function OtherSensorsCard() {
  const { isLogging } = useLogging();
  const gyroscope = useGyroscope();
  const magnetometer = useMagnetometer();
  const barometer = useBarometer();
  const pedometer = usePedometer();

  const formatGyro = (val) => (val * (180 / Math.PI)).toFixed(0);
  const formatMag = (val) => val.toFixed(0);
  const formatPressure = (val) => val.toFixed(0);

  // Count available sensors for status indicator
  const availableSensors = [gyroscope, magnetometer, barometer, pedometer].filter(s => s.isAvailable).length;

  return (
    <Card
      title="Sensors"
      icon="hardware-chip-outline"
      iconColor={colors.primary}
      rightContent={
        <Text style={styles.sensorCount}>{availableSensors}/6 ACTIVE</Text>
      }
    >
      <View style={styles.grid}>
        <SensorTile
          name="Gyroscope"
          icon="sync-outline"
          value={isLogging ? formatGyro(gyroscope.data.x) : '--'}
          unit="deg/s"
          available={gyroscope.isAvailable}
          active={isLogging}
        />
        <SensorTile
          name="Compass"
          icon="compass-outline"
          value={isLogging ? formatMag(magnetometer.magnitude) : '--'}
          unit="uT"
          available={magnetometer.isAvailable}
          active={isLogging}
        />
        <SensorTile
          name="Pressure"
          icon="cloud-outline"
          value={isLogging ? formatPressure(barometer.pressure) : '--'}
          unit="hPa"
          available={barometer.isAvailable}
          active={isLogging}
        />
        <SensorTile
          name="Steps"
          icon="footsteps-outline"
          value={isLogging ? pedometer.steps.toString() : '--'}
          unit=""
          available={pedometer.isAvailable}
          active={isLogging}
        />
        <SensorTile
          name="Light"
          icon="sunny-outline"
          value="--"
          unit="lx"
          available={false}
          active={false}
        />
        <SensorTile
          name="Proximity"
          icon="radio-outline"
          value="--"
          unit=""
          available={false}
          active={false}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  sensorCount: {
    ...typography.label,
    fontSize: 10,
    color: colors.textMuted,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tile: {
    width: '31%',
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  tileUnavailable: {
    opacity: 0.5,
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tileIconContainer: {
    width: 24,
    height: 24,
    borderRadius: borderRadius.xs,
    backgroundColor: colors.surfaceElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileIconActive: {
    backgroundColor: colors.primaryMuted,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.success,
  },
  tileContent: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 2,
    marginTop: spacing.xs,
  },
  tileName: {
    ...typography.caption,
    color: colors.textMuted,
  },
  tileValue: {
    ...typography.monoSmall,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  tileUnit: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 9,
  },
  textUnavailable: {
    color: colors.textMuted,
  },
});

import React, { useState, memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import Card from './Card';
import { useAccelerometer } from '../hooks';
import { useLogging } from '../context/LoggingContext';
import { colors, typography, spacing, borderRadius } from '../theme';

function AxisValue({ label, value, color }) {
  return (
    <View style={styles.axisItem}>
      <View style={[styles.axisIndicator, { backgroundColor: color }]} />
      <Text style={styles.axisLabel}>{label}</Text>
      <Text style={[styles.axisValue, { color }]}>{value}</Text>
      <Text style={styles.axisUnit}>g</Text>
    </View>
  );
}

function AccelerometerCard() {
  const { isLogging } = useLogging();
  const { data, chartData, isAvailable } = useAccelerometer();
  const [chartWidth, setChartWidth] = useState(0);

  if (!isAvailable) {
    return (
      <Card
        title="Accelerometer"
        icon="speedometer-outline"
        iconColor={colors.textMuted}
      >
        <View style={styles.unavailableContainer}>
          <Text style={styles.unavailableText}>Sensor not available on this device</Text>
        </View>
      </Card>
    );
  }

  const formatValue = (val) => {
    const formatted = val.toFixed(2);
    return val >= 0 ? ` ${formatted}` : formatted;
  };

  const hasChartData = chartData.x.length > 0;

  return (
    <Card
      title="Accelerometer"
      icon="speedometer-outline"
      iconColor={colors.primary}
      status={isLogging}
      statusColor={isLogging ? colors.success : colors.idle}
    >
      {/* Chart area */}
      <View
        style={styles.chartContainer}
        onLayout={(e) => setChartWidth(e.nativeEvent.layout.width - 16)}
      >
        {isLogging && hasChartData && chartWidth > 0 ? (
          <LineChart
            data={chartData.x}
            data2={chartData.y}
            data3={chartData.z}
            height={100}
            width={chartWidth}
            color1={colors.axisX}
            color2={colors.axisY}
            color3={colors.axisZ}
            hideDataPoints
            thickness={1.5}
            isAnimated={false}
            hideRules
            hideYAxisText
            hideAxesAndRules
            adjustToWidth
            initialSpacing={0}
            endSpacing={0}
            noOfSections={4}
            maxValue={2}
            stepValue={1}
            mostNegativeValue={-2}
            backgroundColor="transparent"
            xAxisColor="transparent"
            yAxisColor="transparent"
            pointerConfig={{
              activatePointersOnLongPress: false,
              autoAdjustPointerLabelPosition: false,
            }}
          />
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderText}>
              {isLogging ? 'Acquiring data...' : 'Start recording to view waveform'}
            </Text>
          </View>
        )}
      </View>

      {/* Axis values - horizontal compact layout */}
      <View style={styles.valuesContainer}>
        <AxisValue label="X" value={formatValue(data.x)} color={colors.axisX} />
        <View style={styles.valueDivider} />
        <AxisValue label="Y" value={formatValue(data.y)} color={colors.axisY} />
        <View style={styles.valueDivider} />
        <AxisValue label="Z" value={formatValue(data.z)} color={colors.axisZ} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  chartContainer: {
    height: 100,
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  valuesContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  axisItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  axisIndicator: {
    width: 3,
    height: 16,
    borderRadius: 1.5,
  },
  axisLabel: {
    ...typography.label,
    color: colors.textMuted,
    width: 12,
  },
  axisValue: {
    ...typography.mono,
    fontWeight: '600',
    minWidth: 52,
    textAlign: 'right',
  },
  axisUnit: {
    ...typography.caption,
    color: colors.textMuted,
    marginLeft: 2,
  },
  valueDivider: {
    width: 1,
    height: 20,
    backgroundColor: colors.surfaceBorder,
  },
  unavailableContainer: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
  },
  unavailableText: {
    ...typography.bodySmall,
    color: colors.textMuted,
  },
});

export default memo(AccelerometerCard);

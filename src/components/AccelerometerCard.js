import React, { useState, memo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LineChart } from 'react-native-gifted-charts';
import Card from './Card';
import { useAccelerometer } from '../hooks';
import { useLogging } from '../context/LoggingContext';
import { colors, typography, spacing, borderRadius } from '../theme';

const CHART_HEIGHT = 110;
const SCALE = 2; // ± g full-scale

// Line-style legend entry: a short coloured rule (matching the trace), the axis
// letter, and the live monospaced value.
function AxisLegend({ label, value, color }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendRule, { backgroundColor: color }]} />
      <Text style={styles.legendLabel}>{label}</Text>
      <Text style={[styles.legendValue, { color }]}>{value}</Text>
    </View>
  );
}

function AccelerometerCard() {
  const { isLogging } = useLogging();
  const { data, chartData, isAvailable } = useAccelerometer();
  const [chartWidth, setChartWidth] = useState(0);

  if (!isAvailable) {
    return (
      <Card title="Accelerometer" icon="pulse-outline" iconColor={colors.textMuted}>
        <View style={styles.unavailableContainer}>
          <Text style={styles.unavailableText}>Sensor not available on this device</Text>
        </View>
      </Card>
    );
  }

  // Right-align values with a leading space for positives so the column doesn't
  // jump when the sign flips.
  const formatValue = (val) => {
    const formatted = val.toFixed(2);
    return val >= 0 ? ` ${formatted}` : formatted;
  };

  const hasChartData = chartData.x.length > 0;
  const showChart = isLogging && hasChartData && chartWidth > 0;

  return (
    <Card
      title="Accelerometer"
      icon="pulse-outline"
      iconColor={colors.primary}
      status={isLogging}
      statusColor={isLogging ? colors.success : colors.idle}
      rightContent={<Text style={styles.unit}>g</Text>}
    >
      {/* Chart area with overlaid scale markers + dashed zero baseline */}
      <View
        style={styles.chartContainer}
        onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}
      >
        {/* Scale markers (drawn behind the trace) */}
        <View style={styles.scaleLayer} pointerEvents="none">
          <View style={[styles.scaleRow, styles.scaleRowTop]}>
            <Text style={styles.scaleMark}>+{SCALE}</Text>
            <View style={styles.scaleLineFaint} />
          </View>
          <View style={[styles.scaleRow, styles.scaleRowMid]}>
            <Text style={styles.scaleMarkZero}>0</Text>
            <View style={styles.scaleLineZero} />
          </View>
          <View style={[styles.scaleRow, styles.scaleRowBottom]}>
            <Text style={styles.scaleMark}>−{SCALE}</Text>
            <View style={styles.scaleLineFaint} />
          </View>
        </View>

        {showChart ? (
          <View style={styles.chartInner}>
            <LineChart
              data={chartData.x}
              data2={chartData.y}
              data3={chartData.z}
              height={CHART_HEIGHT}
              width={chartWidth - 26}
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
              maxValue={SCALE}
              stepValue={SCALE / 2}
              mostNegativeValue={-SCALE}
              backgroundColor="transparent"
              xAxisColor="transparent"
              yAxisColor="transparent"
              pointerConfig={{
                activatePointersOnLongPress: false,
                autoAdjustPointerLabelPosition: false,
              }}
            />
          </View>
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderText}>
              {isLogging ? 'Acquiring data…' : 'Start recording to view waveform'}
            </Text>
          </View>
        )}
      </View>

      {/* Line-style legend with live values */}
      <View style={styles.legendContainer}>
        <AxisLegend label="X" value={formatValue(data.x)} color={colors.axisX} />
        <AxisLegend label="Y" value={formatValue(data.y)} color={colors.axisY} />
        <AxisLegend label="Z" value={formatValue(data.z)} color={colors.axisZ} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  unit: {
    ...typography.label,
    color: colors.textMuted,
  },
  chartContainer: {
    height: CHART_HEIGHT,
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  chartInner: {
    position: 'absolute',
    left: 26,
    right: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  // Scale marker overlay
  scaleLayer: {
    ...StyleSheet.absoluteFillObject,
  },
  scaleRow: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  scaleRowTop: { top: 4 },
  scaleRowMid: { top: '50%', marginTop: -6 },
  scaleRowBottom: { bottom: 4 },
  scaleMark: {
    width: 20,
    ...typography.monoSmall,
    fontSize: 9,
    color: colors.textMuted,
    textAlign: 'right',
  },
  scaleMarkZero: {
    width: 20,
    ...typography.monoSmall,
    fontSize: 9,
    color: colors.textSecondary,
    textAlign: 'right',
  },
  scaleLineFaint: {
    flex: 1,
    height: 1,
    backgroundColor: colors.surfaceBorder,
    opacity: 0.5,
  },
  scaleLineZero: {
    flex: 1,
    height: 1,
    borderTopWidth: 1,
    borderColor: colors.border2,
    borderStyle: 'dashed',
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
  // Legend
  legendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  legendItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  legendRule: {
    width: 14,
    height: 2,
    borderRadius: 1,
  },
  legendLabel: {
    ...typography.label,
    color: colors.textMuted,
    width: 12,
  },
  legendValue: {
    ...typography.mono,
    fontWeight: '600',
    minWidth: 50,
    textAlign: 'right',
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

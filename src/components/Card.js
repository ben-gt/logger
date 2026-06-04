import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, typography, spacing, borderRadius } from '../theme';

/**
 * Card component with support for:
 * - Icon in header
 * - Compact variant for tighter layouts
 * - Status indicator (colored dot or icon)
 * - Right-aligned header content
 */
export default function Card({
  title,
  icon,
  iconColor = colors.textMuted,
  status,
  statusColor,
  rightContent,
  compact = false,
  children,
  style,
}) {
  const hasHeader = title || icon || rightContent;

  return (
    <View style={[styles.container, compact && styles.containerCompact, style]}>
      {hasHeader && (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {icon && (
              <View style={[styles.iconContainer, { backgroundColor: iconColor + '20' }]}>
                <Ionicons name={icon} size={14} color={iconColor} />
              </View>
            )}
            {title && (
              <Text style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
            )}
            {status && (
              <View style={[styles.statusDot, { backgroundColor: statusColor || colors.idle }]} />
            )}
          </View>
          {rightContent && <View style={styles.headerRight}>{rightContent}</View>}
        </View>
      )}
      <View style={[styles.content, !hasHeader && styles.contentNoHeader]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  containerCompactWrap: {},
  containerCompact: {
    padding: spacing.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
  },
  iconContainer: {
    width: 26,
    height: 26,
    borderRadius: borderRadius.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.heading2,
    color: colors.textSecondary,
  },
  titleCompact: {
    ...typography.caption,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  content: {},
  contentNoHeader: {
    marginTop: 0,
  },
});

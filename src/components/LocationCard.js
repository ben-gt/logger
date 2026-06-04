import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import Card from './Card';
import { useLocation } from '../hooks';
import { useLogging } from '../context/LoggingContext';
import { colors, typography, spacing, borderRadius } from '../theme';

function MetricBadge({ icon, label, value, unit }) {
  return (
    <View style={styles.metricBadge}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <View style={styles.metricContent}>
        <Text style={styles.metricValue}>
          {value}
          {unit && <Text style={styles.metricUnit}> {unit}</Text>}
        </Text>
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
    </View>
  );
}

function OpenStreetMap({ latitude, longitude, zoom = 15 }) {
  const mapHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
      <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
      <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
      <style>
        * { margin: 0; padding: 0; }
        html, body, #map { width: 100%; height: 100%; background: #0C0D0E; }
        .leaflet-control-attribution { display: none; }
        .custom-marker { position: relative; }
        .custom-marker .pin {
          position: absolute; top: 50%; left: 50%;
          transform: translate(-50%, -50%);
          background: #D9A938;
          border: 2px solid #0C0D0E;
          border-radius: 50%;
          width: 14px;
          height: 14px;
          box-shadow: 0 0 8px rgba(217, 169, 56, 0.6);
          z-index: 2;
        }
        .custom-marker .pulse {
          position: absolute; top: 50%; left: 50%;
          transform: translate(-50%, -50%);
          width: 14px; height: 14px; border-radius: 50%;
          background: rgba(217, 169, 56, 0.35);
          animation: pulse 2s ease-out infinite;
          z-index: 1;
        }
        @keyframes pulse {
          0% { width: 14px; height: 14px; opacity: 0.7; }
          100% { width: 56px; height: 56px; opacity: 0; }
        }
      </style>
    </head>
    <body>
      <div id="map"></div>
      <script>
        var map = L.map('map', {
          zoomControl: false,
          attributionControl: false,
          dragging: false,
          touchZoom: false,
          scrollWheelZoom: false,
          doubleClickZoom: false
        }).setView([${latitude}, ${longitude}], ${zoom});

        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png', {
          maxZoom: 19,
          subdomains: 'abcd',
        }).addTo(map);

        var markerIcon = L.divIcon({
          className: 'custom-marker',
          html: '<div class="pulse"></div><div class="pin"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        });

        L.marker([${latitude}, ${longitude}], { icon: markerIcon }).addTo(map);
      </script>
    </body>
    </html>
  `;

  return (
    <WebView
      source={{ html: mapHtml }}
      style={styles.map}
      scrollEnabled={false}
      bounces={false}
      javaScriptEnabled={true}
      domStorageEnabled={true}
    />
  );
}

export default function LocationCard() {
  const { isLogging } = useLogging();
  const { data, isAvailable, hasPermission } = useLocation();

  const getStatusInfo = () => {
    if (!hasPermission) return { icon: 'lock-closed-outline', text: 'Permission required', color: colors.warning };
    if (!isAvailable) return { icon: 'location-outline', text: 'Unavailable', color: colors.textMuted };
    return { icon: 'location', text: 'Active', color: colors.success };
  };

  const statusInfo = getStatusInfo();

  if (!hasPermission || !isAvailable) {
    return (
      <Card
        title="Location"
        icon="navigate-outline"
        iconColor={colors.textMuted}
      >
        <View style={styles.unavailableContainer}>
          <View style={styles.unavailableIcon}>
            <Ionicons name={statusInfo.icon} size={24} color={statusInfo.color} />
          </View>
          <Text style={styles.unavailableText}>
            {!hasPermission ? 'Location permission is required' : 'Location services unavailable'}
          </Text>
        </View>
      </Card>
    );
  }

  const formatCoord = (val, decimals = 6) => val.toFixed(decimals);
  const hasLocation = data.latitude !== 0 || data.longitude !== 0;

  // Format distance: show meters if < 1000m, otherwise km
  const formatDistance = (meters) => {
    if (meters < 1000) {
      return { value: meters.toFixed(0), unit: 'm' };
    }
    return { value: (meters / 1000).toFixed(2), unit: 'km' };
  };
  const distanceDisplay = formatDistance(data.distance || 0);

  return (
    <Card
      title="Location"
      icon="navigate-outline"
      iconColor={colors.primary}
      status={isLogging && hasLocation}
      statusColor={isLogging && hasLocation ? colors.success : colors.idle}
      rightContent={
        hasLocation ? (
          <View style={styles.fixBadge}>
            <Ionicons name="navigate" size={10} color={colors.success} />
            <Text style={styles.fixBadgeText}>GPS FIX</Text>
          </View>
        ) : null
      }
    >
      {/* Map area */}
      <View style={styles.mapContainer}>
        {hasLocation ? (
          <OpenStreetMap latitude={data.latitude} longitude={data.longitude} />
        ) : (
          <View style={styles.mapPlaceholder}>
            <Ionicons name="map-outline" size={32} color={colors.textMuted} />
            <Text style={styles.placeholderText}>Acquiring location...</Text>
          </View>
        )}
        {/* Coordinate overlay */}
        <View style={styles.coordOverlay}>
          <Text style={styles.coordText}>
            {hasLocation ? `${formatCoord(data.latitude, 5)}, ${formatCoord(data.longitude, 5)}` : '--'}
          </Text>
        </View>
      </View>

      {/* Metrics row */}
      <View style={styles.metricsRow}>
        <MetricBadge
          icon="locate-outline"
          label="Accuracy"
          value={hasLocation ? data.accuracy.toFixed(0) : '--'}
          unit="m"
        />
        <MetricBadge
          icon="speedometer-outline"
          label="Speed"
          value={hasLocation ? data.speed.toFixed(1) : '--'}
          unit="m/s"
        />
        <MetricBadge
          icon="walk-outline"
          label="Distance"
          value={hasLocation ? distanceDisplay.value : '--'}
          unit={distanceDisplay.unit}
        />
        <MetricBadge
          icon="trending-up-outline"
          label="Altitude"
          value={hasLocation ? data.altitude.toFixed(0) : '--'}
          unit="m"
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    height: 140,
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  map: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  mapPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  placeholderText: {
    ...typography.caption,
    color: colors.textMuted,
  },
  coordOverlay: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    right: spacing.sm,
    alignItems: 'center',
  },
  coordText: {
    ...typography.monoSmall,
    color: colors.textPrimary,
    backgroundColor: 'rgba(12, 13, 14, 0.88)',
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.xs,
    overflow: 'hidden',
  },
  fixBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.xs,
    borderWidth: 1,
    borderColor: colors.success,
    backgroundColor: colors.successMuted,
  },
  fixBadgeText: {
    ...typography.label,
    fontSize: 9,
    color: colors.success,
  },
  metricsRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  metricBadge: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  metricContent: {
    flex: 1,
  },
  metricValue: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  metricUnit: {
    ...typography.caption,
    color: colors.textMuted,
    fontWeight: '400',
  },
  metricLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  unavailableContainer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    gap: spacing.md,
  },
  unavailableIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  unavailableText: {
    ...typography.bodySmall,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Switch,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSettings } from '../context/SettingsContext';
import { colors, typography, spacing, borderRadius } from '../theme';

export default function SettingsScreen({ onBack }) {
  const insets = useSafeAreaInsets();
  const {
    webhookUrl,
    webhookEnabled,
    deviceIdEnabled,
    customDeviceId,
    backgroundLogging,
    deviceInfo,
    setWebhookUrl,
    setWebhookEnabled,
    setDeviceIdEnabled,
    setCustomDeviceId,
    setBackgroundLogging,
    postToWebhook,
  } = useSettings();
  const [urlInput, setUrlInput] = useState(webhookUrl);
  const [customIdInput, setCustomIdInput] = useState(customDeviceId);
  const [isTesting, setIsTesting] = useState(false);

  const handleSaveUrl = () => {
    setWebhookUrl(urlInput.trim());
  };

  const handleSaveCustomId = () => {
    setCustomDeviceId(customIdInput.trim());
  };

  const handleTestWebhook = async () => {
    if (!urlInput.trim()) {
      Alert.alert('Error', 'Please enter a webhook URL first');
      return;
    }

    setIsTesting(true);

    // Temporarily save the URL for testing
    await setWebhookUrl(urlInput.trim());
    const wasEnabled = webhookEnabled;
    if (!wasEnabled) {
      await setWebhookEnabled(true);
    }

    const testPayload = {
      type: 'test',
      message: 'Test webhook from Logger app',
      timestamp: new Date().toISOString(),
      device: {
        platform: 'ios',
      },
    };

    const result = await postToWebhook(testPayload);

    if (!wasEnabled) {
      await setWebhookEnabled(false);
    }

    setIsTesting(false);

    if (result.success) {
      Alert.alert('Success', 'Webhook test successful!');
    } else {
      Alert.alert('Error', `Webhook test failed: ${result.error}`);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + spacing.xxl },
        ]}
      >
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Webhook Configuration</Text>
          <Text style={styles.sectionDescription}>
            Configure a webhook URL to send logged sensor data to your server in real-time.
          </Text>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowContent}>
                <Text style={styles.rowLabel}>Enable Webhook</Text>
                <Text style={styles.rowDescription}>
                  Send data to webhook while logging
                </Text>
              </View>
              <Switch
                value={webhookEnabled}
                onValueChange={setWebhookEnabled}
                trackColor={{ false: colors.surfaceBorder, true: colors.primary }}
                thumbColor={colors.surface}
              />
            </View>

            <View style={styles.divider} />

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Webhook URL</Text>
              <TextInput
                style={styles.input}
                value={urlInput}
                onChangeText={setUrlInput}
                onBlur={handleSaveUrl}
                placeholder="https://your-server.com/webhook"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
              />
            </View>

            <TouchableOpacity
              style={[styles.testButton, isTesting && styles.testButtonDisabled]}
              onPress={handleTestWebhook}
              disabled={isTesting}
            >
              {isTesting ? (
                <ActivityIndicator color={colors.surface} size="small" />
              ) : (
                <>
                  <Ionicons name="send" size={18} color={colors.surface} />
                  <Text style={styles.testButtonText}>Test Webhook</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Device Identification</Text>
          <Text style={styles.sectionDescription}>
            Include device information in webhook payloads to identify which device sent the data.
          </Text>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowContent}>
                <Text style={styles.rowLabel}>Include Device ID</Text>
                <Text style={styles.rowDescription}>
                  Send device identifier with each payload
                </Text>
              </View>
              <Switch
                value={deviceIdEnabled}
                onValueChange={setDeviceIdEnabled}
                trackColor={{ false: colors.surfaceBorder, true: colors.primary }}
                thumbColor={colors.surface}
              />
            </View>

            {deviceIdEnabled && (
              <>
                <View style={styles.divider} />

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Custom Device ID (optional)</Text>
                  <TextInput
                    style={styles.input}
                    value={customIdInput}
                    onChangeText={setCustomIdInput}
                    onBlur={handleSaveCustomId}
                    placeholder="Leave blank to use auto-detected info"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Text style={styles.inputHint}>
                    Set a custom identifier, or leave blank to send device details automatically.
                  </Text>
                </View>

                {deviceInfo && !customIdInput.trim() && (
                  <>
                    <View style={styles.divider} />
                    <Text style={styles.inputLabel}>Auto-detected Device Info</Text>
                    <View style={styles.deviceInfoContainer}>
                      <View style={styles.deviceInfoRow}>
                        <Text style={styles.deviceInfoLabel}>Name:</Text>
                        <Text style={styles.deviceInfoValue}>{deviceInfo.deviceName}</Text>
                      </View>
                      <View style={styles.deviceInfoRow}>
                        <Text style={styles.deviceInfoLabel}>Model:</Text>
                        <Text style={styles.deviceInfoValue}>{deviceInfo.deviceModel}</Text>
                      </View>
                      <View style={styles.deviceInfoRow}>
                        <Text style={styles.deviceInfoLabel}>Brand:</Text>
                        <Text style={styles.deviceInfoValue}>{deviceInfo.deviceBrand}</Text>
                      </View>
                      <View style={styles.deviceInfoRow}>
                        <Text style={styles.deviceInfoLabel}>OS:</Text>
                        <Text style={styles.deviceInfoValue}>{deviceInfo.osName} {deviceInfo.osVersion}</Text>
                      </View>
                      <View style={styles.deviceInfoRow}>
                        <Text style={styles.deviceInfoLabel}>ID:</Text>
                        <Text style={[styles.deviceInfoValue, styles.deviceInfoId]} numberOfLines={1}>
                          {deviceInfo.installationId}
                        </Text>
                      </View>
                    </View>
                  </>
                )}
              </>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Background Logging</Text>
          <Text style={styles.sectionDescription}>
            Continue logging sensor data when the app is in the background or screen is off.
          </Text>

          <View style={styles.card}>
            <View style={styles.row}>
              <View style={styles.rowContent}>
                <Text style={styles.rowLabel}>Enable Background Logging</Text>
                <Text style={styles.rowDescription}>
                  Shows a notification while active. Uses more battery.
                </Text>
              </View>
              <Switch
                value={backgroundLogging}
                onValueChange={setBackgroundLogging}
                trackColor={{ false: colors.surfaceBorder, true: colors.primary }}
                thumbColor={colors.surface}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Webhook Payload Format</Text>
          <View style={styles.codeCard}>
            <Text style={styles.codeText}>
{`{
  "formData": {
    "batchId": "uuid",
    "device": {
      "installationId": "...",
      "deviceName": "...",
      "deviceModel": "..."
    },
    "readings": [{
      "timestamp": "ISO8601",
      "sensors": { ... }
    }]
  }
}`}
            </Text>
          </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceBorder,
  },
  backButton: {
    padding: spacing.xs,
  },
  title: {
    ...typography.heading1,
    color: colors.textPrimary,
  },
  placeholder: {
    width: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    gap: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  sectionTitle: {
    ...typography.heading2,
    color: colors.textPrimary,
  },
  sectionDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowContent: {
    flex: 1,
    marginRight: spacing.md,
  },
  rowLabel: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '500',
  },
  rowDescription: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.surfaceBorder,
    marginVertical: spacing.md,
  },
  inputContainer: {
    gap: spacing.xs,
  },
  inputLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  input: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    ...typography.body,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginTop: spacing.md,
  },
  testButtonDisabled: {
    opacity: 0.7,
  },
  testButtonText: {
    ...typography.body,
    color: colors.surface,
    fontWeight: '600',
  },
  codeCard: {
    backgroundColor: colors.textPrimary,
    borderRadius: borderRadius.sm,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  codeText: {
    ...typography.mono,
    color: colors.background,
    fontSize: 12,
  },
  inputHint: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  deviceInfoContainer: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    padding: spacing.sm,
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  deviceInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deviceInfoLabel: {
    ...typography.caption,
    color: colors.textMuted,
    width: 50,
  },
  deviceInfoValue: {
    ...typography.caption,
    color: colors.textSecondary,
    flex: 1,
  },
  deviceInfoId: {
    fontFamily: 'monospace',
    fontSize: 10,
  },
});

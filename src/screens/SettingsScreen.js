import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  Switch,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSettings, SYSTEM_VARIABLES } from '../context/SettingsContext';
import { colors, typography, spacing, borderRadius } from '../theme';

const AUTH_TYPES = [
  { key: 'none', label: 'None' },
  { key: 'bearer', label: 'Token' },
  { key: 'basic', label: 'Basic' },
  { key: 'header', label: 'Header' },
];

const TOAST_VARIANTS = {
  success: { color: colors.success, bg: colors.successMuted, icon: 'checkmark-circle' },
  error: { color: colors.recording, bg: colors.recordingMuted, icon: 'alert-circle' },
  info: { color: colors.info, bg: colors.infoMuted, icon: 'information-circle' },
};

// In-app themed toast: replaces native iOS Alert dialogs so feedback stays on
// the dark Field Unit surface instead of breaking out to a system alert.
function Toast({ toast, onHide }) {
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef(null);

  useEffect(() => {
    if (!toast) return;
    Animated.timing(anim, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();
    hideTimer.current = setTimeout(() => {
      Animated.timing(anim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start(() => onHide());
    }, 3200);
    return () => clearTimeout(hideTimer.current);
  }, [toast, anim, onHide]);

  if (!toast) return null;
  const variant = TOAST_VARIANTS[toast.type] || TOAST_VARIANTS.info;
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [80, 0] });

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.toastWrap,
        { bottom: insets.bottom + spacing.lg, opacity: anim, transform: [{ translateY }] },
      ]}
    >
      <View style={[styles.toast, { borderColor: variant.color, backgroundColor: variant.bg }]}>
        <Ionicons name={variant.icon} size={18} color={variant.color} />
        <View style={styles.toastTextWrap}>
          {toast.title ? (
            <Text style={[styles.toastTitle, { color: variant.color }]}>{toast.title}</Text>
          ) : null}
          <Text style={styles.toastMessage}>{toast.message}</Text>
        </View>
      </View>
    </Animated.View>
  );
}

export default function SettingsScreen({ onBack }) {
  const insets = useSafeAreaInsets();
  const {
    webhookUrl,
    webhookUrlHistory,
    webhookEnabled,
    webhookAuth,
    deviceIdEnabled,
    customDeviceId,
    backgroundLogging,
    customFields,
    deviceInfo,
    setWebhookUrl,
    removeWebhookUrlFromHistory,
    setWebhookEnabled,
    setWebhookAuth,
    setDeviceIdEnabled,
    setCustomDeviceId,
    setBackgroundLogging,
    setCustomFields,
    getCustomFields,
    getDeviceIdentifier,
    postToWebhook,
  } = useSettings();
  const [urlInput, setUrlInput] = useState(webhookUrl);
  const [customIdInput, setCustomIdInput] = useState(customDeviceId);
  const [authDraft, setAuthDraft] = useState(webhookAuth);
  const [fieldsDraft, setFieldsDraft] = useState(customFields);
  const [isTesting, setIsTesting] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((type, title, message) => {
    // Re-trigger animation even if a toast is already showing
    setToast(null);
    requestAnimationFrame(() => setToast({ type, title, message, key: Date.now() }));
  }, []);

  const handleSaveUrl = () => {
    setWebhookUrl(urlInput.trim());
  };

  const handleSelectHistoryUrl = (url) => {
    setUrlInput(url);
    setWebhookUrl(url);
  };

  const handleAuthTypeChange = (type) => {
    const next = { ...authDraft, type };
    setAuthDraft(next);
    setWebhookAuth(next);
  };

  const handleAuthFieldChange = (field, value) => {
    const next = { ...authDraft, [field]: value };
    setAuthDraft(next);
    // Persist immediately rather than relying on onBlur — tapping "Test Webhook"
    // (or backgrounding) may not blur a focused field first, which previously
    // left the token unsaved and sent requests with no Authorization header.
    setWebhookAuth(next);
  };

  const handleSaveAuth = () => {
    setWebhookAuth(authDraft);
  };

  const handleSaveCustomId = () => {
    setCustomDeviceId(customIdInput.trim());
  };

  // Persist custom fields on every edit. Like the auth fields above, relying on
  // onBlur is unsafe here — the field may still be focused when logging starts.
  const updateFields = (next) => {
    setFieldsDraft(next);
    setCustomFields(next);
  };

  const handleFieldChange = (index, prop, value) => {
    updateFields(fieldsDraft.map((f, i) => (i === index ? { ...f, [prop]: value } : f)));
  };

  const handleAddField = () => {
    updateFields([...fieldsDraft, { key: '', value: '' }]);
  };

  const handleRemoveField = (index) => {
    updateFields(fieldsDraft.filter((_, i) => i !== index));
  };

  // Append a {{token}} to a field's value so it resolves to the live system
  // value when the payload is sent.
  const handleInsertVariable = (index, token) => {
    const current = fieldsDraft[index]?.value ?? '';
    handleFieldChange(index, 'value', `${current}{{${token}}}`);
  };

  const handleTestWebhook = async () => {
    if (!urlInput.trim()) {
      showToast('error', 'Missing URL', 'Please enter a webhook URL first');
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
      showToast('success', 'Webhook OK', 'Test request delivered successfully.');
    } else {
      showToast('error', 'Webhook Failed', result.error || 'Could not reach the endpoint.');
    }
  };

  // Representative payload for the live preview. Mirrors the real batch shape
  // built in useWebhookPoster, with custom fields resolved to current values.
  const previewJson = JSON.stringify(
    {
      formData: {
        batchId: 'uuid',
        count: 1,
        device: deviceIdEnabled ? getDeviceIdentifier() : null,
        customFields: getCustomFields(),
        readings: [{ timestamp: 'ISO8601', sensors: { '…': '…' } }],
      },
    },
    null,
    2
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <View style={styles.placeholder} />
      </View>

      <KeyboardAvoidingView
        style={styles.scrollView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 56}
      >
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + spacing.xxl },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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
                thumbColor={colors.textPrimary}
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

            {webhookUrlHistory.length > 0 && (
              <View style={styles.historyContainer}>
                <Text style={styles.inputLabel}>Recent Endpoints</Text>
                {webhookUrlHistory.map((url) => (
                  <View key={url} style={styles.historyRow}>
                    <TouchableOpacity
                      style={styles.historyUrlButton}
                      onPress={() => handleSelectHistoryUrl(url)}
                    >
                      <Ionicons
                        name={url === webhookUrl ? 'checkmark-circle' : 'time-outline'}
                        size={16}
                        color={url === webhookUrl ? colors.primary : colors.textMuted}
                      />
                      <Text style={styles.historyUrlText} numberOfLines={1}>
                        {url}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.historyRemoveButton}
                      onPress={() => removeWebhookUrlFromHistory(url)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="close" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.divider} />

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Authentication</Text>
              <View style={styles.authTypeRow}>
                {AUTH_TYPES.map((opt) => {
                  const active = authDraft.type === opt.key;
                  return (
                    <TouchableOpacity
                      key={opt.key}
                      style={[styles.authTypeButton, active && styles.authTypeButtonActive]}
                      onPress={() => handleAuthTypeChange(opt.key)}
                    >
                      <Text
                        style={[styles.authTypeText, active && styles.authTypeTextActive]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {authDraft.type === 'bearer' && (
                <>
                  <TextInput
                    style={[styles.input, styles.authInput]}
                    value={authDraft.token}
                    onChangeText={(v) => handleAuthFieldChange('token', v)}
                    onBlur={handleSaveAuth}
                    placeholder="Token"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                  />
                  {/* Reflects the PERSISTED token (webhookAuth), not the draft, so it
                      confirms what will actually be sent on the Authorization header. */}
                  <View style={styles.authSavedRow}>
                    <Ionicons
                      name={webhookAuth.token ? 'checkmark-circle' : 'alert-circle-outline'}
                      size={14}
                      color={webhookAuth.token ? colors.primary : colors.warning || colors.textMuted}
                    />
                    <Text style={styles.authSavedText}>
                      {webhookAuth.token
                        ? `Token saved (${webhookAuth.token.length} characters)`
                        : 'No token saved — type or paste your token above'}
                    </Text>
                  </View>
                </>
              )}

              {authDraft.type === 'basic' && (
                <>
                  <TextInput
                    style={[styles.input, styles.authInput]}
                    value={authDraft.username}
                    onChangeText={(v) => handleAuthFieldChange('username', v)}
                    onBlur={handleSaveAuth}
                    placeholder="Username"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TextInput
                    style={[styles.input, styles.authInput]}
                    value={authDraft.password}
                    onChangeText={(v) => handleAuthFieldChange('password', v)}
                    onBlur={handleSaveAuth}
                    placeholder="Password"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                  />
                </>
              )}

              {authDraft.type === 'header' && (
                <>
                  <TextInput
                    style={[styles.input, styles.authInput]}
                    value={authDraft.headerName}
                    onChangeText={(v) => handleAuthFieldChange('headerName', v)}
                    onBlur={handleSaveAuth}
                    placeholder="Header name (e.g. X-API-Key)"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TextInput
                    style={[styles.input, styles.authInput]}
                    value={authDraft.headerValue}
                    onChangeText={(v) => handleAuthFieldChange('headerValue', v)}
                    onBlur={handleSaveAuth}
                    placeholder="Header value"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    secureTextEntry
                  />
                </>
              )}

              {authDraft.type !== 'none' && (
                <Text style={styles.inputHint}>
                  Sent as an HTTP header with every webhook request.
                </Text>
              )}
            </View>

            <TouchableOpacity
              style={[styles.testButton, isTesting && styles.testButtonDisabled]}
              onPress={handleTestWebhook}
              disabled={isTesting}
            >
              {isTesting ? (
                <ActivityIndicator color={colors.ink} size="small" />
              ) : (
                <>
                  <Ionicons name="send" size={18} color={colors.ink} />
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
                thumbColor={colors.textPrimary}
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
                thumbColor={colors.textPrimary}
              />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Custom Payload Fields</Text>
          <Text style={styles.sectionDescription}>
            Add your own key/value pairs to every webhook payload (under formData.customFields).
          </Text>

          <View style={styles.card}>
            {fieldsDraft.length === 0 ? (
              <Text style={styles.emptyFieldsText}>No custom fields yet.</Text>
            ) : (
              fieldsDraft.map((field, index) => (
                <View key={index} style={styles.fieldGroup}>
                  <View style={styles.fieldRow}>
                    <TextInput
                      style={[styles.input, styles.fieldKeyInput]}
                      value={field.key}
                      onChangeText={(v) => handleFieldChange(index, 'key', v)}
                      placeholder="Key"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <TextInput
                      style={[styles.input, styles.fieldValueInput]}
                      value={field.value}
                      onChangeText={(v) => handleFieldChange(index, 'value', v)}
                      placeholder="Value or {{variable}}"
                      placeholderTextColor={colors.textMuted}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <TouchableOpacity
                      style={styles.fieldRemoveButton}
                      onPress={() => handleRemoveField(index)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.varChipRow}
                  >
                    {SYSTEM_VARIABLES.map((v) => (
                      <TouchableOpacity
                        key={v.token}
                        style={styles.varChip}
                        onPress={() => handleInsertVariable(index, v.token)}
                      >
                        <Text style={styles.varChipText}>{v.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              ))
            )}

            <TouchableOpacity style={styles.addFieldButton} onPress={handleAddField}>
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.addFieldButtonText}>Add Field</Text>
            </TouchableOpacity>

            <Text style={styles.inputHint}>
              Tap a chip to insert a system variable. Values support {'{{variable}}'} templates,
              resolved when data is sent. Blank keys are ignored; duplicate keys: last one wins.
            </Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Webhook Payload Format</Text>
          <Text style={styles.sectionDescription}>
            Live preview — custom fields show their resolved values.
          </Text>
          <View style={styles.codeCard}>
            <Text style={styles.codeText}>{previewJson}</Text>
          </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>

      <Toast toast={toast} onHide={() => setToast(null)} />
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
    color: colors.ink,
    fontWeight: '700',
  },
  codeCard: {
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  codeText: {
    ...typography.mono,
    color: colors.success,
    fontSize: 12,
  },
  inputHint: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
  emptyFieldsText: {
    ...typography.bodySmall,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  fieldGroup: {
    marginBottom: spacing.md,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  varChipRow: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    paddingRight: spacing.sm,
  },
  varChip: {
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    backgroundColor: colors.background,
  },
  varChipText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  fieldKeyInput: {
    flex: 1,
  },
  fieldValueInput: {
    flex: 1.4,
  },
  fieldRemoveButton: {
    padding: spacing.xs,
  },
  addFieldButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    marginTop: spacing.xs,
  },
  addFieldButtonText: {
    ...typography.bodySmall,
    color: colors.primary,
    fontWeight: '600',
  },
  historyContainer: {
    gap: spacing.xs,
    marginTop: spacing.md,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
  },
  historyUrlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  historyUrlText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    flex: 1,
  },
  historyRemoveButton: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  authTypeRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  authTypeButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.surfaceBorder,
    backgroundColor: colors.background,
  },
  authTypeButtonActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryMuted,
  },
  authTypeText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  authTypeTextActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  authInput: {
    marginTop: spacing.sm,
  },
  authSavedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  authSavedText: {
    ...typography.caption,
    color: colors.textSecondary,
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
  // In-app toast
  toastWrap: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    width: '100%',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  toastTextWrap: {
    flex: 1,
    gap: 1,
  },
  toastTitle: {
    ...typography.label,
    fontSize: 11,
  },
  toastMessage: {
    ...typography.bodySmall,
    color: colors.textPrimary,
  },
});

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Application from 'expo-application';
import { Platform } from 'react-native';
import { Buffer } from 'buffer';

const SettingsContext = createContext(null);

const STORAGE_KEYS = {
  WEBHOOK_URL: '@logger/webhook_url',
  WEBHOOK_URL_HISTORY: '@logger/webhook_url_history',
  WEBHOOK_ENABLED: '@logger/webhook_enabled',
  WEBHOOK_AUTH: '@logger/webhook_auth',
  DEVICE_ID_ENABLED: '@logger/device_id_enabled',
  CUSTOM_DEVICE_ID: '@logger/custom_device_id',
  BACKGROUND_LOGGING: '@logger/background_logging',
  CUSTOM_FIELDS: '@logger/custom_fields',
};

const DEFAULT_WEBHOOK_URL = 'http://192.168.13.157:3001/api/submit-form';

// Max number of previously-used endpoints to remember
const MAX_URL_HISTORY = 10;

// Default (no auth) configuration for webhook requests
const DEFAULT_AUTH = {
  type: 'none', // 'none' | 'bearer' | 'basic' | 'header'
  token: '',
  username: '',
  password: '',
  headerName: '',
  headerValue: '',
};

// System variables that can be referenced from a custom field value using
// {{token}} syntax. Resolved against live device/app state at send time.
// The UI reads this list to offer insertable chips, so keep labels short.
export const SYSTEM_VARIABLES = [
  { token: 'deviceName', label: 'Device Name' },
  { token: 'deviceModel', label: 'Device Model' },
  { token: 'deviceBrand', label: 'Device Brand' },
  { token: 'osName', label: 'OS Name' },
  { token: 'osVersion', label: 'OS Version' },
  { token: 'os', label: 'OS' },
  { token: 'installationId', label: 'Install ID' },
  { token: 'platform', label: 'Platform' },
  { token: 'appVersion', label: 'App Version' },
  { token: 'timestamp', label: 'Timestamp' },
];

// Replace every {{token}} in `str` with its value from `vars`. Unknown tokens
// are left untouched so a typo is visible rather than silently dropped.
function resolveTemplate(str, vars) {
  return String(str ?? '').replace(/\{\{\s*([\w.]+)\s*\}\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name] ?? '') : match
  );
}

export function SettingsProvider({ children }) {
  const [webhookUrl, setWebhookUrlState] = useState(DEFAULT_WEBHOOK_URL);
  const [webhookUrlHistory, setWebhookUrlHistoryState] = useState([]);
  const [webhookEnabled, setWebhookEnabledState] = useState(true);
  const [webhookAuth, setWebhookAuthState] = useState(DEFAULT_AUTH);
  const [deviceIdEnabled, setDeviceIdEnabledState] = useState(true);
  const [customDeviceId, setCustomDeviceIdState] = useState('');
  const [backgroundLogging, setBackgroundLoggingState] = useState(false);
  // Ordered list of user-defined { key, value } pairs added to every payload.
  const [customFields, setCustomFieldsState] = useState([]);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load settings from storage on mount
  useEffect(() => {
    async function loadSettings() {
      try {
        const [url, history, enabled, authStr, deviceIdEnabledStr, customId, bgLogging, customFieldsStr] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.WEBHOOK_URL),
          AsyncStorage.getItem(STORAGE_KEYS.WEBHOOK_URL_HISTORY),
          AsyncStorage.getItem(STORAGE_KEYS.WEBHOOK_ENABLED),
          AsyncStorage.getItem(STORAGE_KEYS.WEBHOOK_AUTH),
          AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID_ENABLED),
          AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_DEVICE_ID),
          AsyncStorage.getItem(STORAGE_KEYS.BACKGROUND_LOGGING),
          AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_FIELDS),
        ]);

        // Migrate old URL without path to new URL with /api/submit-form
        if (url === 'http://192.168.13.157:3001') {
          await AsyncStorage.setItem(STORAGE_KEYS.WEBHOOK_URL, DEFAULT_WEBHOOK_URL);
          setWebhookUrlState(DEFAULT_WEBHOOK_URL);
        } else if (url !== null) {
          setWebhookUrlState(url);
        }

        if (history !== null) {
          try {
            const parsed = JSON.parse(history);
            if (Array.isArray(parsed)) {
              setWebhookUrlHistoryState(parsed.filter((u) => typeof u === 'string'));
            }
          } catch (e) {
            console.error('Failed to parse webhook URL history:', e);
          }
        }

        if (authStr !== null) {
          try {
            const parsed = JSON.parse(authStr);
            if (parsed && typeof parsed === 'object') {
              setWebhookAuthState({ ...DEFAULT_AUTH, ...parsed });
            }
          } catch (e) {
            console.error('Failed to parse webhook auth config:', e);
          }
        }

        if (customFieldsStr !== null) {
          try {
            const parsed = JSON.parse(customFieldsStr);
            if (Array.isArray(parsed)) {
              setCustomFieldsState(
                parsed
                  .filter((f) => f && typeof f === 'object')
                  .map((f) => ({ key: String(f.key ?? ''), value: String(f.value ?? '') }))
              );
            }
          } catch (e) {
            console.error('Failed to parse custom fields:', e);
          }
        }

        if (enabled !== null) setWebhookEnabledState(enabled === 'true');
        if (deviceIdEnabledStr !== null) setDeviceIdEnabledState(deviceIdEnabledStr === 'true');
        if (customId !== null) setCustomDeviceIdState(customId);
        if (bgLogging !== null) setBackgroundLoggingState(bgLogging === 'true');

        // Fetch device info
        const installationId = Platform.OS === 'android'
          ? Application.getAndroidId()
          : await Application.getIosIdForVendorAsync();

        setDeviceInfo({
          installationId: installationId || 'unknown',
          deviceName: Device.deviceName || 'Unknown Device',
          deviceModel: Device.modelName || 'Unknown Model',
          deviceBrand: Device.brand || 'Unknown',
          osName: Device.osName || Platform.OS,
          osVersion: Device.osVersion || 'Unknown',
        });
      } catch (e) {
        console.error('Failed to load settings:', e);
      } finally {
        setIsLoaded(true);
      }
    }
    loadSettings();
  }, []);

  const setWebhookUrl = useCallback(async (url) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.WEBHOOK_URL, url);
      setWebhookUrlState(url);

      // Remember non-empty endpoints so they can be reused without retyping.
      const trimmed = url.trim();
      if (trimmed) {
        setWebhookUrlHistoryState((prev) => {
          const next = [trimmed, ...prev.filter((u) => u !== trimmed)].slice(0, MAX_URL_HISTORY);
          AsyncStorage.setItem(STORAGE_KEYS.WEBHOOK_URL_HISTORY, JSON.stringify(next)).catch((e) =>
            console.error('Failed to save webhook URL history:', e)
          );
          return next;
        });
      }
    } catch (e) {
      console.error('Failed to save webhook URL:', e);
    }
  }, []);

  const removeWebhookUrlFromHistory = useCallback((url) => {
    setWebhookUrlHistoryState((prev) => {
      const next = prev.filter((u) => u !== url);
      AsyncStorage.setItem(STORAGE_KEYS.WEBHOOK_URL_HISTORY, JSON.stringify(next)).catch((e) =>
        console.error('Failed to save webhook URL history:', e)
      );
      return next;
    });
  }, []);

  const clearWebhookUrlHistory = useCallback(() => {
    setWebhookUrlHistoryState([]);
    AsyncStorage.removeItem(STORAGE_KEYS.WEBHOOK_URL_HISTORY).catch((e) =>
      console.error('Failed to clear webhook URL history:', e)
    );
  }, []);

  const setWebhookAuth = useCallback(async (auth) => {
    try {
      const merged = { ...DEFAULT_AUTH, ...auth };
      await AsyncStorage.setItem(STORAGE_KEYS.WEBHOOK_AUTH, JSON.stringify(merged));
      setWebhookAuthState(merged);
    } catch (e) {
      console.error('Failed to save webhook auth config:', e);
    }
  }, []);

  const setWebhookEnabled = useCallback(async (enabled) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.WEBHOOK_ENABLED, String(enabled));
      setWebhookEnabledState(enabled);
    } catch (e) {
      console.error('Failed to save webhook enabled state:', e);
    }
  }, []);

  const setDeviceIdEnabled = useCallback(async (enabled) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.DEVICE_ID_ENABLED, String(enabled));
      setDeviceIdEnabledState(enabled);
    } catch (e) {
      console.error('Failed to save device ID enabled state:', e);
    }
  }, []);

  const setCustomDeviceId = useCallback(async (id) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_DEVICE_ID, id);
      setCustomDeviceIdState(id);
    } catch (e) {
      console.error('Failed to save custom device ID:', e);
    }
  }, []);

  const setBackgroundLogging = useCallback(async (enabled) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.BACKGROUND_LOGGING, String(enabled));
      setBackgroundLoggingState(enabled);
    } catch (e) {
      console.error('Failed to save background logging state:', e);
    }
  }, []);

  const setCustomFields = useCallback(async (fields) => {
    try {
      // Normalize to string key/value pairs before persisting.
      const normalized = (Array.isArray(fields) ? fields : []).map((f) => ({
        key: String(f?.key ?? ''),
        value: String(f?.value ?? ''),
      }));
      await AsyncStorage.setItem(STORAGE_KEYS.CUSTOM_FIELDS, JSON.stringify(normalized));
      setCustomFieldsState(normalized);
    } catch (e) {
      console.error('Failed to save custom fields:', e);
    }
  }, []);

  // Current values for every {{token}} a custom field can reference. Device
  // fields are only present once deviceInfo has loaded.
  const getSystemVariables = useCallback(() => {
    const vars = {
      platform: Platform.OS,
      appVersion: Application.nativeApplicationVersion || '',
      timestamp: new Date().toISOString(),
    };
    if (deviceInfo) {
      vars.deviceName = deviceInfo.deviceName;
      vars.deviceModel = deviceInfo.deviceModel;
      vars.deviceBrand = deviceInfo.deviceBrand;
      vars.osName = deviceInfo.osName;
      vars.osVersion = deviceInfo.osVersion;
      vars.os = `${deviceInfo.osName} ${deviceInfo.osVersion}`;
      vars.installationId = deviceInfo.installationId;
    }
    return vars;
  }, [deviceInfo]);

  // Collapse the custom field list into a plain object for the payload,
  // resolving {{system variables}} in each value, skipping rows with a blank
  // key, and letting later rows win on collisions.
  const getCustomFields = useCallback(() => {
    const vars = getSystemVariables();
    const result = {};
    for (const field of customFields) {
      const key = (field.key || '').trim();
      if (key) result[key] = resolveTemplate(field.value, vars);
    }
    return result;
  }, [customFields, getSystemVariables]);

  // Get the device identifier to include in payloads
  const getDeviceIdentifier = useCallback(() => {
    if (!deviceIdEnabled) return null;

    if (customDeviceId && customDeviceId.trim()) {
      return { customId: customDeviceId.trim() };
    }

    if (deviceInfo) {
      return {
        installationId: deviceInfo.installationId,
        deviceName: deviceInfo.deviceName,
        deviceModel: deviceInfo.deviceModel,
        deviceBrand: deviceInfo.deviceBrand,
        os: `${deviceInfo.osName} ${deviceInfo.osVersion}`,
      };
    }

    return null;
  }, [deviceIdEnabled, customDeviceId, deviceInfo]);

  // Build the auth headers to attach to webhook requests based on the
  // configured auth type. Returns an empty object when auth is disabled or
  // the required fields are missing.
  const getAuthHeaders = useCallback(() => {
    const headers = {};
    if (!webhookAuth || webhookAuth.type === 'none') return headers;

    if (webhookAuth.type === 'bearer') {
      const token = (webhookAuth.token || '').trim();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    } else if (webhookAuth.type === 'basic') {
      const username = (webhookAuth.username || '').trim();
      if (username) {
        const encoded = Buffer.from(`${username}:${webhookAuth.password || ''}`).toString('base64');
        headers['Authorization'] = `Basic ${encoded}`;
      }
    } else if (webhookAuth.type === 'header') {
      const name = (webhookAuth.headerName || '').trim();
      if (name) headers[name] = webhookAuth.headerValue || '';
    }

    return headers;
  }, [webhookAuth]);

  const postToWebhook = useCallback(async (data) => {
    if (!webhookEnabled || !webhookUrl) return { success: false, error: 'Webhook not configured' };

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        return { success: false, error: `HTTP ${response.status}` };
      }

      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  }, [webhookEnabled, webhookUrl, getAuthHeaders]);

  const value = {
    webhookUrl,
    webhookUrlHistory,
    webhookEnabled,
    webhookAuth,
    deviceIdEnabled,
    customDeviceId,
    backgroundLogging,
    customFields,
    deviceInfo,
    isLoaded,
    setWebhookUrl,
    removeWebhookUrlFromHistory,
    clearWebhookUrlHistory,
    setWebhookEnabled,
    setWebhookAuth,
    setDeviceIdEnabled,
    setCustomDeviceId,
    setBackgroundLogging,
    setCustomFields,
    getCustomFields,
    getSystemVariables,
    getDeviceIdentifier,
    getAuthHeaders,
    postToWebhook,
  };

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
}

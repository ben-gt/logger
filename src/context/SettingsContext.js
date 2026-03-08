import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Device from 'expo-device';
import * as Application from 'expo-application';
import { Platform } from 'react-native';

const SettingsContext = createContext(null);

const STORAGE_KEYS = {
  WEBHOOK_URL: '@logger/webhook_url',
  WEBHOOK_ENABLED: '@logger/webhook_enabled',
  DEVICE_ID_ENABLED: '@logger/device_id_enabled',
  CUSTOM_DEVICE_ID: '@logger/custom_device_id',
  BACKGROUND_LOGGING: '@logger/background_logging',
};

const DEFAULT_WEBHOOK_URL = 'http://192.168.13.157:3001/api/submit-form';

export function SettingsProvider({ children }) {
  const [webhookUrl, setWebhookUrlState] = useState(DEFAULT_WEBHOOK_URL);
  const [webhookEnabled, setWebhookEnabledState] = useState(true);
  const [deviceIdEnabled, setDeviceIdEnabledState] = useState(true);
  const [customDeviceId, setCustomDeviceIdState] = useState('');
  const [backgroundLogging, setBackgroundLoggingState] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load settings from storage on mount
  useEffect(() => {
    async function loadSettings() {
      try {
        const [url, enabled, deviceIdEnabledStr, customId, bgLogging] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.WEBHOOK_URL),
          AsyncStorage.getItem(STORAGE_KEYS.WEBHOOK_ENABLED),
          AsyncStorage.getItem(STORAGE_KEYS.DEVICE_ID_ENABLED),
          AsyncStorage.getItem(STORAGE_KEYS.CUSTOM_DEVICE_ID),
          AsyncStorage.getItem(STORAGE_KEYS.BACKGROUND_LOGGING),
        ]);

        // Migrate old URL without path to new URL with /api/submit-form
        if (url === 'http://192.168.13.157:3001') {
          await AsyncStorage.setItem(STORAGE_KEYS.WEBHOOK_URL, DEFAULT_WEBHOOK_URL);
          setWebhookUrlState(DEFAULT_WEBHOOK_URL);
        } else if (url !== null) {
          setWebhookUrlState(url);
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
    } catch (e) {
      console.error('Failed to save webhook URL:', e);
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

  const postToWebhook = useCallback(async (data) => {
    if (!webhookEnabled || !webhookUrl) return { success: false, error: 'Webhook not configured' };

    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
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
  }, [webhookEnabled, webhookUrl]);

  const value = {
    webhookUrl,
    webhookEnabled,
    deviceIdEnabled,
    customDeviceId,
    backgroundLogging,
    deviceInfo,
    isLoaded,
    setWebhookUrl,
    setWebhookEnabled,
    setDeviceIdEnabled,
    setCustomDeviceId,
    setBackgroundLogging,
    getDeviceIdentifier,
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

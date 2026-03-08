import { useEffect, useRef, useCallback } from 'react';
import { Platform, PermissionsAndroid } from 'react-native';

// Only import BackgroundService on Android
let BackgroundService = null;
if (Platform.OS === 'android') {
  BackgroundService = require('react-native-background-actions').default;
}

const sleep = (time) => new Promise((resolve) => setTimeout(resolve, time));
const isAndroid = Platform.OS === 'android';

export default function useForegroundService(isLogging, backgroundEnabled) {
  const isRunningRef = useRef(false);
  const pendingCountRef = useRef(0);

  const requestNotificationPermission = useCallback(async () => {
    if (!isAndroid) return true;
    if (Platform.Version >= 33) {
      try {
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        return result === PermissionsAndroid.RESULTS.GRANTED;
      } catch (e) {
        console.error('[ForegroundService] Permission request failed:', e);
        return false;
      }
    }
    return true;
  }, []);

  const backgroundTask = useCallback(async (taskDataArguments) => {
    const { delay } = taskDataArguments;
    await new Promise(async (resolve) => {
      while (BackgroundService && BackgroundService.isRunning()) {
        console.log('[ForegroundService] Background task running, pending:', pendingCountRef.current);
        await sleep(delay);
      }
      resolve();
    });
  }, []);

  const startService = useCallback(async () => {
    if (!isAndroid || !BackgroundService) return;
    console.log('[ForegroundService] startService called - isRunning:', isRunningRef.current);
    if (isRunningRef.current) return;

    try {
      const hasPermission = await requestNotificationPermission();
      if (!hasPermission) {
        console.log('[ForegroundService] Notification permission denied');
        return;
      }

      const options = {
        taskName: 'Logger',
        taskTitle: 'Logger Active',
        taskDesc: 'Recording sensor data in background',
        taskIcon: {
          name: 'ic_launcher',
          type: 'mipmap',
        },
        color: '#007AFF',
        linkingURI: 'logger://',
        parameters: {
          delay: 10000,
        },
      };

      await BackgroundService.start(backgroundTask, options);
      isRunningRef.current = true;
      console.log('[ForegroundService] Started successfully');
    } catch (e) {
      console.error('[ForegroundService] Failed to start:', e);
    }
  }, [requestNotificationPermission, backgroundTask]);

  const stopService = useCallback(async () => {
    if (!isAndroid || !BackgroundService) return;
    if (!isRunningRef.current) return;

    try {
      await BackgroundService.stop();
      isRunningRef.current = false;
      console.log('[ForegroundService] Stopped');
    } catch (e) {
      console.error('[ForegroundService] Failed to stop:', e);
    }
  }, []);

  const updateNotification = useCallback(async (pendingCount) => {
    if (!isAndroid) return;
    pendingCountRef.current = pendingCount;

    if (!isRunningRef.current || !BackgroundService || !BackgroundService.isRunning()) return;

    try {
      await BackgroundService.updateNotification({
        taskDesc: pendingCount > 0
          ? `Recording... ${pendingCount} readings pending sync`
          : 'Recording sensor data',
      });
    } catch (e) {
      // Ignore update errors
    }
  }, []);

  // Start/stop based on logging state and background setting
  useEffect(() => {
    if (!isAndroid) return;

    console.log('[ForegroundService] Effect triggered - isLogging:', isLogging, 'backgroundEnabled:', backgroundEnabled);
    if (isLogging && backgroundEnabled) {
      startService();
    } else {
      stopService();
    }

    return () => {
      stopService();
    };
  }, [isLogging, backgroundEnabled, startService, stopService]);

  return {
    updateNotification,
    isRunning: isRunningRef.current,
  };
}

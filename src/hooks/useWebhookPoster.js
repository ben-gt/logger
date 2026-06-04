import { useEffect, useRef, useState, useCallback } from 'react';
import { AppState } from 'react-native';
import * as Network from 'expo-network';
import { useLogging } from '../context/LoggingContext';
import { useSettings } from '../context/SettingsContext';
import { useDataCache } from '../context/DataCacheContext';

const CACHE_INTERVAL = 100; // Cache reading every 100ms
const SYNC_INTERVAL = 5000; // Try to sync every 5 seconds
const BATCH_SIZE = 50; // Max readings per batch
const MAX_RETRY_DELAY = 60000; // Max 1 minute between retries
const BASE_RETRY_DELAY = 1000; // Start with 1 second

export default function useWebhookPoster() {
  const { isLogging, currentData } = useLogging();
  const { webhookEnabled, webhookUrl, getDeviceIdentifier, getCustomFields, getAuthHeaders } = useSettings();
  const {
    addReading,
    getBatch,
    markBatchSending,
    markBatchSent,
    markBatchFailed,
    pendingCount,
    counts,
    lastError,
    forceFlush,
    isInitialized,
  } = useDataCache();

  const [syncState, setSyncState] = useState({
    isPosting: false,
    lastPostTime: null,
    lastPostSuccess: null,
    consecutiveFailures: 0,
    totalSent: 0,
  });
  const [isConnected, setIsConnected] = useState(false);

  const currentDataRef = useRef(currentData);
  const isPostingRef = useRef(false);
  const syncIntervalRef = useRef(null);
  const retryTimeoutRef = useRef(null);
  const consecutiveFailuresRef = useRef(0);
  const runSyncLoopRef = useRef(null);
  const wasConnectedRef = useRef(false);

  // Keep refs up to date
  currentDataRef.current = currentData;
  consecutiveFailuresRef.current = syncState.consecutiveFailures;

  // Check network connectivity
  useEffect(() => {
    let mounted = true;

    const checkNetwork = async () => {
      try {
        const state = await Network.getNetworkStateAsync();
        if (mounted) {
          const connected = state.isConnected && state.isInternetReachable;
          setIsConnected(connected);

          // Trigger sync when we regain connectivity
          if (connected && !wasConnectedRef.current && isInitialized) {
            console.log('[Webhook] Network restored, triggering sync');
            setTimeout(() => runSyncLoopRef.current?.(), 500);
          }
          wasConnectedRef.current = connected;
        }
      } catch (e) {
        console.error('[Webhook] Network check failed:', e);
      }
    };

    // Check immediately and every 5 seconds
    checkNetwork();
    const intervalId = setInterval(checkNetwork, 5000);

    return () => {
      mounted = false;
      clearInterval(intervalId);
    };
  }, [isInitialized]);

  // Cache readings while logging
  useEffect(() => {
    if (!isLogging || !isInitialized) {
      return;
    }

    console.log('[Webhook] Starting to cache readings');
    const intervalId = setInterval(() => {
      addReading(currentDataRef.current);
    }, CACHE_INTERVAL);

    return () => {
      console.log('[Webhook] Stopping cache, flushing buffer');
      clearInterval(intervalId);
      forceFlush(); // Ensure all readings are persisted when stopping
    };
  }, [isLogging, isInitialized, addReading, forceFlush]);

  // Calculate retry delay with exponential backoff
  const getRetryDelay = useCallback((failures) => {
    const delay = BASE_RETRY_DELAY * Math.pow(2, Math.min(failures, 6));
    return Math.min(delay, MAX_RETRY_DELAY);
  }, []);

  // Post a batch to the webhook
  const postBatch = useCallback(async () => {
    if (isPostingRef.current) {
      return { success: false, skipped: true };
    }
    if (!webhookEnabled) {
      return { success: false, skipped: true };
    }
    if (!webhookUrl) {
      return { success: false, skipped: true };
    }
    if (!isInitialized) {
      return { success: false, skipped: true };
    }

    // Check network before attempting
    try {
      const networkState = await Network.getNetworkStateAsync();
      if (!networkState.isConnected || !networkState.isInternetReachable) {
        console.log('[Webhook] Skipping - no network');
        return { success: false, skipped: true };
      }
    } catch (e) {
      // Continue anyway if network check fails
    }

    console.log('[Webhook] Getting batch...');
    const batch = await getBatch(BATCH_SIZE);
    console.log('[Webhook] Got batch of', batch.length, 'readings');

    if (batch.length === 0) {
      // Clear error state when queue is empty (nothing to sync = synced)
      setSyncState(prev => ({
        ...prev,
        lastPostSuccess: prev.consecutiveFailures === 0 ? true : prev.lastPostSuccess,
      }));
      return { success: true, count: 0 };
    }

    const batchId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const ids = batch.map(r => r.id);

    isPostingRef.current = true;
    setSyncState(prev => ({ ...prev, isPosting: true }));

    try {
      // Mark as sending (prevents re-selection if we crash)
      await markBatchSending(ids, batchId);

      console.log('[Webhook] Posting batch of', batch.length, 'readings');

      const deviceIdentifier = getDeviceIdentifier();
      const customFields = getCustomFields();

      const payload = {
        formId: 'sensor-logger',
        formName: 'Sensor Logger',
        formData: {
          batchId,
          count: batch.length,
          device: deviceIdentifier,
          customFields,
          readings: batch.map(r => ({
            id: r.id,
            timestamp: r.timestamp,
            sensors: r.sensors,
          })),
          context: {
            screen: 'MainScreen',
            app: 'Logger',
          },
        },
        images: [],
        files: [],
        location: batch.length > 0 ? {
          lat: batch[batch.length - 1].sensors?.location?.latitude || 0,
          lng: batch[batch.length - 1].sensors?.location?.longitude || 0,
        } : null,
        browserMetadata: {
          platform: 'iOS',
          app: 'Logger',
          version: '1.0.0',
        },
        enableAIParsing: false,
      };

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s timeout

      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      // Check HTTP status first
      if (!response.ok) {
        const errorMsg = `HTTP ${response.status}`;
        await markBatchFailed(ids, errorMsg);
        console.log('[Webhook] Post failed:', errorMsg);

        setSyncState(prev => ({
          ...prev,
          isPosting: false,
          lastPostTime: Date.now(),
          lastPostSuccess: false,
          consecutiveFailures: prev.consecutiveFailures + 1,
        }));

        return { success: false, error: errorMsg };
      }

      // Parse response body to check for errors
      let responseData;
      try {
        const responseText = await response.text();
        responseData = responseText ? JSON.parse(responseText) : {};
      } catch (e) {
        responseData = {};
      }

      // Check if response indicates an error (even with 200 status)
      if (responseData.error || responseData.success === false) {
        const errorMsg = responseData.error || responseData.message || 'Server rejected request';
        await markBatchFailed(ids, errorMsg);
        console.log('[Webhook] Post rejected by server:', errorMsg);

        setSyncState(prev => ({
          ...prev,
          isPosting: false,
          lastPostTime: Date.now(),
          lastPostSuccess: false,
          consecutiveFailures: prev.consecutiveFailures + 1,
        }));

        return { success: false, error: errorMsg };
      }

      // Success
      await markBatchSent(ids);
      console.log('[Webhook] Successfully posted', batch.length, 'readings');

      setSyncState(prev => ({
        ...prev,
        isPosting: false,
        lastPostTime: Date.now(),
        lastPostSuccess: true,
        consecutiveFailures: 0,
        totalSent: prev.totalSent + batch.length,
      }));

      return { success: true, count: batch.length };
    } catch (error) {
      const errorMsg = error.name === 'AbortError' ? 'Request timeout' : error.message;
      await markBatchFailed(ids, errorMsg);
      console.log('[Webhook] Post error:', errorMsg);

      setSyncState(prev => ({
        ...prev,
        isPosting: false,
        lastPostTime: Date.now(),
        lastPostSuccess: false,
        consecutiveFailures: prev.consecutiveFailures + 1,
      }));

      return { success: false, error: errorMsg };
    } finally {
      isPostingRef.current = false;
    }
  }, [webhookEnabled, webhookUrl, isInitialized, getBatch, markBatchSending, markBatchSent, markBatchFailed, getDeviceIdentifier, getCustomFields, getAuthHeaders]);

  // Sync loop with retry logic
  const runSyncLoop = useCallback(async () => {
    if (!webhookEnabled || !webhookUrl || !isInitialized) {
      return;
    }

    const result = await postBatch();

    if (result.skipped) {
      return;
    }

    // If we had data and succeeded, try again immediately (drain the queue)
    if (result.success && result.count > 0) {
      // Schedule next batch immediately (use ref to avoid stale closure)
      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = setTimeout(() => runSyncLoopRef.current?.(), 100);
      return;
    }

    // If we failed, schedule retry with backoff (use ref to avoid stale closure)
    if (!result.success) {
      const delay = getRetryDelay(consecutiveFailuresRef.current);
      console.log('[Webhook] Scheduling retry in', delay, 'ms');

      if (retryTimeoutRef.current) clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = setTimeout(() => runSyncLoopRef.current?.(), delay);
    }
  }, [webhookEnabled, webhookUrl, isInitialized, postBatch, getRetryDelay]);

  // Keep ref up to date for setTimeout callbacks
  runSyncLoopRef.current = runSyncLoop;

  // Start/stop sync loop based on settings
  useEffect(() => {
    if (!webhookEnabled || !webhookUrl || !isInitialized) {
      console.log('[Webhook] Sync disabled - webhookEnabled:', webhookEnabled, 'webhookUrl:', !!webhookUrl, 'isInitialized:', isInitialized);
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
      return;
    }

    // Run immediately on start
    console.log('[Webhook] Sync enabled');
    const initialTimeout = setTimeout(() => {
      runSyncLoopRef.current?.();
    }, 1000);

    // Regular sync interval
    syncIntervalRef.current = setInterval(() => {
      runSyncLoopRef.current?.();
    }, SYNC_INTERVAL);

    return () => {
      clearTimeout(initialTimeout);
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
        retryTimeoutRef.current = null;
      }
    };
  }, [webhookEnabled, webhookUrl, isInitialized]); // Don't include runSyncLoop to prevent effect churn

  // Sync when app comes to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && webhookEnabled && webhookUrl && isInitialized) {
        console.log('[Webhook] App foregrounded, triggering sync');
        runSyncLoopRef.current?.();
      }
    });

    return () => subscription?.remove();
  }, [webhookEnabled, webhookUrl, isInitialized]); // Don't include runSyncLoop - use ref for this callback

  return {
    // Counts
    pendingCount,
    counts,

    // Network
    isConnected,

    // Sync state
    isPosting: syncState.isPosting,
    lastPostTime: syncState.lastPostTime,
    lastPostSuccess: syncState.lastPostSuccess,
    consecutiveFailures: syncState.consecutiveFailures,
    totalSent: syncState.totalSent,
    lastError,

    // Actions
    postBatch: runSyncLoop, // Manual trigger
  };
}

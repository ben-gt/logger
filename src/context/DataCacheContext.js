import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { sensorDb } from '../services/SensorDatabase';

const DataCacheContext = createContext(null);

const BUFFER_FLUSH_INTERVAL = 1000; // Flush every 1 second
const BUFFER_MAX_SIZE = 100; // Or when buffer is full

export function DataCacheProvider({ children }) {
  const [counts, setCounts] = useState({ pending: 0, sending: 0, failed: 0, total: 0 });
  const [isInitialized, setIsInitialized] = useState(false);
  const [lastError, setLastError] = useState(null);

  const bufferRef = useRef([]);
  const flushTimeoutRef = useRef(null);
  const isFlushingRef = useRef(false);

  // Initialize database
  useEffect(() => {
    let mounted = true;

    async function initialize() {
      try {
        await sensorDb.init();
        await sensorDb.resetStuckReadings();
        await sensorDb.cleanupFailedReadings();

        const initialCounts = await sensorDb.getCounts();
        if (mounted) {
          setCounts(initialCounts);
          setIsInitialized(true);
          console.log('[DataCache] Initialized with', initialCounts.total, 'pending readings');
        }
      } catch (error) {
        console.error('[DataCache] Initialization failed:', error);
        if (mounted) {
          setLastError(error.message);
          // Still mark as initialized so the app can function
          setIsInitialized(true);
        }
      }
    }

    initialize();

    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'background') {
        flushBuffer();
      }
    });

    return () => {
      mounted = false;
      subscription?.remove();
      if (flushTimeoutRef.current) {
        clearTimeout(flushTimeoutRef.current);
      }
    };
  }, []);

  const flushBuffer = useCallback(async () => {
    if (bufferRef.current.length === 0 || isFlushingRef.current) return;

    isFlushingRef.current = true;
    const toFlush = [...bufferRef.current];
    bufferRef.current = [];

    try {
      await sensorDb.insertReadings(toFlush);
      const newCounts = await sensorDb.getCounts();
      setCounts(newCounts);
    } catch (error) {
      console.error('[DataCache] Flush failed:', error);
      // Put back on failure
      bufferRef.current = [...toFlush, ...bufferRef.current];
      setLastError(error.message);
    } finally {
      isFlushingRef.current = false;
    }
  }, []);

  const addReading = useCallback((sensorData) => {
    const reading = {
      sensors: {
        accelerometer: sensorData.accelerometer || { x: 0, y: 0, z: 0 },
        gyroscope: sensorData.gyroscope || { x: 0, y: 0, z: 0 },
        magnetometer: sensorData.magnetometer || { x: 0, y: 0, z: 0 },
        barometer: sensorData.barometer || { pressure: 0, relativeAltitude: 0 },
        pedometer: sensorData.pedometer || { steps: 0 },
        location: sensorData.location || {},
        network: sensorData.network || {},
        battery: sensorData.battery || {},
        bluetooth: sensorData.bluetooth || { deviceCount: 0, beaconCount: 0, devices: [] },
      },
    };

    bufferRef.current.push(reading);

    // Schedule flush
    if (!flushTimeoutRef.current) {
      const delay = bufferRef.current.length >= BUFFER_MAX_SIZE ? 0 : BUFFER_FLUSH_INTERVAL;
      flushTimeoutRef.current = setTimeout(() => {
        flushTimeoutRef.current = null;
        flushBuffer();
      }, delay);
    }
  }, [flushBuffer]);

  const getBatch = useCallback(async (limit = 50) => {
    await flushBuffer();
    try {
      return await sensorDb.getPendingReadings(limit);
    } catch (error) {
      console.error('[DataCache] Failed to get batch:', error);
      setLastError(error.message);
      return [];  // Return empty on error, but error is now tracked
    }
  }, [flushBuffer]);

  const markBatchSending = useCallback(async (ids, batchId) => {
    await sensorDb.markAsSending(ids, batchId);
  }, []);

  const markBatchSent = useCallback(async (ids) => {
    await sensorDb.markAsSent(ids);
    const newCounts = await sensorDb.getCounts();
    setCounts(newCounts);
    setLastError(null);
  }, []);

  const markBatchFailed = useCallback(async (ids, error) => {
    await sensorDb.markAsFailed(ids);
    const newCounts = await sensorDb.getCounts();
    setCounts(newCounts);
    setLastError(error);
  }, []);

  const refreshCounts = useCallback(async () => {
    const newCounts = await sensorDb.getCounts();
    setCounts(newCounts);
    return newCounts;
  }, []);

  const clearAll = useCallback(async () => {
    bufferRef.current = [];
    await sensorDb.clearAll();
    setCounts({ pending: 0, sending: 0, failed: 0, total: 0 });
  }, []);

  const forceFlush = useCallback(async () => {
    if (flushTimeoutRef.current) {
      clearTimeout(flushTimeoutRef.current);
      flushTimeoutRef.current = null;
    }
    await flushBuffer();
  }, [flushBuffer]);

  // Write all un-synced readings to a JSON file on the device and, when
  // possible, open the share sheet so the user can save/send it. Useful as a
  // fallback when the webhook sync keeps failing.
  const exportPendingToFile = useCallback(async () => {
    try {
      // Make sure anything buffered in memory lands in the DB first.
      await forceFlush();

      const readings = await sensorDb.getAllReadings();
      if (readings.length === 0) {
        return { success: false, error: 'No pending readings to export' };
      }

      const exportedAt = new Date();
      const payload = {
        exportedAt: exportedAt.toISOString(),
        count: readings.length,
        source: 'Sensor Logger',
        readings,
      };

      // Filesystem-safe timestamp, e.g. 2026-06-04T20-54-37
      const stamp = exportedAt.toISOString().replace(/:/g, '-').split('.')[0];
      const filename = `sensor-readings-${stamp}.json`;

      const file = new File(Paths.document, filename);
      file.create({ overwrite: true });
      file.write(JSON.stringify(payload, null, 2));

      let shared = false;
      try {
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri, {
            mimeType: 'application/json',
            dialogTitle: 'Export sensor readings',
            UTI: 'public.json',
          });
          shared = true;
        }
      } catch (shareError) {
        // The file is already written; sharing is best-effort.
        console.warn('[DataCache] Share failed, file still saved:', shareError);
      }

      return { success: true, count: readings.length, uri: file.uri, filename, shared };
    } catch (error) {
      console.error('[DataCache] Export failed:', error);
      return { success: false, error: error.message };
    }
  }, [forceFlush]);

  const value = {
    counts,
    pendingCount: counts.pending + counts.failed,
    totalCount: counts.total,
    isInitialized,
    lastError,
    addReading,
    getBatch,
    markBatchSending,
    markBatchSent,
    markBatchFailed,
    refreshCounts,
    clearAll,
    forceFlush,
    exportPendingToFile,
  };

  return (
    <DataCacheContext.Provider value={value}>
      {children}
    </DataCacheContext.Provider>
  );
}

export function useDataCache() {
  const context = useContext(DataCacheContext);
  if (!context) {
    throw new Error('useDataCache must be used within a DataCacheProvider');
  }
  return context;
}

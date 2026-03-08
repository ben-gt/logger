import { useState, useEffect, useRef, useCallback } from 'react';
import { Platform, PermissionsAndroid } from 'react-native';
import { BleManager } from 'react-native-ble-plx';
import { Buffer } from 'buffer';
import { useLogging } from '../context/LoggingContext';

const SCAN_DURATION = 5000; // Scan for 5 seconds
const SCAN_INTERVAL = 10000; // Every 10 seconds
const DEVICE_TIMEOUT = 30000; // Remove devices not seen for 30 seconds

// Parse iBeacon data from manufacturer data
function parseIBeacon(manufacturerData) {
  if (!manufacturerData || manufacturerData.length < 25) return null;

  try {
    // iBeacon format: 2 bytes company (Apple = 0x004C), 2 bytes type (0x0215), 16 bytes UUID, 2 bytes major, 2 bytes minor, 1 byte TX power
    const data = Buffer.from(manufacturerData, 'base64');

    // Check for Apple company ID and iBeacon type
    if (data.length >= 25 && data[0] === 0x4c && data[1] === 0x00 && data[2] === 0x02 && data[3] === 0x15) {
      const uuid = [
        data.slice(4, 8).toString('hex'),
        data.slice(8, 10).toString('hex'),
        data.slice(10, 12).toString('hex'),
        data.slice(12, 14).toString('hex'),
        data.slice(14, 20).toString('hex'),
      ].join('-').toUpperCase();

      const major = data.readUInt16BE(20);
      const minor = data.readUInt16BE(22);
      const txPower = data.readInt8(24);

      return { uuid, major, minor, txPower };
    }
  } catch (e) {
    // Not an iBeacon
  }
  return null;
}

// Calculate approximate distance from RSSI and TX power
function calculateDistance(rssi, txPower = -59) {
  if (rssi === 0) return -1;

  const ratio = rssi / txPower;
  if (ratio < 1.0) {
    return Math.pow(ratio, 10);
  }
  return 0.89976 * Math.pow(ratio, 7.7095) + 0.111;
}

// Get proximity zone
function getProximity(distance) {
  if (distance < 0) return 'unknown';
  if (distance < 0.5) return 'immediate';
  if (distance < 3) return 'near';
  return 'far';
}

export default function useBluetooth() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [devices, setDevices] = useState({});
  const [isScanning, setIsScanning] = useState(false);
  const [isAvailable, setIsAvailable] = useState(false);
  const [error, setError] = useState(null);

  const managerRef = useRef(null);
  const scanIntervalRef = useRef(null);
  const devicesRef = useRef({});
  const isScanningRef = useRef(false);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs updated
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  // Initialize BLE manager
  useEffect(() => {
    managerRef.current = new BleManager();

    const subscription = managerRef.current.onStateChange((state) => {
      if (state === 'PoweredOn') {
        setIsAvailable(true);
        setTimeout(() => {
          setSensorAvailableRef.current('bluetooth', true);
        }, 0);
      } else {
        setIsAvailable(false);
        setTimeout(() => {
          setSensorAvailableRef.current('bluetooth', false);
        }, 0);
      }
    }, true);

    return () => {
      subscription.remove();
      if (managerRef.current) {
        managerRef.current.stopDeviceScan();
        managerRef.current.destroy();
      }
    };
  }, []);

  // Request permissions (Android)
  const requestPermissions = useCallback(async () => {
    if (Platform.OS === 'android') {
      const apiLevel = Platform.Version;

      if (apiLevel >= 31) {
        // Android 12+
        const results = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);

        return (
          results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === 'granted' &&
          results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === 'granted' &&
          results[PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION] === 'granted'
        );
      } else {
        // Android 11 and below
        const result = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        return result === 'granted';
      }
    }
    return true; // iOS permissions handled by info.plist
  }, []);

  // Scan for devices
  const startScan = useCallback(async () => {
    if (!managerRef.current || !isAvailable) return;

    // Skip if already scanning (use ref to avoid dependency cycle)
    if (isScanningRef.current) return;

    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      setError('Bluetooth permissions not granted');
      return;
    }

    // Stop any existing scan first
    try {
      managerRef.current.stopDeviceScan();
    } catch (e) {
      // Ignore - might not be scanning
    }

    isScanningRef.current = true;
    setIsScanning(true);
    setError(null);

    managerRef.current.startDeviceScan(
      null, // Scan for all devices
      { allowDuplicates: true }, // Allow duplicate reports for RSSI updates
      (err, device) => {
        if (err) {
          console.error('[Bluetooth] Scan error:', err);
          setError(err.message);
          isScanningRef.current = false;
          setIsScanning(false);
          return;
        }

        if (device) {
          const now = Date.now();
          const iBeacon = parseIBeacon(device.manufacturerData);

          const deviceInfo = {
            id: device.id,
            name: device.name || device.localName || 'Unknown',
            rssi: device.rssi,
            txPower: device.txPowerLevel || iBeacon?.txPower || -59,
            distance: calculateDistance(device.rssi, device.txPowerLevel || iBeacon?.txPower || -59),
            proximity: getProximity(calculateDistance(device.rssi, device.txPowerLevel || iBeacon?.txPower || -59)),
            lastSeen: now,
            isBeacon: !!iBeacon,
            beacon: iBeacon,
            // On Android we get real MAC, on iOS it's a UUID
            macAddress: Platform.OS === 'android' ? device.id : null,
          };

          devicesRef.current = {
            ...devicesRef.current,
            [device.id]: deviceInfo,
          };
        }
      }
    );

    // Stop scan after duration
    setTimeout(() => {
      if (managerRef.current) {
        managerRef.current.stopDeviceScan();
      }
      isScanningRef.current = false;
      setIsScanning(false);

      // Clean up old devices
      const now = Date.now();
      const activeDevices = {};
      Object.entries(devicesRef.current).forEach(([id, device]) => {
        if (now - device.lastSeen < DEVICE_TIMEOUT) {
          activeDevices[id] = device;
        }
      });
      devicesRef.current = activeDevices;
      setDevices(activeDevices);

      // Clear error if we found devices
      if (Object.keys(activeDevices).length > 0) {
        setError(null);
      }

      // Update logging context
      const deviceList = Object.values(activeDevices);
      updateSensorDataRef.current('bluetooth', {
        deviceCount: deviceList.length,
        beaconCount: deviceList.filter(d => d.isBeacon).length,
        devices: deviceList.map(d => ({
          id: d.id,
          name: d.name,
          rssi: d.rssi,
          distance: Math.round(d.distance * 100) / 100,
          proximity: d.proximity,
          macAddress: d.macAddress,
          isBeacon: d.isBeacon,
          beacon: d.beacon,
        })),
        timestamp: now,
      });
    }, SCAN_DURATION);
  }, [isAvailable, requestPermissions]);

  // Keep startScan ref updated
  const startScanRef = useRef(startScan);
  startScanRef.current = startScan;

  // Start/stop scanning based on logging state
  useEffect(() => {
    if (!isLogging || !isAvailable) {
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
      }
      if (managerRef.current) {
        managerRef.current.stopDeviceScan();
      }
      isScanningRef.current = false;
      setIsScanning(false);
      return;
    }

    // Start scanning immediately
    startScanRef.current();

    // Then scan periodically
    scanIntervalRef.current = setInterval(() => {
      startScanRef.current();
    }, SCAN_INTERVAL);

    return () => {
      if (scanIntervalRef.current) {
        clearInterval(scanIntervalRef.current);
        scanIntervalRef.current = null;
      }
      if (managerRef.current) {
        managerRef.current.stopDeviceScan();
      }
      isScanningRef.current = false;
      setIsScanning(false);
    };
  }, [isLogging, isAvailable]);

  const deviceList = Object.values(devices);

  return {
    devices: deviceList,
    deviceCount: deviceList.length,
    beaconCount: deviceList.filter(d => d.isBeacon).length,
    isScanning,
    isAvailable,
    error,
    startScan,
  };
}

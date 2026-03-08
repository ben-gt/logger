import { useState, useEffect, useRef } from 'react';
import * as Network from 'expo-network';
import { useLogging } from '../context/LoggingContext';

const UPDATE_INTERVAL = 5000; // Check every 5 seconds (network state doesn't change as fast as sensors)

export default function useNetwork() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [data, setData] = useState({
    type: 'unknown',
    isConnected: false,
    isInternetReachable: false,
    ipAddress: null,
  });
  const [isAvailable, setIsAvailable] = useState(true); // Network API is always available

  const intervalRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs up to date without causing re-renders
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  // Fetch network state
  const fetchNetworkState = async () => {
    try {
      const [networkState, ipAddress] = await Promise.all([
        Network.getNetworkStateAsync(),
        Network.getIpAddressAsync().catch(() => null),
      ]);

      const networkData = {
        type: networkState.type || 'unknown',
        isConnected: networkState.isConnected || false,
        isInternetReachable: networkState.isInternetReachable || false,
        ipAddress: ipAddress || null,
        timestamp: Date.now(),
      };

      setData(networkData);
      return networkData;
    } catch (error) {
      console.error('[Network] Failed to fetch network state:', error);
      return null;
    }
  };

  // Initial availability check - defer to avoid setState during render
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setSensorAvailableRef.current('network', true);
    }, 0);
    // Fetch initial state
    fetchNetworkState();
    return () => clearTimeout(timeoutId);
  }, []);

  // Logging effect
  useEffect(() => {
    if (!isLogging || !isAvailable) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    // Fetch immediately when logging starts
    fetchNetworkState().then((networkData) => {
      if (networkData) {
        updateSensorDataRef.current('network', networkData);
      }
    });

    // Poll for network state changes
    intervalRef.current = setInterval(async () => {
      const networkData = await fetchNetworkState();
      if (networkData) {
        updateSensorDataRef.current('network', networkData);
      }
    }, UPDATE_INTERVAL);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isLogging, isAvailable]);

  return {
    data,
    isAvailable,
    isConnected: data.isConnected,
    type: data.type,
  };
}

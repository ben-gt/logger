import { useState, useEffect, useRef } from 'react';
import * as Battery from 'expo-battery';
import { useLogging } from '../context/LoggingContext';

const UPDATE_INTERVAL = 10000; // Check every 10 seconds (battery doesn't change fast)

export default function useBattery() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [data, setData] = useState({
    level: 0,
    state: Battery.BatteryState.UNKNOWN,
    lowPowerMode: false,
  });
  const [isAvailable, setIsAvailable] = useState(false);

  const intervalRef = useRef(null);
  const stateSubscriptionRef = useRef(null);
  const levelSubscriptionRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs up to date without causing re-renders
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  // Get battery state name
  const getBatteryStateName = (state) => {
    switch (state) {
      case Battery.BatteryState.CHARGING:
        return 'charging';
      case Battery.BatteryState.FULL:
        return 'full';
      case Battery.BatteryState.UNPLUGGED:
        return 'unplugged';
      default:
        return 'unknown';
    }
  };

  // Fetch battery state
  const fetchBatteryState = async () => {
    try {
      const [level, state, lowPowerMode] = await Promise.all([
        Battery.getBatteryLevelAsync(),
        Battery.getBatteryStateAsync(),
        Battery.isLowPowerModeEnabledAsync(),
      ]);

      const batteryData = {
        level: level >= 0 ? level : 0, // level is -1 on simulator
        state,
        stateName: getBatteryStateName(state),
        lowPowerMode,
        timestamp: Date.now(),
      };

      setData(batteryData);
      return batteryData;
    } catch (error) {
      console.error('[Battery] Failed to fetch battery state:', error);
      return null;
    }
  };

  // Initial availability check - defer setSensorAvailable to avoid setState during render
  useEffect(() => {
    let mounted = true;

    Battery.isAvailableAsync().then((available) => {
      if (mounted) {
        setIsAvailable(available);
        // Defer to next tick to avoid setState during render
        setTimeout(() => {
          if (mounted) {
            setSensorAvailableRef.current('battery', available);
          }
        }, 0);
        if (available) {
          fetchBatteryState();
        }
      }
    });

    return () => { mounted = false; };
  }, []);

  // Logging effect
  useEffect(() => {
    if (!isLogging || !isAvailable) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (stateSubscriptionRef.current) {
        stateSubscriptionRef.current.remove();
        stateSubscriptionRef.current = null;
      }
      if (levelSubscriptionRef.current) {
        levelSubscriptionRef.current.remove();
        levelSubscriptionRef.current = null;
      }
      return;
    }

    // Fetch immediately when logging starts
    fetchBatteryState().then((batteryData) => {
      if (batteryData) {
        updateSensorDataRef.current('battery', batteryData);
      }
    });

    // Listen for battery state changes (charging/unplugged)
    stateSubscriptionRef.current = Battery.addBatteryStateListener(({ batteryState }) => {
      setData(prev => {
        const updated = {
          ...prev,
          state: batteryState,
          stateName: getBatteryStateName(batteryState),
          timestamp: Date.now(),
        };
        updateSensorDataRef.current('battery', updated);
        return updated;
      });
    });

    // Listen for battery level changes
    levelSubscriptionRef.current = Battery.addBatteryLevelListener(({ batteryLevel }) => {
      setData(prev => {
        const updated = {
          ...prev,
          level: batteryLevel,
          timestamp: Date.now(),
        };
        updateSensorDataRef.current('battery', updated);
        return updated;
      });
    });

    // Also poll periodically for low power mode changes
    intervalRef.current = setInterval(async () => {
      const batteryData = await fetchBatteryState();
      if (batteryData) {
        updateSensorDataRef.current('battery', batteryData);
      }
    }, UPDATE_INTERVAL);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (stateSubscriptionRef.current) {
        stateSubscriptionRef.current.remove();
        stateSubscriptionRef.current = null;
      }
      if (levelSubscriptionRef.current) {
        levelSubscriptionRef.current.remove();
        levelSubscriptionRef.current = null;
      }
    };
  }, [isLogging, isAvailable]);

  return {
    data,
    isAvailable,
    level: data.level,
    isCharging: data.state === Battery.BatteryState.CHARGING || data.state === Battery.BatteryState.FULL,
    lowPowerMode: data.lowPowerMode,
  };
}

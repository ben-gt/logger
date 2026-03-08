import React, { createContext, useContext, useReducer, useCallback } from 'react';

const LoggingContext = createContext(null);

const initialState = {
  isLogging: false,
  loggingStartTime: null,

  sensors: {
    accelerometer: { available: false, enabled: true },
    gyroscope: { available: false, enabled: true },
    magnetometer: { available: false, enabled: true },
    barometer: { available: false, enabled: true },
    pedometer: { available: false, enabled: true },
    location: { available: false, enabled: true },
    network: { available: false, enabled: true },
    battery: { available: false, enabled: true },
    bluetooth: { available: false, enabled: true },
  },

  currentData: {
    accelerometer: { x: 0, y: 0, z: 0, timestamp: null },
    gyroscope: { x: 0, y: 0, z: 0, timestamp: null },
    magnetometer: { x: 0, y: 0, z: 0, timestamp: null },
    barometer: { pressure: 0, relativeAltitude: 0, timestamp: null },
    pedometer: { steps: 0, timestamp: null },
    location: { latitude: 0, longitude: 0, accuracy: 0, speed: 0, timestamp: null },
    network: { type: 'unknown', isConnected: false, isInternetReachable: false, ipAddress: null, timestamp: null },
    battery: { level: 0, state: 0, stateName: 'unknown', lowPowerMode: false, timestamp: null },
    bluetooth: { deviceCount: 0, beaconCount: 0, devices: [], timestamp: null },
  },
};

function loggingReducer(state, action) {
  switch (action.type) {
    case 'START_LOGGING':
      return {
        ...state,
        isLogging: true,
        loggingStartTime: Date.now(),
      };
    case 'STOP_LOGGING':
      return {
        ...state,
        isLogging: false,
        loggingStartTime: null,
      };
    case 'SET_SENSOR_AVAILABLE':
      return {
        ...state,
        sensors: {
          ...state.sensors,
          [action.sensor]: {
            ...state.sensors[action.sensor],
            available: action.available,
          },
        },
      };
    case 'TOGGLE_SENSOR':
      return {
        ...state,
        sensors: {
          ...state.sensors,
          [action.sensor]: {
            ...state.sensors[action.sensor],
            enabled: !state.sensors[action.sensor].enabled,
          },
        },
      };
    case 'UPDATE_SENSOR_DATA':
      return {
        ...state,
        currentData: {
          ...state.currentData,
          [action.sensor]: action.data,
        },
      };
    default:
      return state;
  }
}

export function LoggingProvider({ children }) {
  const [state, dispatch] = useReducer(loggingReducer, initialState);

  const startLogging = useCallback(() => {
    dispatch({ type: 'START_LOGGING' });
  }, []);

  const stopLogging = useCallback(() => {
    dispatch({ type: 'STOP_LOGGING' });
  }, []);

  const toggleLogging = useCallback(() => {
    if (state.isLogging) {
      stopLogging();
    } else {
      startLogging();
    }
  }, [state.isLogging, startLogging, stopLogging]);

  const setSensorAvailable = useCallback((sensor, available) => {
    dispatch({ type: 'SET_SENSOR_AVAILABLE', sensor, available });
  }, []);

  const toggleSensor = useCallback((sensor) => {
    dispatch({ type: 'TOGGLE_SENSOR', sensor });
  }, []);

  const updateSensorData = useCallback((sensor, data) => {
    dispatch({ type: 'UPDATE_SENSOR_DATA', sensor, data });
  }, []);

  const value = {
    ...state,
    startLogging,
    stopLogging,
    toggleLogging,
    setSensorAvailable,
    toggleSensor,
    updateSensorData,
  };

  return (
    <LoggingContext.Provider value={value}>
      {children}
    </LoggingContext.Provider>
  );
}

export function useLogging() {
  const context = useContext(LoggingContext);
  if (!context) {
    throw new Error('useLogging must be used within a LoggingProvider');
  }
  return context;
}

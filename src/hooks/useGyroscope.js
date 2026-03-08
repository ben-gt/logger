import { useState, useEffect, useRef } from 'react';
import { Gyroscope } from 'expo-sensors';
import { useLogging } from '../context/LoggingContext';

const UPDATE_INTERVAL = 33; // ~30fps

export default function useGyroscope() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [data, setData] = useState({ x: 0, y: 0, z: 0 });
  const [isAvailable, setIsAvailable] = useState(false);

  const subscriptionRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs up to date
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  useEffect(() => {
    let mounted = true;
    Gyroscope.isAvailableAsync().then((available) => {
      if (mounted) {
        setIsAvailable(available);
        setTimeout(() => {
          if (mounted) setSensorAvailableRef.current('gyroscope', available);
        }, 0);
      }
    });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!isLogging || !isAvailable) {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
      return;
    }

    Gyroscope.setUpdateInterval(UPDATE_INTERVAL);

    subscriptionRef.current = Gyroscope.addListener((gyroscopeData) => {
      const { x, y, z } = gyroscopeData;
      setData({ x, y, z });
      updateSensorDataRef.current('gyroscope', { x, y, z, timestamp: Date.now() });
    });

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
    };
  }, [isLogging, isAvailable]);

  return {
    data,
    isAvailable,
  };
}

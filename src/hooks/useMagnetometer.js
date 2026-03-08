import { useState, useEffect, useRef } from 'react';
import { Magnetometer } from 'expo-sensors';
import { useLogging } from '../context/LoggingContext';

const UPDATE_INTERVAL = 33;

export default function useMagnetometer() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [data, setData] = useState({ x: 0, y: 0, z: 0 });
  const [isAvailable, setIsAvailable] = useState(false);

  const subscriptionRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs up to date without causing re-renders
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  useEffect(() => {
    let mounted = true;
    Magnetometer.isAvailableAsync().then((available) => {
      if (mounted) {
        setIsAvailable(available);
        setTimeout(() => {
          if (mounted) setSensorAvailableRef.current('magnetometer', available);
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

    Magnetometer.setUpdateInterval(UPDATE_INTERVAL);

    subscriptionRef.current = Magnetometer.addListener((magnetometerData) => {
      const { x, y, z } = magnetometerData;
      setData({ x, y, z });
      updateSensorDataRef.current('magnetometer', { x, y, z, timestamp: Date.now() });
    });

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
    };
  }, [isLogging, isAvailable]);

  const magnitude = Math.sqrt(data.x ** 2 + data.y ** 2 + data.z ** 2);

  return {
    data,
    magnitude,
    isAvailable,
  };
}

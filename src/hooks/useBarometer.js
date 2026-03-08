import { useState, useEffect, useRef } from 'react';
import { Barometer } from 'expo-sensors';
import { useLogging } from '../context/LoggingContext';

const UPDATE_INTERVAL = 100;

export default function useBarometer() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [data, setData] = useState({ pressure: 0, relativeAltitude: 0 });
  const [isAvailable, setIsAvailable] = useState(false);

  const subscriptionRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs up to date without causing re-renders
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  useEffect(() => {
    let mounted = true;
    Barometer.isAvailableAsync().then((available) => {
      if (mounted) {
        setIsAvailable(available);
        setTimeout(() => {
          if (mounted) setSensorAvailableRef.current('barometer', available);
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

    Barometer.setUpdateInterval(UPDATE_INTERVAL);

    subscriptionRef.current = Barometer.addListener((barometerData) => {
      const { pressure, relativeAltitude } = barometerData;
      setData({ pressure, relativeAltitude: relativeAltitude || 0 });
      updateSensorDataRef.current('barometer', {
        pressure,
        relativeAltitude: relativeAltitude || 0,
        timestamp: Date.now()
      });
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
    pressure: data.pressure,
    isAvailable,
  };
}

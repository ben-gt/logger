import { useState, useEffect, useRef } from 'react';
import { useLogging } from '../context/LoggingContext';

let Pedometer = null;
try {
  Pedometer = require('expo-sensors').Pedometer;
} catch (e) {
  // Pedometer not available
}

export default function usePedometer() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [steps, setSteps] = useState(0);
  const [isAvailable, setIsAvailable] = useState(false);

  const subscriptionRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs up to date without causing re-renders
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  useEffect(() => {
    if (!Pedometer || !Pedometer.isAvailableAsync) {
      setTimeout(() => setSensorAvailableRef.current('pedometer', false), 0);
      return;
    }

    let mounted = true;
    Pedometer.isAvailableAsync()
      .then((available) => {
        if (mounted) {
          setIsAvailable(available);
          setTimeout(() => {
            if (mounted) setSensorAvailableRef.current('pedometer', available);
          }, 0);
        }
      })
      .catch(() => {
        if (mounted) {
          setIsAvailable(false);
          setTimeout(() => {
            if (mounted) setSensorAvailableRef.current('pedometer', false);
          }, 0);
        }
      });

    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!Pedometer || !isLogging || !isAvailable) {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
      if (!isLogging) {
        setSteps(0);
      }
      return;
    }

    try {
      subscriptionRef.current = Pedometer.watchStepCount((result) => {
        setSteps(result.steps);
        updateSensorDataRef.current('pedometer', {
          steps: result.steps,
          timestamp: Date.now()
        });
      });
    } catch (e) {
      // Failed to subscribe
    }

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
    };
  }, [isLogging, isAvailable]);

  return {
    steps,
    isAvailable,
  };
}

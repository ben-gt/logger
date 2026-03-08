import { useState, useEffect, useRef, useCallback } from 'react';
import { Accelerometer } from 'expo-sensors';
import { useLogging } from '../context/LoggingContext';

const BUFFER_SIZE = 100; // Reduced for better iOS performance
const UPDATE_INTERVAL = 33; // ~30fps

export default function useAccelerometer() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [data, setData] = useState({ x: 0, y: 0, z: 0 });
  const [chartData, setChartData] = useState({ x: [], y: [], z: [] });
  const [isAvailable, setIsAvailable] = useState(false);

  const bufferRef = useRef({
    x: new Array(BUFFER_SIZE).fill(0),
    y: new Array(BUFFER_SIZE).fill(0),
    z: new Array(BUFFER_SIZE).fill(0),
    index: 0,
  });

  const subscriptionRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);

  // Keep refs up to date
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  useEffect(() => {
    let mounted = true;
    Accelerometer.isAvailableAsync().then((available) => {
      if (mounted) {
        setIsAvailable(available);
        // Defer to avoid setState during render
        setTimeout(() => {
          if (mounted) setSensorAvailableRef.current('accelerometer', available);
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

    Accelerometer.setUpdateInterval(UPDATE_INTERVAL);

    subscriptionRef.current = Accelerometer.addListener((accelerometerData) => {
      const { x, y, z } = accelerometerData;

      // Update buffer
      const idx = bufferRef.current.index % BUFFER_SIZE;
      bufferRef.current.x[idx] = x;
      bufferRef.current.y[idx] = y;
      bufferRef.current.z[idx] = z;
      bufferRef.current.index++;

      setData({ x, y, z });
      updateSensorDataRef.current('accelerometer', { x, y, z, timestamp: Date.now() });
    });

    return () => {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
    };
  }, [isLogging, isAvailable]);

  // Update chart data at a throttled rate
  useEffect(() => {
    if (!isLogging) return;

    const intervalId = setInterval(() => {
      const buffer = bufferRef.current;
      const dataPoints = Math.min(buffer.index, BUFFER_SIZE);

      if (dataPoints === 0) return;

      const startIdx = Math.max(0, buffer.index - BUFFER_SIZE);
      const xData = [];
      const yData = [];
      const zData = [];

      for (let i = 0; i < dataPoints; i++) {
        const idx = (startIdx + i) % BUFFER_SIZE;
        xData.push({ value: buffer.x[idx] });
        yData.push({ value: buffer.y[idx] });
        zData.push({ value: buffer.z[idx] });
      }

      setChartData({ x: xData, y: yData, z: zData });
    }, 250); // Update chart at 4fps for better iOS performance

    return () => clearInterval(intervalId);
  }, [isLogging]);

  const resetBuffer = useCallback(() => {
    bufferRef.current = {
      x: new Array(BUFFER_SIZE).fill(0),
      y: new Array(BUFFER_SIZE).fill(0),
      z: new Array(BUFFER_SIZE).fill(0),
      index: 0,
    };
    setChartData({ x: [], y: [], z: [] });
  }, []);

  return {
    data,
    chartData,
    isAvailable,
    resetBuffer,
  };
}

import { useState, useEffect, useRef } from 'react';
import * as Location from 'expo-location';
import { useLogging } from '../context/LoggingContext';

// Haversine formula to calculate distance between two GPS coordinates
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

export default function useLocation() {
  const { isLogging, setSensorAvailable, updateSensorData } = useLogging();
  const [data, setData] = useState({
    latitude: 0,
    longitude: 0,
    accuracy: 0,
    speed: 0,
    altitude: 0,
    distance: 0,
  });
  const [isAvailable, setIsAvailable] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [locationHistory, setLocationHistory] = useState([]);

  const subscriptionRef = useRef(null);
  const setSensorAvailableRef = useRef(setSensorAvailable);
  const updateSensorDataRef = useRef(updateSensorData);
  const prevLocationRef = useRef(null);
  const cumulativeDistanceRef = useRef(0);

  // Keep refs up to date
  setSensorAvailableRef.current = setSensorAvailable;
  updateSensorDataRef.current = updateSensorData;

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (mounted) {
        const granted = status === 'granted';
        setHasPermission(granted);
        setIsAvailable(granted);
        setTimeout(() => {
          if (mounted) setSensorAvailableRef.current('location', granted);
        }, 0);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!isLogging || !isAvailable || !hasPermission) {
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
      return;
    }

    // Reset distance tracking when logging starts
    prevLocationRef.current = null;
    cumulativeDistanceRef.current = 0;

    let mounted = true;

    (async () => {
      subscriptionRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 1000,
          distanceInterval: 1,
        },
        (location) => {
          if (!mounted) return;
          const { latitude, longitude, accuracy, speed, altitude } = location.coords;

          // Calculate distance from previous location
          // Strict filtering to avoid GPS drift when stationary:
          // - Accuracy must be good (< 20m)
          // - Device must be moving (speed > 0.5 m/s, ~1.8 km/h)
          // - Movement must be significant (> 3m) but reasonable (< 100m)
          const isMoving = (speed || 0) > 0.5;
          if (prevLocationRef.current && accuracy < 20 && isMoving) {
            const delta = calculateDistance(
              prevLocationRef.current.latitude,
              prevLocationRef.current.longitude,
              latitude,
              longitude
            );
            if (delta > 3 && delta < 100) {
              cumulativeDistanceRef.current += delta;
            }
          }
          prevLocationRef.current = { latitude, longitude };

          const locationData = {
            latitude,
            longitude,
            accuracy: accuracy || 0,
            speed: speed || 0,
            altitude: altitude || 0,
            distance: cumulativeDistanceRef.current,
            timestamp: Date.now(),
          };

          setData(locationData);
          updateSensorDataRef.current('location', locationData);

          setLocationHistory((prev) => [
            ...prev.slice(-99),
            { latitude, longitude },
          ]);
        }
      );
    })();

    return () => {
      mounted = false;
      if (subscriptionRef.current) {
        subscriptionRef.current.remove();
        subscriptionRef.current = null;
      }
    };
  }, [isLogging, isAvailable, hasPermission]);

  const resetHistory = () => {
    setLocationHistory([]);
    prevLocationRef.current = null;
    cumulativeDistanceRef.current = 0;
    setData(prev => ({ ...prev, distance: 0 }));
  };

  return {
    data,
    isAvailable,
    hasPermission,
    locationHistory,
    resetHistory,
  };
}

import { useEffect } from 'react';
import { useLogging } from '../context/LoggingContext';
import { useSettings } from '../context/SettingsContext';
import { useDataCache } from '../context/DataCacheContext';
import { useForegroundService } from '../hooks';

export default function BackgroundServiceManager({ children }) {
  const { isLogging } = useLogging();
  const { backgroundLogging } = useSettings();
  const { pendingCount } = useDataCache();

  const { updateNotification } = useForegroundService(isLogging, backgroundLogging);

  // Update notification with pending count
  useEffect(() => {
    if (isLogging && backgroundLogging) {
      updateNotification(pendingCount);
    }
  }, [isLogging, backgroundLogging, pendingCount, updateNotification]);

  return children;
}

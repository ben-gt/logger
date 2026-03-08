import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoggingProvider } from './src/context/LoggingContext';
import { SettingsProvider } from './src/context/SettingsContext';
import { DataCacheProvider } from './src/context/DataCacheContext';
import BackgroundServiceManager from './src/components/BackgroundServiceManager';
import MainScreen from './src/screens/MainScreen';
import SettingsScreen from './src/screens/SettingsScreen';

export default function App() {
  const [currentScreen, setCurrentScreen] = useState('main');

  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <DataCacheProvider>
          <LoggingProvider>
            <BackgroundServiceManager>
              <StatusBar style="dark" />
              {currentScreen === 'main' ? (
                <MainScreen onSettingsPress={() => setCurrentScreen('settings')} />
              ) : (
                <SettingsScreen onBack={() => setCurrentScreen('main')} />
              )}
            </BackgroundServiceManager>
          </LoggingProvider>
        </DataCacheProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

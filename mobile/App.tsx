import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { MobileAppProvider, useMobileApp } from './src/context/MobileAppContext';
import { RootNavigator } from './src/navigation/RootNavigator';

const MobileAppShell: React.FC = () => {
  const { darkMode } = useMobileApp();
  return (
    <>
      <StatusBar style={darkMode ? 'light' : 'dark'} />
      <RootNavigator />
    </>
  );
};

export default function App() {
  return (
    <MobileAppProvider>
      <MobileAppShell />
    </MobileAppProvider>
  );
}

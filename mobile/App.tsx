import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MobileAppProvider, useMobileApp } from './src/context/MobileAppContext';
import { RootNavigator } from './src/navigation/RootNavigator';

class MobileErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: '#F8FAFC', gap: 12 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#0B1F3A' }}>AquaPure Recovery</Text>
          <Text style={{ fontSize: 13, color: '#475569', textAlign: 'center' }}>{this.state.message}</Text>
          <Pressable
            onPress={() => this.setState({ hasError: false, message: '' })}
            style={{ backgroundColor: '#0284C7', paddingHorizontal: 18, paddingVertical: 12, borderRadius: 10 }}
          >
            <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>Reload Screen</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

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
    <SafeAreaProvider>
      <MobileErrorBoundary>
        <MobileAppProvider>
          <MobileAppShell />
        </MobileAppProvider>
      </MobileErrorBoundary>
    </SafeAreaProvider>
  );
}

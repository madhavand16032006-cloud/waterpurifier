import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Home, Package, User, Wrench } from 'lucide-react-native';
import {
  CustomerAccountScreen,
  CustomerHomeScreen,
  CustomerOrdersScreen,
  OnboardingScreen,
  ServiceMapScreen,
} from '../screens/customer/CustomerScreens';
import { DealerWholesaleScreen } from '../screens/dealer/DealerScreens';
import { COLORS } from '../theme/tokens';

const Tab = createBottomTabNavigator();

export const RootNavigator: React.FC = () => {
  const [onboarded, setOnboarded] = useState(false);
  const [dealerMode, setDealerMode] = useState(false);

  if (!onboarded) {
    return <OnboardingScreen onContinue={() => setOnboarded(true)} />;
  }

  if (dealerMode) {
    return <DealerWholesaleScreen onBackToCustomer={() => setDealerMode(false)} />;
  }

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: COLORS.navy,
          tabBarInactiveTintColor: COLORS.textMuted,
        }}
      >
        <Tab.Screen
          name="Store"
          options={{ tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }}
        >
          {() => <CustomerHomeScreen onSelectProduct={() => {}} />}
        </Tab.Screen>
        <Tab.Screen
          name="Service"
          component={ServiceMapScreen}
          options={{ tabBarIcon: ({ color, size }) => <Wrench color={color} size={size} /> }}
        />
        <Tab.Screen
          name="Orders"
          component={CustomerOrdersScreen}
          options={{ tabBarIcon: ({ color, size }) => <Package color={color} size={size} /> }}
        />
        <Tab.Screen
          name="Account"
          options={{ tabBarIcon: ({ color, size }) => <User color={color} size={size} /> }}
        >
          {() => <CustomerAccountScreen onSwitchToDealer={() => setDealerMode(true)} />}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
};

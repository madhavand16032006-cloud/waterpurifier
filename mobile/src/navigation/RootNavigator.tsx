import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Home, Package, ShoppingCart, User, Wrench } from 'lucide-react-native';
import { useMobileApp } from '../context/MobileAppContext';
import { MobileAdminScreen } from '../screens/admin/MobileAdminScreen';
import {
  CustomerAccountScreen,
  CustomerCartScreen,
  CustomerHomeScreen,
  CustomerOrdersScreen,
  OnboardingScreen,
  ServiceMapScreen,
} from '../screens/customer/CustomerScreens';
import { DealerWholesaleScreen } from '../screens/dealer/DealerScreens';

const Tab = createBottomTabNavigator();

export const RootNavigator: React.FC = () => {
  const { customerCart, colors, isAdmin, firebaseUser } = useMobileApp();
  const insets = useSafeAreaInsets();
  const [onboarded, setOnboarded] = useState(false);
  const [dealerMode, setDealerMode] = useState(false);
  const [adminMode, setAdminMode] = useState(false);

  useEffect(() => {
    if (!firebaseUser || !isAdmin) {
      setAdminMode(false);
    }
  }, [firebaseUser, isAdmin]);

  const cartCount = customerCart.reduce((acc, item) => acc + item.quantity, 0);

  if (!onboarded) {
    return (
      <OnboardingScreen
        isAdmin={isAdmin}
        onContinueCustomer={() => {
          setDealerMode(false);
          setAdminMode(false);
          setOnboarded(true);
        }}
        onContinueDealer={() => {
          setAdminMode(false);
          setDealerMode(true);
          setOnboarded(true);
        }}
        onContinueAdmin={() => {
          setDealerMode(false);
          setAdminMode(true);
          setOnboarded(true);
        }}
      />
    );
  }

  if (adminMode && isAdmin) {
    return <MobileAdminScreen onBackToStore={() => setAdminMode(false)} />;
  }

  if (dealerMode) {
    return <DealerWholesaleScreen onBackToCustomer={() => setDealerMode(false)} />;
  }

  const bottomPad = Math.max(insets.bottom, 10);

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.aqua,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '700',
          },
          tabBarStyle: {
            backgroundColor: colors.card,
            borderTopColor: colors.border,
            height: 60 + bottomPad,
            paddingTop: 7,
            paddingBottom: bottomPad,
          },
        }}
      >
        <Tab.Screen
          name="Store"
          options={{ tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }}
        >
          {({ navigation }) => (
            <CustomerHomeScreen onGoToCart={() => navigation.navigate('Cart')} />
          )}
        </Tab.Screen>
        <Tab.Screen
          name="Cart"
          options={{
            tabBarBadge: cartCount > 0 ? cartCount : undefined,
            tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} />,
          }}
        >
          {({ navigation }) => (
            <CustomerCartScreen
              onOrderSuccess={() => navigation.navigate('Orders')}
              onGoStore={() => navigation.navigate('Store')}
            />
          )}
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
          {() => (
            <CustomerAccountScreen
              onSwitchToDealer={() => setDealerMode(true)}
              onSwitchToAdmin={() => setAdminMode(true)}
            />
          )}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
};

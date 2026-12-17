import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { AlertsScreen } from '../screens/AlertsScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { NavigationScreen } from '../navigation3d/NavigationScreen';
import type { Route } from '../api/types';
import type { VehicleId } from '../vehicles/vehicles';
import { MapScreen } from '../screens/MapScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { colors, font } from '../theme/tokens';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

function AppTabs() {
  return (
    <Tabs.Navigator screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.route, tabBarInactiveTintColor: colors.inkSoft,
      tabBarLabelStyle: { fontFamily: font.bold, fontSize: 13 }, tabBarStyle: { height: 64, paddingBottom: 8 },
    }}>
      <Tabs.Screen name="Mapa" options={{ tabBarButtonTestID: 'tab-map' }}>
        {({ navigation }) => (
          <MapScreen onStartNavigation={(route, vehicle) => navigation.getParent()?.navigate('Navegacion', { route, vehicle })} />
        )}
      </Tabs.Screen>
      <Tabs.Screen name="Avisos" component={AlertsScreen} options={{ tabBarButtonTestID: 'tab-alerts' }} />
      <Tabs.Screen name="Perfil" component={ProfileScreen} options={{ tabBarButtonTestID: 'tab-profile' }} />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const { token, ready } = useAuth();
  if (!ready) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={colors.route} /></View>;
  }
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token ? (
        <>
          <Stack.Screen name="App" component={AppTabs} />
          <Stack.Screen name="Navegacion" options={{ animation: 'fade', gestureEnabled: false }}>
            {({ navigation, route }) => (
              <NavigationScreen {...(route.params as { route: Route; vehicle?: VehicleId })} onExit={() => navigation.goBack()} />
            )}
          </Stack.Screen>
        </>
      ) : (
        <>
          <Stack.Screen name="Login">{({ navigation }) => <LoginScreen onRegister={() => navigation.navigate('Registro')} />}</Stack.Screen>
          <Stack.Screen name="Registro">{({ navigation }) => <RegisterScreen onBack={() => navigation.goBack()} />}</Stack.Screen>
        </>
      )}
    </Stack.Navigator>
  );
}

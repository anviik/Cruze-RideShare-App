import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from '../../screens/HomeScreen';
import TripDetailScreen from '../../screens/TripDetailScreen';
import DriverDashboardScreen from '../../screens/DriverDashboardScreen';
import RatingScreen from '../../screens/RatingScreen';

export type HomeStackParamList = {
  Home: undefined;
  TripDetail: { tripId: string };
  DriverDashboard: undefined;
  Rating: { tripId: string; driverId: string; driverName: string };
};

const Stack = createNativeStackNavigator<HomeStackParamList>();

export default function HomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerTintColor: '#1e40af' }}>
      <Stack.Screen name="Home" component={HomeScreen} options={{ title: 'Cruze' }} />
      <Stack.Screen name="TripDetail" component={TripDetailScreen} options={{ title: 'Trip Details' }} />
      <Stack.Screen name="DriverDashboard" component={DriverDashboardScreen} options={{ title: 'Driver Dashboard' }} />
      <Stack.Screen name="Rating" component={RatingScreen} options={{ title: 'Rate Your Driver' }} />
    </Stack.Navigator>
  );
}

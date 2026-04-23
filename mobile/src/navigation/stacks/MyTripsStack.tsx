import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import MyTripsScreen from '../../screens/MyTripsScreen';
import TripDetailScreen from '../../screens/TripDetailScreen';
import RatingScreen from '../../screens/RatingScreen';

export type MyTripsStackParamList = {
  MyTrips: undefined;
  TripDetail: { tripId: string };
  Rating: { tripId: string; driverId: string; driverName: string };
};

const Stack = createNativeStackNavigator<MyTripsStackParamList>();

export default function MyTripsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerTintColor: '#1e40af' }}>
      <Stack.Screen name="MyTrips" component={MyTripsScreen} options={{ title: 'My Trips' }} />
      <Stack.Screen name="TripDetail" component={TripDetailScreen} options={{ title: 'Trip Details' }} />
      <Stack.Screen name="Rating" component={RatingScreen} options={{ title: 'Rate Your Driver' }} />
    </Stack.Navigator>
  );
}

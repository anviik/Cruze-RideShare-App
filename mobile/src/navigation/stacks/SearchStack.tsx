import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SearchScreen from '../../screens/SearchScreen';
import TripDetailScreen from '../../screens/TripDetailScreen';
import RatingScreen from '../../screens/RatingScreen';

export type SearchStackParamList = {
  Search: undefined;
  TripDetail: { tripId: string };
  Rating: { tripId: string; driverId: string; driverName: string };
};

const Stack = createNativeStackNavigator<SearchStackParamList>();

export default function SearchStack() {
  return (
    <Stack.Navigator screenOptions={{ headerTintColor: '#1e40af' }}>
      <Stack.Screen name="Search" component={SearchScreen} options={{ title: 'Find a Ride' }} />
      <Stack.Screen name="TripDetail" component={TripDetailScreen} options={{ title: 'Trip Details' }} />
      <Stack.Screen name="Rating" component={RatingScreen} options={{ title: 'Rate Your Driver' }} />
    </Stack.Navigator>
  );
}

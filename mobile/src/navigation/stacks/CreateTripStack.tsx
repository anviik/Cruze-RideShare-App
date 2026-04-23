import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import CreateTripScreen from '../../screens/CreateTripScreen';

export type CreateTripStackParamList = {
  CreateTrip: undefined;
};

const Stack = createNativeStackNavigator<CreateTripStackParamList>();

export default function CreateTripStack() {
  return (
    <Stack.Navigator screenOptions={{ headerTintColor: '#1e40af' }}>
      <Stack.Screen name="CreateTrip" component={CreateTripScreen} options={{ title: 'Post a Ride' }} />
    </Stack.Navigator>
  );
}

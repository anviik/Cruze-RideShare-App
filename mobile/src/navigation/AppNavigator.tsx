import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import AuthNavigator from './AuthNavigator';
import TabNavigator from './TabNavigator';

export default function AppNavigator() {
  const { session, profile, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' }}>
        <ActivityIndicator size="large" color="#1e40af" />
      </View>
    );
  }

  // User is logged in but hasn't picked a role yet → show onboarding
  const needsOnboarding = session && (!profile?.role);

  return (
    <NavigationContainer>
      {!session || needsOnboarding ? (
        <AuthNavigator />
      ) : (
        <TabNavigator />
      )}
    </NavigationContainer>
  );
}

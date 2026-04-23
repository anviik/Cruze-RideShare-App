import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';

// Stacks
import HomeStack from './stacks/HomeStack';
import SearchStack from './stacks/SearchStack';
import CreateTripStack from './stacks/CreateTripStack';
import MyTripsStack from './stacks/MyTripsStack';
import ProfileStack from './stacks/ProfileStack';

export type TabParamList = {
  HomeTab: undefined;
  SearchTab: undefined;
  CreateTripTab: undefined;
  MyTripsTab: undefined;
  ProfileTab: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

const BLUE = '#1e40af';

export default function TabNavigator() {
  const { profile } = useAuth();
  const isDriver = profile?.role === 'driver';

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: BLUE,
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: { paddingBottom: 4, height: 60 },
        tabBarIcon: ({ color, size, focused }) => {
          const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
            HomeTab: focused ? 'home' : 'home-outline',
            SearchTab: focused ? 'search' : 'search-outline',
            CreateTripTab: focused ? 'add-circle' : 'add-circle-outline',
            MyTripsTab: focused ? 'car' : 'car-outline',
            ProfileTab: focused ? 'person' : 'person-outline',
          };
          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="HomeTab" component={HomeStack} options={{ title: 'Home' }} />
      {!isDriver && (
        <Tab.Screen name="SearchTab" component={SearchStack} options={{ title: 'Search' }} />
      )}
      {isDriver && (
        <Tab.Screen
          name="CreateTripTab"
          component={CreateTripStack}
          options={{ title: 'Post Ride' }}
        />
      )}
      <Tab.Screen name="MyTripsTab" component={MyTripsStack} options={{ title: 'My Trips' }} />
      <Tab.Screen name="ProfileTab" component={ProfileStack} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

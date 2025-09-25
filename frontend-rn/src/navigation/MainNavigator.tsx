import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { PrayerScreen } from '../screens/prayer/PrayerScreen';
import { ReflectScreen } from '../screens/reflect/ReflectScreen';
import { ChurchScreen } from '../screens/church/ChurchScreen';
import { BibleScreen } from '../screens/bible/BibleScreen';

const Tab = createBottomTabNavigator();

export const MainNavigator = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          let iconName: keyof typeof Ionicons.glyphMap;

          if (route.name === 'Prayer') {
            iconName = focused ? 'heart' : 'heart-outline';
          } else if (route.name === 'Reflect') {
            iconName = focused ? 'sparkles' : 'sparkles-outline';
          } else if (route.name === 'Church') {
            iconName = focused ? 'church' : 'church-outline';
          } else if (route.name === 'Bible') {
            iconName = focused ? 'book' : 'book-outline';
          } else {
            iconName = 'help-outline';
          }

          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#2E7D32', // Your green theme color
        tabBarInactiveTintColor: 'gray',
        headerShown: false,
      })}
    >
      <Tab.Screen name="Prayer" component={PrayerScreen} />
      <Tab.Screen name="Reflect" component={ReflectScreen} />
      <Tab.Screen name="Church" component={ChurchScreen} />
      <Tab.Screen name="Bible" component={BibleScreen} />
    </Tab.Navigator>
  );
};

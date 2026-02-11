import React from 'react';
import { View, ActivityIndicator } from 'react-native'; // <--- Importamos esto
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';

// Tus pantallas
import HomeScreen from './screens/HomeScreen';
import TimelineScreen from './screens/TimelineScreen';
import MessagesScreen from './screens/MessagesScreen';
import SettingsScreen from './screens/SettingsScreen';

const Tab = createBottomTabNavigator();

const prefix = Linking.createURL('/');

export default function App() {
  
  const linking = {
    prefixes: [prefix, 'noviaapp://'],
    config: {
      screens: {
        Home: 'home',
        Timeline: 'history',
        Messages: 'messages',
        Settings: 'settings',
      },
    },
  };

  // PANTALLA DE CARGA SIMPLE (Para evitar el error)
  const renderLoading = () => (
    <View style={{flex: 1, justifyContent: 'center', alignItems: 'center'}}>
      <ActivityIndicator size="large" color="#e91e63" />
    </View>
  );

  return (
    // CAMBIO AQUÍ: fallback={renderLoading()} en lugar de <HomeScreen />
    <NavigationContainer linking={linking} fallback={renderLoading()}>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: '#e91e63',
          tabBarInactiveTintColor: 'gray',
          tabBarIcon: ({ focused, color, size }) => {
            let iconName;

            if (route.name === 'Home') {
              iconName = focused ? 'heart' : 'heart-outline';
            } else if (route.name === 'Timeline') {
              iconName = focused ? 'time' : 'time-outline';
            } else if (route.name === 'Messages') {
              iconName = focused ? 'chatbubbles' : 'chatbubbles-outline';
            } else if (route.name === 'Settings') {
              iconName = focused ? 'settings' : 'settings-outline';
            }

            return <Ionicons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen 
          name="Home" 
          component={HomeScreen} 
          options={{ title: 'Inicio' }} 
        />
        <Tab.Screen 
          name="Timeline" 
          component={TimelineScreen} 
          options={{ title: 'Historial' }} 
        />
        <Tab.Screen 
          name="Messages" 
          component={MessagesScreen} 
          options={{ title: 'Chat' }} 
        />
        <Tab.Screen 
          name="Settings" 
          component={SettingsScreen} 
          options={{ title: 'Ajustes' }} 
        />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
import React, { useEffect } from 'react';
import * as Linking from 'expo-linking';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Alert } from 'react-native';

// Tus pantallas
import HomeScreen from './screens/HomeScreen';
import TimelineScreen from './screens/TimelineScreen';
import MessagesScreen from './screens/MessagesScreen';
import SettingsScreen from './screens/SettingsScreen';

const Tab = createBottomTabNavigator();

// Configuración del prefijo para Deep Linking
const prefix = Linking.createURL('/');

export default function App() {
  const url = Linking.useURL();

  useEffect(() => {
    if (url) {
      handleDeepLink(url);
    }
  }, [url]);

  const handleDeepLink = (url) => {
    const { hostname, path, queryParams } = Linking.parse(url);
    
    console.log(`Link detectado! Host: ${hostname}, Path: ${path}, Params:`, queryParams);

    // Ejemplo: noviaapp://request?from=Alex
    if (path === 'request' || hostname === 'request') {
      const sender = queryParams?.from || 'Alguien';
      Alert.alert(
        "¡Nueva Petición! ❤️",
        `${sender} quiere que seáis novios intermitentes. ¿Aceptas?`,
        [
          { text: "Ahora no...", style: "cancel" },
          { text: "¡SÍ! 😍", onPress: () => console.log("Aceptado vía Link") }
        ]
      );
    }
  };

  const linking = {
    prefixes: [prefix, 'noviaapp://'],
    config: {
      screens: {
        '💑 Inicio': 'home',
        '🕓 Historial': 'history',
        '💌 Mensajes': 'messages',
        '⚙️ Ajustes': 'settings',
      },
    },
  };

  return (
    <NavigationContainer linking={linking} fallback={<HomeScreen />}>
      <Tab.Navigator screenOptions={{ headerShown: false }}>
        <Tab.Screen name="💑 Inicio" component={HomeScreen} />
        <Tab.Screen name="🕓 Historial" component={TimelineScreen} />
        <Tab.Screen name="💌 Mensajes" component={MessagesScreen} />
        <Tab.Screen name="⚙️ Ajustes" component={SettingsScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
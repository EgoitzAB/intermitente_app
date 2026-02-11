import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Share, Alert } from 'react-native';
import * as Animatable from 'react-native-animatable';
import * as Linking from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native'; // <--- IMPORTANTE: Navegación
import { apiFetch } from '../src/api/client';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import CryptoJS from "crypto-js";
import { getTheme, MODES } from '../src/utils/modes'; // <--- IMPORTANTE: Tu archivo de modos

export default function HomeScreen() {
  const navigation = useNavigation(); // Para poder ir a Ajustes
  const [status, setStatus] = useState('WAITING');
  const [pairId, setPairId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentMode, setCurrentMode] = useState(MODES.INTERMITTENT); // Estado del Modo
  
  const heartScale = useSharedValue(0);

  // Cargar datos y MODO al entrar
  useFocusEffect(
    useCallback(() => {
      const loadAll = async () => {
        try {
          const pid = await AsyncStorage.getItem('pair_id');
          const st = await AsyncStorage.getItem('current_status');
          const mode = await AsyncStorage.getItem('app_mode'); // Cargamos el modo
          
          if (pid) setPairId(pid);
          if (st) setStatus(st);
          if (mode) setCurrentMode(mode);
          
        } catch (e) { console.error(e); } 
        finally { setLoading(false); }
      };
      loadAll();
    }, [])
  );

  useEffect(() => {
    const subscription = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => { if (url) handleDeepLink({ url }); });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!pairId) return;
    const interval = setInterval(() => { syncWithServer(); }, 3000);
    return () => clearInterval(interval);
  }, [pairId]);

  // --- OBTENEMOS EL TEMA ACTUAL ---
  const theme = getTheme(currentMode); 

  const handleDeepLink = async ({ url }) => {
    const { queryParams } = Linking.parse(url);
    if (queryParams?.pair_id && queryParams?.key) {
      await AsyncStorage.setItem('pair_id', queryParams.pair_id);
      await AsyncStorage.setItem('secret_key', queryParams.key);
      setPairId(queryParams.pair_id);
      try {
        await apiFetch('/status/update', {
            method: 'POST',
            body: JSON.stringify({ pair_id: queryParams.pair_id, action: 'reset' })
        });
        setStatus('FRIENDS');
        await AsyncStorage.setItem('current_status', 'FRIENDS');
        Alert.alert("✅ Conectado", "Ya podéis hablar.");
      } catch (e) { Alert.alert("Error", "Fallo de red."); }
    }
  };

  const syncWithServer = async (overrideId = null) => {
    const id = overrideId || pairId;
    if (!id) return;
    try {
      const data = await apiFetch(`/status/${id}`);
      if (data.state && data.state !== status) {
        setStatus(data.state);
        await AsyncStorage.setItem('current_status', data.state);
      }
      // (Lógica de mensajes omitida por brevedad, es igual que antes)
    } catch (err) { /* Offline */ }
  };

  const handleAction = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    // CASO 1: Crear enlace
    if (!pairId) {
      const newId = uuidv4();
      const secretKey = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
      setPairId(newId);
      setStatus('WAITING');
      await AsyncStorage.setItem('pair_id', newId);
      await AsyncStorage.setItem('secret_key', secretKey);
      await AsyncStorage.setItem('current_status', 'WAITING');
      try {
        await apiFetch('/status/update', {
          method: 'POST',
          body: JSON.stringify({ pair_id: newId, action: 'wait' }),
        });
      } catch (e) {}
      const link = Linking.createURL('invite', { queryParams: { pair_id: newId, key: secretKey } });
      await Share.share({ message: link, url: link });
      return;
    }

    // CASO 2: Reenviar
    if (status === 'WAITING') {
        const secretKey = await AsyncStorage.getItem('secret_key');
        const link = Linking.createURL('invite', { queryParams: { pair_id: pairId, key: secretKey } });
        await Share.share({ message: link, url: link });
        return;
    }

    // CASO 3: Cambiar estado
    let action = '';
    if (status === 'FRIENDS') action = 'request';
    else if (status === 'PENDING') action = 'accept';
    else if (status === 'COUPLE') action = 'reset';

    if (action) {
        try {
          const response = await apiFetch('/status/update', {
            method: 'POST',
            body: JSON.stringify({ pair_id: pairId, action }),
          });
          setStatus(response.state);
          await AsyncStorage.setItem('current_status', response.state);
        } catch (e) {}
    }
    heartScale.value = withSpring(1, { damping: 5 });
    setTimeout(() => { heartScale.value = withSpring(0); }, 500);
  };

  const animatedHeartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  if (loading) return <ActivityIndicator style={{flex:1}} size="large" color="#e91e63" />;

  return (
    // 1. APLICAMOS LOS COLORES DEL TEMA AQUÍ
    <LinearGradient colors={theme.colors} style={styles.container}>
      

      {/* 3. EMOJI DEL TEMA (Corazón, Fuego, Pesa...) */}
      <Animated.Text style={[styles.heart, animatedHeartStyle]}>{theme.emoji}</Animated.Text>
      
      <Animatable.Text animation="bounceIn" style={styles.emoji}>
        {status === 'COUPLE' ? "😍" : 
         status === 'PENDING' ? "⏳" : 
         status === 'WAITING' ? "🔗" : "🙂"}
      </Animatable.Text>

      {/* 4. TEXTOS DINÁMICOS SEGÚN EL MODO */}
      <Text style={[styles.statusText, {color: theme.primary}]}>
        {status === 'COUPLE' && `¡${theme.name}!`} 
        {status === 'PENDING' && "Esperando respuesta..."}
        {status === 'WAITING' && "Esperando conexión..."}
        {status === 'FRIENDS' && "Solo Amigos"}
      </Text>

      {/* 5. BOTÓN CON LOS TEXTOS DEL TEMA */}
      <TouchableOpacity style={[styles.button, {backgroundColor: theme.primary}]} onPress={handleAction}>
        <Text style={styles.buttonText}>
          {!pairId ? "🔗 Crear Enlace Seguro" : 
           status === 'WAITING' ? "📤 Reenviar Enlace" :
           status === 'FRIENDS' ? theme.buttonReq :   // Ej: "¿Entrenamos?"
           status === 'PENDING' ? theme.buttonAcc :   // Ej: "Aceptar"
           theme.buttonReset}                         // Ej: "Descanso"
        </Text>
      </TouchableOpacity>

    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emoji: { fontSize: 100, marginBottom: 20 },
  statusText: { fontSize: 28, marginBottom: 40, fontWeight: 'bold', textAlign:'center', textShadowColor: 'rgba(255, 255, 255, 0.5)', textShadowOffset: {width: 1, height: 1}, textShadowRadius: 10 },
  button: { paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, elevation: 5 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  heart: { position: 'absolute', top: 100, fontSize: 60 },
  
});
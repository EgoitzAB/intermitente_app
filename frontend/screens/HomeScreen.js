import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Share, Alert } from 'react-native';
import * as Animatable from 'react-native-animatable';
import * as Linking from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiFetch } from '../src/api/client';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

export default function HomeScreen() {
  const [status, setStatus] = useState('FRIENDS');
  const [pairId, setPairId] = useState(null);
  const [loading, setLoading] = useState(true);
  const heartScale = useSharedValue(0);

  useEffect(() => {
    loadLocalData();
    const subscription = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => {
      if (url) handleDeepLink({ url });
    });
    return () => subscription.remove();
  }, []);

  // Polling para actualizar si el otro acepta
  useEffect(() => {
    if (!pairId) return;
    const interval = setInterval(syncWithServer, 5000);
    return () => clearInterval(interval);
  }, [pairId]);

  const loadLocalData = async () => {
    try {
      const storedPairId = await AsyncStorage.getItem('pair_id');
      const storedStatus = await AsyncStorage.getItem('current_status');
      if (storedPairId) setPairId(storedPairId);
      if (storedStatus) setStatus(storedStatus);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDeepLink = async ({ url }) => {
    const { queryParams } = Linking.parse(url);
    if (queryParams?.pair_id) {
      await AsyncStorage.setItem('pair_id', queryParams.pair_id);
      setPairId(queryParams.pair_id);
      syncWithServer(queryParams.pair_id);
      Alert.alert("¡Conectado!", "Te has vinculado correctamente.");
    }
  };

  const syncWithServer = async (overrideId = null) => {
    const idToUse = overrideId || pairId;
    if (!idToUse) return;

    try {
      const data = await apiFetch(`/status/${idToUse}`);
      if (data.state && data.state !== status) {
        setStatus(data.state);
        await AsyncStorage.setItem('current_status', data.state);
        // Guardamos cambios que vengan del servidor (ej: ella aceptó)
        saveToHistory(data.state);
      }
    } catch (err) {
      // Fail silently
    }
  };

  // ✅ FUNCIÓN CLAVE PARA EL HISTORIAL
  const saveToHistory = async (newState) => {
    const newEntry = { state: newState, date: new Date().toISOString() };
    try {
      const existing = await AsyncStorage.getItem('history');
      const history = existing ? JSON.parse(existing) : [];
      // Evitamos duplicados consecutivos
      if (history.length > 0 && history[0].state === newState) return;
      
      const updatedHistory = [newEntry, ...history];
      await AsyncStorage.setItem('history', JSON.stringify(updatedHistory));
    } catch (e) {
      console.error("Error guardando historial", e);
    }
  };

  const handleAction = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    if (!pairId) {
      const newId = uuidv4();
      setPairId(newId);
      await AsyncStorage.setItem('pair_id', newId);
      const link = Linking.createURL('invite', { queryParams: { pair_id: newId } });
      await Share.share({ message: `Descarga la app y sé mi novia intermitente: ${link}` });
      return;
    }

    let action = '';
    if (status === 'FRIENDS') action = 'request';
    else if (status === 'PENDING') action = 'accept';
    else if (status === 'COUPLE') action = 'reset';

    try {
      const response = await apiFetch('/status/update', {
        method: 'POST',
        body: JSON.stringify({ pair_id: pairId, action }),
      });
      
      setStatus(response.state);
      await AsyncStorage.setItem('current_status', response.state);
      
      // ✅ AQUÍ ESTABA EL ERROR: Ahora guardamos explícitamente la acción
      await saveToHistory(response.state);

      if (action === 'request') {
        const link = Linking.createURL('invite', { queryParams: { pair_id: pairId } });
        await Share.share({ message: `¡He enviado una petición! Acepta aquí: ${link}` });
      }

    } catch (e) {
      Alert.alert("Error", "No se pudo conectar con el servidor");
    }

    heartScale.value = withSpring(1, { damping: 5 });
    setTimeout(() => { heartScale.value = withSpring(0); }, 500);
  };

  const animatedHeartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  if (loading) return <ActivityIndicator style={{flex:1}} size="large" color="#e91e63" />;

  return (
    <LinearGradient colors={['#ffe4ec', '#f8bbd0']} style={styles.container}>
      <Animated.Text style={[styles.heart, animatedHeartStyle]}>❤️</Animated.Text>
      <Animatable.Text animation="bounceIn" style={styles.emoji}>
        {status === 'COUPLE' ? "😍" : status === 'PENDING' ? "⏳" : "🙂"}
      </Animatable.Text>
      <Text style={styles.statusText}>
        {status === 'COUPLE' && "¡Sois Novios! 💖"}
        {status === 'PENDING' && "Esperando respuesta..."}
        {status === 'FRIENDS' && "Sois Amigos"}
      </Text>
      <TouchableOpacity style={styles.button} onPress={handleAction}>
        <Text style={styles.buttonText}>
          {!pairId ? "🔗 Crear Enlace" : 
           status === 'FRIENDS' ? "¡Haz que sea tu novia!" : 
           status === 'PENDING' ? "Aceptar / Reenviar" : 
           "Romper Relación 💔"}
        </Text>
      </TouchableOpacity>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emoji: { fontSize: 100, marginBottom: 20 },
  statusText: { fontSize: 24, marginBottom: 40, color: '#880e4f', fontWeight: 'bold' },
  button: { backgroundColor: '#e91e63', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, elevation: 5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  heart: { position: 'absolute', top: 100, fontSize: 60 },
});
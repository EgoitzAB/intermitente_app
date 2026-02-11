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
import CryptoJS from "crypto-js";

export default function HomeScreen() {
  const [status, setStatus] = useState('WAITING');
  const [pairId, setPairId] = useState(null);
  const [loading, setLoading] = useState(true);
  const heartScale = useSharedValue(0);

  useEffect(() => {
    loadLocalData();
    const subscription = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => { if (url) handleDeepLink({ url }); });
    return () => subscription.remove();
  }, []);

  // Polling cada 3 segundos
  useEffect(() => {
    if (!pairId) return;
    const interval = setInterval(() => { syncWithServer(); }, 3000);
    return () => clearInterval(interval);
  }, [pairId]);

  const loadLocalData = async () => {
    try {
      const pid = await AsyncStorage.getItem('pair_id');
      const st = await AsyncStorage.getItem('current_status');
      if (pid) setPairId(pid);
      if (st) setStatus(st);
    } catch (e) { console.error(e); } 
    finally { setLoading(false); }
  };

  const handleDeepLink = async ({ url }) => {
    const { queryParams } = Linking.parse(url);
    if (queryParams?.pair_id && queryParams?.key) {
      await AsyncStorage.setItem('pair_id', queryParams.pair_id);
      await AsyncStorage.setItem('secret_key', queryParams.key);
      setPairId(queryParams.pair_id);
      
      // Al unirse, reseteamos a FRIENDS para despertar la conexión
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
      
      // 1. Sincronizar Estado
      if (data.state && data.state !== status) {
        // Si estábamos esperando y el servidor dice FRIENDS, actualizamos
        setStatus(data.state);
        await AsyncStorage.setItem('current_status', data.state);
      }

      // 2. Descargar y Descifrar Mensajes
      if (data.messages && data.messages.length > 0) {
        const secretKey = await AsyncStorage.getItem('secret_key');
        if (secretKey) {
            const decryptedMsgs = data.messages.map(m => {
              try {
                const bytes = CryptoJS.AES.decrypt(m.content, secretKey);
                const txt = bytes.toString(CryptoJS.enc.Utf8);
                // Si estamos probando solos, el mensaje vuelve como isMe: false
                return { 
                    id: Date.now() + Math.random(), 
                    text: txt || "⚠️ Error", 
                    isMe: false, // Viene del servidor = Es "del otro" (o eco)
                    date: new Date().toISOString() 
                };
              } catch (e) { return null; }
            }).filter(Boolean);
            
            if (decryptedMsgs.length > 0) {
                const existing = await AsyncStorage.getItem('chat_history');
                const chat = existing ? JSON.parse(existing) : [];
                // Ponemos los nuevos arriba
                await AsyncStorage.setItem('chat_history', JSON.stringify([...decryptedMsgs, ...chat]));
                
                // Feedback
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
        }
      }
    } catch (err) { /* Offline */ }
  };

  const handleAction = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    // --- CASO 1: Crear nuevo enlace (NO tenemos pareja) ---
    if (!pairId) {
      const newId = uuidv4();
      const secretKey = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
      
      setPairId(newId);
      setStatus('WAITING');
      await AsyncStorage.setItem('pair_id', newId);
      await AsyncStorage.setItem('secret_key', secretKey);
      await AsyncStorage.setItem('current_status', 'WAITING');

      // Avisamos al servidor
      try {
        await apiFetch('/status/update', {
          method: 'POST',
          body: JSON.stringify({ pair_id: newId, action: 'wait' }),
        });
      } catch (e) { console.log(e); }

      const link = Linking.createURL('invite', { queryParams: { pair_id: newId, key: secretKey } });
      
      // CAMBIO IMPORTANTE: Enviamos SOLO el link
      // Así puedes copiarlo y pegarlo en el navegador sin borrar texto
      await Share.share({ 
        message: link, 
        url: link, // Para iOS
        title: 'Enlace de conexión'
      });
      return;
    }

    // --- CASO 2: Reenviar enlace (Estamos ESPERANDO) ---
    if (status === 'WAITING') {
        const secretKey = await AsyncStorage.getItem('secret_key');
        const link = Linking.createURL('invite', { queryParams: { pair_id: pairId, key: secretKey } });
        
        // CAMBIO IMPORTANTE: Solo el link aquí también
        await Share.share({ 
            message: link,
            url: link,
            title: 'Enlace de conexión'
        });
        return;
    }

    // --- CASO 3: Cambiar estado (Flujo Amigos <-> Novios) ---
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
    <LinearGradient colors={['#ffe4ec', '#f8bbd0']} style={styles.container}>
      <Animated.Text style={[styles.heart, animatedHeartStyle]}>❤️</Animated.Text>
      
      <Animatable.Text animation="bounceIn" style={styles.emoji}>
        {status === 'COUPLE' ? "😍" : 
         status === 'PENDING' ? "⏳" : 
         status === 'WAITING' ? "🔗" : "🙂"}
      </Animatable.Text>

      <Text style={styles.statusText}>
        {status === 'COUPLE' && "¡Sois Novios! 💖"}
        {status === 'PENDING' && "Esperando respuesta..."}
        {status === 'WAITING' && "Esperando conexión..."}
        {status === 'FRIENDS' && "Sois Amigos"}
      </Text>

      <TouchableOpacity style={styles.button} onPress={handleAction}>
        <Text style={styles.buttonText}>
          {!pairId ? "🔗 Crear Enlace Seguro" : 
           status === 'WAITING' ? "📤 Reenviar Enlace" :
           status === 'FRIENDS' ? "¡Haz que sea tu novia!" : 
           status === 'PENDING' ? "Aceptar / Reenviar" : "Romper 💔"}
        </Text>
      </TouchableOpacity>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emoji: { fontSize: 100, marginBottom: 20 },
  statusText: { fontSize: 24, marginBottom: 40, color: '#880e4f', fontWeight: 'bold', textAlign:'center' },
  button: { backgroundColor: '#e91e63', paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, elevation: 5 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  heart: { position: 'absolute', top: 100, fontSize: 60 },
});
import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { useFocusEffect } from '@react-navigation/native';

export default function MessagesScreen() {
  const [status, setStatus] = useState(null);

  // Verificamos el estado cada vez que entras a la pantalla
  useFocusEffect(
    useCallback(() => {
      const checkStatus = async () => {
        const current = await AsyncStorage.getItem('current_status');
        // Si no hay estado guardado, asumimos que no están vinculados (null)
        setStatus(current);
      };
      checkStatus();
    }, [])
  );

  const quickMessages = [
    "¿Quedamos hoy? 🍺", 
    "Te echo de menos 🥺", 
    "Tenemos que hablar...", 
    "¿Vienes a mi casa? 🏠", 
    "Hoy invito yo 🍕"
  ];

  const sendQuickMessage = (msg) => {
    // Aquí podrías añadir la lógica para enviar notificación push real en el futuro
    Alert.alert("Mensaje enviado", `Has dicho: "${msg}"`);
  };

  const handleUnlink = () => {
    Alert.alert(
      "⚠️ ¿Romper vínculo?",
      "Se borrará todo el historial y tendréis que volver a conectaros.",
      [
        { text: "Cancelar", style: "cancel" },
        { 
          text: "Sí, borrar", style: "destructive", 
          onPress: async () => {
            try {
              await AsyncStorage.clear();
              await Updates.reloadAsync();
            } catch (e) {
              Alert.alert("Error", "No se pudo reiniciar la app");
            }
          } 
        }
      ]
    );
  };

  // ✅ LÓGICA CORREGIDA: Habilitado para Amigos Y Parejas
  // Solo se bloquea si es 'PENDING' (esperando respuesta) o null (sin vincular)
  const isEnabled = status === 'FRIENDS' || status === 'COUPLE';

  return (
    <View style={styles.container}>
      <Text style={styles.headerTitle}>💌 Mensajes Rápidos</Text>
      
      {/* Contenedor de mensajes (Opacidad si está pendiente/desvinculado) */}
      <View style={{ flex: 1, opacity: isEnabled ? 1 : 0.1 }} pointerEvents={isEnabled ? 'auto' : 'none'}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <Text style={styles.subTitle}>Toca para enviar:</Text>
          
          {quickMessages.map((msg, index) => (
            <TouchableOpacity key={index} style={styles.messageBubble} onPress={() => sendQuickMessage(msg)}>
              <Text style={styles.messageText}>{msg}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* CANDADO: Solo aparece si NO está habilitado */}
      {!isEnabled && (
        <View style={styles.lockOverlay}>
          <Text style={{fontSize: 60}}>🔒</Text>
          <Text style={styles.lockText}>
            {status === 'PENDING' 
              ? "Esperando respuesta a la petición..." 
              : "Vincula tu móvil con alguien primero"}
          </Text>
        </View>
      )}

      {/* La Zona de Peligro SIEMPRE visible para poder cancelar/desvincular */}
      <View style={styles.dangerZoneContainer}>
        <View style={styles.divider} />
        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>Zona de Peligro</Text>
          <Text style={styles.dangerDesc}>Si borras, perderás el historial.</Text>
          <TouchableOpacity style={styles.deleteButton} onPress={handleUnlink}>
            <Text style={styles.deleteButtonText}>🗑️ Desvincular y Borrar</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff0f6', paddingTop: 50 },
  headerTitle: { fontSize: 28, fontWeight: 'bold', color: '#880e4f', textAlign: 'center', marginBottom: 20 },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 20 },
  subTitle: { fontSize: 16, color: '#ad1457', marginBottom: 15, fontWeight: '600' },
  messageBubble: { backgroundColor: '#ffffff', padding: 18, borderRadius: 20, marginBottom: 12, elevation: 2, borderLeftWidth: 5, borderLeftColor: '#e91e63' },
  messageText: { fontSize: 16, color: '#4a148c' },
  
  // Estilos del bloqueo (Centrado absoluto)
  lockOverlay: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 150, // Dejamos espacio abajo para el botón de borrar
    alignItems: 'center', justifyContent: 'center',
    zIndex: 10
  },
  lockText: { 
    fontSize: 18, color: '#880e4f', fontWeight: 'bold', 
    marginTop: 10, textAlign: 'center', 
    backgroundColor: 'rgba(255,255,255,0.9)', padding: 15, borderRadius: 15, overflow: 'hidden'
  },

  // Zona Danger
  dangerZoneContainer: { padding: 20, marginTop: 'auto', backgroundColor: '#fff0f6' },
  divider: { height: 1, backgroundColor: '#f48fb1', marginBottom: 20 },
  dangerZone: { backgroundColor: '#ffebee', padding: 15, borderRadius: 15, borderWidth: 1, borderColor: '#ef9a9a' },
  dangerTitle: { fontSize: 16, fontWeight: 'bold', color: '#c62828', marginBottom: 5 },
  dangerDesc: { fontSize: 12, color: '#b71c1c', marginBottom: 10 },
  deleteButton: { backgroundColor: '#c62828', paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  deleteButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});
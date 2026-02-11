import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import { useFocusEffect } from '@react-navigation/native';
import CryptoJS from 'crypto-js';
import { apiFetch } from '../src/api/client';

export default function MessagesScreen() {
  const [status, setStatus] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [pairId, setPairId] = useState(null);

  useFocusEffect(
    useCallback(() => {
      const checkStatus = async () => {
        const current = await AsyncStorage.getItem('current_status');
        const pid = await AsyncStorage.getItem('pair_id');
        setStatus(current || 'FRIENDS');
        setPairId(pid);
      };
      checkStatus();
    }, [])
  );

  useEffect(() => {
    const loadChat = async () => {
        const stored = await AsyncStorage.getItem('chat_history');
        if (stored) setChatHistory(JSON.parse(stored));
    };
    const interval = setInterval(loadChat, 1000);
    return () => clearInterval(interval);
  }, []);

  const quickMessages = [
    "¿Quedamos hoy? 🍺", "Te echo de menos 🥺", "Tenemos que hablar...", 
    "¿Vienes a mi casa? 🏠", "Hoy invito yo 🍕"
  ];

  const sendQuickMessage = async (msg) => {
    try {
      const storedPairId = await AsyncStorage.getItem('pair_id');
      const secretKey = await AsyncStorage.getItem('secret_key');

      if (!storedPairId || !secretKey) {
        Alert.alert("Error", "Falta la vinculación o la clave.");
        return;
      }

      // Optimismo UI
      const newMessage = { 
        id: Date.now(), text: msg, isMe: true, date: new Date().toISOString(), status: 'sent' 
      };
      const updatedChat = [newMessage, ...chatHistory];
      setChatHistory(updatedChat);
      await AsyncStorage.setItem('chat_history', JSON.stringify(updatedChat));

      // Enviar Cifrado
      const encryptedText = CryptoJS.AES.encrypt(msg, secretKey).toString();
      await apiFetch('/messages/send', {
        method: 'POST',
        body: JSON.stringify({ pair_id: storedPairId, content: encryptedText, sender: 'me' })
      });

    } catch (error) {
      if (error.status === 429) Alert.alert("⛔ Buzón Lleno", "Espera a que respondan.");
      else Alert.alert("❌ Error", "Fallo de conexión.");
    }
  };

  const handleUnlink = () => {
    Alert.alert(
      "⚠️ ¿Desvincular?",
      "Se borrará el historial y la clave de cifrado.",
      [
        { text: "Cancelar", style: "cancel" },
        { 
          text: "Borrar Todo", style: "destructive", 
          onPress: async () => {
            await AsyncStorage.clear();
            await Updates.reloadAsync();
          } 
        }
      ]
    );
  };

  // Lógica de Bloqueo:
  // Habilitado si hay Pareja Y el estado es Amigos o Novios
  // Bloqueado si es NULL (sin pareja) o PENDING (esperando)
  const isEnabled = pairId && (status === 'FRIENDS' || status === 'COUPLE');
  
  // Texto del bloqueo
  const lockReason = !pairId 
    ? "Vincula tu móvil primero" 
    : "Esperando a que acepte la petición...";

  const renderItem = ({ item }) => (
    <View style={[styles.chatBubble, item.isMe ? styles.myBubble : styles.theirBubble]}>
      <Text style={[styles.chatText, item.isMe ? styles.myText : styles.theirText]}>{item.text}</Text>
      <Text style={styles.dateText}>
        {new Date(item.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
      </Text>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.container}>
      
      {/* 1. CABECERA */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Chat Seguro 🔒</Text>
      </View>

      {/* 2. LISTA DE MENSAJES */}
      <View style={styles.chatArea}>
        <FlatList
            data={chatHistory}
            renderItem={renderItem}
            keyExtractor={item => item.id.toString()}
            inverted
            contentContainerStyle={{ paddingBottom: 20 }}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>📭 Chat vacío</Text>
                <Text style={styles.emptySub}>Los mensajes se cifran de extremo a extremo.</Text>
              </View>
            }
        />
      </View>

      {/* 3. ZONA INFERIOR (CAMBIA SEGÚN ESTADO) */}
      <View style={styles.bottomSection}>
        
        {isEnabled ? (
          /* ESTADO HABILITADO: Muestra botones */
          <View>
            <Text style={styles.sectionTitle}>Mensajes Rápidos:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingVertical: 10}}>
              {quickMessages.map((msg, index) => (
                <TouchableOpacity key={index} style={styles.chip} onPress={() => sendQuickMessage(msg)}>
                  <Text style={styles.chipText}>{msg}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : (
          /* ESTADO BLOQUEADO: Muestra barra gris elegante */
          <View style={styles.lockedBar}>
            <Text style={{fontSize: 20, marginRight: 10}}>🔒</Text>
            <Text style={styles.lockedText}>{lockReason}</Text>
          </View>
        )}

        {/* 4. BOTÓN DESVINCULAR (Siempre visible pero discreto abajo) */}
        <TouchableOpacity style={styles.dangerButton} onPress={handleUnlink}>
          <Text style={styles.dangerText}>⚙️ Desvincular / Reset</Text>
        </TouchableOpacity>
      </View>

    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf2f8' }, // Fondo muy suave
  header: { paddingTop: 50, paddingBottom: 15, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#fce4ec', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#880e4f' },
  
  chatArea: { flex: 1, paddingHorizontal: 15 },
  emptyContainer: { alignItems: 'center', marginTop: 100 },
  emptyText: { fontSize: 20, color: '#ccc', marginBottom: 10 },
  emptySub: { fontSize: 12, color: '#ddd' },

  // Burbujas
  chatBubble: { padding: 12, borderRadius: 18, marginBottom: 8, maxWidth: '80%' },
  myBubble: { alignSelf: 'flex-end', backgroundColor: '#e91e63', borderBottomRightRadius: 2 },
  theirBubble: { alignSelf: 'flex-start', backgroundColor: '#fff', borderBottomLeftRadius: 2, borderWidth: 1, borderColor: '#eee' },
  chatText: { fontSize: 16 },
  myText: { color: '#fff' },
  theirText: { color: '#333' },
  dateText: { fontSize: 10, color: '#ddd', alignSelf: 'flex-end', marginTop: 4 },

  // Zona Inferior
  bottomSection: { backgroundColor: '#fff', padding: 15, borderTopWidth: 1, borderTopColor: '#eee', paddingBottom: 30 },
  sectionTitle: { fontSize: 12, color: '#888', marginBottom: 5, fontWeight: '600' },
  
  // Chips de mensajes
  chip: { backgroundColor: '#fce4ec', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 25, marginRight: 8, borderWidth: 1, borderColor: '#f8bbd0' },
  chipText: { color: '#d81b60', fontWeight: 'bold' },

  // Barra de Bloqueo (Elegante)
  lockedBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', padding: 15, borderRadius: 10, marginBottom: 10 },
  lockedText: { color: '#757575', fontWeight: '500' },

  // Botón Danger
  dangerButton: { marginTop: 15, alignItems: 'center' },
  dangerText: { color: '#ef5350', fontSize: 12, textDecorationLine: 'underline' }
});
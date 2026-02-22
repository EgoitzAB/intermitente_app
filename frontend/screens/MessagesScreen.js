import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert, FlatList, KeyboardAvoidingView, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import CryptoJS from 'crypto-js';
import { apiFetch } from '../src/api/client';

export default function MessagesScreen() {
  const [status, setStatus] = useState(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [pairId, setPairId] = useState(null);
  const [secretKey, setSecretKey] = useState(null);
  const [quickMessages, setQuickMessages] = useState([]);

  // Cargar datos al enfocar la pantalla
  useFocusEffect(
    useCallback(() => {
      const loadLocal = async () => {
        const currentStatus = await AsyncStorage.getItem('current_status');
        const pid = await AsyncStorage.getItem('active_partner_id'); // Aseguramos usar el ID activo
        const key = await AsyncStorage.getItem('secret_key');
        
        setStatus(currentStatus || 'WAITING');
        setPairId(pid);
        setSecretKey(key);

        // Cargar mensajes personalizados
        const savedMsgs = await AsyncStorage.getItem('custom_quick_messages');
        if (savedMsgs) setQuickMessages(JSON.parse(savedMsgs));
        else setQuickMessages(["¿Quedamos hoy? 🍺", "Tenemos que hablar..."]);

        // Cargar historial ESPECÍFICO de esta persona
        if (pid) {
            const storedChat = await AsyncStorage.getItem(`chat_history_${pid}`);
            if (storedChat) setChatHistory(JSON.parse(storedChat));
            else setChatHistory([]); // Limpiar si es un chat nuevo
        } else {
            setChatHistory([]); // Si no hay nadie seleccionado
        }
      };
      loadLocal();
    }, [])
  );

  // Refrescar el chat visualmente cada segundo (Polling visual)
  useEffect(() => {
    if (!pairId) return;
    const loadChat = async () => {
        const stored = await AsyncStorage.getItem(`chat_history_${pairId}`);
        if (stored) setChatHistory(JSON.parse(stored));
    };
    const interval = setInterval(loadChat, 1000);
    return () => clearInterval(interval);
  }, [pairId]);

  const sendQuickMessage = async (msg) => {
    if (!pairId || !secretKey) {
      Alert.alert("Error", "Falta vinculación o clave. Selecciona un contacto en Inicio.");
      return;
    }

    try {
      // 1. UI Optimista
      const newMessage = { 
        id: Date.now(), text: msg, isMe: true, date: new Date().toISOString(), status: 'sent' 
      };
      const updatedChat = [newMessage, ...chatHistory];
      setChatHistory(updatedChat);
      
      // Guardar en el buzón ESPECÍFICO
      await AsyncStorage.setItem(`chat_history_${pairId}`, JSON.stringify(updatedChat));

      // 2. Enviar Cifrado
      const encryptedText = CryptoJS.AES.encrypt(msg, secretKey).toString();
      await apiFetch('/messages/send', {
        method: 'POST',
        body: JSON.stringify({ pair_id: pairId, content: encryptedText, sender: 'me' })
      });

    } catch (error) {
      if (error.status === 429) Alert.alert("⛔ Buzón Lleno", "Tu pareja tiene mensajes pendientes de leer.");
      else Alert.alert("❌ Error", "Fallo de conexión.");
    }
  };

  const isEnabled = pairId && status !== 'WAITING';
  const lockReason = !pairId ? "Selecciona un contacto en Inicio" : "Esperando a que alguien se una...";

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
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Chat Seguro 🔒</Text>
      </View>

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
                <Text style={styles.emptySub}>Todo lo que digas será cifrado extremo a extremo.</Text>
              </View>
            }
        />
      </View>

      <View style={styles.bottomSection}>
        {isEnabled ? (
          <View>
            <Text style={styles.sectionTitle}>Tus Mensajes Rápidos:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingVertical: 10}}>
              {quickMessages.map((msg, index) => (
                <TouchableOpacity key={index} style={styles.chip} onPress={() => sendQuickMessage(msg)}>
                  <Text style={styles.chipText}>{msg}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.lockedBar}>
            <Text style={{fontSize: 20, marginRight: 10}}>🔒</Text>
            <Text style={styles.lockedText}>{lockReason}</Text>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// ... Estilos exactamente iguales a los que tenías antes en MessagesScreen
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf2f8' },
  header: { paddingTop: 50, paddingBottom: 15, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#fce4ec', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: '#880e4f' },
  chatArea: { flex: 1, paddingHorizontal: 15 },
  emptyContainer: { alignItems: 'center', marginTop: 100 },
  emptyText: { fontSize: 20, color: '#ccc', marginBottom: 10 },
  emptySub: { fontSize: 12, color: '#ddd' },
  chatBubble: { padding: 12, borderRadius: 18, marginBottom: 8, maxWidth: '80%' },
  myBubble: { alignSelf: 'flex-end', backgroundColor: '#e91e63', borderBottomRightRadius: 2 },
  theirBubble: { alignSelf: 'flex-start', backgroundColor: '#fff', borderBottomLeftRadius: 2, borderWidth: 1, borderColor: '#eee' },
  chatText: { fontSize: 16 },
  myText: { color: '#fff' },
  theirText: { color: '#333' },
  dateText: { fontSize: 10, color: '#ddd', alignSelf: 'flex-end', marginTop: 4 },
  bottomSection: { backgroundColor: '#fff', padding: 15, borderTopWidth: 1, borderTopColor: '#eee', paddingBottom: 30 },
  sectionTitle: { fontSize: 12, color: '#888', marginBottom: 5, fontWeight: '600' },
  chip: { backgroundColor: '#fce4ec', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 25, marginRight: 8, borderWidth: 1, borderColor: '#f8bbd0' },
  chipText: { color: '#d81b60', fontWeight: 'bold' },
  lockedBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', padding: 15, borderRadius: 10, marginBottom: 10 },
  lockedText: { color: '#757575', fontWeight: '500' }
});
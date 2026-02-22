import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { getPartners } from '../src/utils/partners';

// Traductor de estados a texto humano para el historial
const translateStatus = (status) => {
    switch(status) {
        case 'WAITING': return "🔗 Enlace de conexión creado";
        case 'FRIENDS': return "👋 Conexión establecida";
        case 'PENDING': return "⏳ Petición enviada / recibida";
        case 'COUPLE': return "❤️ Relación aceptada (Nivel subido)";
        default: return "Estado desconocido";
    }
};

export default function TimelineScreen() {
  const [historyEvents, setHistoryEvents] = useState([]);
  const [partnerName, setPartnerName] = useState("tu vínculo");

  useFocusEffect(
    useCallback(() => {
      const loadTimeline = async () => {
        const activeId = await AsyncStorage.getItem('active_partner_id');
        
        if (activeId) {
          const partnersList = await getPartners();
          const current = partnersList.find(p => p.id === activeId);
          if (current) setPartnerName(current.name);

          // Leemos la caja nueva que guarda solo los eventos de estado
          const storedTimeline = await AsyncStorage.getItem(`timeline_${activeId}`);
          if (storedTimeline) {
            setHistoryEvents(JSON.parse(storedTimeline));
          } else {
            setHistoryEvents([]);
          }
        } else {
          setHistoryEvents([]);
          setPartnerName("nadie");
        }
      };
      loadTimeline();
    }, [])
  );

  const renderItem = ({ item, index }) => (
    <View style={styles.timelineItem}>
      {/* Círculo decorativo de la línea del tiempo */}
      <View style={styles.timelineDot} />
      {/* Línea conectora (se oculta en el último elemento) */}
      {index !== historyEvents.length - 1 && <View style={styles.timelineLine} />}
      
      <View style={styles.content}>
          <Text style={styles.date}>
            {new Date(item.date).toLocaleString([], { dateStyle: 'long', timeStyle: 'short' })}
          </Text>
          <Text style={styles.message}>
            {translateStatus(item.status)}
          </Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>Línea Temporal 🕰️</Text>
      <Text style={styles.subtitle}>Tu historia con {partnerName}</Text>
      
      {historyEvents.length > 0 ? (
        <FlatList
          data={historyEvents}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={{ paddingBottom: 50, paddingLeft: 10, marginTop: 20 }}
        />
      ) : (
        <Text style={styles.emptyText}>No hay hitos registrados con {partnerName} todavía.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fdf2f8', padding: 20 },
  header: { fontSize: 28, fontWeight: 'bold', marginTop: 40, color: '#880e4f' },
  subtitle: { fontSize: 16, color: '#666', marginBottom: 20 },
  
  timelineItem: { flexDirection: 'row', marginBottom: 30, position: 'relative' },
  timelineDot: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#e91e63', zIndex: 1, marginTop: 4 },
  timelineLine: { position: 'absolute', top: 20, left: 7, width: 2, height: '150%', backgroundColor: '#f8bbd0', zIndex: 0 },
  
  content: { marginLeft: 20, flex: 1 },
  date: { fontSize: 12, color: '#999', marginBottom: 5, fontWeight: 'bold' },
  message: { fontSize: 16, color: '#333', fontWeight: '500' },
  emptyText: { textAlign: 'center', marginTop: 50, color: '#aaa', fontSize: 16 }
});
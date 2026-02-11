import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';

export default function TimelineScreen() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true); // ✅ Recuperado
  const [error, setError] = useState(null);     // ✅ Recuperado
  const [refreshing, setRefreshing] = useState(false);

  const loadHistory = async () => {
    try {
      setError(null);
      
      // Obtenemos el historial guardado en el móvil
      const storedHistory = await AsyncStorage.getItem('history');
      
      if (storedHistory) {
        // Parseamos el JSON (texto a array)
        const parsedHistory = JSON.parse(storedHistory);
        setHistory(parsedHistory);
      } else {
        setHistory([]); // Si no hay nada, array vacío
      }
    } catch (e) {
      console.error(e);
      setError("No se pudo cargar el historial local.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Se ejecuta cada vez que entras a la pestaña "Historial"
  useFocusEffect(
    useCallback(() => {
      setLoading(true); // Mostramos carga al cambiar de pestaña
      loadHistory();
    }, [])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadHistory();
  };

  const renderItem = ({ item }) => (
    <View style={styles.item}>
      <Text style={styles.date}>
        {new Date(item.date).toLocaleDateString()} - {new Date(item.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
      </Text>
      <View style={styles.row}>
        <Text style={styles.emoji}>
          {item.state === 'COUPLE' ? "💖" : 
           item.state === 'FRIENDS' ? "💔" : 
           item.state === 'PENDING' ? "📩" : "❓"}
        </Text>
        <Text style={styles.statusText}>
          {item.state === 'COUPLE' ? "Empezasteis una relación" : 
           item.state === 'FRIENDS' ? "Volvisteis a ser amigos" : 
           item.state === 'PENDING' ? "Se envió una petición" : "Estado desconocido"}
        </Text>
      </View>
    </View>
  );

  // 1. Estado de Carga
  if (loading && !refreshing) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color="#e91e63" />
        <Text style={{marginTop: 10, color: '#888'}}>Cargando recuerdos...</Text>
      </View>
    );
  }

  // 2. Estado de Error
  if (error) {
    return (
      <View style={[styles.container, styles.center]}>
        <Text style={styles.errorText}>❌ {error}</Text>
        <Text onPress={loadHistory} style={styles.retryText}>Toca para reintentar</Text>
      </View>
    );
  }

  // 3. Estado con Datos (o vacío)
  return (
    <View style={styles.container}>
      <Text style={styles.title}>🕓 Historial</Text>
      
      {history.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.empty}>Aún no hay historia que contar...</Text>
          <Text style={styles.emptySub}>Cambia vuestro estado en Inicio para ver registros aquí.</Text>
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item, index) => index.toString()}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#e91e63']} />
          }
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#fff',
    paddingTop: 50,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#880e4f',
    textAlign: 'center',
  },
  item: {
    padding: 15,
    borderLeftWidth: 4,
    borderLeftColor: '#e91e63',
    backgroundColor: '#fce4ec',
    marginBottom: 10,
    borderRadius: 8,
    elevation: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  date: {
    fontSize: 12,
    color: '#888',
    marginBottom: 5,
  },
  emoji: {
    fontSize: 20,
    marginRight: 10,
  },
  statusText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
  },
  errorText: {
    color: 'red',
    fontSize: 16,
    marginBottom: 10,
  },
  retryText: {
    color: '#e91e63',
    textDecorationLine: 'underline',
  },
  empty: {
    fontSize: 18,
    color: '#aaa',
    fontStyle: 'italic',
    marginBottom: 10,
  },
  emptySub: {
    fontSize: 14,
    color: '#ccc',
    textAlign: 'center',
    paddingHorizontal: 40,
  }
});
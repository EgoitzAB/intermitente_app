import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, Clipboard } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { MODES, getTheme } from '../src/utils/modes';
import * as Updates from 'expo-updates';

export default function SettingsScreen() {
  const [currentMode, setCurrentMode] = useState(MODES.INTERMITTENT);
  const [recoveryKey, setRecoveryKey] = useState('');
  const navigation = useNavigation();

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const mode = await AsyncStorage.getItem('app_mode');
    const pid = await AsyncStorage.getItem('pair_id');
    const secret = await AsyncStorage.getItem('secret_key');
    
    if (mode) setCurrentMode(mode);
    if (pid && secret) {
      // Creamos un "Token Único" uniendo ID y Clave
      setRecoveryKey(`${pid}|${secret}`);
    }
  };

  const changeMode = async (mode) => {
    setCurrentMode(mode);
    await AsyncStorage.setItem('app_mode', mode);
    Alert.alert("Modo cambiado", `Has activado: ${getTheme(mode).name}`);
    // Opcional: Recargar la app para aplicar cambios globales
    // Updates.reloadAsync(); 
  };

  const copyRecovery = () => {
    if (!recoveryKey) return Alert.alert("Sin datos", "Aún no estás vinculado.");
    Clipboard.setString(recoveryKey); // Nota: En React Native moderno usa expo-clipboard
    Alert.alert("Copiado", "Guarda esta clave en un lugar seguro (Notas, Password Manager). Si borras la app, úsala para volver.");
  };

  const handleHardReset = () => {
    Alert.alert(
      "🧨 Borrar TODO",
      "Esto eliminará tu identidad y mensajes. ¿Estás seguro?",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Sí, destruir", style: "destructive", onPress: async () => {
            await AsyncStorage.clear();
            Updates.reloadAsync();
        }}
      ]
    );
  };

  const theme = getTheme(currentMode);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Ajustes ⚙️</Text>

      {/* SECCIÓN 1: MODOS */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎭 Modo de Relación</Text>
        <Text style={styles.desc}>Define la personalidad de la app.</Text>
        
        {Object.values(MODES).map((mode) => (
          <TouchableOpacity 
            key={mode} 
            style={[
              styles.modeOption, 
              currentMode === mode && { borderColor: theme.primary, borderWidth: 2, backgroundColor: '#f0f0f0' }
            ]}
            onPress={() => changeMode(mode)}
          >
            <Text style={{fontSize: 24, marginRight: 10}}>{getTheme(mode).emoji}</Text>
            <View>
                <Text style={styles.modeTitle}>{getTheme(mode).name}</Text>
                <Text style={styles.modeDesc}>{getTheme(mode).text}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* SECCIÓN 2: RECUPERACIÓN */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🔐 Copia de Seguridad</Text>
        <Text style={styles.desc}>Si desinstalas la app, perderás a tu pareja. Guarda esta clave para recuperarla.</Text>
        
        <TouchableOpacity style={styles.keyBox} onPress={copyRecovery}>
            <Text style={styles.keyText}>
                {recoveryKey ? (recoveryKey.substring(0, 20) + "...") : "No vinculado"}
            </Text>
            <Text style={styles.copyLabel}>COPIAR</Text>
        </TouchableOpacity>
      </View>

      {/* SECCIÓN 3: ZONA DE PELIGRO */}
      <View style={[styles.section, { borderBottomWidth: 0 }]}>
        <Text style={[styles.sectionTitle, { color: 'red' }]}>☠️ Zona de Peligro</Text>
        <TouchableOpacity style={styles.dangerButton} onPress={handleHardReset}>
            <Text style={styles.dangerText}>Restablecer App de Fábrica</Text>
        </TouchableOpacity>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  header: { fontSize: 30, fontWeight: 'bold', marginBottom: 20, marginTop: 40, color: '#333' },
  section: { marginBottom: 30, borderBottomWidth: 1, borderBottomColor: '#eee', paddingBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 10, color: '#444' },
  desc: { color: '#666', marginBottom: 15 },
  
  modeOption: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: '#fafafa', borderRadius: 10, marginBottom: 10 },
  modeTitle: { fontWeight: 'bold', fontSize: 16 },
  modeDesc: { fontSize: 12, color: '#888' },

  keyBox: { flexDirection: 'row', backgroundColor: '#e3f2fd', padding: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'space-between' },
  keyText: { fontFamily: 'monospace', color: '#1565c0' },
  copyLabel: { fontWeight: 'bold', color: '#1565c0' },

  dangerButton: { backgroundColor: '#ffebee', padding: 15, borderRadius: 8, alignItems: 'center' },
  dangerText: { color: '#c62828', fontWeight: 'bold' }
});
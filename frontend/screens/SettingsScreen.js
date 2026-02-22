import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { MODES, getTheme } from '../src/utils/modes';
import { getPartners, updatePartnerMode, deletePartner } from '../src/utils/partners';
import { UI_STYLES, getUITheme } from '../src/utils/uiThemes';

const DEFAULT_MESSAGES = ["¿Quedamos hoy? 🍺", "Tenemos que hablar...", "Hoy invito yo 🍕"];

export default function SettingsScreen() {
  const [activePartner, setActivePartner] = useState(null);
  const [quickMessages, setQuickMessages] = useState([]);
  const [newMsg, setNewMsg] = useState("");
  const [appTheme, setAppTheme] = useState(UI_STYLES.DEFAULT);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [])
  );

  const loadSettings = async () => {
    const activeId = await AsyncStorage.getItem('active_partner_id');
    if (activeId) {
      const list = await getPartners();
      const current = list.find(p => p.id === activeId);
      if (current) setActivePartner(current);
    } else {
      setActivePartner(null);
    }

    const savedMsgs = await AsyncStorage.getItem('custom_quick_messages');
    if (savedMsgs) {
      setQuickMessages(JSON.parse(savedMsgs));
    } else {
      setQuickMessages(DEFAULT_MESSAGES);
    }

    const savedTheme = await AsyncStorage.getItem('global_ui_theme');
    if (savedTheme) setAppTheme(savedTheme);
  };

  const changeAppTheme = async (themeKey) => {
    setAppTheme(themeKey);
    await AsyncStorage.setItem('global_ui_theme', themeKey);
  };

  const changeMode = async (mode) => {
    if (!activePartner) {
        return Alert.alert("Error", "Primero selecciona a alguien en la pantalla de Inicio.");
    }
    await updatePartnerMode(activePartner.id, mode);
    setActivePartner({ ...activePartner, mode });
    Alert.alert("Modo actualizado", `Ahora ${activePartner.name} está en modo: ${getTheme(mode).name}`);
  };

  const addQuickMessage = async () => {
    if (newMsg.trim().length === 0) return;
    const updatedMsgs = [newMsg.trim(), ...quickMessages];
    setQuickMessages(updatedMsgs);
    setNewMsg("");
    await AsyncStorage.setItem('custom_quick_messages', JSON.stringify(updatedMsgs));
  };

  const removeQuickMessage = async (index) => {
    const updatedMsgs = quickMessages.filter((_, i) => i !== index);
    setQuickMessages(updatedMsgs);
    await AsyncStorage.setItem('custom_quick_messages', JSON.stringify(updatedMsgs));
  };

  // --- ZONA PELIGROSA: BORRAR UN VÍNCULO O RESETEAR ---
  const handleRemovePartner = () => {
    if (!activePartner) return;
    Alert.alert(
      "¿Borrar este Vínculo?",
      `¿Seguro que quieres borrar a ${activePartner.name}? Perderás su historial de chat.`,
      [
        { text: "Cancelar", style: "cancel" },
        { 
          text: "Borrar", style: "destructive", 
          onPress: async () => {
            await deletePartner(activePartner.id);
            await AsyncStorage.removeItem(`chat_history_${activePartner.id}`);
            await AsyncStorage.removeItem('active_partner_id');
            setActivePartner(null);
            Alert.alert("Borrado", "Vínculo eliminado correctamente.");
          }
        }
      ]
    );
  };

  const handleFactoryReset = () => {
    Alert.alert(
      "⚠️ RESETEAR APP ⚠️",
      "Esto borrará TODOS los vínculos, chats y configuraciones de tu móvil. No se puede deshacer.",
      [
        { text: "Cancelar", style: "cancel" },
        { 
          text: "Borrar Todo", style: "destructive", 
          onPress: async () => {
            await AsyncStorage.clear();
            setActivePartner(null);
            setQuickMessages(DEFAULT_MESSAGES);
            setAppTheme(UI_STYLES.DEFAULT);
            Alert.alert("App Reseteada", "Vuelve a la pantalla de Inicio para crear un nuevo enlace.");
          }
        }
      ]
    );
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.header}>Ajustes ⚙️</Text>

      {/* SECCIÓN: ESTILO VISUAL DE LA APP */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎨 Estilo Visual (Toda la app)</Text>
        <Text style={styles.desc}>Cambia cómo se ve la interfaz de inicio.</Text>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom: 10}}>
          {Object.values(UI_STYLES).map((themeKey) => {
            const themeData = getUITheme(themeKey);
            const isActive = appTheme === themeKey;
            return (
              <TouchableOpacity 
                key={themeKey} 
                style={[
                  styles.chip, 
                  { marginRight: 10, backgroundColor: isActive ? '#333' : '#f0f0f0' }
                ]}
                onPress={() => changeAppTheme(themeKey)}
              >
                <Text style={[styles.chipText, { color: isActive ? '#fff' : '#555' }]}>
                  {themeData.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* SECCIÓN 1: MODOS POR PERSONA */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎭 Modo de Relación</Text>
        {activePartner ? (
            <Text style={styles.desc}>Cambiando el modo para: {activePartner.name}</Text>
        ) : (
            <Text style={[styles.desc, {color: 'red'}]}>⚠️ Selecciona un contacto en Inicio primero.</Text>
        )}
        
        {Object.values(MODES).map((mode) => {
          const isActive = activePartner?.mode === mode || (!activePartner?.mode && mode === MODES.INTERMITTENT);
          const theme = getTheme(mode);
          return (
            <TouchableOpacity 
                key={mode} 
                style={[styles.modeOption, isActive && { borderColor: theme.primary, borderWidth: 2, backgroundColor: '#f0f0f0' }]}
                onPress={() => changeMode(mode)}
            >
                <Text style={{fontSize: 24, marginRight: 10}}>{theme.emoji}</Text>
                <View>
                    <Text style={styles.modeTitle}>{theme.name}</Text>
                    <Text style={styles.modeDesc}>{theme.text}</Text>
                </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* SECCIÓN 2: MENSAJES RÁPIDOS */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>💬 Mis Mensajes Rápidos</Text>
        <Text style={styles.desc}>Añade frases para enviarlas con un toque en el chat.</Text>
        
        <View style={styles.inputRow}>
            <TextInput 
                style={styles.input} 
                placeholder="Escribe una frase..." 
                value={newMsg} 
                onChangeText={setNewMsg}
            />
            <TouchableOpacity style={styles.addBtn} onPress={addQuickMessage}>
                <Text style={styles.addBtnText}>Añadir</Text>
            </TouchableOpacity>
        </View>

        <View style={styles.chipsContainer}>
            {quickMessages.map((msg, index) => (
                <TouchableOpacity key={index} style={styles.chipMsg} onPress={() => removeQuickMessage(index)}>
                    <Text style={styles.chipMsgText}>{msg}  ✕</Text>
                </TouchableOpacity>
            ))}
        </View>
      </View>

      {/* SECCIÓN 3: RECUPERACIÓN (RECUPERADA) */}
      {activePartner && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔑 Claves de Recuperación</Text>
          <Text style={styles.desc}>Guarda esto por si cambias de móvil. Sirve para recuperar la conexión con {activePartner.name}.</Text>
          <View style={styles.keyBox}>
            <Text style={styles.keyText} selectable={true}><Text style={{fontWeight:'bold'}}>Pair ID:</Text> {activePartner.id}</Text>
            <Text style={styles.keyText} selectable={true}><Text style={{fontWeight:'bold'}}>Secret Key:</Text> {activePartner.key}</Text>
          </View>
        </View>
      )}

      {/* SECCIÓN 4: ZONA PELIGROSA (RECUPERADA) */}
      <View style={[styles.section, { borderBottomWidth: 0, marginBottom: 50 }]}>
        <Text style={[styles.sectionTitle, { color: '#d32f2f' }]}>⚠️ Zona Peligrosa</Text>
        
        {activePartner && (
          <TouchableOpacity style={styles.dangerBtn} onPress={handleRemovePartner}>
            <Text style={styles.dangerBtnText}>Borrar a {activePartner.name}</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={[styles.dangerBtn, { backgroundColor: '#d32f2f', marginTop: 15 }]} onPress={handleFactoryReset}>
          <Text style={styles.dangerBtnText}>Resetear TODA la App</Text>
        </TouchableOpacity>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', padding: 20 },
  header: { fontSize: 30, fontWeight: 'bold', marginBottom: 20, marginTop: 40, color: '#333' },
  section: { marginBottom: 30, borderBottomWidth: 1, borderBottomColor: '#eee', paddingBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 5, color: '#444' },
  desc: { color: '#666', marginBottom: 15, fontSize: 13 },
  
  modeOption: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: '#fafafa', borderRadius: 10, marginBottom: 10 },
  modeTitle: { fontWeight: 'bold', fontSize: 16 },
  modeDesc: { fontSize: 12, color: '#888' },

  inputRow: { flexDirection: 'row', marginBottom: 15 },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingHorizontal: 15, height: 45, backgroundColor: '#fafafa' },
  addBtn: { backgroundColor: '#333', justifyContent: 'center', paddingHorizontal: 20, borderRadius: 8, marginLeft: 10 },
  addBtnText: { color: '#fff', fontWeight: 'bold' },

  chipsContainer: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#ddd' }, 
  chipText: { fontWeight: 'bold' },
  chipMsg: { backgroundColor: '#f0f0f0', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, margin: 4, borderWidth: 1, borderColor: '#ddd' }, 
  chipMsgText: { color: '#555', fontSize: 14 },

  // Estilos Recuperados
  keyBox: { backgroundColor: '#f5f5f5', padding: 15, borderRadius: 8, borderWidth: 1, borderColor: '#e0e0e0', marginTop: 10 },
  keyText: { fontSize: 12, color: '#333', marginBottom: 5, fontFamily: 'monospace' },
  dangerBtn: { backgroundColor: '#ff9800', padding: 15, borderRadius: 8, alignItems: 'center' },
  dangerBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 }
});
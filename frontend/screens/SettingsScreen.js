import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Alert, TextInput } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { MODES, getTheme, getCustomModes, addCustomMode, deleteCustomMode, EMOJI_PACKS } from '../src/utils/modes';
import { getPartners, updatePartnerMode, deletePartner, updatePartnerName } from '../src/utils/partners';
import { UI_STYLES, getUITheme } from '../src/utils/uiThemes';

export default function SettingsScreen() {
  const [activePartner, setActivePartner] = useState(null);
  const [quickMessages, setQuickMessages] = useState([]);
  const [appTheme, setAppTheme] = useState(UI_STYLES.DEFAULT);
  
  const [partnerNameInput, setPartnerNameInput] = useState("");
  const [customModes, setCustomModes] = useState([]);
  const [newModeName, setNewModeName] = useState("");
  const [newModeEmoji, setNewModeEmoji] = useState("");
  const [newMsg, setNewMsg] = useState("");
  const [selectedPack, setSelectedPack] = useState('ROMANTIC'); 

  useFocusEffect(
    useCallback(() => { loadSettings(); }, [])
  );

  const loadSettings = async () => {
    let currentMode = MODES.INTERMITTENT;
    const activeId = await AsyncStorage.getItem('active_partner_id');
    const list = await getPartners();
    
    if (activeId) {
      const current = list.find(p => p.id === activeId);
      if (current) {
        setActivePartner(current);
        setPartnerNameInput(current.name);
        currentMode = current.mode || MODES.INTERMITTENT;
      }
    } else { setActivePartner(null); }

    const savedTheme = await AsyncStorage.getItem('global_ui_theme');
    if (savedTheme) setAppTheme(savedTheme);
    
    const cModes = await getCustomModes();
    setCustomModes(cModes);

    await loadQuickMessagesForMode(currentMode, cModes);
  };

  const loadQuickMessagesForMode = async (modeId, cModes = customModes) => {
    const savedMsgs = await AsyncStorage.getItem(`quick_messages_${modeId}`);
    if (savedMsgs) {
      setQuickMessages(JSON.parse(savedMsgs));
    } else {
      const theme = getTheme(modeId, cModes);
      setQuickMessages(theme.defaultMessages || ["¡Hola! 👋", "¿Qué tal?"]);
    }
  };

  const changeMode = async (modeId) => {
    if (!activePartner) return Alert.alert("Error", "Selecciona alguien en Inicio primero.");
    await updatePartnerMode(activePartner.id, modeId);
    setActivePartner({ ...activePartner, mode: modeId });
    await loadQuickMessagesForMode(modeId); 
  };

  const addQuickMessage = async () => {
    if (newMsg.trim().length === 0) return;
    if (quickMessages.length >= 6) {
        return Alert.alert("Límite alcanzado", "Cada modo puede tener un máximo de 6 mensajes rápidos.");
    }
    const updatedMsgs = [newMsg.trim(), ...quickMessages];
    setQuickMessages(updatedMsgs);
    setNewMsg("");
    const modeId = activePartner?.mode || MODES.INTERMITTENT;
    await AsyncStorage.setItem(`quick_messages_${modeId}`, JSON.stringify(updatedMsgs));
  };

  const removeQuickMessage = async (index) => {
    const updatedMsgs = quickMessages.filter((_, i) => i !== index);
    setQuickMessages(updatedMsgs);
    const modeId = activePartner?.mode || MODES.INTERMITTENT;
    await AsyncStorage.setItem(`quick_messages_${modeId}`, JSON.stringify(updatedMsgs));
  };

  const savePartnerName = async () => {
    if (!activePartner || !partnerNameInput.trim()) return;
    await updatePartnerName(activePartner.id, partnerNameInput.trim());
    setActivePartner({...activePartner, name: partnerNameInput.trim()});
    Alert.alert("Guardado", "Nombre actualizado.");
  };

  const createCustomMode = async () => {
    if (!newModeName || !newModeEmoji) return Alert.alert("Error", "Pon un nombre y un emoji.");
    const newMode = {
        id: `custom_${Date.now()}`,
        name: newModeName.trim(),
        emoji: newModeEmoji.trim(),
        primary: '#673ab7', 
        colors: ['#9c27b0', '#512da8'],
        buttonReq: 'Conectar', buttonAcc: 'Aceptar', buttonReset: 'Desconectar',
        statusEmojis: EMOJI_PACKS[selectedPack],
        defaultMessages: ["¡Hola! 👋", "¿Qué tal?"]
    };
    const updated = await addCustomMode(newMode);
    setCustomModes(updated);
    setNewModeName(""); setNewModeEmoji("");
    Alert.alert("Éxito", "Modo creado. Ya puedes seleccionarlo.");
  };

  const handleRemoveCustomMode = async (id) => {
    const updated = await deleteCustomMode(id);
    setCustomModes(updated);
  };

  // --- ZONA PELIGROSA: BORRAR UN VÍNCULO O RESETEAR (RESTAURADO) ---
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
            await AsyncStorage.removeItem(`timeline_${activePartner.id}`);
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

      {/* 1. EDITAR NOMBRE */}
      {activePartner && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>👤 Nombre del Vínculo</Text>
          <View style={styles.inputRow}>
              <TextInput style={styles.input} value={partnerNameInput} onChangeText={setPartnerNameInput} placeholder="Ej: Gym Bro Carlos" />
              <TouchableOpacity style={styles.addBtn} onPress={savePartnerName}>
                  <Text style={styles.addBtnText}>Guardar</Text>
              </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 2. ESTILOS VISUALES */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎨 Estilo Visual (Toda la app)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {Object.values(UI_STYLES).map((themeKey) => {
            const themeData = getUITheme(themeKey);
            const isActive = appTheme === themeKey;
            return (
              <TouchableOpacity 
                key={themeKey} 
                style={[styles.chip, { backgroundColor: isActive ? '#333' : '#f0f0f0' }]}
                onPress={async () => { setAppTheme(themeKey); await AsyncStorage.setItem('global_ui_theme', themeKey); }}
              >
                <Text style={{ fontWeight:'bold', color: isActive ? '#fff' : '#555' }}>{themeData.name}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* 3. MODOS */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🎭 Modo de Relación</Text>
        <Text style={styles.desc}>Cambiando el modo para: {activePartner?.name || 'Nadie'}</Text>
        
        {[...Object.values(MODES), ...customModes.map(m=>m.id)].map((modeId) => {
          const isActive = activePartner?.mode === modeId || (!activePartner?.mode && modeId === MODES.INTERMITTENT);
          const theme = getTheme(modeId, customModes);
          const isCustom = modeId.startsWith('custom_');
          return (
            <TouchableOpacity 
                key={modeId} 
                style={[styles.modeOption, isActive && { borderColor: theme.primary, borderWidth: 2 }]}
                onPress={() => changeMode(modeId)}
            >
                <Text style={{fontSize: 24, marginRight: 10}}>{theme.emoji}</Text>
                <View style={{flex: 1}}>
                    <Text style={{fontWeight: 'bold', fontSize: 16}}>{theme.name}</Text>
                </View>
                {isCustom && (
                    <TouchableOpacity onPress={() => handleRemoveCustomMode(modeId)}>
                        <Text style={{color: 'red', fontSize: 20}}>🗑️</Text>
                    </TouchableOpacity>
                )}
            </TouchableOpacity>
          );
        })}

        {/* Creador de Modos */}
        <View style={[styles.keyBox, {marginTop: 10}]}>
            <Text style={{fontWeight:'bold', marginBottom: 10}}>➕ Crear Nuevo Modo</Text>
            <View style={{flexDirection: 'row', marginBottom: 10}}>
                <TextInput style={[styles.input, {flex: 0.3, marginRight: 5}]} placeholder="Emoji 👽" value={newModeEmoji} onChangeText={setNewModeEmoji} />
                <TextInput style={[styles.input, {flex: 0.7}]} placeholder="Nombre (Ej: Aliens)" value={newModeName} onChangeText={setNewModeName} />
            </View>
            <Text style={{fontSize: 12, marginBottom: 5}}>Elige un Pack de Reacciones:</Text>
            <View style={{flexDirection: 'row', marginBottom: 15, flexWrap: 'wrap'}}>
              {Object.keys(EMOJI_PACKS).map(packKey => (
                <TouchableOpacity 
                  key={packKey} 
                  style={[styles.chipMsg, selectedPack === packKey && {backgroundColor: '#673ab7', borderColor: '#512da8'}]}
                  onPress={() => setSelectedPack(packKey)}
                >
                  <Text style={{color: selectedPack === packKey ? '#fff' : '#555', fontSize: 12}}>
                    {EMOJI_PACKS[packKey].COUPLE} {packKey}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={[styles.addBtn, {width: '100%', paddingVertical: 10, marginLeft: 0}]} onPress={createCustomMode}>
                <Text style={[styles.addBtnText, {textAlign: 'center'}]}>Añadir Modo</Text>
            </TouchableOpacity>
        </View>
      </View>

      {/* 4. MENSAJES RÁPIDOS VINCULADOS AL MODO */}
      {activePartner && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>💬 Mis Mensajes Rápidos</Text>
          <Text style={styles.desc}>
            Para el modo <Text style={{fontWeight: 'bold'}}>{getTheme(activePartner.mode || MODES.INTERMITTENT, customModes).name}</Text> ({quickMessages.length}/6)
          </Text>
          <View style={styles.inputRow}>
              <TextInput style={styles.input} placeholder="Escribe una frase..." value={newMsg} onChangeText={setNewMsg} />
              <TouchableOpacity 
                style={[styles.addBtn, quickMessages.length >= 6 && {backgroundColor: '#ccc'}]} 
                onPress={addQuickMessage}
                disabled={quickMessages.length >= 6}
              >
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
      )}

      {/* 5. EXPLICACIÓN MEJORADA DE CLAVES (RESTAURADA) */}
      {activePartner && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>🔑 Claves de Rescate</Text>
          <Text style={styles.desc}>
            <Text style={{fontWeight: 'bold', color: '#d32f2f'}}>¡GUÁRDALAS BIEN! </Text>
            Si borras la app, pierdes el móvil o le das a "Resetear", perderás la conexión. 
            {"\n\n"}Para recuperarla, instala la app de nuevo y, en vez de crear un enlace, crea esto en tus notas y púlsalo:
            {"\n\n"}
            <Text style={{fontStyle: 'italic', color: '#007aff'}}>noviaapp://invite?pair_id={activePartner.id}&key={activePartner.key}</Text>
          </Text>
          <View style={styles.keyBox}>
            <Text style={styles.keyText} selectable={true}><Text style={{fontWeight:'bold'}}>TU_PAIR_ID:</Text> {activePartner.id}</Text>
            <Text style={styles.keyText} selectable={true}><Text style={{fontWeight:'bold'}}>TU_SECRET_KEY:</Text> {activePartner.key}</Text>
          </View>
        </View>
      )}

      {/* 6. ZONA PELIGROSA (RESTAURADA) */}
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
  desc: { color: '#666', marginBottom: 15, fontSize: 13, lineHeight: 20 },
  modeOption: { flexDirection: 'row', alignItems: 'center', padding: 15, backgroundColor: '#fafafa', borderRadius: 10, marginBottom: 10 },
  inputRow: { flexDirection: 'row', marginBottom: 15 },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingHorizontal: 15, height: 45, backgroundColor: '#fff' },
  addBtn: { backgroundColor: '#333', justifyContent: 'center', paddingHorizontal: 20, borderRadius: 8, marginLeft: 10 },
  addBtnText: { color: '#fff', fontWeight: 'bold' },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderWidth: 1, borderColor: '#ddd', marginRight: 10 }, 
  chipMsg: { backgroundColor: '#f0f0f0', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, margin: 4, borderWidth: 1, borderColor: '#ddd', flexDirection: 'row', alignItems: 'center'}, 
  chipMsgText: { color: '#555', fontSize: 14 },
  keyBox: { backgroundColor: '#f5f5f5', padding: 15, borderRadius: 8, borderWidth: 1, borderColor: '#e0e0e0', marginTop: 10 },
  keyText: { fontSize: 12, color: '#333', marginBottom: 10, fontFamily: 'monospace' },
  chipsContainer: { flexDirection: 'row', flexWrap: 'wrap' },
  dangerBtn: { backgroundColor: '#ff9800', padding: 15, borderRadius: 8, alignItems: 'center' },
  dangerBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 }
});
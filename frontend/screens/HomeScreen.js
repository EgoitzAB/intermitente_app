import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Share, Alert, ScrollView } from 'react-native';
import * as Animatable from 'react-native-animatable';
import * as Linking from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { apiFetch } from '../src/api/client';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';
import CryptoJS from "crypto-js"; // SE USA para desencriptar mensajes entrantes
import { getTheme, MODES } from '../src/utils/modes';
import { getPartners, addPartner, updatePartnerStatus } from '../src/utils/partners';
import { UI_STYLES, getUITheme } from '../src/utils/uiThemes';

export default function HomeScreen() {
  const navigation = useNavigation();
  
  // Estados de UI y Lógica
  const [status, setStatus] = useState('WAITING');
  const [pairId, setPairId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentMode, setCurrentMode] = useState(MODES.INTERMITTENT);
  const [uiThemeKey, setUiThemeKey] = useState(UI_STYLES.DEFAULT);
  
  // Estados Multi-Jugador
  const [partners, setPartners] = useState([]);
  const [activePartner, setActivePartner] = useState(null);

  const heartScale = useSharedValue(0);

  // --- 1. CARGA INICIAL DE DATOS ---
  useFocusEffect(
    useCallback(() => {
      const loadAll = async () => {
        try {
          // A. Cargamos la lista completa de socios
          const list = await getPartners();
          setPartners(list);

          // A.1 Cargamos el tema de UI guardado
          const savedUiTheme = await AsyncStorage.getItem('global_ui_theme');
          if (savedUiTheme) setUiThemeKey(savedUiTheme);
          // B. Recuperamos cuál fue el último que vimos
          const lastActiveId = await AsyncStorage.getItem('active_partner_id');
          let selected = null;

          if (list.length > 0) {
            // Buscamos el último activo, o si no existe, el primero de la lista
            selected = list.find(p => p.id === lastActiveId) || list[0];
          }

          // C. Sincronizamos la pantalla con el socio seleccionado
          if (selected) {
            setActivePartner(selected);
            setPairId(selected.id);
            setStatus(selected.status);
            // Si el socio tiene un modo guardado, lo usamos, si no, el por defecto
            setCurrentMode(selected.mode || MODES.INTERMITTENT);
            
            // Guardamos las credenciales en AsyncStorage global para que el Chat pueda usarlas
            await AsyncStorage.setItem('pair_id', selected.id);
            await AsyncStorage.setItem('secret_key', selected.key);
            await AsyncStorage.setItem('current_status', selected.status);
          } else {
            // Estado "Limbo" (Sin socios)
            setActivePartner(null);
            setPairId(null);
            setStatus('WAITING');
            setCurrentMode(MODES.INTERMITTENT);
          }
          
        } catch (e) { 
          console.error("Error en loadAll:", e); 
        } finally { 
          setLoading(false); 
        }
      };
      loadAll();
    }, [])
  );

  // --- 2. CAMBIAR DE SOCIO (Al tocar la burbuja) ---
  const switchPartner = async (partner) => {
    setActivePartner(partner);
    setPairId(partner.id);
    setStatus(partner.status);
    setCurrentMode(partner.mode || MODES.INTERMITTENT);
    
    // Actualizamos las globales para que MessagesScreen sepa con quién habla
    await AsyncStorage.setItem('active_partner_id', partner.id);
    await AsyncStorage.setItem('pair_id', partner.id);
    await AsyncStorage.setItem('secret_key', partner.key);
    await AsyncStorage.setItem('current_status', partner.status);
  };

  // Listeners para Links y Polling
  useEffect(() => {
    const subscription = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => { if (url) handleDeepLink({ url }); });
    return () => subscription.remove();
  }, [partners]); // Dependencia partners necesaria para saber longitudes

  useEffect(() => {
    if (!pairId) return;
    const interval = setInterval(() => { syncWithServer(); }, 3000);
    return () => clearInterval(interval);
  }, [pairId, activePartner]); // Dependencia activePartner para usar la clave correcta

  // Obtenemos el tema visual actual
  const theme = getTheme(currentMode); 

  // --- 3. GESTIÓN DEL LINK ENTRANTE (AÑADIR SOCIO) ---
  const handleDeepLink = async ({ url }) => {
    const { queryParams } = Linking.parse(url);
    if (queryParams?.pair_id && queryParams?.key) {
        
        // Creamos el nuevo objeto socio
        const newPartner = {
            id: queryParams.pair_id,
            key: queryParams.key,
            status: 'FRIENDS',
            name: `Vínculo ${partners.length + 1}`, // Nombre temporal
            mode: MODES.INTERMITTENT
        };

        // Lo añadimos a la base de datos local
        const updatedList = await addPartner(newPartner);
        setPartners(updatedList);
        
        // Avisamos al servidor que hemos llegado
        try {
            await apiFetch('/status/update', {
                method: 'POST',
                body: JSON.stringify({ pair_id: queryParams.pair_id, action: 'reset' })
            });
            Alert.alert("✅ Conectado", "Nuevo vínculo añadido a tu lista.");
            
            // Cambiamos al nuevo socio inmediatamente
            await switchPartner(newPartner);
            
        } catch (e) { 
            Alert.alert("Error", "Fallo de red al conectar."); 
        }
    }
  };

  // --- 4. SINCRONIZACIÓN CON SERVIDOR (ESTADO Y MENSAJES) ---
  const syncWithServer = async (overrideId = null) => {
    const id = overrideId || pairId;
    // Si no hay ID o no hay socio activo cargado, no hacemos nada
    if (!id || !activePartner) return;

    try {
      const data = await apiFetch(`/status/${id}`);
      
      // A. Actualizar Estado Visual y en BD
      if (data.state && data.state !== status) {
        setStatus(data.state);
        await updatePartnerStatus(activePartner.id, data.state);
        // Actualizamos el objeto en memoria también
        setActivePartner(prev => ({ ...prev, status: data.state }));
      }

      // B. DESCIFRAR Y GUARDAR MENSAJES (Aquí usamos CryptoJS)
      if (data.messages && data.messages.length > 0) {
        const secretKey = activePartner.key;
        
        if (secretKey) {
            const decryptedMsgs = data.messages.map(m => {
              try {
                // Desencriptamos el contenido que viene del servidor
                const bytes = CryptoJS.AES.decrypt(m.content, secretKey);
                const txt = bytes.toString(CryptoJS.enc.Utf8);
                
                // Si el texto está vacío, falló la desencriptación
                if (!txt) return null;

                return { 
                    id: Date.now() + Math.random(), 
                    text: txt, 
                    isMe: false, // Si viene del servidor, es del otro (o eco)
                    date: new Date().toISOString() 
                };
              } catch (e) { return null; }
            }).filter(Boolean); // Filtramos nulos
            
            if (decryptedMsgs.length > 0) {
                // Guardar en el historial de chat
                const existing = await AsyncStorage.getItem(`chat_history_${id}`);                
                const chat = existing ? JSON.parse(existing) : [];
                
                // Añadimos los nuevos arriba
                await AsyncStorage.setItem(`chat_history_${id}`, JSON.stringify([...decryptedMsgs, ...chat]));                
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                // Opcional: Alert.alert("💌 Nuevo mensaje", `De: ${activePartner.name}`);
            }
        }
      }
    } catch (err) { /* Error silencioso en polling */ }
  };

  // --- 5. ACCIONES DEL BOTÓN PRINCIPAL ---
  const handleAction = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    // CASO A: Crear enlace nuevo (Si pulsamos el "+" o no hay nadie)
    if (!pairId) {
      const newId = uuidv4();
      const secretKey = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
      
      // Creamos el socio localmente en modo ESPERA
      const newP = { 
          id: newId, 
          key: secretKey, 
          status: 'WAITING', 
          name: 'Esperando...', 
          mode: MODES.INTERMITTENT 
      };
      
      const list = await addPartner(newP);
      setPartners(list);
      await switchPartner(newP);

      // Inicializamos en el servidor
      try {
        await apiFetch('/status/update', {
          method: 'POST',
          body: JSON.stringify({ pair_id: newId, action: 'wait' }),
        });
      } catch (e) { console.error(e); }
      
      // Compartimos
      const link = Linking.createURL('invite', { queryParams: { pair_id: newId, key: secretKey } });
      await Share.share({ message: link, url: link });
      return;
    }

    // CASO B: Reenviar enlace (Si estamos esperando)
    if (status === 'WAITING') {
        const secretKey = activePartner?.key; 
        if (secretKey) {
            const link = Linking.createURL('invite', { queryParams: { pair_id: pairId, key: secretKey } });
            await Share.share({ message: link, url: link });
        }
        return;
    }

    // CASO C: Cambiar estado (Lógica de la relación)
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
          // Actualizamos persistencia
          await updatePartnerStatus(pairId, response.state);
          setActivePartner(prev => ({...prev, status: response.state}));
        } catch (e) {}
    }
    
    // Animación visual
    heartScale.value = withSpring(1, { damping: 5 });
    setTimeout(() => { heartScale.value = withSpring(0); }, 500);
  };

const animatedHeartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));
  
  if (loading) return <ActivityIndicator style={{flex:1}} size="large" color="#e91e63" />;

  const uiStyle = getUITheme(uiThemeKey);
  const modeTheme = getTheme(currentMode); // Colores del modo (Gym, etc)

  // Si es default usamos gradiente, si no, una View normal con el fondo del tema
  const ContainerComponent = uiThemeKey === UI_STYLES.DEFAULT ? LinearGradient : View;
  const containerProps = uiThemeKey === UI_STYLES.DEFAULT 
      ? { colors: modeTheme.colors, style: styles.container } 
      : { style: [styles.container, uiStyle.container] };

  return (
    // IMPORTANTE: Aquí solo hay un contenedor, no dos anidados.
    <ContainerComponent {...containerProps}>
      
      {/* BARRA SUPERIOR DE SOCIOS */}
      <View style={styles.partnersBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {/* Botón "+" */}
            <TouchableOpacity 
                style={[styles.avatar, !pairId && uiStyle.avatarActive]} 
                onPress={() => {
                    setPairId(null); 
                    setStatus('WAITING'); 
                    setActivePartner(null);
                    setCurrentMode(MODES.INTERMITTENT);
                }}
            >
                <Text style={{fontSize: 20}}>➕</Text>
            </TouchableOpacity>

            {/* Lista de socios */}
            {partners.map((p) => (
                <TouchableOpacity 
                    key={p.id} 
                    style={[styles.avatar, activePartner?.id === p.id && uiStyle.avatarActive]}
                    onPress={() => switchPartner(p)}
                >
                    <Text style={{fontSize: 20}}>{getTheme(p.mode || MODES.INTERMITTENT).emoji}</Text>
                </TouchableOpacity>
            ))}
        </ScrollView>
      </View>

      {/* EMOJI CENTRAL */}
      <Animated.Text style={[styles.heart, animatedHeartStyle]}>{modeTheme.emoji}</Animated.Text>
      
      <Animatable.Text animation="bounceIn" style={styles.emoji}>
        {status === 'COUPLE' ? "😍" : 
         status === 'PENDING' ? "⏳" : 
         status === 'WAITING' ? "🔗" : "🙂"}
      </Animatable.Text>

      {/* CONTENEDOR DEL TEXTO CENTRAL (Aplica estilos visuales como la "Tarjeta" del Bento o Retro) */}
      <View style={[uiThemeKey !== UI_STYLES.DEFAULT && uiStyle.card, {padding: 20, alignItems: 'center', marginBottom: 20, width: '85%'}]}>
          
          <Text style={[styles.statusText, uiStyle.text, uiThemeKey === UI_STYLES.DEFAULT && {color: modeTheme.primary}]}>
            {status === 'COUPLE' && `¡${modeTheme.name}!`} 
            {status === 'PENDING' && "Esperando..."}
            {status === 'WAITING' && "Esperando conexión..."}
            {status === 'FRIENDS' && "Solo Amigos"}
          </Text>
          
          {/* Nombre del Socio Activo (Feedback visual) */}
          {activePartner && (
            <Text style={[uiStyle.text, {fontSize: 14, opacity: 0.7}]}>
                Con: {activePartner.name}
            </Text>
          )}

      </View>

      {/* BOTÓN DE ACCIÓN (Aplica estilo Retro/Brutalista/Bento) */}
      <TouchableOpacity 
          style={[
              styles.button, 
              uiStyle.button, 
              uiThemeKey === UI_STYLES.DEFAULT && {backgroundColor: modeTheme.primary}
          ]} 
          onPress={handleAction}
      >
        <Text style={[styles.buttonText, uiStyle.text, uiThemeKey === UI_STYLES.DEFAULT && {color: '#fff'}]}>
          {!pairId ? "🔗 Crear Enlace Seguro" : 
           status === 'WAITING' ? "📤 Reenviar Enlace" :
           status === 'FRIENDS' ? modeTheme.buttonReq :   
           status === 'PENDING' ? modeTheme.buttonAcc :   
           modeTheme.buttonReset}                         
        </Text>
      </TouchableOpacity>

    </ContainerComponent>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  // Estilos de la barra superior
  partnersBar: { position: 'absolute', top: 50, height: 70, width: '100%', paddingLeft: 20 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.5)', justifyContent: 'center', alignItems: 'center', marginRight: 10, borderWidth: 2, borderColor: 'transparent' },
  avatarActive: { borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.8)', transform: [{scale: 1.1}] },
  
  emoji: { fontSize: 100, marginBottom: 20 },
  statusText: { fontSize: 28, marginBottom: 10, fontWeight: 'bold', textAlign:'center' },
  button: { paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, elevation: 5, marginTop: 20 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  heart: { position: 'absolute', top: 150, fontSize: 60 },
});
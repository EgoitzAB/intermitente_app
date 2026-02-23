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
import CryptoJS from "crypto-js"; 
import { getTheme, getCustomModes, MODES } from '../src/utils/modes'; // Importamos getCustomModes
import { getPartners, addPartner, updatePartnerStatus } from '../src/utils/partners';
import { UI_STYLES, getUITheme } from '../src/utils/uiThemes';
import { getMyUserId } from '../src/utils/identity';

export default function HomeScreen() {
  const navigation = useNavigation();
  
  // Estados
  const [status, setStatus] = useState('WAITING');
  const [pairId, setPairId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentMode, setCurrentMode] = useState(MODES.INTERMITTENT);
  const [uiThemeKey, setUiThemeKey] = useState(UI_STYLES.DEFAULT);
  
  // Estados Multi-Jugador y Custom
  const [partners, setPartners] = useState([]);
  const [activePartner, setActivePartner] = useState(null);
  const [customModes, setCustomModes] = useState([]); // <--- ESTADO PARA LOS MODOS CUSTOM

  const heartScale = useSharedValue(0);

  // --- 1. CARGA INICIAL DE DATOS ---
  useFocusEffect(
    useCallback(() => {
      const loadAll = async () => {
        try {
          const list = await getPartners();
          setPartners(list);

          const savedUiTheme = await AsyncStorage.getItem('global_ui_theme');
          if (savedUiTheme) setUiThemeKey(savedUiTheme);

          // Cargar Modos Customizados
          const cModes = await getCustomModes();
          setCustomModes(cModes);

          const lastActiveId = await AsyncStorage.getItem('active_partner_id');
          let selected = null;

          if (list.length > 0) {
            selected = list.find(p => p.id === lastActiveId) || list[0];
          }

          if (selected) {
            setActivePartner(selected);
            setPairId(selected.id);
            setStatus(selected.status);
            setCurrentMode(selected.mode || MODES.INTERMITTENT);
            
            await AsyncStorage.setItem('pair_id', selected.id);
            await AsyncStorage.setItem('secret_key', selected.key);
            await AsyncStorage.setItem('current_status', selected.status);
          } else {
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

  const switchPartner = async (partner) => {
    setActivePartner(partner);
    setPairId(partner.id);
    setStatus(partner.status);
    setCurrentMode(partner.mode || MODES.INTERMITTENT);
    
    await AsyncStorage.setItem('active_partner_id', partner.id);
    await AsyncStorage.setItem('pair_id', partner.id);
    await AsyncStorage.setItem('secret_key', partner.key);
    await AsyncStorage.setItem('current_status', partner.status);
  };

  useEffect(() => {
    const subscription = Linking.addEventListener('url', handleDeepLink);
    Linking.getInitialURL().then((url) => { if (url) handleDeepLink({ url }); });
    return () => subscription.remove();
  }, [partners]); 

  // ✅ NUEVO: Solo hace polling cuando la pestaña Home está visible
  useFocusEffect(
      useCallback(() => {
          if (!pairId || !activePartner) return;

          // Sincronizar inmediatamente al entrar
          syncWithServer();

          // Después cada 3 segundos
          const interval = setInterval(() => {
              syncWithServer();
          }, 3000);

          // Cuando sales de la pestaña → se para
          return () => clearInterval(interval);
      }, [pairId, activePartner])
  );

  // --- OBTENER TEMAS AQUÍ, DE FORMA LIMPIA ---
  const uiStyle = getUITheme(uiThemeKey);
  const modeTheme = getTheme(currentMode, customModes); // Le pasamos los customModes!

  const handleDeepLink = async ({ url }) => {
    const { queryParams } = Linking.parse(url);
    if (queryParams?.pair_id && queryParams?.key) {
        const newPartner = {
            id: queryParams.pair_id,
            key: queryParams.key,
            status: 'FRIENDS',
            name: `Vínculo ${partners.length + 1}`,
            mode: MODES.INTERMITTENT
        };

        const updatedList = await addPartner(newPartner);
        setPartners(updatedList);
        
        try {
            await apiFetch('/status/update', {
                method: 'POST',
                body: JSON.stringify({ pair_id: queryParams.pair_id, action: 'reset' })
            });
            Alert.alert("✅ Conectado", "Nuevo vínculo añadido a tu lista.");
            await switchPartner(newPartner);
        } catch (e) { 
            Alert.alert("Error", "Fallo de red al conectar."); 
        }
    }
  };

  const syncWithServer = async (overrideId = null) => {
    const id = overrideId || pairId;
    if (!id || !activePartner) return;

    try {
      // 1) Obtener MI user_id
      const myUserId = await getMyUserId();

      // 2) Llamar al endpoint nuevo con user_id
      const data = await apiFetch(`/status/${id}/${myUserId}`);

      // 3) Actualizar estado de la relación si ha cambiado
      if (data.state && data.state !== status) {
        setStatus(data.state);
        await updatePartnerStatus(activePartner.id, data.state);
        setActivePartner(prev => ({ ...prev, status: data.state }));
      }

      // 4) Procesar mensajes (si hay)
      if (data.messages && data.messages.length > 0) {
        const secretKey = activePartner.key;
        if (secretKey) {
          // Descrifrar y mapear
          const decryptedMsgs = data.messages.map(m => {
            try {
              const bytes = CryptoJS.AES.decrypt(m.content, secretKey);
              const txt = bytes.toString(CryptoJS.enc.Utf8);
              if (!txt) return null;
              return { 
                id: m.id,                  // USAMOS EL ID DEL SERVIDOR
                text: txt, 
                isMe: false, 
                date: new Date().toISOString() 
              };
            } catch (e) { 
              return null; 
            }
          }).filter(Boolean);

          if (decryptedMsgs.length > 0) {
            // Leer historial local
            const existing = await AsyncStorage.getItem(`chat_history_${id}`);
            const chat = existing ? JSON.parse(existing) : [];

            // Evitar duplicados por ID
            const existingIds = new Set(chat.map(m => m.id));
            const newMsgs = decryptedMsgs.filter(m => !existingIds.has(m.id));

            if (newMsgs.length > 0) {
              const updated = [...newMsgs, ...chat];
              await AsyncStorage.setItem(`chat_history_${id}`, JSON.stringify(updated));
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }

            // 5) ACK: decirle al servidor que ya hemos recibido estos IDs
            const ackIds = data.messages.map(m => m.id);
            await apiFetch('/messages/ack', {
              method: 'POST',
              body: JSON.stringify({
                pair_id: id,
                user_id: myUserId,
                message_ids: ackIds
              })
            });
          }
        }
      }
    } catch (err) {
      // silencioso
    }
  };

  const handleAction = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    
    if (!pairId) {
      const newId = uuidv4();
      const secretKey = Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
      
      const newP = { id: newId, key: secretKey, status: 'WAITING', name: 'Esperando...', mode: MODES.INTERMITTENT };
      const list = await addPartner(newP);
      setPartners(list);
      await switchPartner(newP);

      try {
        await apiFetch('/status/update', { method: 'POST', body: JSON.stringify({ pair_id: newId, action: 'wait' }) });
      } catch (e) { console.error(e); }
      
      const link = Linking.createURL('invite', { queryParams: { pair_id: newId, key: secretKey } });
      await Share.share({ message: link, url: link });
      return;
    }

    if (status === 'WAITING') {
        const secretKey = activePartner?.key; 
        if (secretKey) {
            const link = Linking.createURL('invite', { queryParams: { pair_id: pairId, key: secretKey } });
            await Share.share({ message: link, url: link });
        }
        return;
    }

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
          await updatePartnerStatus(pairId, response.state);
          setActivePartner(prev => ({...prev, status: response.state}));
        } catch (e) {}
    }
    
    heartScale.value = withSpring(1, { damping: 5 });
    setTimeout(() => { heartScale.value = withSpring(0); }, 500);
  };

  const animatedHeartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));
  
  if (loading) return <ActivityIndicator style={{flex:1}} size="large" color="#e91e63" />;

  const ContainerComponent = uiThemeKey === UI_STYLES.DEFAULT ? LinearGradient : View;
  const containerProps = uiThemeKey === UI_STYLES.DEFAULT 
      ? { colors: modeTheme.colors, style: styles.container } 
      : { style: [styles.container, uiStyle.container] };

  return (
    <ContainerComponent {...containerProps}>
      
      <View style={styles.partnersBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <TouchableOpacity 
                style={[styles.avatar, !pairId && uiStyle.avatarActive]} 
                onPress={() => {
                    setPairId(null); setStatus('WAITING'); setActivePartner(null); setCurrentMode(MODES.INTERMITTENT);
                }}
            >
                <Text style={{fontSize: 20}}>➕</Text>
            </TouchableOpacity>

            {partners.map((p) => {
              // Obtenemos el emoji del compañero usando los customModes también
              const pTheme = getTheme(p.mode || MODES.INTERMITTENT, customModes);
              return (
                <TouchableOpacity 
                    key={p.id} 
                    style={[styles.avatar, activePartner?.id === p.id && uiStyle.avatarActive]}
                    onPress={() => switchPartner(p)}
                >
                    <Text style={{fontSize: 20}}>{pTheme.emoji}</Text>
                </TouchableOpacity>
              )
            })}
        </ScrollView>
      </View>

      <Animated.Text style={[styles.heart, animatedHeartStyle]}>{modeTheme.emoji}</Animated.Text>
      
      {/* Usamos el pack de emojis dinámico del modo actual */}
      <Animatable.Text animation="bounceIn" style={styles.emoji}>
        {modeTheme.statusEmojis ? modeTheme.statusEmojis[status] : '🙂'}
      </Animatable.Text>

      <View style={[uiThemeKey !== UI_STYLES.DEFAULT && uiStyle.card, {padding: 20, alignItems: 'center', marginBottom: 20, width: '85%'}]}>
          <Text style={[styles.statusText, uiStyle.text, uiThemeKey === UI_STYLES.DEFAULT && {color: modeTheme.primary}]}>
            {status === 'COUPLE' && `¡${modeTheme.name}!`} 
            {status === 'PENDING' && "Esperando..."}
            {status === 'WAITING' && "Esperando conexión..."}
            {status === 'FRIENDS' && "Solo Amigos"}
          </Text>
          {activePartner && (
            <Text style={[uiStyle.text, {fontSize: 14, opacity: 0.7}]}>Con: {activePartner.name}</Text>
          )}
      </View>

      <TouchableOpacity 
          style={[styles.button, uiStyle.button, uiThemeKey === UI_STYLES.DEFAULT && {backgroundColor: modeTheme.primary}]} 
          onPress={handleAction}
      >
      <Text style={[styles.buttonText, uiStyle.buttonText, uiThemeKey === UI_STYLES.DEFAULT && {color: '#fff'}]}>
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
  partnersBar: { position: 'absolute', top: 50, height: 70, width: '100%', paddingLeft: 20 },
  avatar: { width: 50, height: 50, borderRadius: 25, backgroundColor: 'rgba(255,255,255,0.5)', justifyContent: 'center', alignItems: 'center', marginRight: 10, borderWidth: 2, borderColor: 'transparent' },
  avatarActive: { borderColor: '#fff', backgroundColor: 'rgba(255,255,255,0.8)', transform: [{scale: 1.1}] },
  emoji: { fontSize: 100, marginBottom: 20 },
  statusText: { fontSize: 28, marginBottom: 10, fontWeight: 'bold', textAlign:'center' },
  button: { paddingVertical: 15, paddingHorizontal: 40, borderRadius: 30, elevation: 5, marginTop: 20 },
  buttonText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  heart: { position: 'absolute', top: 150, fontSize: 60 },
});
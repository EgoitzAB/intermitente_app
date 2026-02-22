import AsyncStorage from '@react-native-async-storage/async-storage';

export const MODES = {
  INTERMITTENT: 'intermittent',
  FWB: 'fwb',
  GYM: 'gym',
  BLIND: 'blind',
};

export const EMOJI_PACKS = {
  ROMANTIC: { WAITING: '🔗', PENDING: '⏳', COUPLE: '😍', FRIENDS: '🙂' },
  ACTION:   { WAITING: '🏋️', PENDING: '⏱️', COUPLE: '💪', FRIENDS: '👊' },
  FIRE:     { WAITING: '📱', PENDING: '🤫', COUPLE: '😈', FRIENDS: '😏' },
  MYSTERY:  { WAITING: '❓', PENDING: '🕵️', COUPLE: '🎭', FRIENDS: '👀' }
};

export const getCustomModes = async () => {
  try {
    const json = await AsyncStorage.getItem('custom_modes_v1');
    return json ? JSON.parse(json) : [];
  } catch (e) { return []; }
};

export const addCustomMode = async (modeObj) => {
  const current = await getCustomModes();
  const updated = [...current, modeObj];
  await AsyncStorage.setItem('custom_modes_v1', JSON.stringify(updated));
  return updated;
};

export const deleteCustomMode = async (modeId) => {
  const current = await getCustomModes();
  const updated = current.filter(m => m.id !== modeId);
  await AsyncStorage.setItem('custom_modes_v1', JSON.stringify(updated));
  return updated;
};

export const getTheme = (modeKey, customModes = []) => {
  const custom = customModes.find(m => m.id === modeKey);
  if (custom) return custom;

  switch (modeKey) {
    case MODES.FWB:
      return {
        id: MODES.FWB, name: "Amigos con Derechos", emoji: "🔥",
        colors: ['#212121', '#b71c1c'], primary: '#d32f2f',
        text: "Aquí no hay etiquetas, solo fuego.",
        buttonReq: "🔥 ¿Noche de pasión?", buttonAcc: "😏 Acepto el riesgo", buttonReset: "🧊 Enfriar las cosas",
        statusEmojis: EMOJI_PACKS.FIRE,
        defaultMessages: ["¿Estás despiert@? 🔥", "Voy para allá 🚗", "Noche de pelis... y más 😏"]
      };
    case MODES.GYM:
      return {
        id: MODES.GYM, name: "Gym Bros", emoji: "💪",
        colors: ['#263238', '#37474f'], primary: '#00bcd4',
        text: "Pain is weakness leaving the body.",
        buttonReq: "🏋️ ¿Entrenamos?", buttonAcc: "🥤 Pre-entreno listo", buttonReset: "🛌 Día de descanso",
        statusEmojis: EMOJI_PACKS.ACTION,
        defaultMessages: ["¿A qué hora entrenamos hoy? 🏋️‍♂️", "Hoy toca pierna 🦵", "Pre-entreno listo 🥤"]
      };
    case MODES.BLIND:
      return {
        id: MODES.BLIND, name: "Cita a Ciegas", emoji: "🎭",
        colors: ['#4a148c', '#7b1fa2'], primary: '#ab47bc',
        text: "Descubre quién está al otro lado.",
        buttonReq: "🍷 Proponer Cita", buttonAcc: "🥂 Aceptar invitación", buttonReset: "👻 Ghosting",
        statusEmojis: EMOJI_PACKS.MYSTERY,
        defaultMessages: ["¿Nos vemos en el bar de siempre? 🍷", "¿Cómo te reconozco? 👀", "Estoy llegando 🏃"]
      };
    case MODES.INTERMITTENT:
    default:
      return {
        id: MODES.INTERMITTENT, name: "Novia Intermitente", emoji: "❤️",
        colors: ['#ffe4ec', '#f8bbd0'], primary: '#e91e63',
        text: "Ni contigo ni sin ti.",
        buttonReq: "¡Haz que sea tu novia!", buttonAcc: "Aceptar Relación", buttonReset: "Romper 💔",
        statusEmojis: EMOJI_PACKS.ROMANTIC,
        defaultMessages: ["¿Quedamos hoy? 🍺", "Tenemos que hablar...", "Hoy invito yo 🍕"]
      };
  }
};
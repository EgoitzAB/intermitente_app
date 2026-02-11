// src/utils/modes.js

export const MODES = {
  INTERMITTENT: 'intermittent',
  FWB: 'fwb',       // Friends with Benefits
  GYM: 'gym',       // Gym Bros
  BLIND: 'blind',   // Cita a ciegas
};

export const getTheme = (mode) => {
  switch (mode) {
    case MODES.FWB:
      return {
        name: "Amigos con Derechos",
        emoji: "🔥",
        colors: ['#212121', '#b71c1c'], // Negro a Rojo oscuro
        primary: '#d32f2f',
        text: "Aquí no hay etiquetas, solo fuego.",
        buttonReq: "🔥 ¿Noche de pasión?",
        buttonAcc: "😏 Acepto el riesgo",
        buttonReset: "🧊 Enfriar las cosas"
      };
    case MODES.GYM:
      return {
        name: "Gym Bros",
        emoji: "💪",
        colors: ['#263238', '#37474f'], // Gris azulado oscuro
        primary: '#00bcd4', // Cyan
        text: "Pain is weakness leaving the body.",
        buttonReq: "🏋️ ¿Entrenamos?",
        buttonAcc: "🥤 Pre-entreno listo",
        buttonReset: "🛌 Día de descanso"
      };
    case MODES.BLIND:
      return {
        name: "Cita a Ciegas",
        emoji: "🎭",
        colors: ['#4a148c', '#7b1fa2'], // Púrpura misterioso
        primary: '#ab47bc',
        text: "Descubre quién está al otro lado.",
        buttonReq: "🍷 Proponer Cita",
        buttonAcc: "🥂 Aceptar invitación",
        buttonReset: "👻 Ghosting"
      };
    case MODES.INTERMITTENT:
    default:
      return {
        name: "Novia Intermitente",
        emoji: "❤️",
        colors: ['#ffe4ec', '#f8bbd0'], // Rosa pastel
        primary: '#e91e63', // Rosa fuerte
        text: "Ni contigo ni sin ti.",
        buttonReq: "¡Haz que sea tu novia!",
        buttonAcc: "Aceptar Relación",
        buttonReset: "Romper 💔"
      };
  }
};
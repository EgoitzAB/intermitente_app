export const UI_STYLES = {
  DEFAULT: 'default',
  RETRO: 'retro',
  NEO_BRUTALIST: 'neo_brutalist',
  BENTO: 'bento',
  CYBERPUNK: 'cyberpunk', 
  MINIMALIST: 'minimalist' 
};

export const getUITheme = (themeKey) => {
  switch (themeKey) {
    case UI_STYLES.RETRO:
      return {
        name: "Retro 90s 💾",
        container: { backgroundColor: '#c0c0c0' },
        card: { backgroundColor: '#c0c0c0', borderWidth: 2, borderTopColor: '#fff', borderLeftColor: '#fff', borderBottomColor: '#808080', borderRightColor: '#808080', borderRadius: 0 },
        button: { backgroundColor: '#c0c0c0', borderWidth: 2, borderTopColor: '#fff', borderLeftColor: '#fff', borderBottomColor: '#000', borderRightColor: '#000', borderRadius: 0, paddingVertical: 10, paddingHorizontal: 20 },
        text: { fontFamily: 'monospace', color: '#000', fontWeight: 'bold' },
        buttonText: { color: '#000', fontFamily: 'monospace', fontWeight: 'bold' }, // Texto negro para fondo gris claro
        avatarActive: { borderColor: '#000', borderRadius: 0, borderWidth: 2 }
      };
    case UI_STYLES.NEO_BRUTALIST:
      return {
        name: "Neo Brutalista 🟨",
        container: { backgroundColor: '#ffdf85' },
        card: { backgroundColor: '#fff', borderWidth: 3, borderColor: '#000', borderRadius: 0, shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0 },
        button: { backgroundColor: '#ff90e8', borderWidth: 3, borderColor: '#000', borderRadius: 0, shadowColor: '#000', shadowOffset: { width: 4, height: 4 }, shadowOpacity: 1, shadowRadius: 0, paddingVertical: 15, paddingHorizontal: 30 },
        text: { color: '#000', fontWeight: '900', textTransform: 'uppercase' },
        buttonText: { color: '#000', fontWeight: '900', textTransform: 'uppercase' }, // Texto negro para fondo rosa pastel
        avatarActive: { borderColor: '#000', borderWidth: 3, shadowColor: '#000', shadowOffset: {width: 2, height: 2}, shadowOpacity: 1, shadowRadius: 0 }
      };
    case UI_STYLES.BENTO:
      return {
        name: "Bento Grid 🍱",
        container: { backgroundColor: '#f2f2f7' },
        card: { backgroundColor: '#fff', borderRadius: 24, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 15, elevation: 2 },
        button: { backgroundColor: '#000', borderRadius: 20, paddingVertical: 15, paddingHorizontal: 30 },
        text: { color: '#333', fontWeight: '600' },
        buttonText: { color: '#fff', fontWeight: 'bold' }, // Texto BLANCO para fondo NEGRO
        avatarActive: { borderColor: '#007aff', borderWidth: 3, borderRadius: 16 }
      };
    case UI_STYLES.CYBERPUNK:
      return {
        name: "Cyberpunk 🌃",
        container: { backgroundColor: '#0D0221' }, 
        card: { backgroundColor: '#1A0B2E', borderWidth: 2, borderColor: '#00F0FF', borderRadius: 10, shadowColor: '#FF003C', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 10, elevation: 5 },
        button: { backgroundColor: '#FF003C', borderWidth: 2, borderColor: '#00F0FF', borderRadius: 5, paddingVertical: 15, paddingHorizontal: 30 },
        text: { color: '#00F0FF', fontFamily: 'monospace', textShadowColor: '#FF003C', textShadowOffset: { width: 1, height: 1 }, textShadowRadius: 2 },
        buttonText: { color: '#fff', fontFamily: 'monospace', fontWeight: 'bold' }, // Texto BLANCO para fondo ROJO NEÓN
        avatarActive: { borderColor: '#FF003C', borderWidth: 3, borderRadius: 25, shadowColor: '#00F0FF', shadowOpacity: 1, shadowRadius: 5 }
      };
    case UI_STYLES.MINIMALIST:
      return {
        name: "Monocromo ⬛",
        container: { backgroundColor: '#FFFFFF' },
        card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#000000', borderRadius: 0 },
        button: { backgroundColor: '#000000', borderRadius: 0, paddingVertical: 15, paddingHorizontal: 30 },
        text: { color: '#000000', fontWeight: '500' },
        buttonText: { color: '#FFFFFF', fontWeight: 'bold' }, // Texto BLANCO para fondo NEGRO
        avatarActive: { borderColor: '#000000', borderWidth: 2, borderRadius: 25 }
      };
    default: 
      return {
        name: "Moderno (Base) ✨",
        container: { backgroundColor: 'transparent' }, 
        card: { backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 20, padding: 15 },
        button: { borderRadius: 30, paddingVertical: 15, paddingHorizontal: 40, elevation: 5 },
        text: { color: '#fff', fontWeight: 'bold' },
        buttonText: { color: '#fff', fontWeight: 'bold' },
        avatarActive: { borderColor: '#fff', borderWidth: 2, borderRadius: 25 }
      };
  }
};
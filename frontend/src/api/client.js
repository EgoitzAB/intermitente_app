import Constants from 'expo-constants';

// ========================================
// CAMBIA ESTA URL CUANDO TENGAS TU RENDER
// ========================================
const PRODUCTION_URL = 'https://intermitente-api.onrender.com';

const getBaseUrl = () => {
  // ¿Estamos en desarrollo con Expo Go?
  if (__DEV__) {
    const debuggerHost = Constants.expoConfig?.hostUri || 
                         Constants.manifest2?.extra?.expoGo?.debuggerHost;

    if (debuggerHost) {
      const ip = debuggerHost.split(':')[0];
      return `http://${ip}:8000`;
    }

    // Desarrollo pero sin debuggerHost (raro, pero por si acaso)
    return 'http://localhost:8000';
  }

  // Producción: APK real instalada en un móvil
  return PRODUCTION_URL;
};

export const BASE_URL = getBaseUrl();

export const apiFetch = async (endpoint, options = {}) => {
  const url = `${BASE_URL}${endpoint}`;
  
  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      // Guardamos el status para poder leerlo en el catch
      const error = new Error(`Error: ${response.status}`);
      error.status = response.status;
      throw error;
    }

    return await response.json();
  } catch (error) {
    console.error(`Error en API (${url}):`, error.message);
    throw error;
  }
};
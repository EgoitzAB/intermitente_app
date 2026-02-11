import Constants from 'expo-constants';

const getBaseUrl = () => {
  // 1. Extraemos la IP del host desde los metadatos de Expo
  // Esto funciona tanto en emuladores como en dispositivos físicos
  const debuggerHost = Constants.expoConfig?.hostUri || 
                       Constants.manifest2?.extra?.expoGo?.debuggerHost;

  if (debuggerHost) {
    const ip = debuggerHost.split(':')[0]; // Extrae solo la IP, quitando el puerto (8081)
    return `http://${ip}:8000`; // Apuntamos al puerto de tu FastAPI
  }

  // 2. Si todo falla (o estás en producción), usa localhost o tu URL real
  return 'http://localhost:8000';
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
      throw new Error(`Error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error(`Error en API (${url}):`, error);
    throw error;
  }
};
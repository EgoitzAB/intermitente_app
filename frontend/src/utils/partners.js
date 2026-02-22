import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'my_partners_v1';

// Estructura de un Socio:
// { id: 'uuid', key: 'secret', name: 'Gym Bro', status: 'FRIENDS', mode: 'gym', theme: {...} }

export const getPartners = async () => {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    return json ? JSON.parse(json) : [];
  } catch (e) { return []; }
};

export const addPartner = async (newPartner) => {
  const current = await getPartners();
  // Evitar duplicados por ID
  if (current.find(p => p.id === newPartner.id)) return current;
  
  const updated = [...current, newPartner];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const updatePartnerStatus = async (id, newStatus) => {
  const current = await getPartners();
  const updated = current.map(p => 
    p.id === id ? { ...p, status: newStatus } : p
  );
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const deletePartner = async (id) => {
  const current = await getPartners();
  const updated = current.filter(p => p.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

// Actualizar el modo (ej: de Intermitente a Gym Bro)
export const updatePartnerMode = async (id, newMode) => {
  const current = await getPartners();
  const updated = current.map(p => 
    p.id === id ? { ...p, mode: newMode } : p
  );
  await AsyncStorage.setItem('my_partners_v1', JSON.stringify(updated));
  return updated;
};
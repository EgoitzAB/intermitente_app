import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'my_partners_v1';

export const getPartners = async () => {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    return json ? JSON.parse(json) : [];
  } catch (e) { return []; }
};

export const addPartner = async (newPartner) => {
  const current = await getPartners();
  const exists = current.find(p => p.id === newPartner.id);
  if (exists) return current;
  const updated = [newPartner, ...current];
  await AsyncStorage.setItem('my_partners_v1', JSON.stringify(updated));

  // --- NUEVO: Registrar el evento de creación en el Historial ---
  const tKey = `timeline_${newPartner.id}`;
  await AsyncStorage.setItem(tKey, JSON.stringify([{
    id: Date.now().toString(),
    status: newPartner.status,
    date: new Date().toISOString()
  }]));

  return updated;
};

export const updatePartnerStatus = async (id, newStatus) => {
  const current = await getPartners();
  const updated = current.map(p => p.id === id ? { ...p, status: newStatus } : p);
  await AsyncStorage.setItem('my_partners_v1', JSON.stringify(updated));

  // --- NUEVO: Registrar el cambio de estado en el Historial ---
  const tKey = `timeline_${id}`;
  const existing = await AsyncStorage.getItem(tKey);
  const timeline = existing ? JSON.parse(existing) : [];
  
  // Solo guardamos si el estado es realmente diferente al último
  if (timeline.length === 0 || timeline[0].status !== newStatus) {
     timeline.unshift({ id: Date.now().toString(), status: newStatus, date: new Date().toISOString() });
     await AsyncStorage.setItem(tKey, JSON.stringify(timeline));
  }

  return updated;
};

export const updatePartnerMode = async (id, newMode) => {
  const current = await getPartners();
  const updated = current.map(p => p.id === id ? { ...p, mode: newMode } : p);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

// NUEVO: Cambiar el nombre a tu gusto
export const updatePartnerName = async (id, newName) => {
  const current = await getPartners();
  const updated = current.map(p => p.id === id ? { ...p, name: newName } : p);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};

export const deletePartner = async (id) => {
  const current = await getPartners();
  const updated = current.filter(p => p.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
};
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getPartners, addPartner, updatePartnerStatus, updatePartnerMode, deletePartner } from './partners';

// Hacemos un "mock" (simulacro) de AsyncStorage para no escribir en el disco real durante los tests
jest.mock('@react-native-async-storage/async-storage', () => {
  let store = {};
  return {
    getItem: jest.fn(async (key) => store[key] || null),
    setItem: jest.fn(async (key, value) => { store[key] = value; }),
    removeItem: jest.fn(async (key) => { delete store[key]; }),
    clear: jest.fn(async () => { store = {}; }),
  };
});

describe('Gestor de Socios (Multi-Jugador)', () => {
  
  beforeEach(async () => {
    // Limpiamos la base de datos simulada antes de cada test
    await AsyncStorage.clear();
  });

  it('debe empezar con una lista vacía', async () => {
    const partners = await getPartners();
    expect(partners).toEqual([]);
  });

  it('debe añadir un nuevo socio correctamente', async () => {
    const newPartner = { id: '123', key: 'secreta', status: 'WAITING', name: 'Amiga 1', mode: 'intermittent' };
    
    const partners = await addPartner(newPartner);
    expect(partners.length).toBe(1);
    expect(partners[0].id).toBe('123');
  });

  it('NO debe duplicar socios si se añade el mismo ID', async () => {
    const partner = { id: '123', key: 'secreta', status: 'WAITING', name: 'Amiga 1' };
    
    await addPartner(partner);
    const partners = await addPartner(partner); // Intentamos añadirlo otra vez
    
    expect(partners.length).toBe(1); // Debe seguir habiendo solo 1
  });

  it('debe actualizar el estado de un socio específico sin tocar a los demás', async () => {
    await addPartner({ id: '111', status: 'WAITING', name: 'Persona 1' });
    await addPartner({ id: '222', status: 'WAITING', name: 'Persona 2' });

    // Actualizamos a la Persona 1
    const partners = await updatePartnerStatus('111', 'FRIENDS');

    const p1 = partners.find(p => p.id === '111');
    const p2 = partners.find(p => p.id === '222');

    expect(p1.status).toBe('FRIENDS');
    expect(p2.status).toBe('WAITING'); // Este NO debe haber cambiado
  });

  it('debe cambiar el modo (ej. Gym Bro) a un solo contacto', async () => {
    await addPartner({ id: '999', mode: 'intermittent', name: 'Gym Bro' });
    
    const partners = await updatePartnerMode('999', 'gym');
    
    expect(partners[0].mode).toBe('gym');
  });

  it('debe borrar un socio correctamente', async () => {
    await addPartner({ id: '123', name: 'Ghoster' });
    let partners = await getPartners();
    expect(partners.length).toBe(1);

    partners = await deletePartner('123');
    expect(partners.length).toBe(0);
  });
});
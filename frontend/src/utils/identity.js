// src/utils/identity.js
import AsyncStorage from '@react-native-async-storage/async-storage';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

// Caché en memoria para no leer AsyncStorage cada vez
let cachedUserId = null;

export async function getMyUserId() {
    // Si ya lo tenemos en memoria, devolver directo
    if (cachedUserId) return cachedUserId;
    
    // Intentar leer del almacenamiento
    let userId = await AsyncStorage.getItem('my_user_id');
    
    // Si no existe, es la primera vez → crear uno nuevo
    if (!userId) {
        userId = uuidv4().slice(0, 12); // "a3f8b2c1d4e5"
        await AsyncStorage.setItem('my_user_id', userId);
    }
    
    // Guardar en caché para las próximas llamadas
    cachedUserId = userId;
    return userId;
}
module.exports = {
  // Cambiamos el preset para saltarnos el bug interno de Expo
  preset: 'react-native', 
  transformIgnorePatterns: [
    // Le decimos qué librerías SÍ debe traducir (incluyendo AsyncStorage)
    'node_modules/(?!@react-native|react-native|@react-native-async-storage/async-storage)'
  ]
};
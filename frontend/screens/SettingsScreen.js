import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export default function SettingsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>⚙️ Ajustes</Text>
      <Text style={styles.text}>
        Aquí podrás personalizar colores, emojis y notificaciones 💖
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff0f6',
    padding: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#c2185b',
    marginBottom: 20,
  },
  text: {
    fontSize: 18,
    color: '#6a1b9a',
  },
});

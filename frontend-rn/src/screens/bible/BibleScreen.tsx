import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export const BibleScreen = () => {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Bible</Text>
      <Text style={styles.subtitle}>Bible features coming soon...</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#2E7D32',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#666',
  },
});

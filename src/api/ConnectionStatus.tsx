import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const apiUrl = process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '');

export function ConnectionStatus() {
  const [status, setStatus] = useState('');
  const [checking, setChecking] = useState(false);

  async function checkConnection() {
    if (!apiUrl) {
      setStatus('Configure EXPO_PUBLIC_API_URL no arquivo .env do app.');
      return;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    setChecking(true);
    try {
      const response = await fetch(`${apiUrl}/health`, { signal: controller.signal });
      if (!response.ok) throw new Error('API indisponível');
      const result: { database?: string } = await response.json();
      setStatus(result.database === 'connected' ? 'Neon conectado.' : 'Neon indisponível.');
    } catch {
      setStatus('Não foi possível conectar à API ou ao Neon.');
    } finally {
      clearTimeout(timeout);
      setChecking(false);
    }
  }

  return (
    <View style={styles.container}>
      <Pressable accessibilityRole="button" disabled={checking} onPress={() => void checkConnection()}>
        <Text style={styles.button}>{checking ? 'Verificando…' : 'Verificar conexão com Neon'}</Text>
      </Pressable>
      {status ? <Text accessibilityLiveRegion="polite" style={styles.status}>{status}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 12, gap: 6 },
  button: { color: '#8bbcff', fontSize: 14, fontWeight: '600' },
  status: { color: '#b9bdc8', fontSize: 13 },
});

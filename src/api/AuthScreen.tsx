import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ApiError } from "./client";

type Mode = "login" | "register";

type Props = {
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (email: string, password: string, displayName: string) => Promise<void>;
};

export function AuthScreen({ onSignIn, onSignUp }: Props) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setError("");
    if (!email.trim() || !password.trim()) {
      setError("Preencha e-mail e senha.");
      return;
    }
    if (mode === "register" && !displayName.trim()) {
      setError("Preencha seu nome.");
      return;
    }
    setLoading(true);
    try {
      if (mode === "login") {
        await onSignIn(email.trim(), password);
      } else {
        await onSignUp(email.trim(), password, displayName.trim());
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Não foi possível conectar ao servidor.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>{"{ }"}</Text>
        </View>
        <Text style={styles.title}>PersonalAI</Text>
        <Text style={styles.subtitle}>
          {mode === "login" ? "Entre na sua conta" : "Crie sua conta"}
        </Text>

        <View style={styles.form}>
          {mode === "register" && (
            <TextInput
              style={styles.input}
              placeholder="Seu nome"
              placeholderTextColor="#777982"
              value={displayName}
              onChangeText={setDisplayName}
              autoCapitalize="words"
              returnKeyType="next"
            />
          )}
          <TextInput
            style={styles.input}
            placeholder="E-mail"
            placeholderTextColor="#777982"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            returnKeyType="next"
          />
          <TextInput
            style={styles.input}
            placeholder="Senha"
            placeholderTextColor="#777982"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={() => void submit()}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#151810" />
            ) : (
              <Text style={styles.buttonText}>
                {mode === "login" ? "Entrar" : "Criar conta"}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={styles.switchMode}
            onPress={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            <Text style={styles.switchModeText}>
              {mode === "login"
                ? "Não tem conta? Cadastre-se"
                : "Já tem conta? Entre"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#101114",
  },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 28,
    paddingVertical: 48,
  },
  brandMark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: "#C4F56A",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  brandMarkText: {
    color: "#151810",
    fontSize: 20,
    fontWeight: "900",
  },
  title: {
    color: "#F3F3F1",
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.8,
    marginBottom: 6,
  },
  subtitle: {
    color: "#A1A2A8",
    fontSize: 14,
    marginBottom: 32,
  },
  form: {
    width: "100%",
    maxWidth: 380,
    gap: 12,
  },
  input: {
    height: 50,
    backgroundColor: "#191A1F",
    borderWidth: 1,
    borderColor: "#35373D",
    borderRadius: 13,
    paddingHorizontal: 16,
    color: "#F3F3F1",
    fontSize: 15,
  },
  error: {
    color: "#F87171",
    fontSize: 13,
    textAlign: "center",
  },
  button: {
    height: 50,
    backgroundColor: "#C4F56A",
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  buttonText: {
    color: "#151810",
    fontSize: 15,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.75,
  },
  switchMode: {
    alignItems: "center",
    paddingVertical: 10,
  },
  switchModeText: {
    color: "#8bbcff",
    fontSize: 14,
    fontWeight: "600",
  },
});

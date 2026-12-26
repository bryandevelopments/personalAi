import { useEffect, useState } from "react";
import { File, Paths } from "expo-file-system";
import * as api from "./client";

// Armazena token e dados do usuário em arquivos no diretório privado do app.
function tokenFile() {
  return new File(Paths.document, "auth_token.txt");
}
function userFile() {
  return new File(Paths.document, "auth_user.json");
}

async function readSaved(): Promise<{ token: string; user: api.AuthUser } | null> {
  try {
    const tf = tokenFile();
    const uf = userFile();
    if (!tf.exists || !uf.exists) return null;
    const token = await tf.text();
    const user = JSON.parse(await uf.text()) as api.AuthUser;
    return { token, user };
  } catch {
    return null;
  }
}

async function persist(token: string, user: api.AuthUser): Promise<void> {
  await Promise.all([
    tokenFile().write(token),
    userFile().write(JSON.stringify(user)),
  ]);
}

async function clear(): Promise<void> {
  try { tokenFile().delete(); } catch { /* já inexistente */ }
  try { userFile().delete(); } catch { /* já inexistente */ }
}

export type AuthState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "authenticated"; token: string; user: api.AuthUser };

export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    void readSaved().then((saved) => {
      setState(
        saved
          ? { status: "authenticated", token: saved.token, user: saved.user }
          : { status: "unauthenticated" },
      );
    });
  }, []);

  async function signIn(email: string, password: string): Promise<void> {
    const result = await api.login(email, password);
    await persist(result.token, result.user);
    setState({ status: "authenticated", token: result.token, user: result.user });
  }

  async function signUp(email: string, password: string, displayName?: string): Promise<void> {
    const result = await api.register(email, password, displayName);
    await persist(result.token, result.user);
    setState({ status: "authenticated", token: result.token, user: result.user });
  }

  async function signOut(): Promise<void> {
    if (state.status === "authenticated") {
      try { await api.logout(state.token); } catch { /* segue */ }
    }
    await clear();
    setState({ status: "unauthenticated" });
  }

  return { state, signIn, signUp, signOut };
}

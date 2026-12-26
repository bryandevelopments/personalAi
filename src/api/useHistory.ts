import { useCallback, useState } from "react";
import * as api from "./client";

export type HistoryState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; sessions: api.ChatSession[] }
  | { status: "error"; message: string };

export function useHistory(token: string | null) {
  const [state, setState] = useState<HistoryState>({ status: "idle" });

  const load = useCallback(async () => {
    if (!token) return;
    setState({ status: "loading" });
    try {
      const sessions = await api.listSessions(token);
      setState({ status: "ready", sessions });
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : "Não foi possível carregar o histórico.",
      });
    }
  }, [token]);

  async function createSession(title?: string): Promise<api.ChatSession | null> {
    if (!token) return null;
    try {
      const session = await api.createSession(token, title);
      setState((prev) => {
        if (prev.status !== "ready") return prev;
        return { status: "ready", sessions: [session, ...prev.sessions] };
      });
      return session;
    } catch {
      return null;
    }
  }

  async function removeSession(id: string): Promise<void> {
    if (!token) return;
    try {
      await api.deleteSession(token, id);
      setState((prev) => {
        if (prev.status !== "ready") return prev;
        return { status: "ready", sessions: prev.sessions.filter((s) => s.id !== id) };
      });
    } catch {
      // silencia falha de remoção
    }
  }

  async function renameSession(id: string, title: string): Promise<void> {
    if (!token) return;
    try {
      const updated = await api.renameSession(token, id, title);
      setState((prev) => {
        if (prev.status !== "ready") return prev;
        return {
          status: "ready",
          sessions: prev.sessions.map((s) => (s.id === id ? updated : s)),
        };
      });
    } catch {
      // silencia falha de renomeação
    }
  }

  return { state, load, createSession, removeSession, renameSession };
}

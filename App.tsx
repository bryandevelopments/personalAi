import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import type { DownloadProgress, DownloadTask } from 'expo-file-system';
import type { LlamaContext } from 'llama.rn';
import {
  createModelDownloadTask,
  hasSpaceForModel,
  isModelCompatible,
  isModelDownloaded,
  loadLocalModel,
  LOCAL_MODELS,
  recommendModel,
  removeModelFile,
  type LocalModel,
} from './src/ai/localModel';
import { detectHardwareProfile, type HardwareProfile } from './src/ai/hardware';
import { ConnectionStatus } from './src/api/ConnectionStatus';
import { AuthScreen } from './src/api/AuthScreen';
import { useAuth } from './src/api/useAuth';
import { useHistory } from './src/api/useHistory';
import * as api from './src/api/client';

type Message = {
  id: number;
  role: 'user' | 'assistant';
  text: string;
};

type ModelStatus = 'checking' | 'missing' | 'downloading' | 'downloaded' | 'loading' | 'ready';

const suggestions = [
  { icon: '</>', label: 'Criar um componente', prompt: 'Me ajude a criar um componente React Native para ' },
  { icon: '⌕', label: 'Encontrar um bug', prompt: 'Me ajude a encontrar o bug neste código: ' },
  { icon: '✳', label: 'Explicar um conceito', prompt: 'Explique de forma simples o conceito de ' },
];

function describeError(error: unknown) {
  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado.';
}

function formatGigabytes(bytes: number) {
  return `${(bytes / 1_000_000_000).toFixed(1)} GB`;
}

export default function App() {
  const { state: authState, signIn, signUp, signOut } = useAuth();
  const token = authState.status === 'authenticated' ? authState.token : null;
  const { state: historyState, load: loadHistory, createSession, removeSession } = useHistory(token);

  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [modelStatus, setModelStatus] = useState<ModelStatus>('checking');
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [loadProgress, setLoadProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [hardware, setHardware] = useState<HardwareProfile | null>(null);
  const [recommendationReason, setRecommendationReason] = useState('');
  const [selectedModel, setSelectedModel] = useState<LocalModel>(LOCAL_MODELS[0]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const scrollView = useRef<ScrollViewInstance | null>(null);
  const contextRef = useRef<LlamaContext | null>(null);
  const downloadTaskRef = useRef<DownloadTask | null>(null);
  const cancelDownloadRef = useRef(false);
  const mountedRef = useRef(true);
  const nextMessageId = useRef(0);
  const lastProgressUpdate = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    void detectHardwareProfile().then((profile) => {
      if (!mountedRef.current) return;
      setHardware(profile);
      const recommended = recommendModel(profile);
      setSelectedModel(recommended.model);
      setRecommendationReason(recommended.reason);
      setModelStatus(
        isModelCompatible(recommended.model, profile) && isModelDownloaded(recommended.model)
          ? 'downloaded'
          : 'missing',
      );
    }).catch((error) => {
      console.error('Falha ao detectar hardware:', error);
      setErrorMessage('Não foi possível verificar a compatibilidade do aparelho. Tente abrir o app novamente.');
      setModelStatus('missing');
    });

    return () => {
      mountedRef.current = false;
      downloadTaskRef.current?.cancel();
      const context = contextRef.current;
      contextRef.current = null;
      if (context) {
        void context.release().catch((error: unknown) => {
          console.error('Falha ao liberar o modelo local:', error);
        });
      }
    };
  }, []);

  // Carrega o histórico quando o usuário autentica
  useEffect(() => {
    if (authState.status === 'authenticated') {
      void loadHistory();
    }
  }, [authState.status, loadHistory]);

  function confirmModelDownload() {
    if (!hardware) {
      setErrorMessage('Não foi possível verificar se este aparelho é compatível com o modelo.');
      return;
    }
    if (!isModelCompatible(selectedModel, hardware)) {
      setErrorMessage('Este aparelho não atende aos requisitos estimados de RAM, arquitetura ou Android.');
      return;
    }
    if (!hasSpaceForModel(selectedModel)) {
      setErrorMessage(
        `Não há espaço livre suficiente. Libere pelo menos ${selectedModel.sizeLabel} e tente novamente.`,
      );
      return;
    }

    Alert.alert(
      `Baixar ${selectedModel.name} ${selectedModel.parameters}`,
      `O download ocupa ${selectedModel.sizeLabel}. Recomendamos usar Wi-Fi e manter o app aberto até terminar.`,
      [
        { text: 'Agora não', style: 'cancel' },
        { text: 'Baixar modelo', onPress: () => void downloadModel() },
      ],
    );
  }

  async function downloadModel() {
    setErrorMessage('');
    setDownloadedBytes(0);
    setModelStatus('downloading');
    cancelDownloadRef.current = false;
    lastProgressUpdate.current = 0;

    let task: DownloadTask | null = null;
    try {
      task = createModelDownloadTask(selectedModel, (progress: DownloadProgress) => {
        const now = Date.now();
        const isComplete = progress.bytesWritten >= selectedModel.sizeBytes;
        if (now - lastProgressUpdate.current > 250 || isComplete) {
          lastProgressUpdate.current = now;
          if (mountedRef.current) setDownloadedBytes(progress.bytesWritten);
        }
      });
      downloadTaskRef.current = task;
      const downloadedFile = await task.downloadAsync();
      if (!downloadedFile || downloadedFile.size !== selectedModel.sizeBytes) {
        throw new Error('O download não terminou corretamente. Tente novamente.');
      }
      if (mountedRef.current) {
        setDownloadedBytes(selectedModel.sizeBytes);
        setModelStatus('downloaded');
      }
    } catch (error) {
      try {
        removeModelFile(selectedModel);
      } catch (cleanupError) {
        console.error('Falha ao remover o arquivo parcial do modelo:', cleanupError);
      }

      if (mountedRef.current) {
        setModelStatus('missing');
        if (!cancelDownloadRef.current) {
          setErrorMessage(`Não foi possível baixar o modelo: ${describeError(error)}`);
        }
      }
    } finally {
      task?.release();
      if (downloadTaskRef.current === task) downloadTaskRef.current = null;
      cancelDownloadRef.current = false;
    }
  }

  function cancelModelDownload() {
    cancelDownloadRef.current = true;
    downloadTaskRef.current?.cancel();
  }

  async function loadModel() {
    setErrorMessage('');
    setLoadProgress(0);
    setModelStatus('loading');

    try {
      const context = await loadLocalModel(selectedModel, (progress) => {
        if (mountedRef.current) setLoadProgress(progress);
      });
      if (!mountedRef.current) {
        await context.release();
        return;
      }
      contextRef.current = context;
      setModelStatus('ready');
    } catch (error) {
      contextRef.current = null;
      if (mountedRef.current) {
        setModelStatus('downloaded');
        setErrorMessage(
          `Não foi possível carregar o modelo neste aparelho: ${describeError(error)}. O modelo recomendado precisa de bastante memória; aparelhos com pouca RAM podem não conseguir executá-lo.`,
        );
      }
    }
  }

  function confirmRemoveModel() {
    Alert.alert(
      'Remover o modelo?',
      `O arquivo de ${selectedModel.sizeLabel} será apagado do armazenamento do app.`,
      [
        { text: 'Manter modelo', style: 'cancel' },
        { text: 'Remover', style: 'destructive', onPress: () => void unloadModel() },
      ],
    );
  }

  async function unloadModel() {
    setErrorMessage('');
    try {
      const context = contextRef.current;
      if (context) await context.release();
      contextRef.current = null;
      removeModelFile(selectedModel);
      setMessages([]);
      setModelStatus('missing');
    } catch (error) {
      setModelStatus(isModelDownloaded(selectedModel) ? 'downloaded' : 'missing');
      setErrorMessage(`Não foi possível remover o modelo: ${describeError(error)}`);
    }
  }

  async function sendMessage(text = draft) {
    const question = text.trim();
    const context = contextRef.current;
    if (!question || !context || isGenerating) return;

    // Se autenticado e sem sessão ativa, cria uma nova sessão no backend
    let sessionId = activeSessionId;
    if (token && !sessionId) {
      const session = await createSession(question.slice(0, 60));
      if (session) {
        sessionId = session.id;
        setActiveSessionId(session.id);
      }
    }

    const userMessage: Message = {
      id: nextMessageId.current++,
      role: 'user',
      text: question,
    };
    const assistantId = nextMessageId.current++;
    const conversation = [...messages, userMessage];
    setMessages([...conversation, { id: assistantId, role: 'assistant', text: '' }]);
    setDraft('');
    setErrorMessage('');
    setIsGenerating(true);

    // Salva a mensagem do usuário no backend
    if (token && sessionId) {
      void api.saveMessage(token, sessionId, 'USER', question).catch(() => null);
    }

    let partialResponse = '';
    let lastTokenUpdate = 0;
    try {
      const result = await context.completion(
        {
          messages: [
            {
              role: 'system',
              content:
                'Você é um assistente experiente em programação. Responda em português, seja claro e inclua código quando ajudar.',
            },
            ...conversation.slice(-12).map(({ role, text: content }) => ({ role, content })),
          ],
          n_predict: 512,
          temperature: 0.25,
          top_p: 0.9,
        },
        ({ token: t }) => {
          partialResponse += t;
          const now = Date.now();
          if (mountedRef.current && now - lastTokenUpdate >= 60) {
            lastTokenUpdate = now;
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantId ? { ...message, text: partialResponse } : message,
              ),
            );
          }
        },
      );

      const responseText = result.text.trim() || partialResponse.trim();
      if (!responseText) throw new Error('O modelo retornou uma resposta vazia.');

      if (mountedRef.current) {
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, text: responseText } : message,
          ),
        );
      }

      // Salva a resposta do assistente no backend
      if (token && sessionId) {
        void api.saveMessage(token, sessionId, 'ASSISTANT', responseText).catch(() => null);
      }
    } catch (error) {
      if (mountedRef.current) {
        setMessages((current) => current.filter((message) => message.id !== assistantId));
        setErrorMessage(`Falha ao gerar resposta: ${describeError(error)}`);
      }
    } finally {
      if (mountedRef.current) setIsGenerating(false);
    }
  }

  function startNewChat() {
    if (isGenerating) return;
    setMessages([]);
    setDraft('');
    setErrorMessage('');
    setActiveSessionId(null);
  }

  async function openSession(sessionId: string) {
    if (!token) return;
    try {
      const remoteMessages = await api.listMessages(token, sessionId);
      const loaded: Message[] = remoteMessages.map((m, i) => ({
        id: i,
        role: m.role === 'USER' ? 'user' : 'assistant',
        text: m.text,
      }));
      nextMessageId.current = loaded.length;
      setMessages(loaded);
      setActiveSessionId(sessionId);
    } catch {
      setErrorMessage('Não foi possível carregar a conversa.');
    }
  }

  function confirmDeleteSession(id: string) {
    Alert.alert(
      'Apagar conversa?',
      'O histórico desta conversa será apagado permanentemente.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Apagar',
          style: 'destructive',
          onPress: () => {
            void removeSession(id);
            if (activeSessionId === id) startNewChat();
          },
        },
      ],
    );
  }

  function renderModelCard() {
    if (modelStatus === 'checking') {
      return (
        <View style={styles.modelCard}>
          <Text style={styles.modelCardTitle}>Verificando modelo local…</Text>
        </View>
      );
    }

    if (modelStatus === 'downloading') {
      const progress = Math.min(downloadedBytes / selectedModel.sizeBytes, 1);
      return (
        <View style={styles.modelCard}>
          <View style={styles.modelCardHeader}>
            <Text style={styles.modelCardTitle}>
              Baixando {selectedModel.name} {selectedModel.parameters}
            </Text>
            <Text style={styles.progressLabel}>{Math.round(progress * 100)}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.modelCardDescription}>
            {formatGigabytes(downloadedBytes)} de {selectedModel.sizeLabel}
          </Text>
          <Pressable onPress={cancelModelDownload} style={styles.cancelButton}>
            <Text style={styles.cancelButtonText}>Cancelar download</Text>
          </Pressable>
        </View>
      );
    }

    if (modelStatus === 'loading') {
      return (
        <View style={styles.modelCard}>
          <View style={styles.modelCardHeader}>
            <Text style={styles.modelCardTitle}>Carregando o modelo na memória</Text>
            <Text style={styles.progressLabel}>{Math.round(loadProgress)}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.min(loadProgress, 100)}%` }]} />
          </View>
          <Text style={styles.modelCardDescription}>Isso pode levar alguns minutos.</Text>
        </View>
      );
    }

    if (modelStatus === 'ready') {
      return (
        <View style={[styles.modelCard, styles.modelReadyCard]}>
          <View style={styles.readyDot} />
          <View style={styles.readyTextWrap}>
            <Text style={styles.modelCardTitle}>
              {selectedModel.name} {selectedModel.parameters} está pronto
            </Text>
            <Text style={styles.modelCardDescription}>
              {selectedModel.specialty} · respostas geradas localmente.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Remover modelo e liberar espaço"
            onPress={confirmRemoveModel}
            style={styles.removeReadyButton}
          >
            <Text style={styles.cancelButtonText}>Remover</Text>
          </Pressable>
        </View>
      );
    }

    if (modelStatus === 'downloaded') {
      return (
        <View style={styles.modelCard}>
          <Text style={styles.modelCardTitle}>
            Modelo baixado · {selectedModel.name} {selectedModel.parameters} · {selectedModel.sizeLabel}
          </Text>
          <Text style={styles.modelCardDescription}>
            O arquivo está no armazenamento do app. Carregue-o para começar; será necessário bastante
            espaço de memória RAM livre.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => void loadModel()}
            style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          >
            <Text style={styles.primaryButtonText}>Carregar modelo neste aparelho</Text>
          </Pressable>
          <Pressable onPress={confirmRemoveModel} style={styles.removeModelButton}>
            <Text style={styles.cancelButtonText}>Remover modelo e liberar espaço</Text>
          </Pressable>
        </View>
      );
    }

    return (
      <View style={styles.modelCard}>
        {hardware && (
          <View style={styles.hardwareSummary}>
            <Text style={styles.hardwareTitle}>Recomendação automática</Text>
            <Text style={styles.modelCardTitle}>
              {selectedModel.name} · {selectedModel.parameters} · {selectedModel.quantization}
            </Text>
            <Text style={styles.hardwareText}>
              {hardware.ramLabel} RAM · Android {hardware.androidVersion ?? 'desconhecido'}
            </Text>
            <Text style={styles.hardwareText}>
              Chipset: {hardware.chipset} · CPU: {hardware.architecture.join(', ') || 'desconhecida'}
            </Text>
            <Text style={styles.hardwareText}>
              Baixa RAM pelo Android: {hardware.isLowRamDevice ? 'sim' : 'não'} · API {hardware.apiLevel ?? 'desconhecida'}
            </Text>
            <Text style={styles.hardwareText}>{recommendationReason}</Text>
          </View>
        )}
        <Text style={styles.modelCardDescription}>
          Baixe uma vez para usar o chat sem enviar suas mensagens para um servidor. O modelo ocupa
          {` ${selectedModel.sizeLabel}`} e o uso de memória durante a execução é maior.
        </Text>
        <Pressable
          accessibilityRole="button"
          disabled={!hardware || !isModelCompatible(selectedModel, hardware)}
          onPress={confirmModelDownload}
          style={({ pressed }) => [
            styles.primaryButton,
            (!hardware || !isModelCompatible(selectedModel, hardware)) && styles.disabledButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.primaryButtonText}>
            Baixar modelo recomendado · {selectedModel.sizeLabel}
          </Text>
        </Pressable>
      </View>
    );
  }

  const statusLabel =
    modelStatus === 'ready'
      ? 'NO APARELHO'
      : modelStatus === 'downloading'
        ? 'BAIXANDO'
        : modelStatus === 'loading'
          ? 'CARREGANDO'
          : 'MODELO LOCAL';

  // Enquanto verifica o token armazenado, não renderiza nada
  if (authState.status === 'loading') return null;

  // Usuário não autenticado: mostra tela de login
  if (authState.status === 'unauthenticated') {
    return (
      <>
        <StatusBar style="light" />
        <AuthScreen onSignIn={signIn} onSignUp={signUp} />
      </>
    );
  }

  const sessions = historyState.status === 'ready' ? historyState.sessions : [];

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <View style={styles.brand}>
            <View style={styles.brandMark}>
              <Text style={styles.brandMarkText}>{'{ }'}</Text>
            </View>
            <View>
              <Text style={styles.brandName}>PersonalAI</Text>
              <Text style={styles.brandCaption}>IA DE CÓDIGO NO SEU ANDROID</Text>
            </View>
          </View>
          <View style={styles.headerActions}>
            <View style={styles.modelButton}>
              <View
                style={[
                  styles.statusDot,
                  modelStatus === 'ready' && styles.readyDot,
                  modelStatus === 'missing' && styles.offlineDot,
                ]}
              />
              <Text style={styles.modelButtonText}>{statusLabel}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Iniciar nova conversa"
              disabled={isGenerating}
              onPress={startNewChat}
              style={[styles.newChatButton, isGenerating && styles.disabledButton]}
            >
              <Text style={styles.newChatText}>＋</Text>
            </Pressable>
          </View>
        </View>

        <ScrollView
          ref={scrollView}
          style={styles.conversation}
          contentContainerStyle={styles.conversationContent}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollView.current?.scrollToEnd({ animated: true })}
        >
          {messages.length === 0 ? (
            <View style={styles.welcome}>
              <View style={styles.sparkle}>
                <Text style={styles.sparkleText}>✳</Text>
              </View>
              <Text style={styles.eyebrow}>SEU ASSISTENTE DE PROGRAMAÇÃO, NO PRÓPRIO CELULAR.</Text>
              <Text style={styles.title}>
                Código bom começa{'\n'}com uma <Text style={styles.titleAccent}>boa ideia.</Text>
              </Text>
              <Text style={styles.subtitle}>
                O app detecta o aparelho e escolhe automaticamente um modelo adequado. Depois do
                download, suas mensagens são processadas localmente.
              </Text>

              {renderModelCard()}
              <ConnectionStatus />

              {/* Histórico de conversas */}
              {sessions.length > 0 && (
                <>
                  <Text style={styles.suggestionsHeading}>CONVERSAS ANTERIORES</Text>
                  <View style={styles.suggestions}>
                    {sessions.slice(0, 5).map((s) => (
                      <Pressable
                        key={s.id}
                        accessibilityRole="button"
                        onPress={() => void openSession(s.id)}
                        onLongPress={() => confirmDeleteSession(s.id)}
                        style={({ pressed }) => [styles.suggestionCard, pressed && styles.pressed]}
                      >
                        <Text style={styles.suggestionIcon}>💬</Text>
                        <Text style={styles.suggestionLabel} numberOfLines={1}>{s.title}</Text>
                        <Text style={styles.suggestionArrow}>↗</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={styles.historyHint}>Pressione e segure para apagar uma conversa.</Text>
                </>
              )}

              {modelStatus === 'ready' && (
                <>
                  <Text style={styles.suggestionsHeading}>POR ONDE COMEÇAMOS?</Text>
                  <View style={styles.suggestions}>
                    {suggestions.map((suggestion) => (
                      <Pressable
                        key={suggestion.label}
                        accessibilityRole="button"
                        onPress={() => setDraft(suggestion.prompt)}
                        style={({ pressed }) => [
                          styles.suggestionCard,
                          pressed && styles.pressed,
                        ]}
                      >
                        <Text style={styles.suggestionIcon}>{suggestion.icon}</Text>
                        <Text style={styles.suggestionLabel}>{suggestion.label}</Text>
                        <Text style={styles.suggestionArrow}>↗</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {/* Sair da conta */}
              <Pressable
                accessibilityRole="button"
                onPress={() => void signOut()}
                style={styles.signOutButton}
              >
                <Text style={styles.signOutText}>
                  {authState.user.displayName ?? authState.user.email} · Sair
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.messageList}>
              {messages.map((message) => (
                <View
                  key={message.id}
                  style={[
                    styles.messageRow,
                    message.role === 'user' && styles.userMessageRow,
                  ]}
                >
                  {message.role === 'assistant' && (
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{'{ }'}</Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.messageBubble,
                      message.role === 'user' ? styles.userBubble : styles.assistantBubble,
                    ]}
                  >
                    {message.text ? (
                      <Text style={styles.messageText}>{message.text}</Text>
                    ) : (
                      <Text style={styles.thinkingText}>Pensando no aparelho…</Text>
                    )}
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        {errorMessage ? (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        <View style={styles.composerWrap}>
          <View style={[styles.composer, modelStatus !== 'ready' && styles.composerDisabled]}>
            <TextInput
              accessibilityLabel="Digite sua mensagem"
              value={draft}
              onChangeText={setDraft}
              onSubmitEditing={() => void sendMessage()}
              placeholder={
                modelStatus === 'ready'
                  ? 'Pergunte qualquer coisa sobre código…'
                  : 'Carregue o modelo para conversar'
              }
              placeholderTextColor="#777982"
              multiline
              maxLength={4000}
              returnKeyType="send"
              blurOnSubmit
              editable={modelStatus === 'ready' && !isGenerating}
              style={styles.input}
            />
            <View style={styles.composerFooter}>
              <Text style={styles.composerHint}>
                {modelStatus === 'ready'
                  ? `Inferência local · ${selectedModel.name} ${selectedModel.parameters}`
                  : 'Processamento local no Android'}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Enviar mensagem"
                disabled={!draft.trim() || modelStatus !== 'ready' || isGenerating}
                onPress={() => void sendMessage()}
                style={({ pressed }) => [
                  styles.sendButton,
                  (!draft.trim() || modelStatus !== 'ready' || isGenerating) &&
                    styles.sendButtonDisabled,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.sendButtonText}>{isGenerating ? '…' : '↑'}</Text>
              </Pressable>
            </View>
          </View>
          <Text style={styles.footerText}>
            {`Modelo automático: ${selectedModel.name} ${selectedModel.parameters} · ${selectedModel.sizeLabel}. Requer armazenamento e memória livres; a velocidade depende do aparelho.`}
          </Text>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#101114',
  },
  keyboardArea: {
    flex: 1,
  },
  header: {
    minHeight: 76,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#25262C',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandMark: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#C4F56A',
  },
  brandMarkText: {
    color: '#151810',
    fontSize: 14,
    fontWeight: '900',
  },
  brandName: {
    color: '#F3F3F1',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  brandCaption: {
    color: '#797B82',
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.7,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  modelButton: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#303137',
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modelButtonText: {
    color: '#C7C8CC',
    fontSize: 9,
    fontWeight: '700',
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#E8B35D',
  },
  offlineDot: {
    backgroundColor: '#777982',
  },
  newChatButton: {
    width: 36,
    height: 36,
    borderWidth: 1,
    borderColor: '#303137',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.4,
  },
  newChatText: {
    color: '#E8E9E7',
    fontSize: 23,
    lineHeight: 25,
    fontWeight: '300',
  },
  conversation: {
    flex: 1,
  },
  conversationContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  welcome: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  sparkle: {
    width: 43,
    height: 43,
    borderRadius: 14,
    backgroundColor: '#22251D',
    borderWidth: 1,
    borderColor: '#353A2A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  sparkleText: {
    color: '#C4F56A',
    fontSize: 24,
  },
  eyebrow: {
    color: '#B5D982',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    marginBottom: 13,
  },
  title: {
    color: '#F4F4F1',
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -1.2,
  },
  titleAccent: {
    color: '#C4F56A',
  },
  subtitle: {
    color: '#A1A2A8',
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
    maxWidth: 370,
  },
  modelCard: {
    marginTop: 22,
    padding: 15,
    borderWidth: 1,
    borderColor: '#35373D',
    borderRadius: 15,
    backgroundColor: '#191A1F',
  },
  modelCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modelCardTitle: {
    color: '#ECEDEA',
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '700',
  },
  modelCardDescription: {
    color: '#989AA1',
    fontSize: 11,
    lineHeight: 17,
    marginTop: 6,
  },
  hardwareSummary: {
    marginBottom: 10,
  },
  hardwareTitle: {
    color: '#C4F56A',
    fontSize: 9,
    lineHeight: 15,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 3,
  },
  hardwareText: {
    color: '#989AA1',
    fontSize: 10,
    lineHeight: 15,
    marginTop: 3,
  },
  primaryButton: {
    minHeight: 43,
    marginTop: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: '#C4F56A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    color: '#151810',
    fontSize: 12,
    fontWeight: '800',
  },
  progressLabel: {
    color: '#C4F56A',
    fontSize: 12,
    fontWeight: '800',
  },
  progressTrack: {
    height: 6,
    marginTop: 12,
    overflow: 'hidden',
    borderRadius: 4,
    backgroundColor: '#33353A',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#C4F56A',
  },
  cancelButton: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
  },
  cancelButtonText: {
    color: '#C7C8CC',
    fontSize: 11,
    fontWeight: '700',
  },
  removeModelButton: {
    alignSelf: 'flex-start',
    paddingTop: 12,
    paddingBottom: 2,
  },
  removeReadyButton: {
    paddingVertical: 8,
    paddingHorizontal: 2,
  },
  modelReadyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  readyDot: {
    width: 8,
    height: 8,
    borderRadius: 5,
    backgroundColor: '#C4F56A',
  },
  readyTextWrap: {
    flex: 1,
  },
  suggestionsHeading: {
    color: '#7D7F86',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginTop: 25,
    marginBottom: 10,
  },
  suggestions: {
    gap: 8,
  },
  suggestionCard: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#2A2B31',
    borderRadius: 13,
    backgroundColor: '#17181C',
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.75,
  },
  suggestionIcon: {
    width: 28,
    color: '#C4F56A',
    fontSize: 16,
    fontWeight: '700',
  },
  suggestionLabel: {
    flex: 1,
    color: '#DADADD',
    fontSize: 13,
    fontWeight: '600',
  },
  suggestionArrow: {
    color: '#777982',
    fontSize: 16,
  },
  messageList: {
    gap: 18,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  userMessageRow: {
    justifyContent: 'flex-end',
  },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: '#C4F56A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#151810',
    fontSize: 10,
    fontWeight: '900',
  },
  messageBubble: {
    maxWidth: '84%',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 15,
  },
  userBubble: {
    backgroundColor: '#29331E',
    borderTopRightRadius: 5,
  },
  assistantBubble: {
    backgroundColor: '#1B1C21',
    borderTopLeftRadius: 5,
  },
  messageText: {
    color: '#E7E7E5',
    fontSize: 14,
    lineHeight: 21,
  },
  thinkingText: {
    color: '#A1A2A8',
    fontSize: 13,
    lineHeight: 20,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#74463F',
    borderRadius: 11,
    backgroundColor: '#2B1D1B',
  },
  errorText: {
    color: '#F1B3A9',
    fontSize: 11,
    lineHeight: 16,
  },
  composerWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'android' ? 12 : 8,
    borderTopWidth: 1,
    borderTopColor: '#25262C',
  },
  composer: {
    minHeight: 106,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 9,
    borderWidth: 1,
    borderColor: '#383940',
    borderRadius: 17,
    backgroundColor: '#1A1B20',
  },
  composerDisabled: {
    opacity: 0.7,
  },
  input: {
    minHeight: 40,
    maxHeight: 100,
    color: '#F1F1EF',
    fontSize: 14,
    lineHeight: 20,
    padding: 0,
    textAlignVertical: 'top',
  },
  composerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 5,
  },
  composerHint: {
    flex: 1,
    color: '#777982',
    fontSize: 9,
  },
  sendButton: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#C4F56A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#41433D',
  },
  sendButtonText: {
    color: '#151810',
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
  },
  footerText: {
    color: '#696B72',
    fontSize: 9,
    lineHeight: 13,
    textAlign: 'center',
    marginTop: 8,
  },
  historyHint: {
    color: '#5A5C63',
    fontSize: 10,
    marginTop: 6,
    marginBottom: 2,
    textAlign: 'center',
  },
  signOutButton: {
    alignSelf: 'center',
    marginTop: 24,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  signOutText: {
    color: '#5A5C63',
    fontSize: 12,
    fontWeight: '600',
  },
});

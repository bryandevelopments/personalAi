# Instrucoes para agentes — PersonalAI

## Projeto atual

- Aplicativo móvel Expo/React Native, com foco em Android. O projeto usa Expo SDK 58 e React Native 0.88; confirme as versões em `package.json` antes de alterar APIs ou dependências.
- A tela principal está em `App.tsx`, a entrada é `index.ts` e a lógica de hardware/modelos fica em `src/ai/`.
- O app executa modelos GGUF localmente com `llama.rn`; os pesos são baixados sob demanda e não devem ser incluídos no APK.
- Firebase Authentication e Firestore estão entre as dependências. A configuração cliente de origem é `google-services.json` na raiz, referenciada por `googleServicesFile` em `app.json`.
- Atualmente, o app não usa Expo Router nem possui rotas em `src/app/`. Não invente essa estrutura nem migre a tela única sem necessidade. Se adicionar navegação, use Expo Router.

## Expo e React Native

- Antes de alterar código que use APIs Expo, EAS ou React Native, verifique a versão instalada em `package.json` e consulte a documentação correspondente: `https://docs.expo.dev/versions/v<major>.0.0/`.
- Para tópicos não cobertos pela referência versionada, consulte `https://docs.expo.dev/llms.txt` e siga os links para a documentação específica.
- Instale dependências Expo com `npx expo install <pacote>` para obter uma versão compatível com o SDK. Este projeto usa npm (`package-lock.json`), não Bun.
- Bibliotecas com código nativo, como `llama.rn` e React Native Firebase, exigem um development build; Expo Go não é suficiente.

## Estrutura nativa e Firebase

- `android/` é gerado pelo Expo Prebuild. Configure comportamento nativo em `app.json` ou em config plugins; não edite arquivos gerados manualmente, pois um Prebuild limpo pode sobrescrevê-los.
- Mantenha `google-services.json` da raiz como fonte de configuração Firebase. A cópia em `android/app/` é gerada pelo Prebuild e não deve ser a única fonte.
- Não coloque credenciais administrativas ou chaves de service account no app. Proteja os dados com regras de Firebase.

## Comandos do projeto

- `npm run lint` — lint do Expo.
- `npx tsc --noEmit` — verificação de tipos.
- `npm run android` — development build Android.
- `npm run android:wifi` — build e instalação em dispositivo selecionado pelo Expo.
- `npm run android:apk` — gera o APK release Android; o script usa Gradle e as opções nativas já definidas no projeto.
- Rode lint e TypeScript antes de concluir alterações de código. Não há script de testes configurado em `package.json`.
- No PowerShell do Windows, se a política bloquear `npm.ps1` ou `npx.ps1`, use `npm.cmd` e `npx.cmd`; não altere a política de execução do sistema.

## Modelos locais

- O catálogo e a seleção automática ficam em `src/ai/localModel.ts`; a detecção de hardware fica em `src/ai/hardware.ts`.
- Ao adicionar ou atualizar um modelo, confirme o repositório, arquivo GGUF, revisão, tamanho e licença. Mantenha a verificação de tamanho alinhada ao arquivo baixado.
- Preserve o download sob demanda: os pesos não devem ser empacotados no APK. A primeira utilização do modelo requer internet e espaço livre.

## Convenções de implementação

- Priorize interfaces mobile-first, desempenho e compatibilidade entre plataformas.
- Reutilize os padrões existentes e mantenha alterações focadas no pedido.
- Atualize `README.md` ou `CONFIGS.md` quando uma mudança alterar instruções de uso, build ou configuração.

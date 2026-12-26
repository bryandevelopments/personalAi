# Configuração do PersonalAI

Este guia cobre tudo que é necessário para rodar o projeto: banco de dados Neon, servidor Express e o build Android.

---

## Visão geral da arquitetura

```
Android (Expo/React Native)
  └── App.tsx — chat local com llama.rn
  └── src/api/ — autenticação e histórico via servidor

server/ (Express + Prisma 7)
  └── src/auth.ts       — POST /auth/register, /login, /logout
  └── src/sessions.ts   — CRUD de sessões e mensagens
  └── src/db.ts         — PrismaClient com adapter Neon (WebSocket)

Neon (PostgreSQL serverless)
  └── Tabelas: User, Session, Message
```

Não há Firebase no projeto. Autenticação e persistência são feitas pelo servidor Express com JWT e PostgreSQL via Neon.

---

## 1. Banco de dados — Neon

### Obter a connection string

1. Acesse [console.neon.tech](https://console.neon.tech).
2. Abra o projeto e clique em **Connect**.
3. Copie a connection string no formato:
   ```
   postgresql://USER:PASSWORD@ep-xxx.region.aws.neon.tech/neondb?sslmode=require&channel_binding=require
   ```

### Configurar o servidor

Crie ou edite `server/.env` (nunca sobe para o git):

```env
DATABASE_URL="postgresql://USER:PASSWORD@ep-xxx.region.aws.neon.tech/neondb?sslmode=require&channel_binding=require"
JWT_SECRET="substitua-por-uma-string-longa-e-aleatoria"
```

Para gerar um JWT_SECRET seguro:
```powershell
node -e "console.log(require('crypto').randomBytes(512).toString('hex'))"
```

### Aplicar o schema e verificar

```powershell
Set-Location C:\Users\Bryan\Documents\Projetos\AI\personalAi\server
npm run db:generate   # gera o Prisma Client
npm run db:deploy     # aplica as migrations no Neon
npm run db:check      # verifica conexão e lista tabelas
```

`db:check` deve imprimir `Neon respondeu: ok` e listar `_prisma_migrations, message, session, user`.

### Detalhes técnicos

- O Prisma CLI usa a `DATABASE_URL` diretamente (com `channel_binding`) para migrations.
- O `PrismaClient` em runtime usa o adapter `@prisma/adapter-neon` com WebSocket, que remove `channel_binding` antes de conectar — esse ajuste está em `server/src/db.ts`.
- As migrations ficam em `server/prisma/migrations/`.
- O schema está em `server/prisma/schema.prisma`.

---

## 2. Servidor Express

### Subir em desenvolvimento

```powershell
Set-Location C:\Users\Bryan\Documents\Projetos\AI\personalAi\server
npm run dev
```

O servidor sobe na porta `3000`. Teste:
```
GET http://localhost:3000/health
→ {"status":"ok","database":"connected"}
```

### Rotas disponíveis

| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/auth/register` | Cria conta (`email`, `password`, `displayName?`) |
| POST | `/auth/login` | Autentica e retorna JWT (`email`, `password`) |
| POST | `/auth/logout` | Invalida sessão no cliente |
| GET | `/sessions` | Lista conversas do usuário autenticado |
| POST | `/sessions` | Cria uma conversa (`title?`) |
| PATCH | `/sessions/:id` | Renomeia uma conversa (`title`) |
| DELETE | `/sessions/:id` | Apaga uma conversa e suas mensagens |
| GET | `/sessions/:id/messages` | Lista mensagens de uma conversa |
| POST | `/sessions/:id/messages` | Salva uma mensagem (`role`, `text`) |

Todas as rotas exceto `/auth/*` e `/health` exigem `Authorization: Bearer <token>`.

---

## 3. App Android

### Configurar o endereço da API

Crie `.env` na raiz do projeto com o IP da máquina na rede local:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.XXX:3000
```

Descubra o IP com `ipconfig` no Windows (procure por "Adaptador de Rede sem Fio Wi-Fi").

### Variáveis de ambiente usadas pelo app

| Variável | Onde fica | Descrição |
|----------|-----------|-----------|
| `EXPO_PUBLIC_API_URL` | `.env` na raiz | Endereço do servidor Express |

### Build e instalação

```powershell
# Instala diretamente no celular conectado por ADB Wi-Fi (development build)
npm run android:wifi

# Gera o APK release em android/app/build/outputs/apk/release/
npm run android:apk
```

Para instalar o APK gerado via ADB:
```powershell
adb install android\app\build\outputs\apk\release\app-release.apk
```

Confirme que o celular aparece em `adb devices` antes de rodar qualquer um dos comandos acima.

### Pré-requisitos para o build

- **JDK 17** — recomendado: [Eclipse Temurin 17](https://adoptium.net/temurin/releases/?version=17)
- **Android SDK** — instalado pelo Android Studio
- **JAVA_HOME** apontando para o JDK 17
- **ANDROID_HOME** apontando para o SDK (`C:\Users\Bryan\AppData\Local\Android\Sdk`)
- `android/local.properties` com `sdk.dir` (criado automaticamente ou manualmente)

Para definir as variáveis de ambiente no usuário atual:
```powershell
[System.Environment]::SetEnvironmentVariable("JAVA_HOME", "C:\Program Files\Android\Android Studio\jbr", "User")
[System.Environment]::SetEnvironmentVariable("ANDROID_HOME", "C:\Users\Bryan\AppData\Local\Android\Sdk", "User")
```

---

## 4. Modelos de IA local

O app detecta o hardware do aparelho e recomenda automaticamente um modelo GGUF compatível. Os pesos **não** estão no APK — são baixados sob demanda na primeira execução.

- Catálogo e seleção automática: `src/ai/localModel.ts`
- Detecção de hardware: `src/ai/hardware.ts`
- O download exige internet e espaço livre equivalente ao tamanho do modelo

---

## 5. Estrutura do projeto

```
personalAi/
├── App.tsx                  # tela principal (chat + auth + histórico)
├── app.json                 # configuração Expo
├── .env                     # EXPO_PUBLIC_API_URL (não sobe para o git)
├── src/
│   ├── ai/
│   │   ├── localModel.ts    # catálogo e download de modelos GGUF
│   │   └── hardware.ts      # detecção de RAM, CPU e Android
│   └── api/
│       ├── client.ts        # funções tipadas para a API REST
│       ├── useAuth.ts       # hook de autenticação (persiste com expo-file-system)
│       ├── useHistory.ts    # hook de histórico de sessões
│       ├── AuthScreen.tsx   # tela de login e cadastro
│       └── ConnectionStatus.tsx  # widget de verificação de conexão
├── server/
│   ├── prisma7.config.ts    # configuração do Prisma CLI
│   ├── prisma/
│   │   ├── schema.prisma    # modelos User, Session, Message
│   │   └── migrations/      # histórico de migrations SQL
│   ├── generated/prisma/    # Prisma Client gerado (não editar)
│   ├── src/
│   │   ├── index.ts         # entrada do servidor Express
│   │   ├── db.ts            # PrismaClient com adapter Neon
│   │   ├── auth.ts          # rotas de autenticação
│   │   ├── sessions.ts      # rotas de sessões e mensagens
│   │   └── middleware.ts    # middleware JWT
│   └── .env                 # DATABASE_URL e JWT_SECRET (não sobe para o git)
└── android/                 # projeto Android gerado pelo Expo Prebuild
```

---

## 6. Fluxo completo de setup

1. Clone o repositório
2. `npm install` na raiz
3. `npm install` em `server/`
4. Configure `server/.env` com `DATABASE_URL` e `JWT_SECRET`
5. `cd server && npm run db:generate && npm run db:deploy`
6. Configure `.env` na raiz com `EXPO_PUBLIC_API_URL`
7. `cd server && npm run dev` (mantém o servidor rodando)
8. `npm run android:wifi` para instalar no celular via ADB Wi-Fi, ou `npm run android:apk` para gerar o APK

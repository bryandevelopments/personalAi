# Conectar o PersonalAI ao Neon

O app consulta o servidor Express em `server/`. O servidor usa Prisma para acessar o Neon. A URL do banco fica somente em `server/.env` e nunca deve ser colocada em uma variável `EXPO_PUBLIC_*`.

## Preparar o servidor

No PowerShell, a partir da raiz do projeto

```powershell
Set-Location server
npm.cmd install
Copy-Item .env.example .env  # apenas se .env ainda não existir
```

Em `server/.env`, informe `DATABASE_URL` com a URL PostgreSQL fornecida em **Connect** no painel Neon. Preserve o arquivo existente se já estiver configurado. Depois execute, dentro de `server/`

```powershell
npm.cmd run db:generate
npm.cmd run db:check
npm.cmd run dev
```

O servidor escuta na porta 3000 por padrão. Acesse `http://localhost:3000/health` no computador para verificar a resposta. As migrações existentes podem ser aplicadas com `npm.cmd run db:deploy` quando necessário, após revisar o destino e as alterações.

## Conectar o aplicativo

Na raiz do projeto, copie `.env.example` para `.env` se ainda não existir. Defina `EXPO_PUBLIC_API_URL` com o endereço da API. Para um celular na mesma rede Wi-Fi, use o IP local do computador, por exemplo `http://192.168.1.100:3000`. No emulador Android padrão, use `http://10.0.2.2:3000`.

Com o servidor em execução, inicie o app em outro terminal

```powershell
npm.cmd start
```

Na tela inicial, toque em **Verificar conexão com Neon**. Reinicie o Expo após alterar `.env`. Para uso fora da rede local, publique a API em um serviço com HTTPS e use seu endereço em `EXPO_PUBLIC_API_URL`.

Esta integração verifica a conexão. O chat continua sendo processado localmente e suas mensagens ainda não são salvas no Neon.

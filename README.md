# PersonalAI

Chat Android com seleção automática de modelos de IA locais para programação. As mensagens são processadas no aparelho; a internet é necessária para baixar o modelo recomendado na primeira execução.

## Executar no Android

1. Install Node.js e Android Studio com Android SDK e Platform Tools.
2. Execute `npm install`.
3. Conecte um aparelho Android com depuração USB ou inicie um emulador.
4. Execute `npm run android` para desenvolver e instalar o build de desenvolvimento. Esse modo precisa do Metro no computador.

Este app usa `llama.rn`, que inclui código nativo. **Expo Go não é compatível**. Para usar o app sem Expo Go, Metro ou computador conectado, gere e instale o APK independente abaixo.

## Gerar APK independente

No PowerShell (não no Prompt de Comando), configure o Java e o Android SDK nesta sessão e gere o APK de produção:

```powershell
$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "C:\Users\Bryan\AppData\Local\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:PATH = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:PATH"

cd C:\Users\Bryan\Documents\Projetos\AI\personalAi\android
.\gradlew.bat app:assembleRelease -x lint -x test --configure-on-demand --build-cache -PreactNativeArchitectures=arm64-v8a -PrnllamaBuildFromSource=false
```

O APK será criado em `android\app\build\outputs\apk\release\app-release.apk`. Ele inclui o JavaScript do app, então, depois de instalado, não precisa de Expo Go, Metro nem de um computador conectado. O primeiro download do modelo ainda requer internet.

O APK é assinado com a chave de debug do projeto para instalação manual. Publicar na Play Store exige configurar uma chave de assinatura de produção.

Para instalar quando o aparelho estiver conectado por ADB Wi-Fi:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
$apk = Resolve-Path ".\android\app\build\outputs\apk\release\app-release.apk"
& $adb devices
& $adb install -r $apk.Path
```

Execute os comandos a partir da raiz do projeto `personalAi`. Caso já esteja em outra pasta, use:

```powershell
Set-Location C:\Users\Bryan\Documents\Projetos\AI\personalAi
```

## Instalar pelo ADB Wi-Fi

Requer Android 11 ou superior. O computador e o celular precisam estar na mesma rede Wi-Fi.

1. No celular, ative **Opções do desenvolvedor > Depuração sem fio**.
2. Toque em **Parear dispositivo com código**. No PowerShell do computador, use o IP e a porta de pareamento exibidos:

   ```powershell
   adb pair 192.168.1.25:37123
   ```

   Digite o código mostrado no celular quando o ADB solicitar.

3. Na tela principal de **Depuração sem fio**, use o IP e a porta de conexão (podem ser diferentes dos dados de pareamento):

   ```powershell
   adb connect 192.168.1.25:43817
   adb devices
   ```

   Confirme que o dispositivo aparece como `192.168.1.25:43817 device`. O pareamento costuma persistir; com o Wi-Fi ligado, o ADB pode reconectar automaticamente.

4. Use o Expo/Metro somente se quiser compilar ou depurar o app diretamente:

   ```powershell
   npm run android:wifi
   ```

   Para instalar o APK independente pelo Wi-Fi, sem usar o Expo/Metro:

   ```powershell
   $adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
   $apk = Resolve-Path ".\android\app\build\outputs\apk\release\app-release.apk"
   & $adb install -r $apk.Path
   ```

   Quando houver mais de um dispositivo conectado, informe o IP e a porta exibidos por `adb devices`:

   ```powershell
   & $adb -s 192.168.1.25:43817 install -r $apk.Path
   ```

O ADB está incluído no Android SDK Platform Tools. Se `adb` não for reconhecido no PowerShell, adicione a pasta `platform-tools` do Android SDK ao `PATH` ou execute o comando pelo caminho completo do `adb.exe`.

## Baixar e usar o modelo

O APK nao inclui os pesos da inteligencia artificial. Na primeira abertura, o app detecta a RAM total, arquitetura da CPU, chipset, modelo do aparelho e versao/API do Android.

A recomendacao automática combina RAM total, ABI de 32/64 bits, versão da API Android e a classificação oficial de aparelho com pouca RAM. O app escolhe sozinho entre modelos de código Qwen e modelos Microsoft Phi:

| Perfil do aparelho | Recomendação automática |
|---|---|
| Aparelho classificado como baixa RAM ou menos de 4 GiB | Qwen 2.5 Coder 0,5B · 0,49 GB |
| 4 a menos de 6 GiB | Qwen 2.5 Coder 1,5B · 1,1 GB |
| 6 a menos de 8 GiB e Android 8 (API 26) ou superior | Qwen 2.5 Coder 3B · 2,1 GB (Android 7 usa 1,5B) |
| 8 a menos de 12 GiB: API 24–25 / API 26–28 / API 29+ | Phi-3 Mini / Phi-4 Mini / Qwen3 4B |
| 12 a menos de 24 GiB e Android 10 (API 29) ou superior | Qwen 2.5 Coder 7B · 4,7 GB |
| 24 GiB ou mais e Android 10+ | Qwen 2.5 Coder 14B · 9,0 GB |
| 12 GiB ou mais em Android anterior à API 29 | Phi-3 Mini (API 24–25) ou Phi-4 Mini (API 26–28) |

Não há catálogo nem escolha manual: o app exibe o modelo escolhido automaticamente e o motivo da recomendação. Este APK foi compilado para CPU 64 bits; aparelhos 32 bits não são compatíveis. O chipset e o modelo do aparelho também são detectados e exibidos; como o identificador de hardware pode ser apenas um codinome de placa, a recomendação prioriza sinais mais confiáveis de compatibilidade. O download pode ser cancelado e reiniciado, e o arquivo fica no armazenamento privado do app. Depois, toque em **Carregar modelo neste aparelho**.

A execucao inicial usa CPU para priorizar compatibilidade. A recomendacao usa RAM total, nao a memoria que esta livre no momento; portanto, o modelo ainda pode nao carregar se outros apps estiverem consumindo muita memoria. A velocidade depende do chipset e da arquitetura. Pelo botao **Remover modelo**, e possivel apagar o arquivo e liberar armazenamento.

Os pesos são baixados diretamente dos repositórios indicados no código: [Qwen Coder 0,5B](https://huggingface.co/Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF), [1,5B](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF), [3B](https://huggingface.co/Qwen/Qwen2.5-Coder-3B-Instruct-GGUF), [7B](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF), [14B](https://huggingface.co/Qwen/Qwen2.5-Coder-14B-Instruct-GGUF), [Qwen3 4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF), [Phi-3 Mini](https://huggingface.co/microsoft/Phi-3-mini-4k-instruct-gguf) e [Phi-4 Mini](https://huggingface.co/unsloth/Phi-4-mini-instruct-GGUF). As licenças variam entre modelos; consulte a licença de cada repositório antes de redistribuir pesos ou o aplicativo.

Referências: [Expo development builds](https://docs.expo.dev/develop/development-builds/introduction/) e [Android ADB over Wi-Fi](https://developer.android.com/tools/adb#wireless).

## Configurar autenticacao e banco em nuvem

Para criar usuarios e guardar sessoes no Firebase, siga o guia completo em [CONFIGS.md](./CONFIGS.md).

Para verificar a conexao do aplicativo com o Neon via API Express, consulte [NEON.md](./NEON.md).

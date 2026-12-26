import { File, Paths, type DownloadProgress, type DownloadTask } from 'expo-file-system';
import { initLlama, type LlamaContext } from 'llama.rn';
import type { HardwareProfile } from './hardware';

export type LocalModel = {
  id:
    | 'qwen-0.5b'
    | 'qwen-1.5b'
    | 'qwen-3b'
    | 'qwen3-4b'
    | 'phi3-mini'
    | 'phi4-mini'
    | 'qwen-7b'
    | 'qwen-14b';
  name: string;
  parameters: string;
  specialty: string;
  quantization: string;
  sizeBytes: number;
  sizeLabel: string;
  minimumRamBytes: number;
  minimumApiLevel: number;
  lowRamEligible: boolean;
  filename: string;
  repository: string;
  revision: string;
};

export type ModelRecommendation = {
  model: LocalModel;
  reason: string;
};

const GIB = 1024 ** 3;
const MIN_ANDROID_API_FOR_3B = 26;
const MIN_ANDROID_API_FOR_NEWER_MODELS = 29;

export const LOCAL_MODELS: LocalModel[] = [
  {
    id: 'qwen-0.5b',
    name: 'Qwen 2.5 Coder',
    parameters: '0,5B',
    specialty: 'Código · mais leve',
    quantization: 'Q4_K_M',
    sizeBytes: 491_400_064,
    sizeLabel: '0,49 GB',
    minimumRamBytes: 2 * GIB,
    minimumApiLevel: 24,
    lowRamEligible: true,
    filename: 'qwen2.5-coder-0.5b-instruct-q4_k_m.gguf',
    repository: 'Qwen/Qwen2.5-Coder-0.5B-Instruct-GGUF',
    revision: 'ebb2015119c907b064c512bf053e945850b5875f',
  },
  {
    id: 'qwen-1.5b',
    name: 'Qwen 2.5 Coder',
    parameters: '1,5B',
    specialty: 'Código',
    quantization: 'Q4_K_M',
    sizeBytes: 1_117_320_768,
    sizeLabel: '1,1 GB',
    minimumRamBytes: 4 * GIB,
    minimumApiLevel: 24,
    lowRamEligible: false,
    filename: 'qwen2.5-coder-1.5b-instruct-q4_k_m.gguf',
    repository: 'Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF',
    revision: 'f86cb2c1fa58255f8052cc32aeede1b7482d4361',
  },
  {
    id: 'qwen-3b',
    name: 'Qwen 2.5 Coder',
    parameters: '3B',
    specialty: 'Código',
    quantization: 'Q4_K_M',
    sizeBytes: 2_104_932_800,
    sizeLabel: '2,1 GB',
    minimumRamBytes: 6 * GIB,
    minimumApiLevel: MIN_ANDROID_API_FOR_3B,
    lowRamEligible: false,
    filename: 'qwen2.5-coder-3b-instruct-q4_k_m.gguf',
    repository: 'Qwen/Qwen2.5-Coder-3B-Instruct-GGUF',
    revision: 'f74adce6aa16316c625447af059dbebe4983757c',
  },
  {
    id: 'qwen3-4b',
    name: 'Qwen3',
    parameters: '4B',
    specialty: 'Código + raciocínio geral',
    quantization: 'Q4_K_M',
    sizeBytes: 2_497_280_256,
    sizeLabel: '2,5 GB',
    minimumRamBytes: 8 * GIB,
    minimumApiLevel: MIN_ANDROID_API_FOR_NEWER_MODELS,
    lowRamEligible: false,
    filename: 'Qwen3-4B-Q4_K_M.gguf',
    repository: 'Qwen/Qwen3-4B-GGUF',
    revision: 'bc640142c66e1fdd12af0bd68f40445458f3869b',
  },
  {
    id: 'phi3-mini',
    name: 'Microsoft Phi-3 Mini',
    parameters: '3,8B',
    specialty: 'Código + uso geral',
    quantization: 'Q4',
    sizeBytes: 2_393_231_072,
    sizeLabel: '2,4 GB',
    minimumRamBytes: 8 * GIB,
    minimumApiLevel: 24,
    lowRamEligible: false,
    filename: 'Phi-3-mini-4k-instruct-q4.gguf',
    repository: 'microsoft/Phi-3-mini-4k-instruct-gguf',
    revision: 'a64113399c2f6b8ad3e11c394733a2ddadaa7f33',
  },
  {
    id: 'phi4-mini',
    name: 'Microsoft Phi-4 Mini',
    parameters: '3,8B',
    specialty: 'Código + matemática + uso geral',
    quantization: 'Q4_K_M',
    sizeBytes: 2_491_874_272,
    sizeLabel: '2,5 GB',
    minimumRamBytes: 8 * GIB,
    minimumApiLevel: MIN_ANDROID_API_FOR_3B,
    lowRamEligible: false,
    filename: 'Phi-4-mini-instruct-Q4_K_M.gguf',
    repository: 'unsloth/Phi-4-mini-instruct-GGUF',
    revision: '78eb92a46fc37e6b524df991ed9aca9bc6aa7b80',
  },
  {
    id: 'qwen-7b',
    name: 'Qwen 2.5 Coder',
    parameters: '7B',
    specialty: 'Código · respostas mais elaboradas',
    quantization: 'Q4_K_M',
    sizeBytes: 4_683_073_536,
    sizeLabel: '4,7 GB',
    minimumRamBytes: 12 * GIB,
    minimumApiLevel: MIN_ANDROID_API_FOR_NEWER_MODELS,
    lowRamEligible: false,
    filename: 'qwen2.5-coder-7b-instruct-q4_k_m.gguf',
    repository: 'Qwen/Qwen2.5-Coder-7B-Instruct-GGUF',
    revision: '13fb94bfda8c8cf22497dc57b78f391a9acb426a',
  },
  {
    id: 'qwen-14b',
    name: 'Qwen 2.5 Coder',
    parameters: '14B',
    specialty: 'Código · aparelhos topo de linha',
    quantization: 'Q4_K_M',
    sizeBytes: 8_988_110_272,
    sizeLabel: '9,0 GB',
    minimumRamBytes: 24 * GIB,
    minimumApiLevel: MIN_ANDROID_API_FOR_NEWER_MODELS,
    lowRamEligible: false,
    filename: 'qwen2.5-coder-14b-instruct-q4_k_m.gguf',
    repository: 'Qwen/Qwen2.5-Coder-14B-Instruct-GGUF',
    revision: 'd0a692ef765eefbf2fabb130b3cb2e8917e3d225',
  },
];

export function recommendModel(hardware: HardwareProfile): ModelRecommendation {
  const apiLevel = hardware.apiLevel ?? 0;
  const modelById = (id: LocalModel['id']) =>
    LOCAL_MODELS.find((model) => model.id === id) ?? LOCAL_MODELS[0];

  if (!hardware.supports64Bit) {
    return {
      model: modelById('qwen-0.5b'),
      reason: 'CPU de 32 bits; este APK requer 64 bits e não pode executar modelos neste aparelho.',
    };
  }
  if (apiLevel < 24) {
    return {
      model: modelById('qwen-0.5b'),
      reason: 'Este app requer Android API 24 ou superior; nenhum modelo pode ser executado nesta versão.',
    };
  }
  if (hardware.ramBytes < modelById('qwen-0.5b').minimumRamBytes) {
    return {
      model: modelById('qwen-0.5b'),
      reason: 'Menos de 2 GiB de RAM total; nenhum modelo do app atende ao mínimo estimado.',
    };
  }
  if (hardware.isLowRamDevice) {
    return {
      model: modelById('qwen-0.5b'),
      reason: 'O Android classificou este aparelho como baixa RAM; recomendado o modelo de 0,5B.',
    };
  }
  if (hardware.ramBytes < modelById('qwen-1.5b').minimumRamBytes) {
    return {
      model: modelById('qwen-0.5b'),
      reason: 'Menos de 4 GiB de RAM total; o modelo 0,5B reduz a pressão de memória.',
    };
  }
  if (hardware.ramBytes < modelById('qwen-3b').minimumRamBytes) {
    return {
      model: modelById('qwen-1.5b'),
      reason: 'Pelo menos 4 GiB de RAM; Qwen Coder 1,5B é a opção mais equilibrada neste perfil.',
    };
  }
  if (hardware.ramBytes < modelById('qwen3-4b').minimumRamBytes) {
    if (apiLevel < MIN_ANDROID_API_FOR_3B) {
      return {
        model: modelById('qwen-1.5b'),
        reason: 'Menos de 8 GiB de RAM e Android anterior à API 26; recomendado Qwen Coder 1,5B.',
      };
    }
    return {
      model: modelById('qwen-3b'),
      reason: 'Pelo menos 6 GiB de RAM e Android 8+; recomendado o modelo especializado em código de 3B.',
    };
  }
  if (apiLevel < MIN_ANDROID_API_FOR_NEWER_MODELS) {
    const compatiblePhiModel = apiLevel >= MIN_ANDROID_API_FOR_3B
      ? modelById('phi4-mini')
      : modelById('phi3-mini');
    return {
      model: compatiblePhiModel,
      reason:
        apiLevel >= MIN_ANDROID_API_FOR_3B
          ? 'Pelo menos 8 GiB de RAM e Android 8 ou 9; Phi-4 Mini foi escolhido para este perfil de sistema.'
          : 'Pelo menos 8 GiB de RAM e Android 7; Phi-3 Mini foi escolhido para este perfil de sistema.',
    };
  }
  if (hardware.ramBytes < modelById('qwen-14b').minimumRamBytes) {
    if (hardware.ramBytes < modelById('qwen-7b').minimumRamBytes) {
      return {
        model: modelById('qwen3-4b'),
        reason: 'Android 10 ou superior e pelo menos 8 GiB de RAM; Qwen3 4B combina programação e raciocínio geral.',
      };
    }
    return {
      model: modelById('qwen-7b'),
      reason: 'Pelo menos 12 GiB de RAM, 64 bits e Android 10+; recomendado o coder 7B.',
    };
  }
  return {
    model: modelById('qwen-14b'),
    reason: 'Pelo menos 24 GiB de RAM, 64 bits e Android 10 ou superior; este aparelho pode tentar o coder 14B.',
  };
}

export function isModelCompatible(
  model: LocalModel,
  hardware: HardwareProfile,
): boolean {
  return (
    hardware.supports64Bit &&
    (hardware.apiLevel ?? 0) >= model.minimumApiLevel &&
    hardware.ramBytes >= model.minimumRamBytes &&
    (!hardware.isLowRamDevice || model.lowRamEligible)
  );
}

function getModelFile(model: LocalModel) {
  return new File(Paths.document, model.filename);
}

export function isModelDownloaded(model: LocalModel) {
  const modelFile = getModelFile(model);
  return modelFile.exists && modelFile.size === model.sizeBytes;
}

export function hasSpaceForModel(model: LocalModel) {
  return Paths.availableDiskSpace >= model.sizeBytes + 512 * 1024 * 1024;
}

export function createModelDownloadTask(
  model: LocalModel,
  onProgress: (progress: DownloadProgress) => void,
): DownloadTask {
  removeModelFile(model);
  const modelFile = getModelFile(model);
  const modelUrl =
    `https://huggingface.co/${model.repository}/resolve/${model.revision}/${model.filename}?download=true`;
  return File.createDownloadTask(modelUrl, modelFile, {
    onProgress,
  });
}

export function removeModelFile(model: LocalModel) {
  const modelFile = getModelFile(model);
  if (modelFile.exists) {
    modelFile.delete();
  }
}

export async function loadLocalModel(
  model: LocalModel,
  onProgress: (progress: number) => void,
): Promise<LlamaContext> {
  if (!isModelDownloaded(model)) {
    throw new Error('O arquivo do modelo nao esta completo. Baixe-o novamente.');
  }

  const modelFile = getModelFile(model);
  return initLlama(
    {
      model: modelFile.uri,
      n_ctx: 2048,
      n_batch: 256,
      n_gpu_layers: 0,
    },
    onProgress,
  );
}

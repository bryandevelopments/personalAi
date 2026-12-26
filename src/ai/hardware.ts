import * as Device from 'expo-device';
import {
  getHardware,
  supportedAbis,
  getTotalMemory,
  getApiLevel,
  isLowRamDevice,
} from 'react-native-device-info';

export type HardwareProfile = {
  ramBytes: number;
  ramLabel: string;
  androidVersion: string | null;
  apiLevel: number | null;
  chipset: string;
  manufacturer: string | null;
  modelName: string | null;
  architecture: string[];
  supports64Bit: boolean;
  isLowRamDevice: boolean;
};

export async function detectHardwareProfile(): Promise<HardwareProfile> {
  const [ramBytes, apiLevel, chipset, architecture] = await Promise.all([
    getTotalMemory(),
    getApiLevel(),
    getHardware(),
    supportedAbis(),
  ]);
  const lowRamDevice = isLowRamDevice();

  const ramLabel =
    ramBytes >= 1024 ** 3
      ? `${(ramBytes / 1024 ** 3).toFixed(1)} GiB`
      : `${Math.max(1, Math.round(ramBytes / 1024 ** 2))} MB`;

  return {
    ramBytes,
    ramLabel,
    androidVersion: Device.osVersion,
    apiLevel: apiLevel || Device.platformApiLevel,
    chipset: chipset || 'Nao identificado',
    manufacturer: Device.manufacturer,
    modelName: Device.modelName,
    architecture,
    isLowRamDevice: lowRamDevice,
    supports64Bit:
      architecture.some((item) => item.includes('64') || item.includes('arm64')) ||
      (Device.supportedCpuArchitectures ?? []).some(
        (item) => item.includes('64') || item.includes('arm64'),
      ),
  };
}

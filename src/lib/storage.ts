import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const prefix = 'self-care:';

export async function getStored<T>(key: string): Promise<T | null> {
  const value = Platform.OS === 'web'
    ? globalThis.localStorage?.getItem(`${prefix}${key}`)
    : await AsyncStorage.getItem(`${prefix}${key}`);
  return value ? (JSON.parse(value) as T) : null;
}

export async function setStored<T>(key: string, value: T) {
  const serialized = JSON.stringify(value);
  if (Platform.OS === 'web') {
    globalThis.localStorage?.setItem(`${prefix}${key}`, serialized);
    return;
  }
  await AsyncStorage.setItem(`${prefix}${key}`, serialized);
}
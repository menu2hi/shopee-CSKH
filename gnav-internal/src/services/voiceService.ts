import * as Speech from 'expo-speech';

let lastSpokenKey = '';
let lastSpokenTimestamp = 0;

export function speakVietnamese(
  text: string,
  options?: { rate?: number; force?: boolean; dedupeKey?: string }
): void {
  const clean = text.trim();
  if (!clean) return;

  const now = Date.now();
  const key = options?.dedupeKey || clean;
  if (!options?.force && key === lastSpokenKey && now - lastSpokenTimestamp < 12000) {
    return;
  }

  lastSpokenKey = key;
  lastSpokenTimestamp = now;

  Speech.stop();
  Speech.speak(clean, {
    language: 'vi-VN',
    rate: options?.rate ?? 1.0,
    pitch: 1.0,
  });
}

export function stopSpeaking(): void {
  Speech.stop();
}

import { useCallback, useEffect, useRef, useState } from 'react';

const SECONDS = 6;

export function useSiren(keys: readonly string[], districtId: string) {
  const [enabled, setEnabled] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [sounding, setSounding] = useState(false);
  const context = useRef<AudioContext | null>(null);
  const oscillator = useRef<OscillatorNode | null>(null);
  const playing = useRef<{ districtId: string; keys: Set<string> } | null>(null);
  const heard = useRef(new Set<string>());

  const silence = useCallback(() => {
    oscillator.current?.disconnect();
    oscillator.current = null;
    playing.current = null;
    setSounding(false);
  }, []);

  async function toggle() {
    if (enabled) {
      silence();
      setEnabled(false);
      return;
    }
    try {
      const audio = context.current ?? new AudioContext();
      context.current = audio;
      await audio.resume();
      if (audio.state !== 'running') throw new Error('Audio unavailable');
      setUnavailable(false);
      setEnabled(true);
    } catch {
      setUnavailable(true);
    }
  }

  useEffect(() => {
    const audio = context.current;
    const current = playing.current;
    if (current && (current.districtId !== districtId || !keys.some(key => current.keys.has(key)))) silence();
    if (!enabled || !audio || audio.state !== 'running' || document.hidden) return;
    const newWarnings = keys.filter(key => !heard.current.has(key));
    if (!newWarnings.length) return;
    silence();

    const tone = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime;
    tone.type = 'sine';
    tone.frequency.setValueAtTime(520, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.13, start + 0.15);
    for (let second = 0; second < SECONDS; second++) {
      tone.frequency.linearRampToValueAtTime(860, start + second + 0.55);
      tone.frequency.linearRampToValueAtTime(520, start + second + 1);
    }
    gain.gain.setValueAtTime(0.13, start + SECONDS - 0.3);
    gain.gain.linearRampToValueAtTime(0, start + SECONDS);
    tone.connect(gain).connect(audio.destination);
    tone.onended = () => {
      gain.disconnect();
      if (oscillator.current === tone) silence();
    };
    oscillator.current = tone;
    playing.current = { districtId, keys: new Set(newWarnings) };
    tone.start(start);
    tone.stop(start + SECONDS);
    for (const key of newWarnings) heard.current.add(key);
    setSounding(true);
  }, [keys, districtId, enabled, silence]);

  useEffect(() => {
    function handleVisibility() {
      if (document.hidden) silence();
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      oscillator.current?.disconnect();
      if (context.current) void context.current.close().catch(() => {});
      context.current = null;
    };
  }, [silence]);

  return { enabled, unavailable, sounding, toggle, silence };
}

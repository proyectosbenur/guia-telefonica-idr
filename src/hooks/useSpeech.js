import { useState, useEffect, useRef, useCallback } from 'react';
import { buildSpeechScript } from '../utils/formatters';

/**
 * Hook de voz bidireccional:
 * 1) Lectura por voz (Speech Synthesis) en español para dictar teléfonos e internos.
 * 2) Búsqueda por voz (Speech Recognition) para dictar consultas.
 */
export function useSpeech(onVoiceQuery) {
  const [speakingId, setSpeakingId] = useState(null);
  const [speakingLabel, setSpeakingLabel] = useState('');
  const [rate, setRate] = useState(0.95);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState('');

  const recognitionRef = useRef(null);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const sttSupported =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const pickSpanishVoice = useCallback(() => {
    if (!ttsSupported) return null;
    const voices = window.speechSynthesis.getVoices();
    const preferred = ['es-UY', 'es-AR', 'es-ES', 'es-MX', 'es-US'];
    for (const lang of preferred) {
      const match = voices.find((v) => v.lang.toLowerCase().startsWith(lang.toLowerCase()));
      if (match) return match;
    }
    return voices.find((v) => v.lang.toLowerCase().startsWith('es')) || null;
  }, [ttsSupported]);

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setSpeakingLabel('');
  }, [ttsSupported]);

  const speakEntry = useCallback(
    (entry) => {
      if (!ttsSupported) {
        setVoiceError('Su navegador no admite lectura por voz.');
        return;
      }

      if (speakingId === entry.id) {
        stopSpeaking();
        return;
      }

      window.speechSynthesis.cancel();
      const text = buildSpeechScript(entry);
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickSpanishVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || 'es-UY';
      utterance.rate = rate;
      utterance.pitch = 1;

      utterance.onstart = () => {
        setSpeakingId(entry.id);
        setSpeakingLabel(entry.nombre);
        setVoiceError('');
      };
      utterance.onend = () => {
        setSpeakingId(null);
        setSpeakingLabel('');
      };
      utterance.onerror = () => {
        setSpeakingId(null);
        setSpeakingLabel('');
      };

      window.speechSynthesis.speak(utterance);
    },
    [ttsSupported, speakingId, stopSpeaking, pickSpanishVoice, rate]
  );

  const speakMessage = useCallback(
    (text, label = 'Asistente IDR') => {
      if (!ttsSupported) return;
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voice = pickSpanishVoice();
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang || 'es-UY';
      utterance.rate = rate;
      utterance.onstart = () => {
        setSpeakingId('assistant');
        setSpeakingLabel(label);
      };
      utterance.onend = () => {
        setSpeakingId(null);
        setSpeakingLabel('');
      };
      window.speechSynthesis.speak(utterance);
    },
    [ttsSupported, pickSpanishVoice, rate]
  );

  const toggleListening = useCallback(() => {
    if (!sttSupported) {
      setVoiceError('La búsqueda por voz no está disponible en este navegador. Pruebe con Chrome o Edge.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    try {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.lang = 'es-UY';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        stopSpeaking();
        setListening(true);
        setVoiceError('');
      };

      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        if (transcript && onVoiceQuery) {
          onVoiceQuery(transcript);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === 'not-allowed') {
          setVoiceError('Permiso de micrófono denegado. Habilítelo en su navegador.');
        } else if (event.error !== 'aborted') {
          setVoiceError('No se pudo escuchar con claridad. Intente nuevamente.');
        }
      };

      recognition.onend = () => {
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError('Error al iniciar el micrófono.');
    }
  }, [sttSupported, listening, stopSpeaking, onVoiceQuery]);

  useEffect(() => {
    return () => {
      if (ttsSupported) window.speechSynthesis.cancel();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [ttsSupported]);

  return {
    speakingId,
    speakingLabel,
    rate,
    setRate,
    listening,
    voiceError,
    setVoiceError,
    ttsSupported,
    sttSupported,
    speakEntry,
    speakMessage,
    stopSpeaking,
    toggleListening,
  };
}

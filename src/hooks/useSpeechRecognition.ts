import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  readonly length: number;
  readonly [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.webkitSpeechRecognition ?? win.SpeechRecognition ?? null;
}

export type ListeningMode = 'idle' | 'live' | 'dictate';

export interface UseSpeechRecognitionResult {
  readonly isSupported: boolean;
  readonly mode: ListeningMode;
  readonly interimText: string;
  readonly errorMessage: string | null;
  readonly startLiveCallMode: () => void;
  readonly startSingleDictation: () => void;
  readonly stopListening: () => void;
  readonly clearError: () => void;
}

/**
 * Wraps the browser Web Speech API (webkitSpeechRecognition / SpeechRecognition, en-IN)
 * for both continuous Live Call Mode and single-utterance dictation, with automatic
 * graceful fallback when a browser does not support speech recognition.
 */
export function useSpeechRecognition(
  onFinalTranscript: (chunk: string) => void,
): UseSpeechRecognitionResult {
  const isSupported = getSpeechRecognitionCtor() !== null;
  const [mode, setMode] = useState<ListeningMode>('idle');
  const [interimText, setInterimText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const shouldKeepLiveRef = useRef(false);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const stopListening = useCallback(() => {
    shouldKeepLiveRef.current = false;
    setMode('idle');
    setInterimText('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already stopped.
      }
      recognitionRef.current = null;
    }
  }, []);

  const startRecognition = useCallback(
    (targetMode: 'live' | 'dictate') => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) {
        setErrorMessage(
          'Live voice listening is not supported in this browser. Please type or paste what the caller said in the box below.',
        );
        return;
      }

      stopListening();
      setErrorMessage(null);

      const recognition = new Ctor();
      recognition.lang = 'en-IN';
      recognition.continuous = targetMode === 'live';
      recognition.interimResults = true;

      shouldKeepLiveRef.current = targetMode === 'live';
      recognitionRef.current = recognition;
      setMode(targetMode);

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript ?? '';
          if (result?.isFinal) {
            finalChunk += `${text} `;
          } else {
            interimChunk += text;
          }
        }

        setInterimText(interimChunk.trim());
        if (finalChunk.trim().length > 0) {
          onFinalRef.current(finalChunk.trim());
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'no-speech' && shouldKeepLiveRef.current) {
          // Normal silence during a phone call — keep listening quietly.
          return;
        }
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldKeepLiveRef.current = false;
          setMode('idle');
          setInterimText('');
          setErrorMessage(
            'Microphone permission was blocked. You can allow microphone access or type what the caller said below.',
          );
          return;
        }
        if (event.error !== 'aborted') {
          setErrorMessage(
            'Could not hear clearly from the microphone. You can try again or type what the caller said below.',
          );
        }
      };

      recognition.onend = () => {
        if (shouldKeepLiveRef.current) {
          // Chrome stops continuous recognition after ~60s of speech; restart cleanly.
          try {
            recognition.start();
          } catch {
            shouldKeepLiveRef.current = false;
            setMode('idle');
            setInterimText('');
          }
        } else {
          setMode('idle');
          setInterimText('');
        }
      };

      try {
        recognition.start();
      } catch {
        shouldKeepLiveRef.current = false;
        setMode('idle');
        setErrorMessage(
          'Could not start the microphone. Please type what the caller said in the box below.',
        );
      }
    },
    [stopListening],
  );

  useEffect(() => {
    return () => {
      shouldKeepLiveRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors.
        }
      }
    };
  }, []);

  return {
    isSupported,
    mode,
    interimText,
    errorMessage,
    startLiveCallMode: useCallback(() => startRecognition('live'), [startRecognition]),
    startSingleDictation: useCallback(() => startRecognition('dictate'), [startRecognition]),
    stopListening,
    clearError: useCallback(() => setErrorMessage(null), []),
  };
}

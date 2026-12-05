export const MAX_TRANSCRIPT_LENGTH = 5000;

export interface ValidationSuccess {
  readonly ok: true;
  readonly text: string;
}

export interface ValidationError {
  readonly ok: false;
  readonly error: string;
}

export type ValidationResult = ValidationSuccess | ValidationError;

/**
 * Validates and cleans user-supplied call transcript text before analysis.
 * Enforces the 5000-character ceiling and strips non-printable control characters
 * so downstream prompts and cache keys stay clean and bounded.
 */
export function validateCheckInput(body: unknown): ValidationResult {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'Request body must be a JSON object with a "text" field.' };
  }

  const rawText = (body as Record<string, unknown>).text;
  if (typeof rawText !== 'string') {
    return { ok: false, error: 'Please type or speak what the caller said.' };
  }

  // Strip ASCII control characters except newlines and tabs so pasted text stays readable.
  const cleaned = rawText.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();

  if (cleaned.length === 0) {
    return { ok: false, error: 'Please enter what the caller said before checking.' };
  }

  if (cleaned.length > MAX_TRANSCRIPT_LENGTH) {
    return {
      ok: false,
      error: `Text is too long. Please keep it under ${MAX_TRANSCRIPT_LENGTH} characters.`,
    };
  }

  return { ok: true, text: cleaned };
}

/**
 * Escapes closing <transcript> tags inside untrusted text so a caller reading
 * prompt-injection text aloud cannot break out of the data delimiter.
 */
export function sanitizeForTranscriptTag(text: string): string {
  return text.replace(/<\/?transcript\s*>/gi, '[transcript]');
}

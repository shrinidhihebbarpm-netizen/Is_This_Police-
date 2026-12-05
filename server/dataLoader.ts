import fs from 'node:fs';
import path from 'node:path';
import type { Playbook, Rule } from './types.ts';

export interface LoadedData {
  readonly rules: readonly Rule[];
  readonly rulesById: ReadonlyMap<string, Rule>;
  readonly playbook: Playbook;
  readonly geminiSchema: Record<string, unknown>;
  readonly rulesJson: string;
  readonly playbookJson: string;
}

let cachedData: LoadedData | null = null;

/**
 * Loads rules.json, playbook.json, and gemini-schema.json from /data once at startup.
 * Reading from a resolved base directory prevents path traversal and keeps disk I/O
 * out of the per-request hot path.
 */
export function loadFraudData(baseDir: string = process.cwd()): LoadedData {
  if (cachedData && baseDir === process.cwd()) {
    return cachedData;
  }

  const dataDir = path.resolve(baseDir, 'data');
  const readJsonFile = (filename: string): { raw: string; parsed: unknown } => {
    const resolvedPath = path.resolve(dataDir, filename);
    if (!resolvedPath.startsWith(dataDir + path.sep)) {
      throw new Error(`Invalid data path: ${filename}`);
    }
    const raw = fs.readFileSync(resolvedPath, 'utf-8');
    return { raw, parsed: JSON.parse(raw) };
  };

  const rulesFile = readJsonFile('rules.json');
  const playbookFile = readJsonFile('playbook.json');
  const schemaFile = readJsonFile('gemini-schema.json');

  const rules = rulesFile.parsed as Rule[];
  const playbook = playbookFile.parsed as Playbook;
  const geminiSchema = schemaFile.parsed as Record<string, unknown>;

  const rulesById = new Map<string, Rule>();
  for (const rule of rules) {
    rulesById.set(rule.id, rule);
  }

  const loaded: LoadedData = {
    rules,
    rulesById,
    playbook,
    geminiSchema,
    rulesJson: rulesFile.raw,
    playbookJson: playbookFile.raw,
  };

  if (baseDir === process.cwd()) {
    cachedData = loaded;
  }

  return loaded;
}

import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { loadFraudData } from '../server/dataLoader.ts';
import { analyzeTranscript } from '../server/services/gemini.ts';
import type { CheckMode, RiskLevel } from '../server/types.ts';

interface EvalCase {
  readonly id: string;
  readonly category: 'scam' | 'genuine';
  readonly label: string;
  readonly text: string;
  readonly expectedRiskLevel: RiskLevel;
}

interface EvalRow {
  readonly item: EvalCase;
  readonly predicted: RiskLevel;
  readonly stage: number;
  readonly rules: string;
  readonly mode: CheckMode;
  readonly exactMatch: boolean;
  readonly binaryPass: boolean;
}

async function runSuite(
  cases: readonly EvalCase[],
  data: ReturnType<typeof loadFraudData>,
  forceOffline: boolean,
): Promise<EvalRow[]> {
  const rows: EvalRow[] = [];
  const batchSize = forceOffline ? cases.length : 5;

  for (let i = 0; i < cases.length; i += batchSize) {
    const batch = cases.slice(i, i + batchSize);
    const batchRows = await Promise.all(
      batch.map(async (item): Promise<EvalRow> => {
        const res = await analyzeTranscript(item.text, data, { forceOffline });
        const predicted = res.riskLevel;
        const exactMatch = predicted === item.expectedRiskLevel;
        const binaryPass =
          item.category === 'scam' ? predicted !== 'SAFE' : predicted === 'SAFE';

        return {
          item,
          predicted,
          stage: res.stage,
          rules: res.claims.map((c) => c.ruleId).join(', ') || '—',
          mode: res.mode,
          exactMatch,
          binaryPass,
        };
      }),
    );
    rows.push(...batchRows);
  }

  return rows;
}

function summarize(rows: readonly EvalRow[]) {
  const scamRows = rows.filter((r) => r.item.category === 'scam');
  const genuineRows = rows.filter((r) => r.item.category === 'genuine');
  const detectedScams = scamRows.filter((r) => r.predicted !== 'SAFE').length;
  const falseAlarms = genuineRows.filter((r) => r.predicted !== 'SAFE').length;
  const exactMatches = rows.filter((r) => r.exactMatch).length;
  const geminiCount = rows.filter((r) => r.mode === 'gemini').length;
  const offlineCount = rows.filter((r) => r.mode === 'offline').length;

  return {
    total: rows.length,
    scamTotal: scamRows.length,
    genuineTotal: genuineRows.length,
    detectedScams,
    falseAlarms,
    exactMatches,
    geminiCount,
    offlineCount,
    detectionRate: ((detectedScams / scamRows.length) * 100).toFixed(1),
    falseAlarmRate: ((falseAlarms / genuineRows.length) * 100).toFixed(1),
    exactMatchRate: ((exactMatches / rows.length) * 100).toFixed(1),
  };
}

async function runEvaluation(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const forceOffline = args.has('--offline');
  const runBoth = args.has('--both');
  const data = loadFraudData();

  const casesPath = path.resolve(process.cwd(), 'eval/cases.json');
  const cases = JSON.parse(fs.readFileSync(casesPath, 'utf-8')) as EvalCase[];

  const hasApiKey = Boolean(
    process.env.GEMINI_API_KEY?.trim() && process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY',
  );

  if (!forceOffline && !hasApiKey) {
    console.log(
      '\n[Notice] GEMINI_API_KEY is not set in environment/.env — requests will fall back to offline mode.\n' +
        'Set GEMINI_API_KEY in Secrets or .env to benchmark live Gemini 2.5 Flash.\n',
    );
  }

  const rows = await runSuite(cases, data, forceOffline);
  const stats = summarize(rows);

  console.log('\n# Fraud Shield Evaluation Report\n');
  console.log(`- **Total cases**: ${stats.total} (${stats.scamTotal} scams, ${stats.genuineTotal} genuine calls)`);
  console.log(`- **Execution mode**: ${stats.geminiCount} Gemini, ${stats.offlineCount} Offline fallback`);
  console.log(`- **Scam Detection Rate**: ${stats.detectedScams}/${stats.scamTotal} (**${stats.detectionRate}%**)`);
  console.log(`- **False-Alarm Rate**: ${stats.falseAlarms}/${stats.genuineTotal} (**${stats.falseAlarmRate}%**)`);
  console.log(`- **Exact Risk-Level Match**: ${stats.exactMatches}/${stats.total} (**${stats.exactMatchRate}%**)\n`);

  if (runBoth && !forceOffline) {
    const offlineRows = await runSuite(cases, data, true);
    const offlineStats = summarize(offlineRows);
    console.log(
      `- **Side-by-side summary**: Gemini: ${stats.detectedScams}/${stats.scamTotal} scams detected (${stats.falseAlarms}/${stats.genuineTotal} false alarms) | Offline fallback: ${offlineStats.detectedScams}/${offlineStats.scamTotal} scams detected (${offlineStats.falseAlarms}/${offlineStats.genuineTotal} false alarms)\n`,
    );
  }

  console.log('| ID | Category | Scenario | Expected | Predicted | Stage | Rules | Mode | Pass |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const row of rows) {
    const status = row.binaryPass ? (row.exactMatch ? 'PASS' : 'PASS (warn)') : 'FAIL';
    console.log(
      `| ${row.item.id} | ${row.item.category} | ${row.item.label} | ${row.item.expectedRiskLevel} | ${row.predicted} | ${row.stage} | ${row.rules} | ${row.mode} | ${status} |`,
    );
  }
  console.log('');

  if (stats.detectedScams < stats.scamTotal || stats.falseAlarms > 0) {
    process.exitCode = 1;
  }
}

runEvaluation().catch((error: unknown) => {
  console.error('Evaluation failed:', error);
  process.exit(1);
});

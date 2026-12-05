export type Verdict = 'FALSE' | 'SUSPICIOUS' | 'UNVERIFIED';
export type RiskLevel = 'SAFE' | 'CAUTION' | 'DANGER';
export type CheckMode = 'gemini' | 'offline';

export interface VerifiedClaim {
  readonly quote: string;
  readonly ruleId: string;
  readonly verdict: Verdict;
  readonly truth: string;
  readonly source: string;
  readonly url: string;
}

export interface CheckResponse {
  readonly claims: readonly VerifiedClaim[];
  readonly stage: number;
  readonly stageName: string;
  readonly riskLevel: RiskLevel;
  readonly nextDemand: string;
  readonly sayThis: string;
  readonly familySummary: string;
  readonly mode: CheckMode;
  readonly cached?: boolean;
}

export interface OfficialRule {
  readonly id: string;
  readonly claim: string;
  readonly verdict: Verdict;
  readonly truth: string;
  readonly source: string;
  readonly url: string;
}

export interface PlaybookStageInfo {
  readonly n: number;
  readonly name: string;
  readonly tells: readonly string[];
  readonly nextDemand: string;
}

export interface RulesApiPayload {
  readonly rules: readonly OfficialRule[];
  readonly playbook: {
    readonly script: string;
    readonly stages: readonly PlaybookStageInfo[];
  };
}

import type {
  CheckMode,
  CheckResponse,
  GeminiRawResponse,
  Playbook,
  RiskLevel,
  Rule,
  VerifiedClaim,
} from '../types.ts';

const SAFE_NEXT_DEMAND =
  'No scam script detected. Stay cautious: real agencies never demand secret video calls, OTPs, or urgent money transfers.';
const DEFAULT_SAY_THIS =
  'I am ending this call now. I will verify this independently with my family or at the local office.';
const DEFAULT_FAMILY_SUMMARY =
  'I just received a suspicious phone call claiming to be an official. I hung up and want to check with you before doing anything.';

/**
 * Joins Gemini's raw structured claims against the server's verified /data/rules.json.
 * Why: The LLM is never trusted to generate truth text or source URLs; unknown rule IDs
 * (including invented IDs or NONE) are dropped so sources can never be hallucinated.
 */
export function joinRulesToResponse(
  raw: GeminiRawResponse,
  rulesById: ReadonlyMap<string, Rule>,
  playbook: Playbook,
  mode: CheckMode = 'gemini',
): CheckResponse {
  const seenRuleIds = new Set<string>();
  const verifiedClaims: VerifiedClaim[] = [];

  for (const claim of raw.claims ?? []) {
    if (!claim || typeof claim.ruleId !== 'string') {
      continue;
    }

    const normalizedId = claim.ruleId.trim().toUpperCase();
    const matchedRule = rulesById.get(normalizedId);

    // Drop unknown rule IDs and NONE so every displayed card is backed by an official source.
    if (!matchedRule) {
      continue;
    }

    // Deduplicate identical rule matches to keep the screen calm and scannable for seniors.
    if (seenRuleIds.has(matchedRule.id)) {
      continue;
    }
    seenRuleIds.add(matchedRule.id);

    const quote =
      typeof claim.quote === 'string' && claim.quote.trim().length > 0
        ? claim.quote.trim()
        : matchedRule.claim;

    verifiedClaims.push({
      quote,
      ruleId: matchedRule.id,
      verdict: matchedRule.verdict,
      truth: matchedRule.truth,
      source: matchedRule.source,
      url: matchedRule.url,
    });
  }

  // Clamp stage to valid playbook bounds (0–4).
  const rawStage = typeof raw.stage === 'number' && Number.isFinite(raw.stage) ? Math.round(raw.stage) : 0;
  let stage = Math.max(0, Math.min(4, rawStage));

  // If no verified rules matched and riskLevel is SAFE, ensure stage is 0.
  let riskLevel: RiskLevel =
    raw.riskLevel === 'DANGER' || raw.riskLevel === 'CAUTION' || raw.riskLevel === 'SAFE'
      ? raw.riskLevel
      : 'CAUTION';

  // Safety floor: any verified FALSE rule (e.g. digital arrest, RBI safe account, OTP, AnyDesk)
  // must never be downgraded to SAFE.
  const hasFalseClaim = verifiedClaims.some((c) => c.verdict === 'FALSE');
  const hasSuspiciousClaim = verifiedClaims.some((c) => c.verdict === 'SUSPICIOUS');

  if (hasFalseClaim) {
    riskLevel = 'DANGER';
  } else if (hasSuspiciousClaim && riskLevel === 'SAFE') {
    riskLevel = 'CAUTION';
  }

  if (riskLevel === 'SAFE' && verifiedClaims.length === 0) {
    stage = 0;
  }

  // Always ground nextDemand directly from playbook.json for stages 1–4.
  const matchedStage = playbook.stages.find((s) => s.n === stage);
  const stageName = matchedStage ? matchedStage.name : 'Not matching digital-arrest script';
  const nextDemand = matchedStage
    ? matchedStage.nextDemand
    : riskLevel === 'SAFE'
      ? SAFE_NEXT_DEMAND
      : raw.nextDemand?.trim() || SAFE_NEXT_DEMAND;

  const sayThis =
    typeof raw.sayThis === 'string' && raw.sayThis.trim().length > 0
      ? raw.sayThis.trim()
      : DEFAULT_SAY_THIS;

  const familySummary =
    typeof raw.familySummary === 'string' && raw.familySummary.trim().length > 0
      ? raw.familySummary.trim()
      : DEFAULT_FAMILY_SUMMARY;

  return {
    claims: verifiedClaims,
    stage,
    stageName,
    riskLevel,
    nextDemand,
    sayThis,
    familySummary,
    mode,
  };
}

import type { CheckResponse, Playbook, RiskLevel, Rule, VerifiedClaim } from '../types.ts';

interface RuleMatcher {
  readonly ruleId: string;
  readonly stageHint: number;
  readonly patterns: readonly RegExp[];
}

/**
 * Deterministic keyword & phrase matchers aligned to /data/rules.json (R1–R12)
 * and /data/playbook.json tells.
 * Designed for high recall on Indian digital-arrest / courier / TRAI / KYC scams
 * while avoiding false alarms on genuine calls (e.g., regular deliveries, clinic reminders,
 * or standard written police notices).
 */
const RULE_MATCHERS: readonly RuleMatcher[] = [
  {
    ruleId: 'R1',
    stageHint: 3,
    patterns: [
      /\bdigital\s+arrest\b/i,
      /\bvirtual\s+arrest\b/i,
      /\bonline\s+arrest\b/i,
      /\bhouse\s+arrest\b.*(?:video|call|camera|skype|whatsapp)/i,
      /\bstay\s+on\s+(?:this\s+|the\s+)?video(?:\s+call)?\b/i,
      /\bkeep\s+(?:your\s+)?(?:camera|video)\s+on\b/i,
      /\bunder\s+(?:digital|video)\s+(?:arrest|custody|surveillance)\b/i,
      /\bnot\s+allowed\s+to\s+(?:leave|end)\s+(?:the\s+)?video\b/i,
    ],
  },
  {
    ruleId: 'R2',
    stageHint: 2,
    patterns: [
      /\b(?:cbi|central\s+bureau|enforcement\s+directorate|\bed\b|narcotics|ncb|mumbai\s+police|delhi\s+police|cyber\s*(?:crime|police)|customs\s+officer|crime\s+branch)\b[\s\S]{0,140}\b(?:whatsapp|skype|zoom|video\s+call|video\s+statement|transferring\s+(?:your\s+)?call|connecting\s+you|arrest\s+warrant|non-bailable|fir\s+(?:registered|filed|against)|case\s+number|interrogat)/i,
      /\b(?:whatsapp|skype|video\s+call)\b[\s\S]{0,140}\b(?:cbi|enforcement\s+directorate|\bed\b|narcotics|mumbai\s+police|delhi\s+police|police\s+officer|customs|ips\s+officer|supreme\s+court|interrogat|statement)\b/i,
      /\b(?:transfer(?:ring)?|connect(?:ing)?)\s+(?:your\s+call|you)\s+to\s+(?:the\s+)?(?:mumbai\s+police|delhi\s+police|cbi|cyber\s+crime|narcotics|police\s+officer|customs)/i,
    ],
  },
  {
    ruleId: 'R3',
    stageHint: 4,
    patterns: [
      /\b(?:rbi|reserve\s+bank|government|supreme\s+court|secret)?\s*safe\s+account\b/i,
      /\bverification\s+account\b/i,
      /\brbi\s+(?:escrow|verification|monitoring|audit|security)?\s*account\b/i,
      /\b(?:transfer|move|send|deposit)\b[\s\S]{0,80}\b(?:verify|verification|audit|check\s+(?:your\s+)?(?:funds|money|account)|prove\s+(?:your\s+)?innocence|white\s+money)\b/i,
      /\b(?:refund|return(?:ed)?)\s+(?:it|your\s+money|the\s+amount|everything)\s+after\s+(?:the\s+)?(?:verification|audit|clearance|investigation)\b/i,
    ],
  },
  {
    ruleId: 'R4',
    stageHint: 3,
    patterns: [
      /\b(?:don'?t|do\s+not|never)\s+(?:tell|inform|call|contact|speak\s+to|talk\s+to)\s+(?:anyone|anybody|your\s+family|family|your\s+son|your\s+daughter|your\s+wife|your\s+husband|neighbours?|friends?)\b/i,
      /\b(?:keep\s+(?:this|it)\s+(?:a\s+)?secret|strictly\s+confidential|national\s+secret|official\s+secrets?\s+act|top\s+secret\s+investigation)\b/i,
      /\b(?:don'?t|do\s+not)\s+(?:disconnect|hang\s+up|cut\s+the\s+call|end\s+the\s+call)\b/i,
      /\b(?:lock\s+(?:your|the)\s+door|go\s+(?:to|into)\s+a\s+(?:private|separate|closed)\s+room|stay\s+alone)\b/i,
    ],
  },
  {
    ruleId: 'R5',
    stageHint: 1,
    patterns: [
      /\b(?:parcel|courier|package|shipment|fedex|dhl|bluedart|blue\s+dart|customs)\b[\s\S]{0,120}\b(?:drugs?|mdma|narcotics|cocaine|heroin|illegal|contraband|fake\s+passports?|passports?|seized|confiscated|expired\s+passports?|tiger\s+skin|sim\s+cards)\b/i,
      /\b(?:drugs?|mdma|fake\s+passports?|illegal\s+items|contraband)\b[\s\S]{0,120}\b(?:parcel|courier|package|shipment|fedex|dhl|customs)\b/i,
    ],
  },
  {
    ruleId: 'R6',
    stageHint: 1,
    patterns: [
      /\b(?:trai|telecom\s+regulatory|department\s+of\s+telecommunications?)\b[\s\S]{0,120}\b(?:disconnect|block(?:ed)?|suspend(?:ed)?|deactivat|crime|illegal|press\s+\d|two\s+hours|2\s+hours)\b/i,
      /\b(?:sim(?:\s+card)?|mobile\s+number|phone\s+number)\b[\s\S]{0,100}\b(?:will\s+be\s+(?:blocked|disconnected|suspended)|disconnected\s+in\s+\d|linked\s+to\s+(?:a\s+)?(?:crime|illegal|fraud|harassment)|used\s+for\s+illegal)\b/i,
    ],
  },
  {
    ruleId: 'R7',
    stageHint: 1,
    patterns: [
      /\b(?:aadhaar|aadhar|pan\s+card|identity|mobile\s+number)\b[\s\S]{0,120}\b(?:money\s+laundering|hawala|terror(?:ism|ist)?|human\s+trafficking|illegal\s+bank\s+account|fraudulent\s+account|criminal\s+case|drug\s+trafficking|scam\s+case)\b/i,
      /\bmoney\s+laundering\b[\s\S]{0,100}\b(?:aadhaar|aadhar|number|account|name|case)\b/i,
    ],
  },
  {
    ruleId: 'R8',
    stageHint: 4,
    patterns: [
      /\b(?:share|tell\s+me|give\s+me|read(?:\s+out)?|send|provide|confirm)\b[\s\S]{0,60}\b(?:otp|one[\s-]time\s+password|upi\s+pin|atm\s+pin|card\s+pin|\bpin\b|cvv|password|mpin)\b/i,
      /\b(?:otp|cvv|atm\s+pin|upi\s+pin|netbanking\s+password)\b[\s\S]{0,60}\b(?:to\s+verify|for\s+kyc|for\s+verification|to\s+unblock|to\s+stop|right\s+now|immediately)\b/i,
    ],
  },
  {
    ruleId: 'R9',
    stageHint: 4,
    patterns: [
      /\b(?:anydesk|teamviewer|quicksupport|rustdesk|ammyy|airmore)\b/i,
      /\b(?:install|download)\b[\s\S]{0,70}\b(?:apk|screen[\s-]?shar(?:e|ing)|remote\s+(?:access|support)|kyc\s+app|support\s+app)\b/i,
      /\bshare\s+your\s+screen\b[\s\S]{0,70}\b(?:kyc|bank|verify|verification|unblock|update)\b/i,
    ],
  },
  {
    ruleId: 'R10',
    stageHint: 4,
    patterns: [
      /\b(?:pay|transfer|send|deposit)\b[\s\S]{0,80}\b(?:fine|bail|clearance\s+fee|penalty|settlement\s+amount|security\s+deposit)\b/i,
      /\b(?:fine|bail|clearance\s+fee|penalty)\b[\s\S]{0,80}\b(?:right\s+now|immediately|within\s+\d+|upi|rtgs|neft|or\s+(?:be|get)\s+arrested|avoid\s+arrest)\b/i,
      /\b(?:pay|transfer)\s+(?:rs\.?|rupees|₹)?\s*[\d,]+(?:\s*(?:lakh|lakhs|thousand|k))?\s+(?:now|immediately|today)\b[\s\S]{0,60}\b(?:arrest|warrant|case|police|bail|fine|unblock|freeze)\b/i,
    ],
  },
  {
    ruleId: 'R11',
    stageHint: 2,
    patterns: [
      /\b(?:police\s+uniform|khaki\s+uniform|police\s+station\s+background|cbi\s+id\s+card|badge\s+number|arrest\s+warrant|court\s+order|supreme\s+court\s+warrant)\b[\s\S]{0,100}\b(?:video|whatsapp|skype|camera|showing|sent|screen|photo|pdf)\b/i,
      /\b(?:show(?:ing|ed)?|sent)\b[\s\S]{0,60}\b(?:id\s+card|police\s+id|cbi\s+id|uniform|arrest\s+warrant|supreme\s+court\s+order|warrant\s+on\s+whatsapp)\b/i,
    ],
  },
  {
    ruleId: 'R12',
    stageHint: 3,
    patterns: [
      /\b(?:don'?t|do\s+not)\s+(?:call|contact|report\s+to|go\s+to|visit)\s+(?:1930|police|local\s+police|cyber\s*crime|your\s+bank|lawyer)\b/i,
      /\breport\s+(?:it\s+)?later\b/i,
    ],
  },
];

/**
 * Splits a transcript into sentence-like clauses so we can pull the caller's actual
 * matching quote instead of echoing a generic rule description.
 */
function extractMatchingQuote(text: string, patterns: readonly RegExp[], fallback: string): string {
  const segments = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  for (const segment of segments) {
    if (patterns.some((pattern) => pattern.test(segment))) {
      return segment.length > 220 ? `${segment.slice(0, 217)}...` : segment;
    }
  }

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match && match.index !== undefined) {
      const start = Math.max(0, match.index - 24);
      const end = Math.min(text.length, match.index + match[0].length + 48);
      return text.slice(start, end).trim();
    }
  }

  return fallback;
}

function escapeRegex(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Matches playbook "tells" from /data/playbook.json using whole-word boundaries
 * so short acronyms like "ED" or "FIR" never false-match inside words like
 * "medicine", "confirm", or "scheduled".
 */
function detectStageFromPlaybookTells(text: string, playbook: Playbook, hasAnyRuleMatch: boolean): number {
  let highestTellStage = 0;

  // Require stronger context for single generic words like "courier" or "verification"
  // so innocent delivery/appointment calls do not trigger false alarms.
  const genericSingleWords = new Set(['courier', 'verification', 'transfer', 'fine', 'video call']);

  for (const stage of playbook.stages) {
    let matchedCount = 0;
    for (const tell of stage.tells) {
      const tellLower = tell.toLowerCase();
      if (genericSingleWords.has(tellLower) && !hasAnyRuleMatch) {
        continue;
      }
      const pattern = new RegExp(`\\b${escapeRegex(tell)}\\b`, 'i');
      if (pattern.test(text)) {
        matchedCount += 1;
      }
    }
    if (matchedCount > 0) {
      highestTellStage = Math.max(highestTellStage, stage.n);
    }
  }

  return highestTellStage;
}

/**
 * Offline deterministic fraud checker used when Gemini is unavailable, errors, or exceeds
 * the 8-second timeout. Returns the exact same CheckResponse shape with mode: "offline".
 */
export function runOfflineFallback(
  text: string,
  rulesById: ReadonlyMap<string, Rule>,
  playbook: Playbook,
): CheckResponse {
  const matchedClaims: VerifiedClaim[] = [];
  let highestRuleStage = 0;

  for (const matcher of RULE_MATCHERS) {
    const isHit = matcher.patterns.some((pattern) => pattern.test(text));
    if (!isHit) {
      continue;
    }
    const rule = rulesById.get(matcher.ruleId);
    if (!rule) {
      continue;
    }

    const quote = extractMatchingQuote(text, matcher.patterns, rule.claim);
    matchedClaims.push({
      quote,
      ruleId: rule.id,
      verdict: rule.verdict,
      truth: rule.truth,
      source: rule.source,
      url: rule.url,
    });
    highestRuleStage = Math.max(highestRuleStage, matcher.stageHint);
  }

  const tellStage = detectStageFromPlaybookTells(text, playbook, matchedClaims.length > 0);
  const stage = matchedClaims.length > 0 ? Math.max(highestRuleStage, tellStage) : tellStage;

  const hasFalse = matchedClaims.some((c) => c.verdict === 'FALSE');
  const hasSuspicious = matchedClaims.some((c) => c.verdict === 'SUSPICIOUS');

  let riskLevel: RiskLevel = 'SAFE';
  if (hasFalse || matchedClaims.length >= 2 || stage >= 2) {
    riskLevel = 'DANGER';
  } else if (hasSuspicious || stage === 1) {
    riskLevel = 'CAUTION';
  }

  const stageEntry = playbook.stages.find((s) => s.n === stage);
  const stageName = stageEntry ? stageEntry.name : 'Not matching digital-arrest script';

  if (riskLevel === 'SAFE') {
    return {
      claims: [],
      stage: 0,
      stageName: 'Not matching digital-arrest script',
      riskLevel: 'SAFE',
      nextDemand:
        'No digital-arrest or fraud demands were detected in this message. Still, never share OTPs, PINs, or transfer money on a phone call.',
      sayThis:
        'Thank you for calling. I will double-check this independently and call back on the official number if needed.',
      familySummary:
        'I received a phone call and checked it for scam signs. Nothing alarming showed up, but I am letting you know just to be safe.',
      mode: 'offline',
    };
  }

  const nextDemand =
    stageEntry?.nextDemand ??
    'They may pressure you to stay on the line, share personal details, or move money immediately.';

  const sayThis =
    riskLevel === 'DANGER'
      ? 'I do not discuss legal or bank matters on phone or video calls. I am hanging up now and calling my family.'
      : 'I will not share details on this call. I am hanging up to verify this on the official number.';

  const familySummary =
    riskLevel === 'DANGER'
      ? 'I am getting a scam call pretending to be police, CBI, customs, or a bank and trying to scare me. Please call me right away so we can verify this together—I have not sent any money.'
      : 'I received a suspicious call mentioning a parcel, SIM, or Aadhaar problem and I am unsure about it. Please call me back so we can check it together before I reply.';

  return {
    claims: matchedClaims,
    stage,
    stageName,
    riskLevel,
    nextDemand,
    sayThis,
    familySummary,
    mode: 'offline',
  };
}

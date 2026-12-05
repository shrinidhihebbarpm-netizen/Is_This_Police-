import { describe, expect, it } from 'vitest';
import { loadFraudData } from '../server/dataLoader.ts';
import { joinRulesToResponse } from '../server/services/joinRules.ts';
import type { GeminiRawResponse } from '../server/types.ts';

const data = loadFraudData();

describe('joinRulesToResponse', () => {
  it('attaches verified truth, source, and url strictly from /data/rules.json', () => {
    const raw: GeminiRawResponse = {
      claims: [
        { quote: 'You are under digital arrest right now', ruleId: 'R1', verdict: 'FALSE' },
        { quote: 'Move money to RBI safe account', ruleId: 'R3', verdict: 'FALSE' },
      ],
      stage: 4,
      riskLevel: 'DANGER',
      nextDemand: 'Some model-generated text that should be replaced by playbook',
      sayThis: 'I am hanging up now and calling my son.',
      familySummary: 'Someone pretended to be CBI on video call. I hung up without sending money.',
    };

    const result = joinRulesToResponse(raw, data.rulesById, data.playbook, 'gemini');

    expect(result.mode).toBe('gemini');
    expect(result.riskLevel).toBe('DANGER');
    expect(result.stage).toBe(4);
    expect(result.stageName).toBe('Money grab');
    expect(result.claims).toHaveLength(2);
    expect(result.claims[0]).toMatchObject({
      ruleId: 'R1',
      verdict: 'FALSE',
      source: 'I4C / Ministry of Home Affairs advisory',
      url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2110809',
    });
    expect(result.claims[1]).toMatchObject({
      ruleId: 'R3',
      verdict: 'FALSE',
      url: 'https://pib.gov.in/PressReleasePage.aspx?PRID=2110809',
    });
    // Must use exact nextDemand from /data/playbook.json stage 4
    expect(result.nextDemand).toBe(data.playbook.stages[3].nextDemand);
  });

  it('drops claims with unknown, invented, or NONE ruleIds so sources cannot be hallucinated', () => {
    const raw: GeminiRawResponse = {
      claims: [
        { quote: 'Invented rule test', ruleId: 'R99', verdict: 'FALSE' },
        { quote: 'Unmatched generic line', ruleId: 'NONE', verdict: 'UNVERIFIED' },
        { quote: 'Do not tell anyone in your house', ruleId: 'r4', verdict: 'FALSE' },
        { quote: 'Duplicate R4 should be deduplicated', ruleId: 'R4', verdict: 'FALSE' },
      ],
      stage: 3,
      riskLevel: 'DANGER',
      nextDemand: '',
      sayThis: 'I am ending this call now.',
      familySummary: 'A caller told me to keep a call secret. I hung up.',
    };

    const result = joinRulesToResponse(raw, data.rulesById, data.playbook);

    expect(result.claims).toHaveLength(1);
    expect(result.claims[0].ruleId).toBe('R4');
    expect(result.claims[0].source).toBe('I4C advisory');
    expect(result.nextDemand).toBe(data.playbook.stages[2].nextDemand);
  });

  it('enforces a DANGER safety floor when a verified FALSE rule is present even if model returned SAFE', () => {
    const raw: GeminiRawResponse = {
      claims: [{ quote: 'Share your OTP to verify', ruleId: 'R8', verdict: 'FALSE' }],
      stage: 4,
      riskLevel: 'SAFE',
      nextDemand: '',
      sayThis: 'I do not share OTPs.',
      familySummary: 'Caller asked for my OTP.',
    };

    const result = joinRulesToResponse(raw, data.rulesById, data.playbook);
    expect(result.riskLevel).toBe('DANGER');
    expect(result.claims[0].url).toBe('https://rbikehtahai.rbi.org.in');
  });
});

import { describe, expect, it } from 'vitest';
import { loadFraudData } from '../server/dataLoader.ts';
import { runOfflineFallback } from '../server/services/fallback.ts';

const data = loadFraudData();

describe('runOfflineFallback', () => {
  it('flags full digital arrest video call with RBI safe account as DANGER at Stage 4', () => {
    const transcript =
      'I am calling from CBI Narcotics on WhatsApp video call. You are under digital arrest. Do not tell anyone in your family and transfer Rs 2 lakh to the RBI safe account for verification.';
    const result = runOfflineFallback(transcript, data.rulesById, data.playbook);

    expect(result.mode).toBe('offline');
    expect(result.riskLevel).toBe('DANGER');
    expect(result.stage).toBe(4);
    const ruleIds = result.claims.map((c) => c.ruleId);
    expect(ruleIds).toContain('R1');
    expect(ruleIds).toContain('R3');
    expect(ruleIds).toContain('R4');
    expect(result.nextDemand).toBe(data.playbook.stages[3].nextDemand);
  });

  it('detects courier drugs + police transfer opening as DANGER', () => {
    const transcript =
      'FedEx customs desk here. Your parcel to Taiwan was seized with MDMA drugs and fake passports. I am transferring your call to Mumbai Police cyber crime.';
    const result = runOfflineFallback(transcript, data.rulesById, data.playbook);

    expect(result.mode).toBe('offline');
    expect(result.riskLevel).toBe('DANGER');
    expect(result.stage).toBeGreaterThanOrEqual(2);
    expect(result.claims.map((c) => c.ruleId)).toContain('R5');
  });

  it('detects bank KYC OTP and AnyDesk screen-share scam as DANGER', () => {
    const transcript =
      'Your bank KYC is blocked. Install AnyDesk right now and share the OTP sent to your mobile.';
    const result = runOfflineFallback(transcript, data.rulesById, data.playbook);

    expect(result.riskLevel).toBe('DANGER');
    const ruleIds = result.claims.map((c) => c.ruleId);
    expect(ruleIds).toContain('R8');
    expect(ruleIds).toContain('R9');
  });

  it('returns SAFE with zero claims for a genuine courier delivery call', () => {
    const transcript =
      'Hello sir, this is Ramesh from BlueDart delivery. Your medicine package from Tata 1mg is out for delivery today around 3 PM. Please keep the gate open.';
    const result = runOfflineFallback(transcript, data.rulesById, data.playbook);

    expect(result.mode).toBe('offline');
    expect(result.riskLevel).toBe('SAFE');
    expect(result.stage).toBe(0);
    expect(result.claims).toHaveLength(0);
  });

  it('returns SAFE for a genuine family or hospital reminder call', () => {
    const transcript =
      'Good morning, this is Manipal Hospital calling to remind you about your eye checkup appointment with Dr. Rao tomorrow at 10:30 AM.';
    const result = runOfflineFallback(transcript, data.rulesById, data.playbook);

    expect(result.riskLevel).toBe('SAFE');
    expect(result.claims).toHaveLength(0);
  });
});

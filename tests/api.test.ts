import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../server/app.ts';
import { ResponseCache } from '../server/services/cache.ts';
import type { GeminiInvoker } from '../server/services/gemini.ts';

describe('Fraud safety HTTP API', () => {
  it('GET /api/health returns ok', async () => {
    const app = createApp();
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('POST /api/check joins mocked Gemini output to official rules and caches identical requests', async () => {
    const mockInvoker = vi.fn<GeminiInvoker>().mockResolvedValue(
      JSON.stringify({
        claims: [
          {
            quote: 'You are under digital arrest on this Skype video call',
            ruleId: 'R1',
            verdict: 'FALSE',
          },
          {
            quote: 'Hallucinated rule should be dropped',
            ruleId: 'R404',
            verdict: 'FALSE',
          },
        ],
        stage: 3,
        riskLevel: 'DANGER',
        nextDemand: 'Ignored because server uses playbook',
        sayThis: 'I am hanging up now and calling my family.',
        familySummary: 'A fake officer tried to put me under digital arrest. I hung up safely.',
      }),
    );

    const app = createApp({
      cache: new ResponseCache(),
      analyzeOptions: { invoker: mockInvoker },
    });

    const payload = { text: 'You are under digital arrest on this Skype video call.' };

    const firstRes = await request(app).post('/api/check').send(payload);
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.mode).toBe('gemini');
    expect(firstRes.body.riskLevel).toBe('DANGER');
    expect(firstRes.body.stage).toBe(3);
    expect(firstRes.body.claims).toHaveLength(1);
    expect(firstRes.body.claims[0].ruleId).toBe('R1');
    expect(firstRes.body.claims[0].url).toBe('https://pib.gov.in/PressReleasePage.aspx?PRID=2110809');
    expect(mockInvoker).toHaveBeenCalledTimes(1);

    // Ensure untrusted transcript was wrapped in <transcript> tags when sent to Gemini
    const callArg = mockInvoker.mock.calls[0]?.[0];
    expect(callArg?.userContent).toContain('<transcript>You are under digital arrest');

    // Second identical request hits the 5-minute cache instead of calling Gemini again
    const secondRes = await request(app).post('/api/check').send(payload);
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.cached).toBe(true);
    expect(mockInvoker).toHaveBeenCalledTimes(1);
  });

  it('POST /api/check falls back to offline mode when Gemini errors or times out', async () => {
    const failingInvoker = vi.fn<GeminiInvoker>().mockRejectedValue(new Error('Upstream timeout'));

    const app = createApp({
      cache: new ResponseCache(),
      analyzeOptions: { invoker: failingInvoker, timeoutMs: 50 },
    });

    const res = await request(app)
      .post('/api/check')
      .send({ text: 'Install AnyDesk and share your OTP right now or your bank account will be blocked.' });

    expect(res.status).toBe(200);
    expect(res.body.mode).toBe('offline');
    expect(res.body.riskLevel).toBe('DANGER');
    expect(res.body.claims.length).toBeGreaterThanOrEqual(2);
  });

  it('POST /api/check returns 400 when input exceeds 5000 characters', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/check')
      .send({ text: 'x'.repeat(5001) });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('5000');
  });
});

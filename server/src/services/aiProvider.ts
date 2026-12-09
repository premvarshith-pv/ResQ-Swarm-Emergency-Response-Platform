import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env';

export interface EmergencyAnalysisResult {
  provider: 'gemini' | 'deterministic-demo';
  summary: string;
  criticalLocations: string[];
  recommendedActions: string[];
  uncertaintyIndicators: string[];
}

export class AIProviderService {
  private client: GoogleGenAI | null = null;

  constructor() {
    if (env.geminiApiKey && env.aiProvider !== 'demo') {
      try {
        this.client = new GoogleGenAI({ apiKey: env.geminiApiKey });
      } catch {
        this.client = null;
      }
    }
  }

  public getStatus() {
    return {
      mode: this.client ? 'gemini' : 'deterministic-demo',
      geminiConfigured: Boolean(this.client),
      model: this.client ? 'gemini-2.5-flash' : 'deterministic-rule-engine-v1',
    };
  }

  public async analyzeEmergencyReports(
    reports: Array<{
      requestCode: string;
      locationName: string;
      emergencyType: string;
      severity: string;
      affectedPeople: number;
      rawReport: string;
      accessibilityStatus: string;
    }>
  ): Promise<EmergencyAnalysisResult> {
    if (this.client && reports.length > 0) {
      try {
        const prompt = `You are the Emergency Intelligence Agent for ResQ Swarm (a simulated disaster logistics platform).
Analyze these emergency reports and return ONLY valid JSON with keys:
- "summary" (string, concise operational summary)
- "criticalLocations" (array of location names needing immediate attention)
- "recommendedActions" (array of 2-4 concise action strings)
- "uncertaintyIndicators" (array of any missing, unverified, or ambiguous details; never invent verified facts)

Reports:
${JSON.stringify(reports.slice(0, 10), null, 2)}`;

        const response = await this.client.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: prompt,
          config: { responseMimeType: 'application/json' },
        });

        const text = response.text || '';
        const parsed = JSON.parse(text);
        return {
          provider: 'gemini',
          summary: String(parsed.summary || 'AI analysis completed.'),
          criticalLocations: Array.isArray(parsed.criticalLocations) ? parsed.criticalLocations : [],
          recommendedActions: Array.isArray(parsed.recommendedActions) ? parsed.recommendedActions : [],
          uncertaintyIndicators: Array.isArray(parsed.uncertaintyIndicators) ? parsed.uncertaintyIndicators : [],
        };
      } catch (err) {
        console.warn('Gemini API fallback to deterministic demo mode:', err instanceof Error ? err.message : err);
      }
    }

    // Deterministic Demo Mode fallback (no paid API required)
    const critical = reports.filter((r) => r.severity === 'CRITICAL');
    const partialOrIsolated = reports.filter((r) => r.accessibilityStatus !== 'ACCESSIBLE');
    const totalAffected = reports.reduce((acc, r) => acc + r.affectedPeople, 0);

    const uncertaintyIndicators: string[] = [];
    if (partialOrIsolated.length > 0) {
      uncertaintyIndicators.push(
        `${partialOrIsolated.length} zone(s) have partial/isolated road access; ground conditions may shift.`
      );
    }
    const shortReports = reports.filter((r) => r.rawReport.length < 40);
    if (shortReports.length > 0) {
      uncertaintyIndicators.push(
        `${shortReports.length} report(s) contain brief field notes requiring coordinator verification.`
      );
    }

    return {
      provider: 'deterministic-demo',
      summary: `[Deterministic Demo Mode] Analyzed ${reports.length} active emergency reports impacting ${totalAffected.toLocaleString()} people. Identified ${critical.length} CRITICAL life-safety requests requiring immediate dispatch.`,
      criticalLocations: Array.from(new Set(critical.map((c) => c.locationName))),
      recommendedActions: [
        critical.length > 0
          ? `Prioritize immediate medical & water dispatch to ${critical[0].locationName} (${critical[0].requestCode}).`
          : 'Maintain standard high-priority supply cadence across active shelters.',
        partialOrIsolated.length > 0
          ? `Verify corridor safety for ${partialOrIsolated[0].locationName} before heavy truck dispatch.`
          : 'All primary corridors open for standard fleet routing.',
      ],
      uncertaintyIndicators:
        uncertaintyIndicators.length > 0
          ? uncertaintyIndicators
          : ['No critical data gaps detected in current simulated telemetry.'],
    };
  }
}

export const aiProvider = new AIProviderService();

export interface PriorityInput {
  severity: string;
  affectedPeople: number;
  createdAt: Date;
  items: { category: string; quantityRequired: number }[];
  accessibilityStatus: string;
}

export interface PriorityResult {
  score: number;
  explanation: string;
  breakdown: {
    severityPoints: number;
    populationPoints: number;
    waitTimePoints: number;
    medicalUrgencyPoints: number;
    isolationPoints: number;
  };
}

export function calculateDeterministicPriority(input: PriorityInput): PriorityResult {
  const severityWeights: Record<string, number> = {
    CRITICAL: 40,
    HIGH: 28,
    MEDIUM: 18,
    LOW: 10,
  };
  const severityPoints = severityWeights[input.severity] ?? 10;

  // Population impact: up to 25 points (1 pt per 150 people, capped at 25)
  const populationPoints = Math.min(25, Math.round((input.affectedPeople / 150) * 10) / 10);

  // Wait time: up to 15 points (0.2 pts per minute waiting, capped at 15)
  const minutesWaiting = Math.max(0, (Date.now() - input.createdAt.getTime()) / 60000);
  const waitTimePoints = Math.min(15, Math.round(minutesWaiting * 0.2 * 10) / 10);

  // Medical / life-safety urgency: up to 15 points
  const hasMedical = input.items.some((i) => i.category === 'MEDICAL_KITS' && i.quantityRequired > 0);
  const hasWater = input.items.some((i) => i.category === 'DRINKING_WATER' && i.quantityRequired > 0);
  const hasRescue = input.items.some((i) => i.category === 'RESCUE_EQUIPMENT' && i.quantityRequired > 0);
  let medicalUrgencyPoints = 0;
  if (hasMedical) medicalUrgencyPoints += 10;
  if (hasWater) medicalUrgencyPoints += 3;
  if (hasRescue) medicalUrgencyPoints += 2;
  medicalUrgencyPoints = Math.min(15, medicalUrgencyPoints);

  // Isolation / accessibility penalty: up to 5 points
  const isolationPoints =
    input.accessibilityStatus === 'ISOLATED' ? 5 : input.accessibilityStatus === 'PARTIAL' ? 3 : 0;

  const score = Math.round(
    (severityPoints + populationPoints + waitTimePoints + medicalUrgencyPoints + isolationPoints) * 10
  ) / 10;

  const explanation = `${input.severity} severity (${severityPoints}) + ${input.affectedPeople} affected (${populationPoints}) + Wait time (${waitTimePoints}) + Life-safety urgency (${medicalUrgencyPoints}) + Access (${isolationPoints})`;

  return {
    score,
    explanation,
    breakdown: {
      severityPoints,
      populationPoints,
      waitTimePoints,
      medicalUrgencyPoints,
      isolationPoints,
    },
  };
}

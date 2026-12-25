/** Vue de présentation F5 : à adapter au contrat final B2, sans recalcul métier. */
export interface Shortage {
  hospitalId: string;
  category: string;
  quantity: number;
}

export interface ResultIndicators {
  distanceKm: number;
  runtimeMs: number;
  costBreakdown: { transport: number; shortage: number; expiration: number; total: number };
  remainingShortages: Shortage[];
  expiredUnits: number;
  initialGreedy?: { totalCost: number };
}

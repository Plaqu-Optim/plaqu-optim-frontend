// Format provisoire : à aligner avec le contrat JSON de l'équipe (B2)
export interface Shortage {
  hospital: string;
  category: string;
  remaining: number;   // unités encore manquantes
  delivered?: number;  // unités reçues
  reason?: string;     // seulement si le moteur le fournit
}

export const mockShortages: Shortage[] = [
  { hospital: "D", category: "X", delivered: 2, remaining: 3 },
  { hospital: "E", category: "Y", delivered: 0, remaining: 4, reason: "Motif d'exemple (mock)" },
  { hospital: "F", category: "X", remaining: 2 },
];

import type { Shortage } from "./types";

// Déficit initial = livré + restant (inconnu si "livré" est absent)
function initialShortage(s: Shortage): number | undefined {
  if (s.delivered === undefined) return undefined;
  return s.delivered + s.remaining;
}

export function ShortageTable({ shortages }: { shortages: Shortage[] }) {
  if (shortages.length === 0) return <p>Aucun besoin à afficher.</p>;

  return (
    <table>
      <thead>
        <tr>
          <th>Hôpital</th><th>Catégorie</th><th>Déficit initial</th>
          <th>Livré</th><th>Restant</th><th>Motif</th>
        </tr>
      </thead>
      <tbody>
        {shortages.map((s) => (
          <tr key={`${s.hospital}-${s.category}`}>
            <td>{s.hospital}</td>
            <td>{s.category}</td>
            <td>{initialShortage(s) ?? "—"}</td>
            <td>{s.delivered ?? "—"}</td>
            <td>{s.remaining}</td>
            <td>{s.reason ?? "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

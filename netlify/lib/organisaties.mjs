// Organisaties: de landelijke kennisbank en de gemeentes of andere opdrachtgevers met een eigen laag.
// Een organisatie aanmaken voegt nog geen inhoud toe: lokale hoofdstukken gaan, net als alles,
// via een voorstel en de goedkeuring door de andere redacteur.

import { db, fout } from "./server.mjs";
import { LANDELIJK, ORGANISATIE_ID, VOORVOEGSEL, geldigeOrganisatieId } from "./ids.mjs";

export async function lijstOrganisaties(sql) {
  const rijen = await sql`
    SELECT o.id, o.naam, o.soort, o.voorvoegsel,
           (SELECT COUNT(*) FROM hoofdstuk h WHERE h.organisatie_id = o.id
              AND EXISTS (SELECT 1 FROM hoofdstuk_versie v WHERE v.hoofdstuk_id = h.id AND v.status = 'goedgekeurd')) AS hoofdstukken
    FROM organisatie o
    ORDER BY (o.soort <> 'landelijk'), o.naam`;
  return rijen.map((r) => ({
    id: r.id, name: r.naam, kind: r.soort, prefix: r.voorvoegsel, chapter_count: Number(r.hoofdstukken),
  }));
}

export async function bestaatOrganisatie(sql, id) {
  if (!geldigeOrganisatieId(id)) return false;
  const [rij] = await sql`SELECT id FROM organisatie WHERE id = ${id}`;
  return Boolean(rij);
}

// Maakt een ID van de naam: "Gemeente Den Haag" → "den-haag".
export function idUitNaam(naam) {
  return String(naam || "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/^gemeente\s+/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

export async function maakOrganisatie(gebruiker, invoer) {
  const naam = String(invoer?.naam || "").trim().replace(/\s+/g, " ");
  if (naam.length < 2 || naam.length > 100) throw fout(400, "Vul de naam van de organisatie in (2 tot 100 tekens).");
  const id = idUitNaam(invoer?.id || naam);
  if (!ORGANISATIE_ID.test(id) || id === LANDELIJK) throw fout(400, "Kies een andere naam: hier kan geen geldig kenmerk van worden gemaakt.");
  const voorvoegsel = String(invoer?.voorvoegsel || "").trim().toUpperCase();
  if (!VOORVOEGSEL.test(voorvoegsel)) {
    throw fout(400, "Vul een afkorting van 2 tot 5 hoofdletters in, bijvoorbeeld RTM voor Rotterdam. Die komt voor alle ID's van deze organisatie.");
  }

  const client = await db().pool.connect();
  try {
    await client.query("BEGIN");
    const bestaand = await client.query("SELECT id, voorvoegsel FROM organisatie WHERE id = $1 OR voorvoegsel = $2", [id, voorvoegsel]);
    if (bestaand.rows.some((r) => r.id === id)) throw fout(409, `Er bestaat al een organisatie met het kenmerk "${id}".`);
    if (bestaand.rows.length) throw fout(409, `De afkorting ${voorvoegsel} is al in gebruik. Kies een andere.`);
    await client.query(
      "INSERT INTO organisatie (id, naam, soort, voorvoegsel, aangemaakt_door) VALUES ($1, $2, 'lokaal', $3, $4)",
      [id, naam, voorvoegsel, gebruiker]);
    await client.query(
      "INSERT INTO logboek (gebruiker, actie, onderwerp, details) VALUES ($1, 'organisatie_aangemaakt', $2, $3)",
      [gebruiker, id, `${naam} (${voorvoegsel})`]);
    await client.query("COMMIT");
  } catch (e) {
    try { await client.query("ROLLBACK"); } catch { /* verbinding al weg */ }
    throw e;
  } finally {
    client.release();
  }
  return { id, name: naam, kind: "lokaal", prefix: voorvoegsel, chapter_count: 0 };
}

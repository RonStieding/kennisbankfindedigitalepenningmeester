// Leesfuncties voor de kennisbank.
// Regel: de leesweergave toont ALLEEN goedgekeurde content. De actuele versie van een
// hoofdstuk is de meest recent vastgelegde goedgekeurde versie.

import { openTellingen } from "./voorstellen.mjs";
import { LANDELIJK, bijLijst, bijVersies, geldigHoofdstukId } from "./ids.mjs";

export { geldigHoofdstukId };

function versieUit(r) {
  return {
    id: r.id,
    number: r.versie,
    status: r.status,
    date: r.versiedatum,
    author: r.auteur,
    approved_by: r.goedgekeurd_door,
    approved_at: r.goedgekeurd_op,
    basisversie: r.basisversie === true || r.basisversie === 1,
    note: r.toelichting,
    proposal_id: r.voorstel_id ?? null,
  };
}

function paragraafUit(p) {
  let bronnen = [];
  try { bronnen = JSON.parse(p.bronnen || "[]"); } catch { bronnen = []; }
  return {
    id: p.paragraaf_id,
    order: Number(p.volgorde),
    kind: p.soort,
    number: p.nummer,
    title: p.titel,
    heading_original: p.kop_origineel,
    body: p.tekst,
    format: "markdown",
    sources: bronnen,
    review: { date: p.reviewdatum, term_months: Number(p.reviewtermijn_maanden) },
    checksum: p.controlegetal,
  };
}

// Actuele goedgekeurde versie per hoofdstuk: één hoofdstuk, of alle hoofdstukken die een organisatie ziet
// (de landelijke hoofdstukken plus, bij een lokale organisatie, haar eigen hoofdstukken). '*' = alles.
async function actueleVersies(sql, hoofdstukId = null, organisatie = LANDELIJK) {
  const rijen = hoofdstukId
    ? await sql`
        SELECT v.id, v.hoofdstuk_id, h.nummer, h.organisatie_id, v.versie, v.status, v.titel, v.omschrijving, v.kop_origineel,
               CAST(v.versiedatum AS TEXT) AS versiedatum, v.auteur, v.goedgekeurd_door,
               CAST(v.goedgekeurd_op AS TEXT) AS goedgekeurd_op, v.basisversie, v.toelichting, v.voorstel_id,
               v.bij_hoofdstukken, v.bij_basisversies
        FROM hoofdstuk_versie v
        JOIN hoofdstuk h ON h.id = v.hoofdstuk_id
        WHERE v.hoofdstuk_id = ${hoofdstukId}
          AND v.status = 'goedgekeurd'
          AND v.id = (SELECT MAX(v2.id) FROM hoofdstuk_versie v2
                      WHERE v2.hoofdstuk_id = v.hoofdstuk_id AND v2.status = 'goedgekeurd')`
    : await sql`
        SELECT v.id, v.hoofdstuk_id, h.nummer, h.organisatie_id, v.versie, v.status, v.titel, v.omschrijving, v.kop_origineel,
               CAST(v.versiedatum AS TEXT) AS versiedatum, v.auteur, v.goedgekeurd_door,
               CAST(v.goedgekeurd_op AS TEXT) AS goedgekeurd_op, v.basisversie, v.toelichting, v.voorstel_id,
               v.bij_hoofdstukken, v.bij_basisversies
        FROM hoofdstuk_versie v
        JOIN hoofdstuk h ON h.id = v.hoofdstuk_id
        WHERE v.status = 'goedgekeurd'
          AND (${organisatie} = '*' OR h.organisatie_id = ${LANDELIJK} OR h.organisatie_id = ${organisatie})
          AND v.id = (SELECT MAX(v2.id) FROM hoofdstuk_versie v2
                      WHERE v2.hoofdstuk_id = v.hoofdstuk_id AND v2.status = 'goedgekeurd')
        ORDER BY (h.organisatie_id <> ${LANDELIJK}), h.organisatie_id, h.nummer`;
  return rijen;
}

// Paragrafen van de actuele goedgekeurde versie(s): van één versie, of van alle hoofdstukken van een organisatie.
async function paragrafenVan(sql, versieId = null, organisatie = LANDELIJK) {
  if (versieId !== null) {
    return sql`
      SELECT p.hoofdstuk_versie_id, p.paragraaf_id, p.volgorde, p.soort, p.nummer, p.titel, p.kop_origineel,
             p.tekst, p.bronnen, CAST(p.reviewdatum AS TEXT) AS reviewdatum, p.reviewtermijn_maanden, p.controlegetal
      FROM paragraaf p
      JOIN hoofdstuk_versie v ON v.id = p.hoofdstuk_versie_id
      WHERE p.hoofdstuk_versie_id = ${versieId} AND v.status = 'goedgekeurd'
      ORDER BY p.volgorde`;
  }
  return sql`
    SELECT p.hoofdstuk_versie_id, p.paragraaf_id, p.volgorde, p.soort, p.nummer, p.titel, p.kop_origineel,
           p.tekst, p.bronnen, CAST(p.reviewdatum AS TEXT) AS reviewdatum, p.reviewtermijn_maanden, p.controlegetal
    FROM paragraaf p
    JOIN hoofdstuk_versie v ON v.id = p.hoofdstuk_versie_id
    JOIN hoofdstuk h ON h.id = v.hoofdstuk_id
    WHERE v.status = 'goedgekeurd'
      AND (${organisatie} = '*' OR h.organisatie_id = ${LANDELIJK} OR h.organisatie_id = ${organisatie})
      AND v.id = (SELECT MAX(v2.id) FROM hoofdstuk_versie v2
                  WHERE v2.hoofdstuk_id = v.hoofdstuk_id AND v2.status = 'goedgekeurd')
    ORDER BY v.hoofdstuk_id, p.volgorde`;
}

function bijlageUit(b, tellingen) {
  return {
    id: b.bijlage_id,
    type: b.soort,
    title: b.titel,
    description: b.omschrijving,
    date: b.datum,
    url: b.soort === "link" ? b.url : `/api/bestand?sleutel=${encodeURIComponent(b.bestand_sleutel)}`,
    external: b.soort === "link",
    // Publieke downloadlink (zonder login) voor goedgekeurde bestandsbijlagen; Fin deelt deze link.
    public_url: b.soort === "link" ? null : `/api/publiek/bijlage/${b.bijlage_id}`,
    file_name: b.bestandsnaam,
    file_size: b.bestand_grootte,
    approved_by: b.goedgekeurd_door,
    approved_at: b.goedgekeurd_op,
    open_proposals: tellingen.filter((t) => t.bijlage_id === b.bijlage_id).length,
  };
}

async function bijlagenVan(sql, hoofdstukId = null, organisatie = LANDELIJK) {
  return hoofdstukId
    ? sql`SELECT bijlage_id, hoofdstuk_id, soort, titel, omschrijving, CAST(datum AS TEXT) AS datum, url, bestand_sleutel,
                 bestandsnaam, bestand_grootte, goedgekeurd_door, CAST(goedgekeurd_op AS TEXT) AS goedgekeurd_op
          FROM bijlage WHERE status = 'actief' AND hoofdstuk_id = ${hoofdstukId} ORDER BY bijlage_id`
    : sql`SELECT b.bijlage_id, b.hoofdstuk_id, b.soort, b.titel, b.omschrijving, CAST(b.datum AS TEXT) AS datum, b.url,
                 b.bestand_sleutel, b.bestandsnaam, b.bestand_grootte, b.goedgekeurd_door,
                 CAST(b.goedgekeurd_op AS TEXT) AS goedgekeurd_op
          FROM bijlage b JOIN hoofdstuk h ON h.id = b.hoofdstuk_id
          WHERE b.status = 'actief' AND (${organisatie} = '*' OR h.organisatie_id = ${LANDELIJK} OR h.organisatie_id = ${organisatie})
          ORDER BY b.bijlage_id`;
}

// Koppeling van een (lokaal) hoofdstuk aan landelijke hoofdstukken, en welke daarvan sinds de laatste
// goedkeuring een nieuwe landelijke versie hebben gekregen. 'basis' = Map landelijk hoofdstuk-ID → actuele versie-ID.
function koppeling(v, basis) {
  const bij = bijLijst(v.bij_hoofdstukken);
  const toen = bijVersies(v.bij_basisversies);
  const gewijzigd = bij.filter((id) => basis.has(id) && Number(toen[id]) !== Number(basis.get(id)));
  return { extends: bij, base_changed: gewijzigd };
}

function samenstellen(versies, paragrafen, tellingen = [], bijlagen = [], basis = new Map()) {
  const perVersie = new Map();
  for (const p of paragrafen) {
    if (!perVersie.has(p.hoofdstuk_versie_id)) perVersie.set(p.hoofdstuk_versie_id, []);
    perVersie.get(p.hoofdstuk_versie_id).push(paragraafUit(p));
  }
  return versies.map((v) => {
    const eigen = tellingen.filter((t) => t.hoofdstuk_id === v.hoofdstuk_id);
    const secties = (perVersie.get(v.id) ?? []).map((s) => ({
      ...s,
      open_proposals: eigen.filter((t) => t.paragraaf_id === s.id).length,
    }));
    return {
      chapter: {
        id: v.hoofdstuk_id,
        number: Number(v.nummer),
        title: v.titel,
        description: v.omschrijving,
        heading_original: v.kop_origineel,
        organisation: v.organisatie_id || LANDELIJK,
        ...koppeling(v, basis),
      },
      version: versieUit(v),
      sections: secties,
      attachments: bijlagen.filter((b) => b.hoofdstuk_id === v.hoofdstuk_id).map((b) => bijlageUit(b, eigen)),
      open_proposals: eigen.filter((t) => t.status === "ter_validatie").length,
      open_concepts: eigen.filter((t) => t.status === "concept").length,
    };
  });
}

// Landelijke hoofdstuk-ID's met hun actuele goedgekeurde versie-ID.
async function landelijkeVersies(sql) {
  const rijen = await sql`
    SELECT v.hoofdstuk_id, MAX(v.id) AS id FROM hoofdstuk_versie v JOIN hoofdstuk h ON h.id = v.hoofdstuk_id
    WHERE v.status = 'goedgekeurd' AND h.organisatie_id = ${LANDELIJK}
    GROUP BY v.hoofdstuk_id`;
  return new Map(rijen.map((r) => [r.hoofdstuk_id, Number(r.id)]));
}

export async function alleHoofdstukken(sql, organisatie = LANDELIJK) {
  const versies = await actueleVersies(sql, null, organisatie);
  const paragrafen = await paragrafenVan(sql, null, organisatie);
  return samenstellen(versies, paragrafen, await openTellingen(sql), await bijlagenVan(sql, null, organisatie),
    await landelijkeVersies(sql));
}

export async function eenHoofdstuk(sql, id) {
  const versies = await actueleVersies(sql, id);
  if (!versies.length) return null;
  const paragrafen = await paragrafenVan(sql, versies[0].id);
  const [hoofdstuk] = samenstellen(versies, paragrafen, await openTellingen(sql), await bijlagenVan(sql, id),
    await landelijkeVersies(sql));
  if (!hoofdstuk) return null;
  // Bij een landelijk hoofdstuk: de goedgekeurde lokale hoofdstukken die er een aanvulling op zijn.
  if (hoofdstuk.chapter.organisation === LANDELIJK) {
    const lokaal = await sql`
      SELECT v.hoofdstuk_id, v.titel, v.bij_hoofdstukken, h.organisatie_id, o.naam AS organisatie_naam
      FROM hoofdstuk_versie v JOIN hoofdstuk h ON h.id = v.hoofdstuk_id JOIN organisatie o ON o.id = h.organisatie_id
      WHERE v.status = 'goedgekeurd' AND h.organisatie_id <> ${LANDELIJK}
        AND v.id = (SELECT MAX(v2.id) FROM hoofdstuk_versie v2 WHERE v2.hoofdstuk_id = v.hoofdstuk_id AND v2.status = 'goedgekeurd')
      ORDER BY h.organisatie_id, h.nummer`;
    hoofdstuk.local_additions = lokaal.filter((r) => bijLijst(r.bij_hoofdstukken).includes(id)).map((r) => ({
      id: r.hoofdstuk_id, title: r.titel, organisation: r.organisatie_id, organisation_name: r.organisatie_naam,
    }));
  }
  // Versiegeschiedenis: alle afgeronde versies (goedgekeurd of afgewezen), nieuwste eerst.
  const geschiedenis = await sql`
    SELECT id, versie, status, CAST(versiedatum AS TEXT) AS versiedatum, auteur, goedgekeurd_door,
           CAST(goedgekeurd_op AS TEXT) AS goedgekeurd_op, basisversie, toelichting, voorstel_id
    FROM hoofdstuk_versie
    WHERE hoofdstuk_id = ${id} AND status IN ('goedgekeurd', 'afgewezen')
    ORDER BY id DESC`;
  hoofdstuk.history = geschiedenis.map(versieUit);
  return hoofdstuk;
}

// Een eerdere goedgekeurde versie van een hoofdstuk (voor de vergelijking in de versiegeschiedenis).
export async function versieVanHoofdstuk(sql, id, versieId) {
  const [v] = await sql`
    SELECT id, versie, CAST(versiedatum AS TEXT) AS versiedatum
    FROM hoofdstuk_versie WHERE id = ${versieId} AND hoofdstuk_id = ${id} AND status = 'goedgekeurd'`;
  if (!v) return null;
  const paragrafen = await paragrafenVan(sql, v.id);
  return { id: v.id, number: v.versie, date: v.versiedatum, sections: paragrafen.map(paragraafUit) };
}

// ---------- index voor agents en redacteuren (/index-kennisbank, /llms.txt, /llms-full.txt, /kennisbank.json) ----------
// Alleen de actuele goedgekeurde versies en actieve bijlagen. Voorstellen en tellingen van voorstellen
// worden hier bewust niet opgevraagd. Peildatum = datum waarop de hoofdstukversie is goedgekeurd.

export async function goedgekeurdeKennisbank(sql) {
  // De index en llms-bestanden tonen alleen de landelijke kennisbank.
  const versies = await actueleVersies(sql, null, LANDELIJK);
  const paragrafen = await paragrafenVan(sql, null, LANDELIJK);
  const bijlagen = await bijlagenVan(sql, null, LANDELIJK);
  return versies.map((v) => {
    const versie = versieUit(v);
    return {
      chapter: {
        id: v.hoofdstuk_id,
        number: Number(v.nummer),
        title: v.titel,
        description: v.omschrijving,
      },
      version: {
        id: versie.id,
        number: versie.number,
        status: versie.status,
        date: versie.date,
        approved_by: versie.approved_by,
        approved_at: versie.approved_at,
        peildatum: versie.approved_at,
        basisversie: versie.basisversie,
      },
      sections: paragrafen.filter((p) => p.hoofdstuk_versie_id === v.id).map((p) => {
        const s = paragraafUit(p);
        return {
          id: s.id, order: s.order, kind: s.kind, number: s.number, title: s.title,
          body: s.body, format: s.format, sources: s.sources, review: s.review,
          peildatum: versie.approved_at, checksum: s.checksum,
        };
      }),
      attachments: bijlagen.filter((b) => b.hoofdstuk_id === v.hoofdstuk_id).map((b) => ({
        id: b.bijlage_id,
        type: b.soort,
        title: b.titel,
        description: b.omschrijving,
        date: b.datum,
        url: b.soort === "link" ? b.url : `/api/bestand?sleutel=${encodeURIComponent(b.bestand_sleutel)}`,
        external: b.soort === "link",
        file_name: b.bestandsnaam,
      })),
    };
  });
}

// Hoofdstuk-ID van een paragraaf, alleen als die paragraaf in de actuele goedgekeurde versie staat.
export async function hoofdstukVanParagraaf(sql, paragraafId) {
  const [rij] = await sql`
    SELECT v.hoofdstuk_id
    FROM paragraaf p
    JOIN hoofdstuk_versie v ON v.id = p.hoofdstuk_versie_id
    WHERE p.paragraaf_id = ${paragraafId}
      AND v.status = 'goedgekeurd'
      AND v.id = (SELECT MAX(v2.id) FROM hoofdstuk_versie v2
                  WHERE v2.hoofdstuk_id = v.hoofdstuk_id AND v2.status = 'goedgekeurd')
    LIMIT 1`;
  return rij?.hoofdstuk_id ?? null;
}

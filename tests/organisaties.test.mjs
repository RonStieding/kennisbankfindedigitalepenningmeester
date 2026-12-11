import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { leesAgentRijen, bouwAgentSnapshot } from "../netlify/lib/agent-export.mjs";
import { maakAgentHandler } from "../netlify/lib/agent-handler.mjs";
import { agentPad, publiekeBijlageId } from "../netlify/lib/agent-access.mjs";
import { splitsInParagrafen } from "../netlify/lib/voorstellen.mjs";
import { idUitNaam } from "../netlify/lib/organisaties.mjs";
import { bijLijst, geldigHoofdstukId } from "../netlify/lib/ids.mjs";
import { TOKEN } from "./fixtures.mjs";

async function databaseMetMigraties() {
  const database = new PGlite();
  const migrations = new URL("../netlify/database/migrations/", import.meta.url);
  for (const name of (await readdir(migrations)).filter((n) => n.endsWith(".sql")).sort()) {
    await database.exec(await readFile(new URL(name, migrations), "utf8"));
  }
  const pool = { connect: async () => ({ query: (sql, params) => database.query(sql, params), release() {} }) };
  return { database, pool };
}

// Zet een lokaal hoofdstuk direct goedgekeurd in de database (de workflow zelf wordt in e2e getest).
async function lokaalHoofdstuk(database, id, nummer, organisatie, bij, tekst = "Rotterdamse tekst.") {
  await database.query("INSERT INTO hoofdstuk (id, nummer, organisatie_id) VALUES ($1, $2, $3)", [id, nummer, organisatie]);
  const v = (await database.query(`
    INSERT INTO hoofdstuk_versie (hoofdstuk_id, versie, status, titel, omschrijving, versiedatum, auteur, bij_hoofdstukken)
    VALUES ($1, '1.0', 'concept', 'Lokaal', 'Lokale aanvulling', '2026-11-22', 'Auteur', $2) RETURNING id`, [id, JSON.stringify(bij)])).rows[0];
  await database.query(`
    INSERT INTO paragraaf (hoofdstuk_versie_id, paragraaf_id, volgorde, soort, titel, tekst, reviewdatum, controlegetal)
    VALUES ($1, $2, 0, 'inleiding', 'Inleiding', $3, '2027-11-22', 'test')`, [v.id, `${id}-P00`, tekst]);
  await database.query("UPDATE hoofdstuk_versie SET status = 'goedgekeurd', goedgekeurd_door = 'Reviewer', goedgekeurd_op = '2026-11-22' WHERE id = $1", [v.id]);
}

test("landelijke export blijft gelijk; lokale hoofdstukken alleen in de export van hun organisatie", async () => {
  const { database, pool } = await databaseMetMigraties();
  try {
    const voor = await bouwAgentSnapshot(await leesAgentRijen(pool));
    assert.equal(voor.manifest.schema_version, 1);
    assert.equal(voor.manifest.source_id, "fin-kennisbank");
    // De Rotterdam-migratie maakt alleen voorstellen: niets daarvan is zichtbaar.
    assert.equal((await database.query("SELECT COUNT(*)::int AS n FROM voorstel WHERE organisatie_id = 'rotterdam' AND status = 'ter_validatie'")).rows[0].n, 3);
    const leeg = await bouwAgentSnapshot(await leesAgentRijen(pool, "rotterdam"));
    assert.equal(leeg.manifest.chapter_count, 13);

    await lokaalHoofdstuk(database, "RTM-H01", 1, "rotterdam", ["H05", "H08"]);
    await database.query("INSERT INTO organisatie (id, naam, soort, voorvoegsel, aangemaakt_door) VALUES ('utrecht', 'Gemeente Utrecht', 'lokaal', 'UTR', 'Test')");
    await lokaalHoofdstuk(database, "UTR-H01", 1, "utrecht", ["H04"], "Utrechtse tekst.");

    const na = await bouwAgentSnapshot(await leesAgentRijen(pool));
    assert.equal(na.manifest.snapshot_id, voor.manifest.snapshot_id, "landelijke export ongewijzigd");

    const rtm = await bouwAgentSnapshot(await leesAgentRijen(pool, "rotterdam"));
    assert.equal(rtm.manifest.schema_version, 2);
    assert.equal(rtm.manifest.source_id, "fin-kennisbank:rotterdam");
    assert.deepEqual(rtm.manifest.organisation, { id: "rotterdam", name: "Gemeente Rotterdam" });
    assert.equal(rtm.manifest.chapter_count, 14);
    const laatste = rtm.exported.chapters.at(-1);
    assert.equal(laatste.id, "RTM-H01");
    assert.equal(laatste.scope, "rotterdam");
    assert.deepEqual(laatste.extends, ["H05", "H08"]);
    assert.equal(rtm.exported.chapters[0].scope, "landelijk");
    assert.equal(rtm.exported.chapters.some((c) => c.id.startsWith("UTR-")), false, "geen hoofdstukken van andere gemeentes");
    assert.notEqual(rtm.manifest.snapshot_id, voor.manifest.snapshot_id);

    assert.equal(await leesAgentRijen(pool, "bestaat-niet"), null);
  } finally { await database.close(); }
});

test("database weigert hoofdstuk-ID's die niet bij de organisatie passen en beschermt organisaties", async () => {
  const { database } = await databaseMetMigraties();
  try {
    await assert.rejects(database.query("INSERT INTO hoofdstuk (id, nummer, organisatie_id) VALUES ('H01X', 99, 'landelijk')"));
    await assert.rejects(database.query("INSERT INTO hoofdstuk (id, nummer, organisatie_id) VALUES ('H50', 1, 'rotterdam')"));
    await assert.rejects(database.query("INSERT INTO hoofdstuk (id, nummer, organisatie_id) VALUES ('UTR-H01', 1, 'rotterdam')"));
    await database.query("INSERT INTO hoofdstuk (id, nummer, organisatie_id) VALUES ('RTM-H01', 1, 'rotterdam')");
    await assert.rejects(database.query("UPDATE organisatie SET voorvoegsel = 'ROT' WHERE id = 'rotterdam'"));
    await assert.rejects(database.query("DELETE FROM organisatie WHERE id = 'rotterdam'"));
    await database.query("UPDATE organisatie SET naam = 'Rotterdam' WHERE id = 'rotterdam'");
  } finally { await database.close(); }
});

test("agentroutes per organisatie, 404 bij onbekende organisatie, ETag met contractversie", async () => {
  const snapshot = { manifest: { schema_version: 2, snapshot_id: "sha256:" + "b".repeat(64) },
    exported: { schema_version: 2, snapshot_id: "sha256:" + "b".repeat(64) } };
  const gevraagd = [];
  const handler = maakAgentHandler({ getToken: () => TOKEN, logError: () => {},
    getSnapshot: async (org) => { gevraagd.push(org); return org === "rotterdam" ? snapshot : null; } });
  const get = (pad, headers = {}) => handler(new Request(`https://kb.test${pad}`, { headers: { Authorization: `Bearer ${TOKEN}`, ...headers } }));
  const ok = await get("/api/agent/kb/rotterdam/manifest");
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("etag"), `"manifest-v2-${snapshot.manifest.snapshot_id}"`);
  assert.equal((await get("/api/agent/kb/rotterdam/manifest", { "If-None-Match": ok.headers.get("etag") })).status, 304);
  assert.equal((await get("/api/agent/kb/onbekend/export")).status, 404);
  assert.equal((await handler(new Request("https://kb.test/api/agent/kb/rotterdam/export"))).status, 401);
  assert.deepEqual(gevraagd, ["rotterdam", "rotterdam", "onbekend"]);

  assert.deepEqual(agentPad("/api/agent/manifest"), { organisatie: null, soort: "manifest" });
  assert.deepEqual(agentPad("/api/agent/kb/den-haag/export"), { organisatie: "den-haag", soort: "export" });
  assert.equal(agentPad("/api/agent/kb/Rotterdam/export"), null);
  assert.equal(agentPad("/api/agent/kb/rotterdam/../manifest"), null);
  assert.equal(publiekeBijlageId(new URL("https://kb.test/api/publiek/bijlage/rtm-h01-b02")), "RTM-H01-B02");
});

test("hulpfuncties: paragrafen uit kopjes, ID's en kenmerken", () => {
  assert.deepEqual(splitsInParagrafen("Intro.\n\n## Eerste vraag\nAntwoord een.\n\n## Tweede\nAntwoord twee."), [
    { titel: "Inleiding", soort: "inleiding", tekst: "Intro." },
    { titel: "Eerste vraag", soort: "vraag", tekst: "Antwoord een." },
    { titel: "Tweede", soort: "vraag", tekst: "Antwoord twee." },
  ]);
  assert.deepEqual(splitsInParagrafen("Alleen tekst."), [{ titel: "Inleiding", soort: "inleiding", tekst: "Alleen tekst." }]);
  assert.equal(splitsInParagrafen("## Meteen een vraag\nTekst")[0].titel, "Meteen een vraag");
  assert.equal(idUitNaam("Gemeente Den Haag"), "den-haag");
  assert.equal(idUitNaam("’s-Hertogenbosch"), "s-hertogenbosch");
  assert.deepEqual(bijLijst('["H05","RTM-H01","x"]'), ["H05"]);
  assert.equal(geldigHoofdstukId("RTM-H01"), true);
  assert.equal(geldigHoofdstukId("rtm-H01"), false);
});

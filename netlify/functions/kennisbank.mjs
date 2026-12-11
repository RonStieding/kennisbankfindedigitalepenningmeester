// GET /api/kennisbank – alle hoofdstukken (landelijk en van alle gemeentes), alleen de actuele goedgekeurde versies.
// GET /api/kennisbank?organisatie=landelijk – alleen de landelijke hoofdstukken.
// GET /api/kennisbank?organisatie=rotterdam – de landelijke hoofdstukken plus de eigen hoofdstukken van Rotterdam.
// Gebruikt door de startpagina (tegels, signaleringen en de zoekfunctie).
import { behandel, fout, json, sql } from "../lib/server.mjs";
import { alleHoofdstukken } from "../lib/kennisbank.mjs";
import { bestaatOrganisatie } from "../lib/organisaties.mjs";

export default behandel(async (req) => {
  const organisatie = new URL(req.url).searchParams.get("organisatie") || "*";
  if (organisatie !== "*" && !(await bestaatOrganisatie(sql, organisatie))) return fout(404, "Deze organisatie bestaat niet.");
  const hoofdstukken = await alleHoofdstukken(sql, organisatie);
  return json({ organisatie, hoofdstukken });
});

export const config = { path: "/api/kennisbank", method: "GET" };

// GET  /api/organisaties – de landelijke kennisbank en alle gemeentes of opdrachtgevers met een eigen laag
// POST /api/organisaties – nieuwe organisatie { naam, voorvoegsel }
import { behandel, json, sql, vereisRedacteur, vereisZelfdeHerkomst, leesJson } from "../lib/server.mjs";
import { lijstOrganisaties, maakOrganisatie } from "../lib/organisaties.mjs";

export default behandel(async (req) => {
  if (req.method === "POST") {
    vereisZelfdeHerkomst(req);
    const gebruiker = vereisRedacteur(req);
    return json({ organisatie: await maakOrganisatie(gebruiker, await leesJson(req)) }, 201);
  }
  return json({ organisaties: await lijstOrganisaties(sql) });
});

export const config = { path: "/api/organisaties", method: ["GET", "POST"] };

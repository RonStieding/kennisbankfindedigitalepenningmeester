import { getStore } from "@netlify/blobs";
import { db } from "../lib/server.mjs";
import { maakBestandscontrole } from "../lib/agent-files.mjs";
import { bouwAgentSnapshot, leesAgentRijen } from "../lib/agent-export.mjs";
import { maakAgentHandler } from "../lib/agent-handler.mjs";

const bestandscontrole = maakBestandscontrole(() => getStore({ name: "bijlagen", consistency: "strong" }));

export default maakAgentHandler({
  getToken: () => process.env.KNOWLEDGE_SYNC_TOKEN,
  // Zonder organisatie: de landelijke kennisbank (contract 1). Met organisatie: landelijk + lokaal (contract 2).
  // Een onbekende organisatie geeft null en dus 404.
  getSnapshot: async (organisatie = null) => {
    const rijen = await leesAgentRijen(db().pool, organisatie);
    return rijen ? bouwAgentSnapshot(rijen, bestandscontrole) : null;
  },
});

// Methoden worden in Edge én handler gecontroleerd: ook POST/HEAD krijgt JSON 405.
export const config = { path: ["/api/agent/manifest", "/api/agent/export", "/api/agent/kb/:organisatie/manifest", "/api/agent/kb/:organisatie/export"] };

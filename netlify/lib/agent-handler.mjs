import { agentAntwoord, agentPad, controleerAgentToegang } from "./agent-access.mjs";

export function maakAgentHandler({ getToken, getSnapshot, logError = console.error }) {
  return async (request) => {
    const denied = await controleerAgentToegang(request, getToken());
    if (denied) return denied;
    const url = new URL(request.url);
    const pad = agentPad(url.pathname);
    const isExport = pad.soort === "export";
    const expected = url.searchParams.get("snapshot_id");
    if ([...url.searchParams.keys()].some((key) => key !== "snapshot_id") ||
        url.searchParams.getAll("snapshot_id").length > 1 ||
        (expected !== null && (!isExport || !/^sha256:[a-f0-9]{64}$/.test(expected)))) {
      return agentAntwoord({ error: "invalid_query" }, 400);
    }
    try {
      // Landelijk: getSnapshot() zonder argument, precies zoals voorheen. Per organisatie: getSnapshot("rotterdam").
      const snapshot = pad.organisatie ? await getSnapshot(pad.organisatie) : await getSnapshot();
      if (!snapshot) return agentAntwoord({ error: "not_found" }, 404);
      const { manifest, exported } = snapshot;
      if (expected && expected !== manifest.snapshot_id) {
        return agentAntwoord({ error: "snapshot_changed", snapshot_id: manifest.snapshot_id }, 409);
      }
      const data = isExport ? exported : manifest;
      const body = JSON.stringify(data);
      // Ruimte voor headers/Netlify envelope onder de buffered-response limiet.
      if (new TextEncoder().encode(body).length > 5 * 1024 * 1024) {
        return agentAntwoord({ error: "export_too_large" }, 503);
      }
      const kern = `${isExport ? "export" : "manifest"}-v${data.schema_version}-${data.snapshot_id}`;
      const etag = `"${kern}"`;
      const condition = request.headers.get("if-none-match") || "";
      // Netlify's CDN plakt bij compressie een achtervoegsel aan de ETag (bijvoorbeeld "...-df").
      // Op Netlify beantwoordt de edge If-None-Match zelf met de kale ETag en komt een variant met
      // achtervoegsel hier nooit aan; deze tolerantie geldt voor lokaal gebruik en andere hosting.
      // Vergelijk op de kern vóór het achtervoegsel; die eindigt op de volledige hash, dus een
      // andere snapshot kan nooit matchen.
      const matches = condition.trim() === "*" || condition.split(",").some((candidate) => {
        const waarde = candidate.trim().replace(/^W\//, "").replace(/^"|"$/g, "");
        return waarde === kern || waarde.startsWith(`${kern}-`);
      });
      if (matches) return agentAntwoord(null, 304, { ETag: etag });
      return agentAntwoord(data, 200, { ETag: etag });
    } catch {
      // Log geen databasefouten met mogelijke inhoud of verbindingsgegevens.
      logError("Agentexport mislukt: bron niet volledig beschikbaar.");
      return agentAntwoord({ error: "source_unavailable" }, 503);
    }
  };
}

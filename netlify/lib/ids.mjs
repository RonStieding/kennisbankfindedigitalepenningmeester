// Vorm van ID's in de kennisbank. Alleen gewone JavaScript, zodat ook de Edge Function dit kan importeren.
//
// Landelijk:  H04, H04-P03, H04-B01
// Lokaal:     RTM-H01, RTM-H01-P02, RTM-H01-B01   (RTM = voorvoegsel van de organisatie)

export const LANDELIJK = "landelijk";

export const ORGANISATIE_ID = /^[a-z][a-z0-9-]{1,39}$/;
export const VOORVOEGSEL = /^[A-Z]{2,5}$/;
export const HOOFDSTUK_ID = /^(?:[A-Z]{2,5}-)?H\d{2,}$/;
export const LANDELIJK_HOOFDSTUK_ID = /^H\d{2,}$/;
export const PARAGRAAF_ID = /^(?:[A-Z]{2,5}-)?H\d{2,}-P\d{2,}$/;
export const BIJLAGE_ID = /^(?:[A-Z]{2,5}-)?H\d{2,}-B\d{2,}$/;

export const geldigHoofdstukId = (id) => typeof id === "string" && HOOFDSTUK_ID.test(id);
export const geldigeOrganisatieId = (id) => typeof id === "string" && ORGANISATIE_ID.test(id);

// Leest een JSON-lijst met landelijke hoofdstuk-ID's ("bij_hoofdstukken"). Onbekende vorm → lege lijst.
export function bijLijst(tekst) {
  try {
    const lijst = JSON.parse(tekst || "[]");
    return Array.isArray(lijst) ? lijst.filter((id) => typeof id === "string" && LANDELIJK_HOOFDSTUK_ID.test(id)) : [];
  } catch {
    return [];
  }
}

export function bijVersies(tekst) {
  try {
    const obj = JSON.parse(tekst || "{}");
    return obj && typeof obj === "object" && !Array.isArray(obj) ? obj : {};
  } catch {
    return {};
  }
}

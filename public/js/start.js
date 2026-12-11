import {
  haalKennisbank, aantalVerlopen, datumNL, hoofdstukNummer, haalOrganisaties, maakOrganisatie,
  tweeCijfers, onderwerpenTekst, isLokaal,
} from "./data.js";
import { platteTekst, normaliseer, zoektermen, scoor, fragment, markeer, escapeHtml } from "./tekst.js";
import { beeldenTerugval, kopZoekbalk, toonFout, toonRedacteurKeuze } from "./algemeen.js";

const tegelsEl = document.getElementById("tegels");
const signalenEl = document.getElementById("signalen");
const resultatenEl = document.getElementById("resultaten");
const standaardEl = document.getElementById("standaard");

let index = null; // zoekindex, per paragraaf

const gemeentesEl = document.getElementById("gemeentes");
let organisaties = [];
let titels = new Map(); // landelijk hoofdstuk-ID → titel

function tegelHtml(h) {
  const c = h.chapter;
  const verlopen = aantalVerlopen(h);
  const voorstellen = h.open_proposals ?? 0;
  const lokaal = isLokaal(c);
  const gewijzigd = c.base_changed || [];
  return `
    <a class="tegel${lokaal ? " lokaal" : ""}" href="/hoofdstuk.html?h=${c.id}">
      <span class="nr" aria-hidden="true">${tweeCijfers(c.number)}</span>
      <h3><span class="sr-only">Hoofdstuk ${escapeHtml(hoofdstukNummer(c))}: </span>${escapeHtml(c.title)}</h3>
      ${lokaal && c.extends?.length ? `<span class="koppeling">Hoort bij: ${escapeHtml(onderwerpenTekst(c.extends, titels))}</span>` : ""}
      ${gewijzigd.length ? `<span class="status verlopen"><span aria-hidden="true">!</span> Nakijken: landelijke tekst aangepast</span>` : ""}
      <p>${escapeHtml(c.description)}</p>
      <span class="meta">
        <span class="num">v${escapeHtml(h.version.number)} · ${datumNL(h.version.date)}</span>
        <span class="status goed"><span aria-hidden="true">✓</span> Goedgekeurd</span>
      </span>
      <span class="meta">
        <span class="num">${voorstellen} ${voorstellen === 1 ? "voorstel" : "voorstellen"} open</span>
        ${verlopen
          ? `<span class="status verlopen"><span aria-hidden="true">!</span> ${verlopen} review${verlopen === 1 ? "" : "s"} verlopen</span>`
          : `<span class="num">0 reviews verlopen</span>`}
      </span>
      <span class="pijl" aria-hidden="true">→</span>
    </a>`;
}

// Gemeentes: per gemeente haar eigen teksten, en een gemeente toevoegen.
function gemeentesHtml(lokaal) {
  const gemeentes = organisaties.filter((o) => o.kind !== "landelijk");
  const blokken = gemeentes.map((o) => {
    const eigen = lokaal.filter((h) => h.chapter.organisation === o.id);
    return `
      <div class="gemeente">
        <h3 class="gemeente-naam">${escapeHtml(o.name)}</h3>
        <div class="tegels">
          ${eigen.map(tegelHtml).join("")}
          <a class="tegel nieuw" href="/voorstellen.html?nieuw=hoofdstuk&organisatie=${encodeURIComponent(o.id)}">
            <span class="plus" aria-hidden="true">+</span>
            <strong>Tekst voor ${escapeHtml(o.name)} toevoegen</strong>
            <span class="hulp">Gaat ook door de goedkeuring.</span>
          </a>
        </div>
      </div>`;
  }).join("");
  return `
    <h2 id="gemeentes-kop">Gemeentes</h2>
    <p class="hulp gemeentes-uitleg">Teksten die alleen gelden voor één gemeente. De Fin van die gemeente geeft ze mee bij de landelijke hoofdstukken waar ze bij horen.</p>
    ${blokken || `<p class="hulp">Er zijn nog geen gemeentes.</p>`}
    <button type="button" class="knop tweede klein" id="org-nieuw">+ Gemeente toevoegen</button>
    <form class="org-formulier" id="org-formulier" hidden>
      <label class="vv-veld">Naam van de gemeente of opdrachtgever<input class="veld" name="naam" maxlength="100" placeholder="bijvoorbeeld Gemeente Utrecht" required></label>
      <label class="vv-veld org-code">Korte code<span class="hulp">Voor de nummering, bijvoorbeeld UTR.</span>
        <input class="veld" name="voorvoegsel" maxlength="5" placeholder="UTR" required></label>
      <button type="submit" class="knop hoofd klein">Toevoegen</button>
      <button type="button" class="knop tekstknop klein" id="org-annuleren">Annuleren</button>
      <p class="melding fout" role="alert" hidden></p>
    </form>`;
}

function koppelGemeenteFormulier() {
  const form = document.getElementById("org-formulier");
  document.getElementById("org-nieuw").addEventListener("click", () => { form.hidden = false; form.naam.focus(); });
  // Korte code automatisch voorstellen uit de naam ("Gemeente Utrecht" → "UTR"); aanpassen mag.
  let codeAangepast = false;
  form.voorvoegsel.addEventListener("input", () => { codeAangepast = true; });
  form.naam.addEventListener("input", () => {
    if (codeAangepast) return;
    const kern = form.naam.value.replace(/^\s*gemeente\s+/i, "").normalize("NFKD").replace(/[^A-Za-z]/g, "");
    form.voorvoegsel.value = kern.slice(0, 3).toUpperCase();
  });
  document.getElementById("org-annuleren").addEventListener("click", () => { form.hidden = true; });
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const melding = form.querySelector(".melding");
    melding.hidden = true;
    try {
      await maakOrganisatie({ naam: form.naam.value, voorvoegsel: form.voorvoegsel.value });
      laadStart();
    } catch (fout) {
      melding.textContent = fout.message;
      melding.hidden = false;
    }
  });
}

async function laadStart() {
  try {
    organisaties = await haalOrganisaties().catch(() => []);
    const { hoofdstukken } = await haalKennisbank();

    const landelijk = hoofdstukken.filter((h) => !isLokaal(h.chapter));
    const lokaal = hoofdstukken.filter((h) => isLokaal(h.chapter));
    titels = new Map(landelijk.map((h) => [h.chapter.id, h.chapter.title]));
    tegelsEl.innerHTML = landelijk.map(tegelHtml).join("") + `
      <a class="tegel nieuw" href="/voorstellen.html?nieuw=hoofdstuk">
        <span class="plus" aria-hidden="true">+</span>
        <strong>Hoofdstuk toevoegen</strong>
        <span class="hulp">Een nieuw hoofdstuk gaat ook door de goedkeuring.</span>
      </a>`;
    if (gemeentesEl) {
      gemeentesEl.innerHTML = gemeentesHtml(lokaal);
      const naar = document.getElementById("naar-gemeentes");
      if (naar) naar.hidden = false;
      koppelGemeenteFormulier();
    }

    const totVerlopen = hoofdstukken.reduce((n, h) => n + aantalVerlopen(h), 0);
    const totVoorstellen = hoofdstukken.reduce((n, h) => n + (h.open_proposals ?? 0), 0);
    const totParagrafen = hoofdstukken.reduce((n, h) => n + h.sections.length, 0);
    document.querySelectorAll("[data-teller-voorstellen]").forEach((el) => { el.textContent = totVoorstellen; });
    signalenEl.innerHTML = `
      <a class="signaal" href="/voorstellen.html"><strong>${totVoorstellen}</strong><span>voorstellen wachten op beoordeling</span></a>
      <div class="signaal ${totVerlopen ? "let-op" : ""}"><strong>${totVerlopen}</strong><span>paragrafen met verlopen reviewdatum</span></div>
      <div class="signaal"><strong>${hoofdstukken.length}</strong><span>hoofdstukken, ${totParagrafen} paragrafen</span></div>`;

    index = hoofdstukken.flatMap((h) => h.sections.map((s) => {
      const plat = platteTekst(s.body);
      return {
        hoofdstuk: h.chapter, sectie: s, plat,
        titelNorm: normaliseer((s.number ? s.number + " " : "") + s.title),
        tekstNorm: normaliseer(plat),
      };
    }));

    const q = new URLSearchParams(location.search).get("q");
    if (q) zoek(q);
  } catch (e) {
    toonFout(document.getElementById("main"), `De kennisbank kon niet worden geladen. ${e.message}`);
  }
}

function zoek(invoer) {
  const url = new URL(location.href);
  if (invoer) url.searchParams.set("q", invoer); else url.searchParams.delete("q");
  history.replaceState(null, "", url);

  const termen = zoektermen(invoer);
  if (!termen.length || !index) {
    resultatenEl.hidden = true;
    standaardEl.hidden = false;
    return;
  }
  const treffers = index
    .map((r) => ({ ...r, score: scoor(r.titelNorm, r.tekstNorm, termen) }))
    .filter((r) => r.score > 0);

  standaardEl.hidden = true;
  resultatenEl.hidden = false;
  resultatenEl.innerHTML = "";

  const wrap = document.createElement("div");
  wrap.className = "wrap";
  const kop = document.createElement("h2");
  kop.textContent = `Zoekresultaten voor “${invoer}”`;
  const info = document.createElement("p");
  info.className = "hulp";
  wrap.append(kop, info);

  if (!treffers.length) {
    info.textContent = "Geen paragrafen gevonden waarin al deze woorden voorkomen. Probeer minder of andere woorden.";
    wrap.insertAdjacentHTML("beforeend", `
      <div class="leeg" data-beeldvak><img data-optioneel src="/assets/fin/fin-pose-nadenken.png" alt="Fin kijkt nadenkend, met een vraagteken boven zijn hoofd"></div>`);
    resultatenEl.appendChild(wrap);
    beeldenTerugval(resultatenEl);
    return;
  }

  const groepen = new Map();
  for (const t of treffers) {
    if (!groepen.has(t.hoofdstuk.id)) groepen.set(t.hoofdstuk.id, []);
    groepen.get(t.hoofdstuk.id).push(t);
  }
  info.textContent = `${treffers.length} ${treffers.length === 1 ? "paragraaf" : "paragrafen"} in ${groepen.size} ${groepen.size === 1 ? "hoofdstuk" : "hoofdstukken"}.`;

  const q = encodeURIComponent(invoer);
  for (const [, lijst] of groepen) {
    lijst.sort((a, b) => b.score - a.score);
    const h = lijst[0].hoofdstuk;
    const sectie = document.createElement("section");
    sectie.className = "res-hoofdstuk";
    const h3 = document.createElement("h3");
    const herkomst = isLokaal(h) ? (organisaties.find((o) => o.id === h.organisation)?.name || "Gemeente") : `Hoofdstuk ${tweeCijfers(h.number)}`;
    h3.textContent = `${herkomst} — ${h.title} (${lijst.length})`;
    sectie.appendChild(h3);
    for (const t of lijst) {
      const a = document.createElement("a");
      a.className = "res-item";
      a.href = `/hoofdstuk.html?h=${h.id}&q=${q}#${t.sectie.id}`;
      const titel = document.createElement("span");
      titel.className = "res-titel";
      titel.textContent = `${t.sectie.number ? t.sectie.number + " " : ""}${t.sectie.title}`;
      const id = document.createElement("span");
      id.className = "hulp num";
      id.textContent = `  ${t.sectie.id}`;
      const p = document.createElement("p");
      p.textContent = fragment(t.plat, termen);
      a.append(titel, id, p);
      markeer(titel, termen);
      markeer(p, termen);
      sectie.appendChild(a);
    }
    wrap.appendChild(sectie);
  }
  resultatenEl.appendChild(wrap);
}

beeldenTerugval();
kopZoekbalk(zoek);
toonRedacteurKeuze();
laadStart();

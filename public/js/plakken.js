// Plakken uit Word of Google Docs: de opmaak wordt omgezet naar de tekstopmaak van de kennisbank.
//   Kop 1 t/m Kop 6  ->  "## kop" (bij een nieuw hoofdstuk wordt elk kopje een eigen vraag)
//   opsommingen      ->  "- item"
//   vet              ->  **vet**
//   links            ->  [tekst](https://...)
//   tabellen         ->  | kolom | kolom |
// Zonder opgemaakte tekst op het klembord (bijvoorbeeld uit Kladblok) plakt de browser gewoon zelf.

const BLOK = new Set(["P", "DIV", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "LI", "TABLE", "TR", "BLOCKQUOTE", "SECTION", "ARTICLE", "PRE"]);
const OVERSLAAN = new Set(["STYLE", "SCRIPT", "META", "LINK", "TITLE", "XML", "HEAD", "IMG", "SVG"]);

const schoon = (s) => s.replace(/ /g, " ").replace(/[ \t\r\n]+/g, " ");
const isKop = (el) => /^H[1-6]$/.test(el.tagName) || /\bMso(Title|Subtitle|Heading\d)\b/.test(el.className || "");
// Word plakt opsommingen als alinea's met een verborgen opsommingsteken.
const isWordLijst = (el) => /MsoListParagraph/.test(el.className || "") || /mso-list:\s*l\d/i.test(el.getAttribute?.("style") || "");
const isVet = (el) => {
  const stijl = (el.getAttribute?.("style") || "").toLowerCase();
  if (/font-weight:\s*(normal|[1-4]00)\b/.test(stijl)) return false;
  return el.tagName === "B" || el.tagName === "STRONG" || /font-weight:\s*(bold|[6-9]00)\b/.test(stijl);
};
const heeftBlokken = (el) => [...el.children].some((k) => BLOK.has(k.tagName));

function inline(node) {
  let uit = "";
  for (const k of node.childNodes) {
    if (k.nodeType === 3) { uit += schoon(k.textContent); continue; }
    if (k.nodeType !== 1 || OVERSLAAN.has(k.tagName)) continue;
    if (/mso-list:\s*ignore/i.test(k.getAttribute("style") || "")) continue; // het opsommingsteken van Word
    if (k.tagName === "BR") { uit += "\n"; continue; }
    const tekst = inline(k);
    if (k.tagName === "A" && /^https?:\/\//.test(k.getAttribute("href") || "") && tekst.trim()) {
      uit += `[${tekst.trim()}](${k.getAttribute("href")})`;
    } else if (isVet(k) && tekst.trim()) {
      const [, voor, kern, na] = /^(\s*)([\s\S]*?)(\s*)$/.exec(tekst);
      uit += `${voor}**${kern}**${na}`;
    } else {
      uit += tekst;
    }
  }
  return uit;
}

const regels = (s) => s.split("\n").map((r) => r.trim()).filter(Boolean);

// Een vraag-ID zoals in de Word-hoofdstukken van FinSport: "H15.01 — ...", "RTM-H02.3 ...".
const VRAAG_ID = /^[A-Z]{0,5}-?H\d{1,3}[.\-]\d{1,3}\b/;
// Een regel met documentgegevens ("Versie 0.4 · status: Concept · peildatum ...") hoort niet in de tekst:
// de kennisbank houdt zelf versies bij.
const VERSIEREGEL = /^\*{0,2}_?versie\s+[\d.]+\s*[·|,-]\s*status\b/i;

// Nummers die al in een kopje staan haalt de kennisbank weg; hij nummert de vragen zelf (1, 2, 3 ...).
// Zelfde regel als zonderNummer() in netlify/lib/voorstellen.mjs.
export function zonderNummer(titel) {
  return titel.replace(/^(?:[A-Z]{0,5}-?H\d{1,3}[.\-]\d{1,3}\s*[—–:-]\s*|(?:\d{1,2}(?:\.\d{1,2})+\.?|\d{1,2}[.)])\s*[—–:]?\s*(?=\S))/, "").trim() || titel;
}

// Kopjes indelen zoals de bestaande hoofdstukken: een titel, dan vragen.
// - Het eerste kopje op het hoogste niveau is de titel van het hoofdstuk (als dat boven de tekst staat).
// - Vragen zijn de kopjes met een vraag-ID (H15.01 ...), of anders de meest voorkomende kopjes.
// - Hogere kopjes, zoals "Deel A — ...", worden een vette regel bovenaan de eerstvolgende vraag.
// - Lagere kopjes worden een vette regel in de tekst.
function ordenKoppen(blokken) {
  for (let i = blokken.length - 1; i >= 0; i--) if (blokken[i].soort === "tekst" && VERSIEREGEL.test(blokken[i].tekst)) blokken.splice(i, 1);
  const koppen = blokken.filter((b) => b.soort === "kop");
  if (!koppen.length) return;
  let titel = null;
  const hoogste = Math.min(...koppen.map((k) => k.niveau));
  if (koppen[0] === blokken[0] && koppen[0].niveau === hoogste && koppen.filter((k) => k.niveau === hoogste).length === 1) titel = koppen[0];
  const rest = koppen.filter((k) => k !== titel);
  let vraagNiveau = null;
  const metId = rest.filter((k) => VRAAG_ID.test(k.kop));
  if (metId.length) vraagNiveau = Math.min(...metId.map((k) => k.niveau));
  else if (rest.length) {
    const tel = new Map();
    for (const k of rest) tel.set(k.niveau, (tel.get(k.niveau) || 0) + 1);
    vraagNiveau = [...tel.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  }
  let deel = null;
  for (let i = 0; i < blokken.length; i++) {
    const b = blokken[i];
    if (b.soort !== "kop") continue;
    if (b === titel) { b.tekst = `## ${b.kop.replace(/^hoofdstuk\s+\d+\s*[—–:-]\s*/i, "")}`; continue; }
    // Met vraag-ID's in het document is een kopje zonder ID op hetzelfde niveau een tussenkop ("Deel A").
    const tussenkop = /^deel\s+\S/i.test(b.kop) || (metId.length > 0 && b.niveau === vraagNiveau && !VRAAG_ID.test(b.kop));
    if (b.niveau === vraagNiveau && !tussenkop) {
      b.tekst = `## ${zonderNummer(b.kop)}`;
      if (deel) { blokken.splice(i + 1, 0, { soort: "tekst", tekst: `**${deel}**` }); deel = null; i++; }
    } else if (b.niveau < vraagNiveau || tussenkop) {
      deel = b.kop; blokken.splice(i, 1); i--;
    } else {
      b.soort = "tekst"; b.tekst = `**${b.kop}**`;
    }
  }
}

export function htmlNaarKennisbank(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blokken = []; // { soort: "tekst" | "kop" | "lijst" | "tabel", tekst }
  let los = "";
  const sluitLos = () => { for (const r of regels(los)) blokken.push({ soort: "tekst", tekst: r }); los = ""; };

  function blok(el) {
    for (const k of el.childNodes) {
      if (k.nodeType === 3) { los += schoon(k.textContent); continue; }
      if (k.nodeType !== 1 || OVERSLAAN.has(k.tagName)) continue;
      if (k.tagName === "BR") { los += "\n"; continue; }
      if (!BLOK.has(k.tagName) && !heeftBlokken(k)) { los += inline({ childNodes: [k] }); continue; }
      sluitLos();
      if (isKop(k)) {
        const tekst = inline(k).replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
        const niveau = /^H([1-6])$/.test(k.tagName) ? Number(k.tagName[1]) : /MsoTitle/.test(k.className || "") ? 1 : 2;
        if (tekst) blokken.push({ soort: "kop", niveau, kop: tekst });
      } else if (k.tagName === "UL" || k.tagName === "OL") {
        for (const li of k.querySelectorAll("li")) {
          const eigen = li.cloneNode(true);
          eigen.querySelectorAll("ul, ol").forEach((sub) => sub.remove()); // geneste lijsten krijgen hun eigen regel
          const tekst = inline(eigen).replace(/\s+/g, " ").trim();
          if (tekst) blokken.push({ soort: "lijst", tekst: `- ${tekst}` });
        }
      } else if (k.tagName === "TABLE") {
        const rijen = [...k.querySelectorAll("tr")].map((tr) =>
          `| ${[...tr.children].map((c) => inline(c).replace(/\s+/g, " ").replace(/\|/g, "/").trim()).join(" | ")} |`);
        if (rijen.length) {
          const kolommen = k.querySelector("tr").children.length;
          rijen.splice(1, 0, `| ${Array(kolommen).fill("---").join(" | ")} |`);
          blokken.push({ soort: "tabel", tekst: rijen.join("\n") });
        }
      } else if (isWordLijst(k)) {
        const tekst = inline(k).replace(/\s+/g, " ").trim();
        if (tekst) blokken.push({ soort: "lijst", tekst: `- ${tekst}` });
      } else if (heeftBlokken(k)) {
        blok(k);
      } else {
        for (const r of regels(inline(k))) blokken.push({ soort: "tekst", tekst: r });
      }
    }
    sluitLos();
  }

  blok(doc.body);
  ordenKoppen(blokken);
  // Opsommingen direct onder elkaar; al het andere met een witregel ertussen.
  return blokken.map((b, i) => (i === 0 ? "" : b.soort === "lijst" && blokken[i - 1].soort === "lijst" ? "\n" : "\n\n") + b.tekst)
    .join("").replace(/\*\*\s*\*\*/g, "").trim();
}

// ---------- Controle op kopjes (zonder AI) ----------
// Alleen regels met "## " worden bij een nieuw hoofdstuk een eigen vraag. In Word worden kopjes vaak
// als vette tekst getypt in plaats van met de stijl Kop 1 of Kop 2; die zijn hieronder te herkennen.
const KANDIDAAT_VET = /^\*\*([^*]{2,150}?)\*\*\s*:?$/;      // een regel die helemaal vet is
const KANDIDAAT_VRAAG = /^(?![-|#>*])(.{3,150}\?)$/;          // een losse korte regel die eindigt op een vraagteken

export function controleerKopjes(tekst) {
  const r = tekst.split("\n");
  const losseRegel = (i) => !r[i - 1]?.trim() && !r[i + 1]?.trim();
  const kandidaten = [];
  r.forEach((regel, i) => {
    const t = regel.trim();
    if (!t || t.startsWith("## ")) return;
    if (KANDIDAAT_VET.test(t) || (KANDIDAAT_VRAAG.test(t) && losseRegel(i))) kandidaten.push(i);
  });
  const kopjes = r.filter((regel) => regel.startsWith("## ")).length;
  // Heeft de tekst al vragen, dan zijn vette regels zoals "Verder geldt:" of "Deel A — ..." tussenkopjes
  // binnen een antwoord. Alleen een vette of losse regel die eindigt op een vraagteken is dan nog verdacht.
  const vraagLijkend = (i) => {
    const t = r[i].trim().replace(/\*\*/g, "").replace(/:$/, "").trim();
    return t.endsWith("?") && !/^deel\s+\S/i.test(t);
  };
  return { kopjes, kandidaten: kopjes ? kandidaten.filter(vraagLijkend) : kandidaten };
}

export function maakVragen(tekst, kandidaten) {
  const r = tekst.split("\n");
  for (const i of kandidaten) {
    const t = r[i].trim();
    const vet = KANDIDAAT_VET.exec(t);
    r[i] = `## ${(vet ? vet[1] : t).replace(/:$/, "").trim()}`;
  }
  return r.join("\n");
}

function toonControle(tekstvak, melding) {
  const { kopjes, kandidaten } = controleerKopjes(tekstvak.value);
  const regels = tekstvak.value.split("\n");
  if (kandidaten.length) {
    const voorbeelden = kandidaten.slice(0, 3).map((i) => `<li>${escape(regels[i].trim().replace(/\*\*/g, ""))}</li>`).join("");
    melding.innerHTML = `<p><strong>${kandidaten.length === 1 ? "Eén regel lijkt" : `${kandidaten.length} regels lijken`} op een kopje</strong>, maar ${kandidaten.length === 1 ? "wordt" : "worden"} nu geen eigen vraag:</p>
      <ul>${voorbeelden}${kandidaten.length > 3 ? `<li>en ${kandidaten.length - 3} meer</li>` : ""}</ul>
      <p><button type="button" class="knop hoofd klein" data-plak="vragen">Maak er vragen van</button>
      <button type="button" class="knop tekstknop klein" data-plak="sluiten">Zo laten</button></p>`;
  } else if (!kopjes) {
    melding.innerHTML = `<p><strong>Er zijn geen kopjes gevonden.</strong> Het hele hoofdstuk wordt dan één lange tekst.
      Gebruik in Word de stijl Kop 1 of Kop 2 voor elke vraag, of zet zelf <code>## </code> voor een vraag.</p>
      <p><button type="button" class="knop tekstknop klein" data-plak="sluiten">Begrepen</button></p>`;
  } else {
    melding.hidden = true;
    return;
  }
  melding.hidden = false;
  melding.querySelector('[data-plak="vragen"]')?.addEventListener("click", () => {
    tekstvak.value = maakVragen(tekstvak.value, kandidaten);
    tekstvak.dispatchEvent(new Event("input", { bubbles: true }));
    toonControle(tekstvak, melding);
  });
  melding.querySelector('[data-plak="sluiten"]').addEventListener("click", () => { melding.hidden = true; });
}

const escape = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- Hulp bij plakken (knop bij het tekstvak van een nieuw hoofdstuk) ----------
export const CHATGPT_OPDRACHT = `Zet de tekst hieronder om voor de FinSport-kennisbank.
- Verander niets aan de inhoud: geen bedragen, percentages, data, regels of namen aanpassen, niets weglaten en niets toevoegen.
- Laat de titel van het hoofdstuk weg; die vul ik zelf in.
- Zet voor elke vraag of tussenkop ## en een spatie, op een eigen regel.
- Gebruik "- " voor opsommingen, **tekst** voor vet, [tekst](https://...) voor links en | kolom | kolom | voor tabellen.
- Haal paginanummers en kop- en voetteksten weg, en herstel woorden die aan het eind van een regel zijn afgebroken.
- Geef alleen de omgezette tekst terug, zonder uitleg ervoor of erna.

Tekst:
`;

// Het tekstveld van een nieuw hoofdstuk, met een knop die de uitleg voor Word en PDF openklapt.
export function tekstVeldMetHulp(textareaHtml) {
  return `<div class="vv-veld tekst-veld">
    <div class="tekst-kop">
      <label for="nh-tekst">Tekst</label>
      <button type="button" class="hulp-knop" data-plak="hulp" aria-expanded="false" aria-controls="plak-hulp">Tekst uit Word of PDF?</button>
    </div>
    <div class="plak-hulp" id="plak-hulp" hidden>
      <section class="plak-kaart">
        <h4>Uit Word</h4>
        <ol>
          <li>Geef elke vraag een kopstijl (bijvoorbeeld <strong>Kop 2</strong>). De titel mag bovenaan als Kop 1.</li>
          <li>Sleep het bestand in het vak hieronder. Kopiëren en plakken kan ook.</li>
          <li>De velden worden ingevuld. Controleer ze en klik op Indienen.</li>
        </ol>
      </section>
      <section class="plak-kaart">
        <h4>Uit een PDF, via ChatGPT</h4>
        <ol>
          <li>Kopieer de opdracht en plak die in ChatGPT.</li>
          <li>Zet de tekst of PDF eronder en verstuur.</li>
          <li>Plak het antwoord hieronder. Controleer bedragen en data.</li>
        </ol>
        <div class="plak-kaart-knoppen">
          <button type="button" class="knop hoofd klein" data-plak="kopieer-opdracht">Kopieer opdracht</button>
          <button type="button" class="knop tekstknop klein" data-plak="toon-opdracht" aria-expanded="false">Bekijk opdracht</button>
        </div>
        <pre class="plak-hulp-opdracht" hidden>${CHATGPT_OPDRACHT.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>
      </section>
    </div>
    <div class="word-sleep" data-plak="sleepvak">
      <span>Sleep een Word-bestand (.docx) hierheen, of
        <label class="word-kies">kies een bestand<input type="file" accept=".docx,.pdf" data-plak="bestand" hidden></label></span>
      <span class="word-status" data-plak="status" role="status"></span>
    </div>
    ${textareaHtml}
  </div>`;
}

export function koppelPlakHulp(container) {
  const hulpKnop = container.querySelector('[data-plak="hulp"]');
  const paneel = container.querySelector(".plak-hulp");
  if (!hulpKnop || !paneel) return;
  hulpKnop.addEventListener("click", () => {
    const open = paneel.hidden;
    paneel.hidden = !open;
    hulpKnop.setAttribute("aria-expanded", String(open));
  });
  const toon = container.querySelector('[data-plak="toon-opdracht"]');
  const opdracht = container.querySelector(".plak-hulp-opdracht");
  toon.addEventListener("click", () => {
    opdracht.hidden = !opdracht.hidden;
    toon.setAttribute("aria-expanded", String(!opdracht.hidden));
    toon.textContent = opdracht.hidden ? "Bekijk opdracht" : "Verberg opdracht";
  });
  const knop = container.querySelector('[data-plak="kopieer-opdracht"]');
  knop.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(CHATGPT_OPDRACHT);
      knop.textContent = "✓ Gekopieerd";
      setTimeout(() => { knop.textContent = "Kopieer opdracht"; }, 2500);
    } catch {
      // Geen toegang tot het klembord: toon en selecteer de opdracht, zodat Ctrl+C werkt.
      opdracht.hidden = false;
      const r = document.createRange();
      r.selectNodeContents(opdracht);
      getSelection().removeAllRanges(); getSelection().addRange(r);
    }
  });
}

// ---------- Word-bestand inslepen (zonder AI) ----------
// mammoth zet een .docx in de browser om naar HTML; daarna gaat het door dezelfde omzetting als plakken.
// Het bestand verlaat de computer van de redacteur niet.
let mammothBelofte = null;
function laadMammoth() {
  if (window.mammoth) return Promise.resolve(window.mammoth);
  mammothBelofte ??= new Promise((klaar, mislukt) => {
    const script = document.createElement("script");
    script.src = "/vendor/mammoth-1.13.1.min.js";
    script.onload = () => klaar(window.mammoth);
    script.onerror = () => { mammothBelofte = null; mislukt(new Error("Het onderdeel om Word te lezen kon niet worden geladen.")); };
    document.head.append(script);
  });
  return mammothBelofte;
}

const eersteZin = (tekst) => {
  const regel = tekst.split("\n").map((r) => r.trim()).find((r) => r && !r.startsWith("## ") && !r.startsWith("- ") && !r.startsWith("|"));
  if (!regel) return "";
  const schoon = regel.replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
  const zin = (/^.{20,}?[.!?](?=\s|$)/.exec(schoon) || [schoon])[0];
  return zin.length > 300 ? `${zin.slice(0, 297).replace(/\s+\S*$/, "")}…` : zin;
};

async function leesWordIn(bestand, tekstvak, melding, status) {
  const form = tekstvak.form;
  const veld = (naam) => form?.elements[naam];
  if (/\.pdf$/i.test(bestand.name)) {
    status.textContent = "Een PDF kan nog niet direct. Kijk onder \u201cTekst uit Word of PDF?\u201d hoe het via ChatGPT kan.";
    form?.querySelector('[data-plak="hulp"]')?.getAttribute("aria-expanded") === "false" && form.querySelector('[data-plak="hulp"]').click();
    return;
  }
  if (!/\.docx$/i.test(bestand.name)) {
    status.textContent = "Alleen Word-bestanden (.docx) kunnen erin. Een ouder .doc-bestand: sla het in Word op als .docx.";
    return;
  }
  if (tekstvak.value.trim() && !confirm("De tekst die er nu staat, wordt vervangen door de inhoud van het Word-bestand. Doorgaan?")) return;
  status.textContent = "Word-bestand lezen…";
  try {
    const mammoth = await laadMammoth();
    const { value: html } = await mammoth.convertToHtml({ arrayBuffer: await bestand.arrayBuffer() });
    let tekst = htmlNaarKennisbank(html);
    if (!tekst) throw new Error("In dit bestand staat geen tekst.");
    // Het eerste kopje is de titel van het hoofdstuk.
    const kop = /^## +(.+?)\s*(?:\n|$)/.exec(tekst);
    const titelVeld = veld("hoofdstuk_titel");
    if (kop && titelVeld && (!titelVeld.value.trim() || titelVeld.value.trim() === kop[1])) {
      titelVeld.value = kop[1].slice(0, 200);
      tekst = tekst.slice(kop[0].length).replace(/^\s*\n/, "");
    }
    tekstvak.value = tekst;
    const titel = titelVeld?.value.trim() || bestand.name.replace(/\.docx$/i, "");
    const vul = (naam, waarde) => { const v = veld(naam); if (v && !v.value.trim() && waarde) v.value = waarde; };
    vul("hoofdstuk_omschrijving", eersteZin(tekst.split(/^## /m)[0]) || eersteZin(tekst));
    vul("wat", `Nieuw hoofdstuk: ${titel}`);
    vul("waarom", "Nieuw hoofdstuk, aangeleverd als Word-document.");
    vul("bron", `Word-document \u201c${bestand.name}\u201d`);
    for (const naam of ["hoofdstuk_titel", "hoofdstuk_omschrijving", "wat", "waarom", "bron"]) veld(naam)?.dispatchEvent(new Event("input", { bubbles: true }));
    tekstvak.dispatchEvent(new Event("input", { bubbles: true }));
    const vragen = (tekst.match(/^## /gm) || []).length;
    status.textContent = `\u2713 Ingelezen uit \u201c${bestand.name}\u201d: ${vragen} ${vragen === 1 ? "vraag" : "vragen"}. Controleer de velden en klik op Indienen.`;
    if (melding) toonControle(tekstvak, melding);
    form?.querySelector(".vv-voorbeeld")?.closest("details")?.setAttribute("open", "");
  } catch (fout) {
    status.textContent = `Dit bestand kon niet worden gelezen. ${fout.message || ""}`.trim();
  }
}

export function koppelWordImport(container) {
  const vak = container.querySelector('[data-plak="sleepvak"]');
  const tekstvak = container.querySelector("#nh-tekst");
  if (!vak || !tekstvak) return;
  const status = vak.querySelector('[data-plak="status"]');
  const melding = container.querySelector(".plak-controle");
  const neem = (bestanden) => { if (bestanden?.length) leesWordIn(bestanden[0], tekstvak, melding, status); };
  vak.querySelector('[data-plak="bestand"]').addEventListener("change", (e) => { neem(e.target.files); e.target.value = ""; });
  // Slepen mag op het vak en op het tekstvak zelf.
  for (const doel of [vak, tekstvak]) {
    doel.addEventListener("dragover", (e) => {
      if (![...(e.dataTransfer?.types || [])].includes("Files")) return;
      e.preventDefault(); vak.classList.add("actief");
    });
    doel.addEventListener("dragleave", () => vak.classList.remove("actief"));
    doel.addEventListener("drop", (e) => {
      if (!e.dataTransfer?.files?.length) return;
      e.preventDefault(); vak.classList.remove("actief"); neem(e.dataTransfer.files);
    });
  }
}

// Begint geplakte tekst met een kopje en is de titel nog leeg, dan is dat kopje de titel van het
// hoofdstuk en geen vraag: het gaat naar het veld Titel en uit de tekst.
function vulTitelIn(tekstvak) {
  const titelVeld = tekstvak.form?.elements.hoofdstuk_titel;
  if (!titelVeld || titelVeld.value.trim()) return;
  const kop = /^\s*## +(.+?)\s*(?:\n|$)/.exec(tekstvak.value);
  if (!kop) return;
  titelVeld.value = kop[1].slice(0, 200);
  titelVeld.dispatchEvent(new Event("input", { bubbles: true }));
  tekstvak.value = tekstvak.value.slice(kop[0].length).replace(/^\s*\n/, "");
  tekstvak.dispatchEvent(new Event("input", { bubbles: true }));
}

// Koppelt het omzetten aan een tekstvak. Het resultaat komt op de plek van de cursor.
// Met { controleerKopjes: true } (nieuw hoofdstuk) volgt na het plakken een controle op kopjes.
export function plakUitWord(tekstvak, { controleerKopjes = false } = {}) {
  let melding = null;
  if (controleerKopjes) {
    melding = document.createElement("div");
    melding.className = "melding let-op plak-controle";
    melding.setAttribute("role", "status");
    melding.hidden = true;
    tekstvak.insertAdjacentElement("afterend", melding);
  }
  tekstvak.addEventListener("paste", (e) => {
    const wasLeeg = !tekstvak.value.trim();
    const html = e.clipboardData?.getData("text/html");
    const tekst = html ? htmlNaarKennisbank(html) : "";
    if (tekst) {
      e.preventDefault();
      tekstvak.setRangeText(tekst, tekstvak.selectionStart, tekstvak.selectionEnd, "end");
      tekstvak.dispatchEvent(new Event("input", { bubbles: true }));
    }
    // Ook bij plakken zonder opmaak: na het plakken controleren.
    if (melding) setTimeout(() => { if (wasLeeg) vulTitelIn(tekstvak); toonControle(tekstvak, melding); }, 0);
  });
}

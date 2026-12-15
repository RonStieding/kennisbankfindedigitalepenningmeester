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
        if (tekst) blokken.push({ soort: "kop", tekst: `## ${tekst}` });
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
  return { kopjes: r.filter((regel) => regel.startsWith("## ")).length, kandidaten };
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
      <p><button type="button" class="knop tweede klein" data-plak="vragen">Maak er vragen van</button>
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

// ---------- Hulp bij plakken (de ⓘ bij het tekstvak van een nieuw hoofdstuk) ----------
export const CHATGPT_OPDRACHT = `Zet de tekst hieronder om voor de FinSport-kennisbank.
- Verander niets aan de inhoud: geen bedragen, percentages, data, regels of namen aanpassen, niets weglaten en niets toevoegen.
- Zet voor elke vraag of tussenkop ## en een spatie, op een eigen regel.
- Gebruik "- " voor opsommingen, **tekst** voor vet en [tekst](https://...) voor links.
- Haal paginanummers, kop- en voetteksten en afgebroken woorden weg.
- Geef alleen de omgezette tekst terug, zonder uitleg ervoor of erna.

Tekst:
`;

export function plakHulpHtml() {
  return `<details class="plak-hulp">
    <summary><span aria-hidden="true">ⓘ</span> Hulp: tekst uit Word, PDF of een website plakken</summary>
    <div class="plak-hulp-inhoud">
      <p><strong>Uit Word</strong></p>
      <ol>
        <li>Geef in Word elke vraag de stijl <strong>Kop 2</strong> (tabblad Start, Stijlen). De titel van het hoofdstuk vul je hierboven in, niet als kopje.</li>
        <li>Selecteer de tekst (Ctrl+A) en kopieer (Ctrl+C).</li>
        <li>Plak hier (Ctrl+V). Kopjes worden vanzelf een eigen vraag; opsommingen, vet, links en tabellen gaan mee.</li>
      </ol>
      <p><strong>Uit een PDF of rommelige tekst</strong></p>
      <ol>
        <li>Kopieer de opdracht hieronder en plak die in ChatGPT.</li>
        <li>Plak de tekst of de PDF eronder en verstuur.</li>
        <li>Kopieer het antwoord van ChatGPT en plak het hier. Lees het goed na: controleer vooral bedragen en data.</li>
      </ol>
      <pre class="plak-hulp-opdracht">${CHATGPT_OPDRACHT.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</pre>
      <p><button type="button" class="knop tweede klein" data-plak="kopieer-opdracht">Kopieer opdracht voor ChatGPT</button>
        <span class="hulp" data-plak="gekopieerd" hidden>Gekopieerd.</span></p>
      <p class="hulp">Zelf typen kan ook: begin een regel met <code>## </code> voor een vraag, <code>- </code> voor een opsomming.</p>
    </div>
  </details>`;
}

export function koppelPlakHulp(container) {
  const knop = container.querySelector('[data-plak="kopieer-opdracht"]');
  if (!knop) return;
  knop.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(CHATGPT_OPDRACHT);
      const ok = container.querySelector('[data-plak="gekopieerd"]');
      ok.hidden = false;
      setTimeout(() => { ok.hidden = true; }, 2500);
    } catch {
      // Geen toegang tot het klembord: selecteer de tekst zodat Ctrl+C werkt.
      const r = document.createRange();
      r.selectNodeContents(container.querySelector(".plak-hulp-opdracht"));
      getSelection().removeAllRanges(); getSelection().addRange(r);
    }
  });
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
    const html = e.clipboardData?.getData("text/html");
    const tekst = html ? htmlNaarKennisbank(html) : "";
    if (tekst) {
      e.preventDefault();
      tekstvak.setRangeText(tekst, tekstvak.selectionStart, tekstvak.selectionEnd, "end");
      tekstvak.dispatchEvent(new Event("input", { bubbles: true }));
    }
    // Ook bij plakken zonder opmaak: na het plakken controleren.
    if (melding) setTimeout(() => toonControle(tekstvak, melding), 0);
  });
}

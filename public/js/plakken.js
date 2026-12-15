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

// Koppelt het omzetten aan een tekstvak. Het resultaat komt op de plek van de cursor.
export function plakUitWord(tekstvak) {
  tekstvak.addEventListener("paste", (e) => {
    const html = e.clipboardData?.getData("text/html");
    if (!html) return;
    const tekst = htmlNaarKennisbank(html);
    if (!tekst) return;
    e.preventDefault();
    tekstvak.setRangeText(tekst, tekstvak.selectionStart, tekstvak.selectionEnd, "end");
    tekstvak.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

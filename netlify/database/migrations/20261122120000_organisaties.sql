-- Kennisbank Fin – organisaties: één landelijke kennisbank met per gemeente of opdrachtgever een eigen laag.
-- Nooit wijzigen nadat deze migratie is uitgevoerd; aanpassingen via een nieuwe migratie.
--
-- Uitgangspunten
-- - Alle bestaande inhoud hoort bij de organisatie 'landelijk'. Daar verandert niets aan.
-- - Een lokale organisatie (bijvoorbeeld Rotterdam) heeft eigen hoofdstukken met een eigen voorvoegsel
--   in het ID: RTM-H01, RTM-H01-P02, RTM-H01-B01. Zo blijven ID's en vaste links overal uniek.
-- - Een lokaal hoofdstuk kan horen bij landelijke hoofdstukken (bij_hoofdstukken). Bij elke goedgekeurde
--   versie wordt vastgelegd welke versie van die landelijke hoofdstukken toen gold (bij_basisversies),
--   zodat zichtbaar is wanneer de landelijke tekst daarna is gewijzigd.
-- - Versies, voorstellen, vier-ogenprincipe en logboek werken voor lokale hoofdstukken precies hetzelfde.

CREATE TABLE organisatie (
  id              TEXT PRIMARY KEY CHECK (id ~ '^[a-z][a-z0-9-]{1,39}$'),  -- bijvoorbeeld 'rotterdam'
  naam            TEXT NOT NULL CHECK (length(trim(naam)) > 0),
  soort           TEXT NOT NULL CHECK (soort IN ('landelijk', 'lokaal')),
  voorvoegsel     TEXT UNIQUE CHECK (voorvoegsel IS NULL OR voorvoegsel ~ '^[A-Z]{2,5}$'),  -- bijvoorbeeld 'RTM'
  aangemaakt_door TEXT NOT NULL,
  aangemaakt_op   TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- landelijk heeft geen voorvoegsel, een lokale organisatie altijd wel
  CHECK ((soort = 'landelijk') = (voorvoegsel IS NULL))
);

-- Er is precies één landelijke kennisbank.
CREATE UNIQUE INDEX organisatie_een_landelijk ON organisatie (soort) WHERE soort = 'landelijk';

INSERT INTO organisatie (id, naam, soort, voorvoegsel, aangemaakt_door)
  VALUES ('landelijk', 'Landelijk', 'landelijk', NULL, 'systeem');

-- Organisaties worden nooit verwijderd en hun ID en voorvoegsel veranderen nooit (ze zitten in alle ID's).
CREATE FUNCTION bescherm_organisatie() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Organisaties worden nooit verwijderd.';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.soort IS DISTINCT FROM OLD.soort
     OR NEW.voorvoegsel IS DISTINCT FROM OLD.voorvoegsel THEN
    RAISE EXCEPTION 'ID, soort en voorvoegsel van een organisatie kunnen niet worden gewijzigd.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER organisatie_bescherming
  BEFORE UPDATE OR DELETE ON organisatie
  FOR EACH ROW EXECUTE FUNCTION bescherm_organisatie();

-- Hoofdstukken horen bij een organisatie. Nummers zijn uniek per organisatie (landelijk H01, Rotterdam RTM-H01).
ALTER TABLE hoofdstuk ADD COLUMN organisatie_id TEXT NOT NULL DEFAULT 'landelijk' REFERENCES organisatie(id);
ALTER TABLE hoofdstuk DROP CONSTRAINT hoofdstuk_nummer_key;
ALTER TABLE hoofdstuk ADD CONSTRAINT hoofdstuk_nummer_per_organisatie UNIQUE (organisatie_id, nummer);
CREATE INDEX hoofdstuk_organisatie_idx ON hoofdstuk (organisatie_id, nummer);

-- Het hoofdstuk-ID moet passen bij de organisatie: landelijk 'H01', lokaal '<voorvoegsel>-H01'.
CREATE FUNCTION controleer_hoofdstuk_id() RETURNS trigger AS $$
DECLARE
  vv TEXT;
BEGIN
  SELECT voorvoegsel INTO vv FROM organisatie WHERE id = NEW.organisatie_id;
  IF vv IS NULL AND NEW.id !~ '^H\d{2,}$' THEN
    RAISE EXCEPTION 'Hoofdstuk-ID % past niet bij de landelijke kennisbank.', NEW.id;
  END IF;
  IF vv IS NOT NULL AND NEW.id !~ ('^' || vv || '-H\d{2,}$') THEN
    RAISE EXCEPTION 'Hoofdstuk-ID % past niet bij organisatie % (voorvoegsel %).', NEW.id, NEW.organisatie_id, vv;
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.organisatie_id IS DISTINCT FROM OLD.organisatie_id) THEN
    RAISE EXCEPTION 'Een hoofdstuk kan niet van ID of organisatie wisselen.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER hoofdstuk_id_controle
  BEFORE INSERT OR UPDATE ON hoofdstuk
  FOR EACH ROW EXECUTE FUNCTION controleer_hoofdstuk_id();

-- Koppeling van een (lokale) hoofdstukversie aan landelijke hoofdstukken.
-- bij_hoofdstukken: JSON-lijst met landelijke hoofdstuk-ID's, bijvoorbeeld ["H05","H08"].
-- bij_basisversies: JSON-object met de goedgekeurde versie-ID van die hoofdstukken op het moment van goedkeuren.
-- Bestaande (landelijke) versies krijgen de lege standaardwaarden; hun inhoud verandert niet.
ALTER TABLE hoofdstuk_versie ADD COLUMN bij_hoofdstukken TEXT NOT NULL DEFAULT '[]';
ALTER TABLE hoofdstuk_versie ADD COLUMN bij_basisversies TEXT NOT NULL DEFAULT '{}';

-- Voorstellen voor een nieuw hoofdstuk weten voor welke organisatie ze zijn en bij welke landelijke hoofdstukken het hoort.
ALTER TABLE voorstel ADD COLUMN organisatie_id TEXT REFERENCES organisatie(id);
ALTER TABLE voorstel ADD COLUMN bij_hoofdstukken TEXT;

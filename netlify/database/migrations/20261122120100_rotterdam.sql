-- Kennisbank Fin – organisatie Rotterdam met drie voorstellen voor lokale hoofdstukken.
-- Nooit wijzigen nadat deze migratie is uitgevoerd; aanpassingen via een nieuwe migratie.
--
-- De Rotterdam-Fin had drie Rotterdamse aanvullingen die in de chatbot zelf stonden. Deze migratie zet ze
-- als VOORSTEL (ter validatie) in de kennisbank. Er wordt niets goedgekeurd: Ron en Paul beoordelen de
-- voorstellen op de website, met de gewone checklist. Pas na goedkeuring staan ze in de kennisbank en
-- kan de Rotterdam-Fin ze ophalen. Kopjes met ## worden bij goedkeuring aparte paragrafen.

INSERT INTO organisatie (id, naam, soort, voorvoegsel, aangemaakt_door)
  VALUES ('rotterdam', 'Gemeente Rotterdam', 'lokaal', 'RTM', 'systeem');

-- R01: Rotterdamse investeringssubsidie voor accommodaties (1/3-regeling)
INSERT INTO voorstel (soort, status, organisatie_id, bij_hoofdstukken, hoofdstuk_titel, hoofdstuk_omschrijving,
                      nieuw_titel, nieuw_soort, nieuw_tekst, reviewtermijn_maanden, wat, waarom, bron, auteur, ingediend_op)
VALUES ('nieuw_hoofdstuk', 'ter_validatie', 'rotterdam', '["H05","H08"]', $t$Rotterdamse investeringssubsidie voor accommodaties (1/3-regeling)$t$, $t$Subsidie en lening van de gemeente Rotterdam voor de accommodatie van de vereniging: verduurzamen, renoveren, toegankelijkheid en uitbreiden (de 1/3-regeling).$t$,
        'Inleiding', 'inleiding', $t$Deze tekst geldt alleen voor verenigingen in de gemeente Rotterdam. Laatst gecontroleerd op 2026-11-16 aan de hand van de regeling zoals die geldt sinds 19 november 2025.

## Wat is de 1/3-regeling?
De 1/3-regeling is de investeringssubsidie van de gemeente Rotterdam voor de accommodatie van breedtesport-, scouting- en speeltuinverenigingen. De officiële naam is Subsidieregeling investeringssubsidies breedtesport-, scouting- en speeltuinverenigingen 2024. De regeling bestaat uit een subsidie en, bij grotere investeringen, een lening van de gemeente daarbovenop. De vereniging betaalt altijd minimaal een derde zelf.

De subsidie is bedoeld voor vaste verbeteringen aan gebouw of terrein: verduurzamen (bijvoorbeeld zonnepanelen of een warmtepomp), het clubgebouw renoveren of vervangen, de toegankelijkheid verbeteren (bijvoorbeeld een toilet voor mensen met een beperking), ledverlichting op sportvelden, en uitbreidingen zoals extra kleedkamers, een tribune, een blaashal of een padelbaan.
Bronnen: Gemeente Rotterdam – Investeringssubsidie breedtesport, scouting of speeltuin (https://www.rotterdam.nl/investeringssubsidie-breedtesport-scouting-of-speeltuin-aanvragen); Regeling (https://lokaleregelgeving.overheid.nl/CVDR722068)

## Welke verenigingen kunnen aanvragen?
- Breedtesportverenigingen die zijn aangesloten bij een sportbond en volgens de statuten vooral op breedtesport gericht zijn. De sportbond moet zijn aangesloten bij NOC*NSF of het Platform Ondernemende Sportaanbieders.
- Scoutingverenigingen die zijn aangesloten bij Scouting Nederland.
- Speeltuinverenigingen.
- Een beheerstichting die de accommodatie beheert voor een of meer van deze verenigingen.

De aanvrager heeft volledige rechtspersoonlijkheid en is gevestigd binnen de gemeente Rotterdam. De accommodatie is eigendom van de vereniging of beheerstichting, of is van de gemeente en wordt door de vereniging gebruikt en op eigen kosten onderhouden. Is de vereniging geen eigenaar, dan is toestemming van de eigenaar nodig.

## Hoeveel subsidie kan een vereniging krijgen?
De subsidiabele kosten moeten minimaal € 7.500 zijn. Daarboven hangt de subsidie af van de hoogte van de kosten:

| **Subsidiabele kosten** | **Subsidie** |
| --- | --- |
| Lager dan € 15.000 | 2/3 van de kosten |
| Tussen € 15.000 en € 30.000 | Vast bedrag van € 10.000 |
| Hoger dan € 30.000 | 1/3 van de kosten, maximaal € 75.000 |

Twee uitzonderingen:
- Gaat het alleen om het renoveren of vervangen van het verenigingsgebouw, dan is het maximum € 100.000.
- Voor het verbeteren van de toegankelijkheid is de subsidie maximaal 2/3 van de kosten, tot € 75.000.

## Hoe werkt de lening van de gemeente?
Naast de subsidie kan de vereniging een investeringslening van de gemeente aanvragen. De lening wordt alleen verstrekt samen met de subsidie en moet tegelijk met de subsidie worden aangevraagd.
- De subsidiabele kosten moeten minimaal € 30.000 zijn.
- De lening is maximaal 1/3 van de subsidiabele kosten, tot € 75.000.
- Bij het renoveren of vervangen van het verenigingsgebouw is het maximum € 100.000.
- Krijgt de vereniging de maximale subsidie, dan kan de lening oplopen tot € 350.000.
- De looptijd is minimaal 10 en maximaal 20 jaar. De rente wordt vastgelegd in de leningsovereenkomst.

Een breedtesportvereniging of beheerstichting heeft voor de lening een toezegging nodig van Stichting Waarborgfonds Sport (SWS). SWS staat dan minimaal 10 jaar borg voor minimaal 50% van de uitstaande lening. De overeenkomst met SWS moet binnen drie maanden na het besluit van de gemeente zijn gesloten. Leningen van anderen moeten zijn achtergesteld bij de lening van de gemeente.

## Wat moet de vereniging zelf betalen?
Minimaal 1/3 van de subsidiabele kosten betaalt de vereniging uit eigen middelen of met bijdragen van derden, zoals sponsors of fondsen. Een subsidie of lening van de gemeente Rotterdam telt hiervoor niet mee.

Bij een aanvraag boven € 10.000 moet de vereniging aantonen dat bijdragen van derden uiterlijk één maand voor de start van het werk binnen zijn.

Combineren met landelijke subsidies zoals BOSA of DUMAVA: de gemeente kan de subsidie weigeren voor zover dezelfde kosten al via een andere regeling worden gesubsidieerd. Of een landelijke subsidie in een concreet plan kan meetellen als eigen bijdrage, staat niet in deze kennisbank. Stem dat vóór de aanvraag af met Rotterdam Sportsupport.

## Welke kosten tellen mee en welke niet?
Wel subsidiabel:
- de redelijke investeringskosten die direct bij het project horen;
- een energiescan of energieadviesrapport, of een adviesrapport over toegankelijkheid;
- een bouwplan;
- een accountantsverklaring, als die nodig is;
- onvoorziene uitgaven, tot maximaal 5% van de subsidiabele kosten;
- btw die de vereniging niet kan verrekenen;
- voor breedtesportverenigingen: de kosten van een certificaat dat de accommodatie aan de eisen van de sportbond voldoet.

Niet subsidiabel:
- losse zaken: de investering moet onroerend zijn. Speeltoestellen, attracties en vaartuigen vallen er niet onder;
- regulier onderhoud;
- de inzet van eigen personeel en vrijwilligers;
- kosten die zijn gemaakt voordat de aanvraag is ingediend, behalve de kosten van adviesrapporten en het bouwplan.

## Hoe en wanneer vraag je aan?
- Aanvragen kan het hele jaar, digitaal met eHerkenning via het subsidieloket van de gemeente (www.rotterdam.nl/subsidies).
- Dien de aanvraag in voordat het werk begint.
- Een vereniging krijgt maximaal één subsidie per kalenderjaar, eventueel met lening.
- De gemeente behandelt complete aanvragen op volgorde van binnenkomst, tot het budget van dat jaar op is. Vroeg in het jaar aanvragen vergroot dus de kans.
- De beslissing volgt meestal binnen 8 weken en kan tot 20 weken duren.

Budget: voor 2026 is € 1.250.000 beschikbaar, waarvan € 500.000 voor ledverlichting op sportvelden en € 750.000 voor de overige investeringen. Het budget voor 2027 en later stelt de gemeente per jaar vast. Kijk op de pagina van de gemeente voor het actuele bedrag.

## Waar moet je na toekenning op letten?
- Begin binnen negen maanden na de toekenning met het werk.
- Vraag binnen twaalf weken na afronding de definitieve vaststelling aan, met betaalbewijzen.
- Bij meer dan € 50.000 subsidie vraagt de gemeente bij de verantwoording een accountantsverklaring.
- De accommodatie moet daarna nog minstens vijf jaar voor hetzelfde doel in gebruik blijven.

## Tips voor de penningmeester
- Reken eerst uit in welke trede het project valt; bij kleinere investeringen is het subsidiepercentage hoger.
- Leg in de begroting vast hoe de eigen bijdrage van minimaal 1/3 wordt gedekt.
- Vraag een lening alleen aan als de aflossing over de hele looptijd past in de meerjarenbegroting.
- Teken geen opdracht en start niet met het werk voordat de aanvraag is ingediend.
- Rotterdam Sportsupport helpt verenigingen bij de aanvraag. Neem vroeg contact op met de verenigingsconsulent.$t$, 12,
        $t$Nieuw Rotterdams hoofdstuk: Rotterdamse investeringssubsidie voor accommodaties (1/3-regeling). Hoort bij H05 en H08.$t$,
        $t$Overgezet uit de Rotterdam-Fin, waar deze tekst tot nu toe in de chatbot zelf stond (aanvulling R01). Zo beheert FinSport de Rotterdamse kennis voortaan in de kennisbank.$t$,
        $t$De bronnen staan per onderdeel in de tekst. Laatst gecontroleerd op 2026-11-16.$t$,
        'Notso (overzetten Rotterdam-Fin)', CURRENT_TIMESTAMP);

-- R02: Rotterdamse steun bij contributie voor leden met een laag inkomen
INSERT INTO voorstel (soort, status, organisatie_id, bij_hoofdstukken, hoofdstuk_titel, hoofdstuk_omschrijving,
                      nieuw_titel, nieuw_soort, nieuw_tekst, reviewtermijn_maanden, wat, waarom, bron, auteur, ingediend_op)
VALUES ('nieuw_hoofdstuk', 'ter_validatie', 'rotterdam', '["H04"]', $t$Rotterdamse steun bij contributie voor leden met een laag inkomen$t$, $t$Hoe de vereniging leden met een laag inkomen helpt met het Sport- en cultuurtegoed van de Rotterdampas en het Jeugdfonds Sport & Cultuur.$t$,
        'Inleiding', 'inleiding', $t$Deze tekst geldt alleen voor verenigingen in de gemeente Rotterdam. Laatst gecontroleerd op 2026-11-16.

## Wat is het Sport- en cultuurtegoed?
Het Sport- en cultuurtegoed is een regeling van de gemeente Rotterdam waarmee kinderen uit gezinnen met een laag inkomen kunnen sporten. Het is bedoeld voor Rotterdamse kinderen van 0 tot en met 17 jaar uit een huishouden met een inkomen tot ongeveer 130% van het wettelijk sociaal minimum.

Sinds 1 maart 2026 krijgen kinderen met een Rotterdampas tegen het lage tarief het tegoed automatisch op hun pas. Het tegoed bestaat uit vouchers waarmee een jaar contributie of lessen betaald kan worden, plus een voucher voor kleding en een voucher voor een proefles.
Bronnen: Rotterdam Sportsupport – Sport- en cultuurtegoed Rotterdam (https://www.rotterdamsportsupport.nl/artikel/sport-en-cultuurtegoed-rotterdam); Sport- en cultuurtegoed (https://www.sportencultuurtegoed.nl/)

## Wat moet de vereniging doen?
- Zorg dat de vereniging als aanbieder op www.sportencultuurtegoed.nl staat. Alleen dan kunnen ouders het tegoed bij de vereniging gebruiken.
- Staat de vereniging er niet bij, mail dan naar sportencultuurtegoed@rotterdam.nl.
- Noem het tegoed bij de inschrijving, op de website en in de brief over de contributie. Veel ouders weten niet dat het bestaat.
- Wijs ouders die de contributie niet kunnen betalen op het tegoed.

Het bedrag per kind en de manier waarop de vereniging het geld ontvangt, staan niet in deze kennisbank. Kijk daarvoor op www.sportencultuurtegoed.nl of vraag het de verenigingsconsulent van Rotterdam Sportsupport.

## En het Jeugdfonds Sport & Cultuur?
Tot 1 maart 2026 liep de betaling van contributie voor deze kinderen via het Jeugdfonds Sport & Cultuur Rotterdam. Sinds die datum loopt de betaling via het Sport- en cultuurtegoed op de Rotterdampas. Het Jeugdfonds richt zich in Rotterdam nu op begeleiding via tussenpersonen in de wijk en niet meer op het uitbetalen van contributie.
Bronnen: Jeugdfonds Sport & Cultuur Rotterdam (https://jeugdfondssportencultuur.nl/fondsen/rotterdam/)

## Kan de vereniging zelf partner van de Rotterdampas worden?
Ja. Een vereniging kan als partner een kortingsactie aanbieden aan pashouders, bijvoorbeeld op een proefperiode of op de contributie. Deelname als partner kost de vereniging niets. Een actie die een jaar geldt, geeft minimaal 25% korting. Aanmelden kan via www.rotterdampas.nl/Partner-worden.
Bronnen: Rotterdampas – Partner worden (https://www.rotterdampas.nl/Partner-worden)$t$, 12,
        $t$Nieuw Rotterdams hoofdstuk: Rotterdamse steun bij contributie voor leden met een laag inkomen. Hoort bij H04.$t$,
        $t$Overgezet uit de Rotterdam-Fin, waar deze tekst tot nu toe in de chatbot zelf stond (aanvulling R02). Zo beheert FinSport de Rotterdamse kennis voortaan in de kennisbank.$t$,
        $t$De bronnen staan per onderdeel in de tekst. Laatst gecontroleerd op 2026-11-16.$t$,
        'Notso (overzetten Rotterdam-Fin)', CURRENT_TIMESTAMP);

-- R03: Overige Rotterdamse subsidies en hulp van Rotterdam Sportsupport
INSERT INTO voorstel (soort, status, organisatie_id, bij_hoofdstukken, hoofdstuk_titel, hoofdstuk_omschrijving,
                      nieuw_titel, nieuw_soort, nieuw_tekst, reviewtermijn_maanden, wat, waarom, bron, auteur, ingediend_op)
VALUES ('nieuw_hoofdstuk', 'ter_validatie', 'rotterdam', '["H05","H08"]', $t$Overige Rotterdamse subsidies en hulp van Rotterdam Sportsupport$t$, $t$Overige subsidies van de gemeente Rotterdam voor sportverenigingen en de hulp die Rotterdam Sportsupport biedt bij financiën en subsidieaanvragen.$t$,
        'Inleiding', 'inleiding', $t$Deze tekst geldt alleen voor verenigingen in de gemeente Rotterdam. Laatst gecontroleerd op 2026-11-16. Budgetten en aanvraagdata wijzigen per jaar; de pagina van de gemeente is leidend.

## Subsidie 010 Sport en Spel: voor een evenement
Voor een eenmalig sport- of spelevenement in Rotterdam kan een vereniging maximaal € 2.500 aanvragen, één keer per kalenderjaar. Voorwaarden voor het evenement:
- het heeft geen winstoogmerk;
- het duurt maximaal vijf dagen;
- de entree is niet hoger dan vijf euro;
- deelnemers hoeven geen lid te zijn;
- het is een aanvulling op het gewone aanbod van de vereniging.

Kosten voor management, marketing en communicatie mogen maximaal 33% van de aanvraag zijn. Aanvragen kan tot zes weken voor het evenement, in vaste aanvraagperiodes per deel van het jaar. De gemeente verdeelt het budget op volgorde van binnenkomst.

Stand op 16 november 2026: het budget voor 2026 is op. Aanvragen kan weer vanaf 2 januari 2027.
Bronnen: Gemeente Rotterdam – Subsidie 010 Sport en Spel (https://www.rotterdam.nl/subsidie-010-sport-en-spel-aanvragen)

## Subsidie Aangepast sporten: voor sporters met een beperking
Een vereniging die sport aanbiedt aan mensen met een beperking, kan subsidie krijgen voor de extra kosten daarvan. Denk aan extra zaalhuur, extra trainers of vrijwilligers, scholing, vervoer en aangepast materiaal.
- Het aanbod is vooral in Rotterdam, loopt minimaal 30 weken per jaar en is niet op winst gericht.
- De subsidie is maximaal € 2.500 per activiteit en maximaal € 12.500 per aanvrager.
- Vraag vóór 1 oktober aan voor het jaar erna.
Bronnen: Gemeente Rotterdam – Subsidie Aangepast sporten (https://www.rotterdam.nl/subsidie-aangepast-sporten-aanvragen)

## Subsidie Duurzame zonnepanelen
Verenigingen in Rotterdam kunnen subsidie krijgen voor de aankoop van duurzaam geproduceerde zonnepanelen: € 50, € 75 of € 100 per paneel, afhankelijk van het paneel, tot maximaal € 49.900 per aanvrager.
- Een organisatie vraagt minimaal 12 weken vóór de plaatsing aan.
- De gemeente verdeelt het geld op volgorde van binnenkomst.
- Aanvragen kan tot 31 december 2026. Of de regeling daarna doorloopt, staat niet in deze kennisbank.
Bronnen: Gemeente Rotterdam – Subsidie Duurzame zonnepanelen (https://www.rotterdam.nl/subsidie-duurzame-zonnepanelen-aanvragen)

## Subsidie Urban Sports
Alleen voor urban sports. Een organisatie zonder winstoogmerk kan maximaal € 50.000 per aanvraag krijgen voor een programma, een evenement of een voorziening in Rotterdam. De gemeente verdeelt het budget op volgorde van binnenkomst.
Bronnen: Subsidieregeling Urban Sports (https://lokaleregelgeving.overheid.nl/CVDR613907)

## Regelingen die niet voor sportverenigingen zijn
De gemeentelijke Subsidie Breedtesport (jaarlijks) kan alleen door een paar vaste organisaties worden aangevraagd, niet door verenigingen. De Subsidie Amateurverenigingen is alleen voor kunst en cultuur, zoals koren en orkesten.

## Wat kan Rotterdam Sportsupport voor de vereniging doen?
Rotterdam Sportsupport ondersteunt Rotterdamse sportverenigingen gratis. Elke vereniging heeft een eigen verenigingsconsulent. Rotterdam Sportsupport kan:
- helpen bij een subsidieaanvraag, waaronder de investeringssubsidie (1/3-regeling);
- meedenken over de financiering van een verbouwing of verduurzaming;
- sparren met penningmeester en bestuur over begroting, liquiditeit en financieel beleid;
- via de fondsenzoeker laten zien welke fondsen en regelingen bij een plan passen: https://www.rotterdamsportsupport.nl/fondsenzoeker

Neem contact op vóórdat de vereniging een opdracht tekent of met het werk begint: de meeste subsidies moeten vooraf worden aangevraagd en werken op volgorde van binnenkomst.
Bronnen: Rotterdam Sportsupport – Financiën (https://www.rotterdamsportsupport.nl/support/financien)$t$, 12,
        $t$Nieuw Rotterdams hoofdstuk: Overige Rotterdamse subsidies en hulp van Rotterdam Sportsupport. Hoort bij H05 en H08.$t$,
        $t$Overgezet uit de Rotterdam-Fin, waar deze tekst tot nu toe in de chatbot zelf stond (aanvulling R03). Zo beheert FinSport de Rotterdamse kennis voortaan in de kennisbank.$t$,
        $t$De bronnen staan per onderdeel in de tekst. Laatst gecontroleerd op 2026-11-16.$t$,
        'Notso (overzetten Rotterdam-Fin)', CURRENT_TIMESTAMP);

INSERT INTO logboek (gebruiker, actie, onderwerp, details)
  VALUES ('systeem', 'organisatie_aangemaakt', 'rotterdam', 'Gemeente Rotterdam (RTM) aangemaakt met drie voorstellen voor lokale hoofdstukken uit de Rotterdam-Fin.');

// Categorieregels — zelfde logica als het manuele werkblad, editable at runtime.

export const DEFAULT_RULES = [
  { name: "Autokosten", color: "bg-red-100 text-red-800", keywords: ["garage", "apk", "bandenbedrijf", "autoservice", "autoschade", "onderhoud auto", "bandenservice", " rdw ", "amber nederland", "ambernederland", "amber trip"] }, // nieuw-V7R4 — Amber deelauto (Boska 17-11)
  { name: "Bankkosten", color: "bg-slate-200 text-slate-800", keywords: [
    "kosten betaalpakket", "rabo directpakket", "rabo totaalpakket", "rabo basispakket", "rabo zakelijk pakket", "servicekosten", "bankkosten", "afschrijving rente", "provisie", "betalingsverkeer",
    "abn amro bank n.v.", "abn amro", "ing bank n.v.", "ing bank", "rabobank", "sns bank", "asn bank",
    "triodos bank", "bunq", "knab", "regiobank", "van lanschot", "nibc", "nibc direct", "achmea bank",
    "aegon bank", "nn bank", "nationale-nederlanden bank", "moneyou", "revolut", "n26", "openbank",
    "santander", "credit europe bank", "demir-halk bank", "anadolubank", "yapi kredi", "garantibank",
    "garanti bbva", "deutsche bank", "bnp paribas", "hsbc", "nwb bank", "bng bank", "transferwise",
    "saxo bank", "binckbank", "alex vermogensbank",
    // V58 — rente op een (rood-)staande rekening is een bankkost (zakelijk én, via SPLIT_CATEGORY_NAMES, privé)
    "rente buiten limiet", "debetrente", "rc afrek", "rente rekening-courant", "rente rekening courant",
  ] },
  // Let op volgorde: deze drie staan bewust VOOR de gewone Belastingen: IB/LH/OB-regels hieronder.
  // "Naheffingsaanslag omzetbelasting" bevat namelijk ook gewoon het woord "omzetbelasting" —
  // zonder deze volgorde zou zo'n naheffing dus altijd al bij de gewone "Belastingen: OB" zijn
  // beland, vóórdat de specifiekere naheffingen-regel ooit aan de beurt kwam.
  { name: "Belastingen: Naheffingen OB voorgaande jaren", color: "bg-rose-100 text-rose-800", keywords: ["naheffing omzetbelasting", "naheffingsaanslag omzetbelasting"] },
  { name: "Belastingen: Naheffingen LH voorgaande jaren", color: "bg-rose-200 text-rose-900", keywords: ["naheffing loonheffing", "naheffingsaanslag loonheffing"] },
  { name: "Belastingen: Naheffingen IB voorgaande jaren", color: "bg-rose-50 text-rose-700", keywords: ["naheffing inkomstenbelasting", "naheffingsaanslag inkomstenbelasting"] },
  { name: "Belastingen: IB", color: "bg-fuchsia-100 text-fuchsia-800", keywords: ["inkomstenbelasting", " ib "] },
  { name: "Belastingen: IH", color: "bg-purple-300 text-purple-900", keywords: ["inkomstenheffing", " ih "] },
  // beide-V15R6 — "Betaling loonaangifte 2022-12 Belastingdienst" ging naar Uitbetalen loon via het woord "loon" (Boska 5-11).
  { name: "Belastingen: LH", color: "bg-purple-100 text-purple-800", keywords: ["loonheffing", " lh ", "loonaangifte", "aangifte loon", "loonbelasting"] },
  { name: "Belastingen: MRB", color: "bg-fuchsia-300 text-fuchsia-900", keywords: ["motorrijtuigenbelasting", "mrb"] },
  { name: "Belastingen: OB", color: "bg-fuchsia-200 text-fuchsia-900", keywords: ["omzetbelasting", " ob "] },
  { name: "Belastingen: ZVW", color: "bg-purple-200 text-purple-900", keywords: ["zvw", "zorgverzekeringswet"] },
  { name: "Boekhouder, accountant & administratie", color: "bg-purple-100 text-purple-800", keywords: ["boekhoud", "administratiekant", "administratie", "accountant", "cijfermeester", "adviesbureau", "loonadministratie", "salarisverwerking", "loyalis", "raet", "nmbrs", "visma raet", "adp nederland", "deloitte", "pwc", "ernst & young", " ey ", "kpmg", "bdo", "flynth", "countus", "alfa accountants", "grant thornton", "mazars", "baker tilly",
    "sd worx", "loket.nl", "exact online", "afas software", "salaris compleet", "salarispro", "employes", "unit4",
    "salarisonline", "payroll totaal", "tentoo", "merces", "flexpedia",
    "rsm nederland", "moore drv", "astrium accountants", "accon avm", "abab accountants", "van oers",
    "etl nederland", "kroesewevers",
    "snelstart", "moneybird", "e-boekhouden.nl", "rompslomp", "yuki boekhouden", "twinfield", "accountancy gemak"] },
  { name: "Boodschappen", color: "bg-lime-100 text-lime-800", keywords: [
    "jumbo", "albert heijn", " ah ", "ah to go", "dirk", "dirk van den broek", "linders", "jan linders",
    // beide-V16R4 — tabak, sigaretten, snoep en kiosk (wens Boska 5-11: "Tabak Boschdijk" is boodschappen).
    "tabak", "tabakshop", "tabakszaak", "tabakswinkel", "sigaret", "sigaretten", "sigaren", "primera", "snoep", "snoepgoed", "kiosk", "quiosk",
    "gall&gall", "gall & gall", "mitra", "drankenhandel", "slijterij",
    "nettorama", "aldi", "lidl", "coop", " plus ", "dekamarkt", "deka markt", "ekoplaza", "spar",
    "kruidvat", "etos", "vomar", "vomar voordeelmarkt", "supersam", "supermarkt", "van cranenbroek",
    "boni", "hoogvliet", "poiesz", "em-té", "emté", " attent ", "mcd supermarkt", "sligro", "makro",
    "kaufland", "rewe", "edeka", "real,-", "delhaize", "carrefour", "colruyt", " okay ", "intermarché",
    "intermarche", " cora ", "picnic", "crisp", "odin", "marqt", "amazing oriental",
    "boon's markt", "dagwinkel", "supercoop", "aldi süd", "aldi nord", "netto markt", "penny markt", "dm-drogerie",
    "dmdrogerie", "rossmann", "globus", "marktkauf", "trinkgut", "bio-planet",
    // Flitsbezorgers (boodschappen thuisbezorgd) — een woord als "flink" zonder toevoeging is met
    // opzet niet gebruikt (te generiek, matcht ook het gewone Nederlandse woord "flink").
    "flink bv", "flink food", "gorillas", "getir",
  ] },
  { name: "Brandstof", color: "bg-orange-100 text-orange-800", keywords: [
    "shell", "esso", "esso express", "total", "totalenergies", "total energies", "lukoil", "avia",
    " bp ", "argos", "tamoil", "tankserv", "tankservice", "tinq", "haan", "texaco", "agri", "firezone", "tango", "gulf", "q8",
    "q8 easy", "greenpoint", "dcb energie", "berkman", "van der sluijs", "autofood", "travelcard",
    "wasstraat", "wasbox", "fastned", "allego", "shell recharge", "vattenfall incharge", "plenty",
    "multi tank card", "multi tankcard",
    // beide-V16R7 — soortwoorden (wens Boska 5-11: "MAKRO BST TANKEN BEST" is brandstof, geen boodschappen). Die winnen van een winkelnaam (classify.js SOORT_WOORDEN).
    "tanken", "tankstation", "benzine", "benzinestation", "diesel", "brandstof", "lpg", "adblue",
    // release31V2 — buitenlandse ketens en algemene woorden die in de dossiers als vakantie/winkel eindigden.
    "aral", "agip", "tankstelle", "tankstation", "ok express", "omv ",
    // V58 — laden van een elektrische auto valt onder brandstof (en niet onder huisenergie via "eneco")
    "eneco emobility", "eneco e-mobility", "emobility", "e-mobility", "laadpas", "ev charging", "newmotion",
  ] },
  { name: "Energie-water", color: "bg-yellow-100 text-yellow-800", keywords: ["vattenfall", "nuon", "essent", "eneco", "greenchoice", "budget energie", "energiedirect", "energie direct", "oxxio", "vandebron", "pure energie", "engie", "delta energie", "qurrent", "powerpeers", "vitens", "waternet", "evides", "dunea", "wml", "waterbedrijf", "stedin", "joulz", "sepa green"] },
  { name: "Gemeentelijke kosten", color: "bg-stone-200 text-stone-800", keywords: ["gemeente", "waterschap", "brabant water", "belastingen", "bsgr", "bghu", "svhw", "belastingsamenwerking"] },
  { name: "Huur", color: "bg-amber-100 text-amber-800", keywords: [
    "stichting halm", "huur ",
    // V58 — woningcorporaties en institutionele verhuurders (woonhuur): op een privérekening wordt dit
    // via SPLIT_CATEGORY_NAMES automatisch "Privé - huur".
    "amvest", "vesteda", "heimstaden", "syntrus achmea real estate", "bouwinvest", "a.s.r. real estate", "woningbeheer",
    "woningstichting", "woonstichting", "woningcorporatie", "woningbouwvereniging", "woningbouwcorporatie",
    "woonbron", "ymere", "rochdale", "stadgenoot", "eigen haard", " portaal ", "mitros", "havensteder",
    "woonstad", "woonbedrijf", "wooninc", "thuisvester", "brabantwonen", "brabant wonen", "wonenbreburg", "wonen breburg",
    "woonstede", "idealis", "de alliantie", "de woonplaats", "lefier", "nijestee", "elan wonen", "wonion", "mooiland",
    "woonzorg nederland", "habion", "area wonen", "woonconcept", "domijn", "de goede woning", "tiwos", "stichting trudo",
    "woonwenz", "woonpartners", "staedion", "waterland wonen", "huurpenningen",
  ] },
  { name: "Incasso, juridisch & schulden", color: "bg-rose-100 text-rose-800", keywords: [
    "cjib",
    "flanderijn", "kancelaria adwokacka", "ggn", "centraal justitieel incass", "pkg tax",
    "trust krediet beheer", "groenendaal", "dutch finance", "syncasso", "cannock", "intrum", "vesting finance",
    "alektum", "bierens", "janssen & janssen", "rosmalen gerechtsdeurwaarders", "lavg", "agin",
    "bosveld incasso", "bvcm", "nib group", "coeo", "atradius collections", "coface", "vmp & partners",
    "nda incasso", "hafkamp", "yards deurwaardersdiensten", "deurwaarder.com", "digideur", "boitenluhrs",
    "jongerius gerechtsdeurwaarders", "via optima", "likifin", "armaere", "gerechtsdeurwaarders noord nederland",
    "stam gerechtsdeurwaarders", "bjk gerechtsdeurwaarders",
  ] },
  { name: "Inhuur personeel", color: "bg-indigo-200 text-indigo-900", keywords: ["randstad", "adecco", "tempo-team", "tempo team", "yacht", "uitzendbureau", "detachering",
    // beide-V10R8 — een loonbedrijf/loonwerker is een aannemer (uitbesteed werk), geen loon (test Koenders 28-10).
    "loonbedrijf", "loonwerk", "loon- en", "loon-spuit", "loonspuit", "loonwerker"] },
  { name: "Toeslagen", color: "bg-emerald-50 text-emerald-700", keywords: ["kindertoeslag", "huurtoeslag", "zorgtoeslag", "kinderopvangtoeslag", "belastingdienst/toeslagen", "toeslagen"],
    description: "Ontvangen toeslagen van de Belastingdienst — kindertoeslag, huurtoeslag, zorgtoeslag en overige toeslagen. Persoonlijk inkomen, geen zakelijke omzet." },
  { name: "Leningen", color: "bg-orange-200 text-orange-900", keywords: [
    "duo", "dienst uitvoering onderwijs", "lening", "geldlening", "qredits", "new10", "bridgefund", "swishfund",
    "capitalbox", "nlinvesteert", "funding circle", "pin voorschot", "yeaz", "floryn", "voldaan facturen",
    "credion", "funding options", "findio zakelijk", "caple", "voordegroei", "altfin", "debitroom",
    "freelancefactoring", "o2 factoring", "bibby financial services", "svea finans", "factris",
    "atlantis financiers", "trefi", "collin crowdfund", "geldvoorelkaar.nl", "kapitaal op maat",
  ],
    description: "Leningen van derden — bijv. van familie/privépersonen, DUO (studiefinanciering/lesgeld-lening), of een commerciële lening bij een bank of andere kredietverstrekker. Zowel het opnemen als het aflossen van zo'n lening kan hier terechtkomen. Is de lening zelf feitelijk PRIVÉ (bijv. een DUO-studieschuld of een lening van familie voor privédoeleinden) — kies dan \"Leningen (privé)\" in plaats van deze categorie, ook als de rekening waarop de lening loopt toevallig zakelijk is: alleen dan telt de rente niet ten onrechte mee als aftrekbare bedrijfskosten." },
  { name: "Leningen (privé)", color: "bg-orange-50 text-orange-700", keywords: [],
    description: "Een lening die zelf privé is (bijv. een DUO-studieschuld, een privélening van familie, of een persoonlijke lening/hypotheek bij een bank) — ongeacht van/naar welke rekening betaald wordt. In tegenstelling tot \"Leningen\" telt de rente hierop NIET mee als aftrekbare bedrijfskosten." },
  { name: "Uitbetalen loon", color: "bg-sky-100 text-sky-800", keywords: ["salaris", "nettoloon", "netto loon", "loonbetaling", "loon"],
    description: "Uitbetaald loon/salaris aan personeel. Het losse woord \"loon\" staat expres pas hier — de meer specifieke regels hierboven (loonheffing, loonadministratie) hebben voorrang." },
  { name: "Betaalautomaat kosten", color: "bg-slate-100 text-slate-700", keywords: [
    "sumup", "mollie", "ccv", "payleven", "adyen", "pin transactiekosten", "betaalautomaat", "pinautomaat",
    "worldline", "pay.nl", "buckaroo", "multisafepay", "mypos", "payter", "viva wallet", "zettle",
    "lightspeed", "stripe", "cm.com",
  ] },
  { name: "Onderhoud apparatuur/machines", color: "bg-orange-100 text-orange-800", keywords: [] },
  { name: "Persoonlijk & vertrouwelijk", color: "bg-slate-700 text-slate-100", keywords: [
    "holland casino", "jack's casino", "jacks casino", "circus casino", "toto.nl", "nederlandse loterij",
    "staatsloterij", "postcode loterij", "pokerstars", "unibet", "bet365", "betcity", "kansino",
    "napoleon games", "bingoal", "igaming", "google play", "app store", "itunes", "tonybet", "leovegas", "711.nl", "zebet", "betmgm",
    "tinder", "bumble", "hinge", "parship", "lexa.nl", "match.com", "grindr", "happn",
    "onlyfans", "coffeeshop",
  ],
    description: "Persoonlijke, vertrouwelijke uitgaven die bewust apart worden gehouden van de rest (gokken, dating, adult content, drugs, en overige gevoelige uitgaven) — één subtype, geen verdere onderverdeling." },
  { name: "Belastingen: overig", color: "bg-fuchsia-50 text-fuchsia-700", keywords: ["belastingdienst"],
    description: "Belastingen/heffingen waarvan nog niet duidelijk is om welk specifiek type het gaat (OB, LH, MRB, ZVW, IH) — later te verfijnen." },
  { name: "Privé: overig", color: "bg-stone-100 text-stone-700", keywords: [],
    description: "Privé-uitgaven/inkomsten die niet specifiek onder een van de andere privé-subtypes vallen." },
  { name: "Partneralimentatie", color: "bg-rose-100 text-rose-800", keywords: [
    "partneralimentatie", "partneralimentie",
  ],
    description: "Fiscaal anders dan de meeste privé-categorieën: bij de betaler is dit een persoonsgebonden aftrekpost (box 1), bij de ontvanger belast inkomen. Deze app berekent dat niet mee in de IB-schatting (die is alleen op de winst uit onderneming gebaseerd) — betrek dit apart bij de daadwerkelijke aangifte." },
  { name: "Kinderalimentatie", color: "bg-rose-50 text-rose-700", keywords: [
    "kinderalimentatie", "lbio", "onderhoudsbijdrage",
  ],
    description: "Fiscaal neutraal — niet aftrekbaar bij de betaler, niet belast bij de ontvanger. Gewoon een privé-categorie, geen verdere fiscale behandeling nodig." },
  // nieuw-V7R7 — giften aan goede doelen (wens Boska 17-11): bestond alleen in het privédossier. Telt als aftrekpost in de IB-indicatie
  // (incomeTax.js, registerGiften). nieuw-V7R8 — alleen giften aan een ANBI zijn aftrekbaar (Boska 18-11): geen algemene woorden als
  // "gift" of "donatie", alleen " anbi" en bekende ANBI's. Een andere gift zet de gebruiker zelf hier, als de ontvanger een ANBI is.
  { name: "Giften & donaties", color: "bg-pink-100 text-pink-800", keywords: [
    " anbi", "kwf", "rode kruis", "unicef", "artsen zonder grenzen", "greenpeace",
    "natuurmonumenten", "wereld natuur fonds", "wnf", "amnesty", "hartstichting", "nierstichting", "longfonds",
    "diabetes fonds", "alzheimer nederland", "leger des heils", "kerkbalans", "kerkelijke bijdrage", "parochie",
    "protestantse gemeente", "oxfam", "cordaid", "war child", "dierenbescherming", "kika", "voedselbank",
  ],
    description: "Alleen giften aan een ANBI. Aftrekpost in de IB-indicatie: het deel boven 1% van het inkomen (minimaal € 60), tot maximaal 10%." },
  { name: "Winkels divers", color: "bg-lime-200 text-lime-900", keywords: [
    "jd sports", "shein", "zalando", "h&m", "hm.com", "c&a", "primark", "bershka", "zara", "asos",
    "urban outfitters", "bruna",
    "about you", "aboutyou", "nike", "adidas", "foot locker", "footlocker", "scapino", "deichmann",
    "van haren", "vanharen", "sacha", "manfield", "invito", "ziengs", "bristol", "hunkemöller",
    "hunkemoller", "we fashion", "wefashion", "vero moda", "veromoda", "jack & jones",
    "s.oliver", "esprit", "tommy hilfiger", "calvin klein", "shoeby", "cool cat", "coolcat",
    "america today", "rituals", "ici paris", "iciparisxl", "douglas", "omoda",
    "mango", "vinted", "g-star", "scotch & soda", "the sting", "sissy-boy", "costes", "uniqlo",
    "levi's", "suitsupply", "van dal", "wibra", "zeeman",
    "sneaker district", "aktiesport", "puma", "new balance", "skechers", "ecco", "clarks", "dr. martens",
    "lucardi", "siebel", "pandora", "swarovski", "my jewellery", "anna + nina", "ace & tate",
    "sunglass hut", "specsavers", "pearle", "hans anders",
    "dille & kamille", "kookpunt", "cookinglife", "kookwinkel oldenhof", "meesterslijpers",
    "knivesandtools", "le creuset", "kitchenaid", "magimix", "greenpan", "demeyere", "tefal",
    " action ", "hema", "blokker", "xenos", "haco", "leen bakker", "kwantum", " casa ",
    "søstrene grene", "big bazar", "marskramer", "praxis", "gamma", "karwei", "hornbach", "hubo", "homedeco",
    "bauhaus", " obi ", "trekpleister",
    // Woon/tuin/speelgoed/drogisterij-winkels.
    "ikea", "intratuin", "tuincentrum", "toychamp", "intertoys", "babydump", "babypark", "primera",
    "de verfzaak", "galeria kaufhof", "bcc", "expert",
  ],
    description: "Fysieke en online winkelaankopen: kleding, schoenen, accessoires/sieraden, kookwinkels en huishoudwinkels." },
  { name: "Privé - mobiel", color: "bg-indigo-50 text-indigo-700", keywords: [] },
  { name: "Privé - internet/TV", color: "bg-indigo-50 text-indigo-700", keywords: [] },
  // beide-V10R6 — herkende OV-reizen zijn standaard privé (wens Boska 28-10); zakelijk = met de hand "Reiskosten (OV)" kiezen.
  { name: "Privé - openbaar vervoer", color: "bg-cyan-50 text-cyan-700", keywords: [] },
  // beide-V16R5 — vliegtickets (wens Boska 5-11): net als OV standaard privé; zakelijk = zelf "Reiskosten (vliegtickets)" kiezen.
  { name: "Privé - vliegtickets", color: "bg-sky-50 text-sky-700", keywords: [] },
  // V47 — bankkosten van een privérekening zijn geen zakelijke kosten (zie SPLIT_CATEGORY_NAMES).
  // V56 — heen-en-weer boeken tussen twee eigen rekeningen van hetzelfde type (herkend op IBAN).
  { name: "Interne overboeking", color: "bg-cyan-100 text-cyan-800", keywords: [] },
  { name: "Privé - bankkosten", color: "bg-slate-100 text-slate-700", keywords: [] },
  // V48 — idem voor huisvestingskosten die vanaf een privérekening betaald zijn (alleen zakelijk als dat is opgegeven).
  { name: "Privé - energie-water", color: "bg-amber-50 text-amber-700", keywords: [] },
  { name: "Privé - gemeentelijke kosten", color: "bg-amber-50 text-amber-700", keywords: [] },
  { name: "Privé - overige kosten", color: "bg-slate-100 text-slate-700", keywords: [],
    description: "Uitgaven vanaf een privérekening die op een zakelijke categorie lijken (bijv. boekhouder, marketing, OV). Ze zijn standaard privé, maar kunnen mogelijk zakelijke kosten zijn — controleer ze, en geef bij Aannames & percentages een % zakelijk op als een deel zakelijk is. Daarom is dit een andere categorie dan \"Privé: overig\"." },
  { name: "Privé - huur", color: "bg-amber-50 text-amber-700", keywords: [] },
  { name: "Privé overige abonnementen", color: "bg-violet-50 text-violet-700", keywords: [
    // nieuw-V2R0 — The Rent Company verhuurt laptops voor school (digitaal onderwijs, Boska 10-11); geen woonhuur.
    "the rent company",
    "netflix", "spotify", "videoland", "disney+", "disney plus", "hbo max", "hbomax", "npo start", "storytel",
    "npostart", "npo plus", "amazon prime", "prime video", "youtube premium", "apple music", "apple tv+",
    "deezer", "tidal", "viaplay", "dazn", "rtl+", "kijk.nl", "ziggo sport",
    // Kranten-/tijdschriftenabonnementen zijn vrijwel altijd privé, ook als ze vanaf een
    // zakelijke rekening betaald worden.
    "nrc", "volkskrant", "telegraaf", "trouw", "ad.nl", "parool", "metro nieuws", "nu.nl premium",
  ],
    description: "Streaming- en krantenabonnementen — deze blijven altijd Privé, ook wanneer ze vanaf een zakelijke rekening worden betaald (vrijwel nooit een echte zakelijke aftrekpost)." },
  { name: "Zakelijk - apparatuur/machines", color: "bg-orange-50 text-orange-700", keywords: [] },
  { name: "Kinderopvang", color: "bg-rose-50 text-rose-700", keywords: ["kinderopvang", "gastouder", "peuterspeelzaal", "kinderdagverblijf", " bso "] },
  // v223 — privé zorgkosten (tandarts, huisarts, apotheek, ...), voorheen zonder eigen categorie
  // en dus bij "Privé: overig"/"Winkels divers" beland.
  { name: "Medische uitgaven", color: "bg-red-50 text-red-700", keywords: [
    "tandarts", "tandartsenpraktijk", "tandheelkunde", "mondzorg", "orthodontie", "orthodontist",
    "huisarts", "huisartsenpraktijk", "huisartsenpost", "apotheek", "ziekenhuis", "polikliniek",
    "fysiotherapie", "fysiotherapeut", "logopedie", "podotherapie", "podologie", "diëtist", "dietist",
    "ggz", "psycholoog", "psychotherapie", "verloskundige", "kraamzorg", "optometrist",
    "eigen risico zorgverzekering",
    // nieuw-V1R9 — meer bekende Nederlandse zorgpartijen (wens Boska 10-11).
    "medisch centrum", "gezondheidscentrum", "umc utrecht", "erasmus mc", "amsterdam umc", "radboudumc", "maastricht umc", "umcg",
    "catharina ziekenhuis", "maxima mc", "máxima mc", "anna ziekenhuis", "elkerliek", "zorggroep", "huisartsenzorg", "tandartspraktijk",
    "mondhygiëne", "mondhygienist", "mondhygiënist", "kaakchirurg", "oefentherapie", "ergotherapie", "manuele therapie", "chiropractor", "osteopaat",
    "audicien", "hoortoestel", "beter horen", "schoonenberg", "opticien", "specsavers", "pearle", "hans anders", "eyewish", "oogarts",
    "dermatoloog", "huidtherapie", "huidtherapeut", "thuiszorg", "buurtzorg", "benu apotheek", "service apotheek", "mediq", "zorgkantoor",
    "trombosedienst", "laboratorium", "saltro", "diagnostiek", "cbr medisch", "zorgverlener",
    // nieuw-V1R9 — Infomedics int de rekeningen van tandartsen, fysio's enz. (melding Boska 10-11, Dakhlaoui: stond op zakelijke inkoop).
    "infomedics",
  ] },
  { name: "Lease (operationeel)", color: "bg-teal-100 text-teal-800", keywords: [
    "lease", "leaseplan", "alphabet", "athlon", "arval", "ayvens", "grenke", "volkswagen pon financial services",
    "vwpfs", "volkswagen leasing", "volkswagen financial services", // beide-V10R5 — test R. Meijer: werden niet als lease herkend
    "directlease", "hiltermann lease", "van mossel autolease", "international car lease holding", "iclh",
    "friesland lease", "business lease", "mkb lease", "zuidlease", "j&t autolease", "wagenplan",
    "terberg leasing", "mitsubishi motors financial services", "toyota financial services",
    "mercedes-benz financial services", "bmw financial services", "volvo car financial services",
    "renault financial services", "nissan financial services", "ford credit", "rci financial services",
    "opel financial services", "stellantis financial services",
    // beide-V11R6 — DLL/De Lage Landen, Alfam, namen met alleen "leasing", afgekorte Hiltermann ("HILTERMANN L"), Derks (test Koenders)
    "leasing", "dll", "de lage landen", "alfam", "hiltermann", "bedrijfswagenlease", "derks financial",
  ] },
  { name: "Lease (financieel)", color: "bg-teal-200 text-teal-900", keywords: [] },
  { name: "Marketing-website", color: "bg-green-100 text-green-800", keywords: ["google ads", "google ireland", "meta ads", "facebook ads", "facebook payments", "mailchimp", "hostnet", "versio", "transip", "strato", "canva", "linkedin ads"] },
  { name: "Parkeren", color: "bg-cyan-100 text-cyan-800", keywords: ["parkingyou", "parking you", "parkeer", "parkeren", "q-park", "qpark", "q park", "yellowbrick", "mobiliteitsgelden", "easypark", "parkmobile", "parkeerbelasting"] },
  { name: "Privé opnames", color: "bg-amber-100 text-amber-800", keywords: ["geldautomaat", "pinopname", "contant opgenomen", " atm ", "geldmaat"] },
  { name: "Reiskosten (OV)", color: "bg-cyan-200 text-cyan-900", keywords: [
    "ns.nl", "ns-groep", "ns groep", "ovpay", "gvb", "ret", "htm", "arriva", "connexxion", "qbuzz",
    "9292", "syntus", "keolis", "breng", "u-ov", "r-net", "translink", "flixbus", "eurolines",
    "thalys", "eurostar", "ic direct",
  ] },
  { name: "Reiskosten (vliegtickets)", color: "bg-sky-200 text-sky-900", keywords: [
    "klm", "transavia", "ryanair", "easyjet", "vueling", "lufthansa", "eurowings", "tui fly", "tuifly", "wizz air", "wizzair", "sunexpress", "pegasus airlines", "turkish airlines", "emirates", "qatar airways", "air france", "airfrance", "brussels airlines", "iberia", "british airways", "norwegian air", "sas scandinavian", "condor", "aegean", "tap air", "air arabia", "royal air maroc", "kenya airways", "delta air lines", "united airlines", "flydubai", "vliegticket", "vliegtickets", "airline",
  ] },
  // nieuw-V2R5 — hotel en overnachting (melding Boska 10-11: Van der Valk Hotel is reiskosten). Geen zoekwoorden: de AI-opzoeking en de gebruiker kiezen hem.
  { name: "Reiskosten (hotel & verblijf)", color: "bg-sky-100 text-sky-900", keywords: [],
    description: "Hotel, overnachting en verblijf tijdens een zakelijke reis." },
  // nieuw-V2R8 — besluit Boska 11-11: borg en schade-uitkering apart; andere teruggaven blijven bij de kostencategorie.
  // Borg is geld dat je terugkrijgt: geen kosten en geen omzet. Schade-uitkering verlaagt de kosten (telt als bate), zonder btw.
  { name: "Borg (waarborgsom)", color: "bg-slate-100 text-slate-700", keywords: ["waarborgsom", "borgsom", "retour borg", "borg retour", "terugbetaling borg", "teruggave borg", "restitutie borg"],
    description: "Betaalde of terugontvangen borg (huur, verhuur, statiegeld van materieel). Geen kosten en geen omzet." },
  { name: "Schade-uitkering verzekering", color: "bg-emerald-50 text-emerald-700", keywords: ["schadeuitkering", "schade-uitkering", "schade uitkering", "uitkering schade", "schadevergoeding", "uitkering schadeclaim"],
    description: "Uitkering van een verzekeraar na schade. Verlaagt de zakelijke kosten (telt als bate), zonder btw." },
  // beide-V10R6 — mobiel en internet/tv zijn aparte categorieën (wens Boska 28-10): het zakelijk deel verschilt vaak
  // (bijv. mobiel 50%, internet thuis 100% privé). Aanbieders van beide (KPN, Vodafone, Odido) staan bij mobiel; staat er
  // internet/tv/glasvezel in de omschrijving, dan wordt het internet/TV (zie telecomSoort in classify.js).
  { name: "Zakelijk mobiel", color: "bg-indigo-100 text-indigo-800", keywords: [
    "t-mobile", "t.mobile", "odido", "kpn", "vodafone", "tele2", "simyo", "youfone", "lebara", "lycamobile",
    "hollandsnieuwe", "ben.nl", "telfort", "belsimpel", "viata", "voiceworks", "aldi talk",
    "family mobile", "budget mobiel", "budgetmobiel",
    "kpn zakelijk", "vodafone business", "odido business", "voys", "speakup", "dean one",
  ] },
  { name: "Zakelijk internet/TV", color: "bg-indigo-100 text-indigo-800", keywords: [
    "ziggo", "vodafoneziggo", "caiw", "caiway", "online.nl", "solcon", "xs4all", "delta fiber", "glasvezel buitenaf",
    "routit", "eurofiber", "brightfiber", "freedom internet", "canaldigitaal", "canal digitaal", "m7 group", "fiber nederland",
    "kabelnoord", "trined", "jonaz",
  ] },
  { name: "Zakelijk overige abonnementen", color: "bg-violet-100 text-violet-800", keywords: [
    "beveiliging", "alarmcentrale",
    "securitas", "verisure", "g4s", "trigion", "adt", "ajax systems", "alarm control", "heras", "kiwa",
    "cameranu", "hikvision", "dahua", "axis communications", "bosch security", "hanwha vision",
    "saval", "honeywell", "ansul", "somati", "firesense",
    // beide-V17R6 — printerinkt-abonnement (HP Instant Ink via Worldpay; dossier Dakhlaoui 6-11: 86 keer Overig).
    "instant ink",
  ] },
  // beide-V15R4 — sportschool/fitness en sportclubs (wens Boska 4-11, Xplor-Anytime Fitness in dossier M. Dakhlaoui). Privé, niet aftrekbaar.
  { name: "Privé - sport & fitness", color: "bg-teal-50 text-teal-700", keywords: [
    "basic-fit", "basic fit", "sportschool", "fitness", "anytime fitness", "sportcity", "trainmore", "fit for free", "fitforfree",
    "david lloyd", "healthcity", "sportcentrum", "crossfit", "yoga", "pilates", "golfclub", "tennisclub", "voetbalvereniging", "knvb", "knltb", "gymly", "kickboxing",
    // nieuw-V1R9 — sportclubs en wedstrijden (melding Boska 10-11, Dakhlaoui: Eindhoven Atletiek, Holland Triathlon op zakelijke inkoop).
    "atletiek", "triathlon", "sportvereniging", "zwemvereniging", "hockeyclub", "hockeyvereniging", "korfbalvereniging", "turnvereniging", "judovereniging",
  ] },
  { name: "Privé - vrijetijd-uitgaan-vakantie & uit eten", color: "bg-teal-50 text-teal-700", keywords: [
    "takeaway", "thuisbezorgd", "mcdonald", "kfc", "subway", "ijssalon", "bastani", "zwembad", "casino", "pathe", "pathé", "cinema", "restaurant", "cafe",
    "koffiehuisje", "coffeelab", "smullers", "bakhuisje", "ketelhuis", "tea stories", "lucifer coffee", "chaji",
    "soju bar", "zwartwit koffie", "eetcafe", "lunchroom", "grillroom", "snackbar", "cafetaria", "bistro", "brasserie",
    "feelgoods burgers", "dominos", "domino's", "new york pizza", "burger king", "starbucks", "deliveroo", "uber eats", "ubereats", "febo",
    // beide-V17R4 — uitgaan, concerten en games (wens Boska 6-11).
    "games", "concert", "festival", "arena", "ticketmaster", "eventim", "paylogic", "ticketswap", "ahoy", "gelredome",
    "poppodium", "paradiso", "melkweg", "theater", "schouwburg", "bioscoop", "kinepolis", "vue cinema", "efteling", "steampowered", "playstation", "nintendo", "xbox",
    // beide-V16R4 — koffie en thee onderweg (wens Boska 5-11: "Liempde West Coffee" is vrije tijd). Alleen samenstellingen als trefwoord;
    // los "coffee"/"koffie"/"thee" alleen in de naam bij een pinbetaling (horecaPinVan in classify.js), anders won het van "esso" en
    // van koffie die een horecazaak inkoopt.
    "koffiebar", "koffiehuis", "theehuis", "tearoom",
    // v312 (V33)
    "mc donald", "mcdonalds", "buckaroo", "snack", "ziggo dome", "afas live", "disney", "ticketing payments", "ticketing",
    // Vervoer/vermaak dat bij uitjes hoort, geen eigen-vervoer-/OV-kosten (die staan al bij
    // Brandstof/Reiskosten (OV)).
    " uber", "uber ", " taxi", "taxi ", " museum ", "pretpark", "attractiepark", "bowling", "escape room",
    // Generieke horeca-woorden (geen uitputtende merknamenlijst nodig) — vangt ook onbekende
    // restaurants/eetgelegenheden, ook buitenlandse (taverna, pizzeria).
    "taverna", "pizzeria", " grill", "grillhouse", " tavern", "steakhouse", "kebab", "shoarma",
    "shawarma", "döner", "doner", " diner", "foodcourt", "food court", " buffet", " bbq ",
  ] },
  { name: "Hypotheek", color: "bg-amber-200 text-amber-900", keywords: ["hypotheek", "hypotheekrente", "inzake rente", "inzake aflossing", "leningdeel"] },
  { name: "Verzekering: Auto", color: "bg-sky-100 text-sky-800", keywords: ["autoverzekering", "wa verzekering", "motorrijtuigenverzekering", "anwb autoverzekering", "casco", "allrisk auto", "autopolis"] },
  { name: "Verzekering: Zakelijk", color: "bg-cyan-200 text-cyan-900", keywords: [
    "bedrijfsaansprakelijkheid", "zakelijke verzekering", "bedrijfsverzekering", "beroepsaansprakelijkheid", "mkb-verzekering", "mkb verzekering", "bedrijfsschade", "inventarisverzekering", "movir", "de goudse", "klaverblad", "chubb", "voogd",
    "aig", "hiscox", "zurich verzekeringen", "hdi global", "qbe", "liberty specialty markets", "ms amlin",
    "arag", " das ", "bovemij", "turien & co", "vivat", "aon", "surebusiness",
  ],
    description: "Zakelijke verzekeringen. Let op: grote verzekeraars als Interpolis/Achmea/Allianz/Univé verkopen zowel zakelijke als privé-polissen — die staan daarom bij het privé-subtype \"Verzekeringen\" en moeten hier zo nodig handmatig op Zakelijk gezet worden." },
  { name: "AOV (arbeidsongeschiktheidsverzekering)", color: "bg-purple-100 text-purple-800", keywords: [
    "aov", "arbeidsongeschiktheidsverzekering", "broodfonds", "waarborgfonds", "movir aov",
  ],
    description: "Arbeidsongeschiktheidsverzekering — een veelvoorkomende, specifieke aftrekpost bij zzp'ers die anders in de generieke \"Verzekering: Zakelijk\" verdwijnt." },
  { name: "Verzekeringen", color: "bg-teal-100 text-teal-800", keywords: [
    "zorgverzekering", "zorgpremie", "inboedel", "opstal",
    "aansprakelijkheid particulier", "particuliere aansprakelijkheid", "avp", "reisverzekering", "doorlopende reisverzekering", "uitvaartverzekering", "zilveren kruis", " cz zorg", "cz zorgverzekering", " cz ", "cz groep",
    "vgz", "menzis", "onvz", "dsw", "izz", "aevitae", "iza zorgverzekering", "anderzorg",
    "achmea", "interpolis", "allianz", "independer", "assuradeur", "anwb", "nationale-nederlanden", "nationale nederlanden",
    "ohra", "vereniging eigen huis", "lemonade verzekering", "europeesche verzekeringen", "unigarant",
    "achmea rechtsbijstand", "a.s.r.", "nh1816", "nh 1816", // beide-V11R6 — "NH 1816 SCHADEVERZEKERIN" (test Koenders)
    "centraal beheer", "aegon", "reaal", "ditzo", "fbto", "univé", "unive", "inshared",
    "opstalverzekering", "inboedelverzekering", "woonverzekering", "woonhuisverzekering",
    // nieuw-V1R9 — meer bekende Nederlandse verzekeraars en zorgverzekeraars (wens Boska 10-11).
    "zorg en zekerheid", "salland zorgverzekeringen", "salland verzekeringen", "de friesland", "eno zorgverzekeraar", "hollandzorg",
    "pnozorg", "pno zorg", "stad holland", "zekur", "caresq", "jaaah", "nationale nederlanden schade", "nn schadeverzekering",
    "de amersfoortse", "asr verzekeringen", "asr schadeverzekering", "a.s.r. verzekeringen", "london verzekeringen", "promovendum",
    "ing verzekeren", "nn verzekeringen", "delta lloyd", "dela uitvaart", "cooperatie dela", "coöperatie dela", "monuta", "yarden",
    "hema verzekering", "kruidvat verzekering", "ohra zorg", "ditzo zorg", "fbto zorg", "unive zorg", "univé zorg", "vgz zorg",
    "zorgverzekeraar", "verzekeringsmaatschappij", "verzekeringen n.v.", "levensverzekering", "overlijdensrisicoverzekering",
    "rechtsbijstandverzekering",
  ],
    description: "Alle privé-verzekeringen op één subtype: ziektekosten, wonen en overige (zoals aansprakelijkheid, rechtsbijstand, reisverzekering) — alleen auto staat apart." },
  { name: "Webshops & online aankopen", color: "bg-violet-100 text-violet-800", keywords: [
    "bol.com", "decathlon", "mediamarkt", "mms online", "booking.com",
    "gadgetsalarm", "crazzy digidz", "moonflash", "epplejeck", "payu", "adyen", "autoverleden", "alipay",
    "amazon.nl", "amazon.de", "amazon", "coolblue", "wehkamp", "beslist.nl", "vidaxl", "aliexpress",
    "temu", "otto.nl", "de bijenkorf", "bijenkorf", "fonq", "alternate",
    // Achteraf-betalen-diensten die bij webshopaankopen horen (de webshop zelf staat er meestal niet
    // bij in de omschrijving, alleen de betaaldienst).
    "klarna", "riverty", "afterpay", "billink", "in3",
  ],
    description: "Algemene online aankopen (marktplaatsen, elektronica) die niet specifiek onder een andere categorie vallen. Kleding, schoenen, accessoires, kook- en huishoudwinkels (ook online) staan bij \"Winkels divers\"." },
  { name: "Zakelijke inkoop non-voedingsmiddelen", color: "bg-sky-200 text-sky-900", keywords: ["staangeld", "marktgeld", "gamma", "praxis", "hornbach", "karwei", "hubo", "welkoop", "toolstation", "bouwmaat", "bauhaus", "klusmaat", "multimate", "boss", "raab karcher", "van neerbos"],
    description: "Inkoop die geen voeding is en algemene zakelijke kosten die nergens anders onder vallen." },
  // nieuw-V3R7 — inkoop van eten en drinken tegen het lage btw-tarief (9%), wens Boska 12-11 (horeca: voedsel 9%, keukenspullen 21%).
  // Geen zoekwoorden: bij soort bedrijf horeca wordt Zakelijke inkoop non-voedingsmiddelen bij een groothandel of winkel in eten deze categorie (branche.js).
  { name: "Zakelijke inkoop voedingsmiddelen", color: "bg-sky-100 text-sky-900", keywords: [],
    description: "Inkoop van voedingsmiddelen en frisdrank (groothandel, supermarkt, slager, toko, markt) tegen 9% btw. Alcohol, keukenspullen en andere inkoop vallen onder Zakelijke inkoop non-voedingsmiddelen (21%)." },
  // V4R2 — wens Boska 23-12: zakelijke uitgaven voor personeel naast loon, zoals eten voor personeel. Geen zoekwoorden: zelf toekennen.
  { name: "Personeel: eten en overige kosten", color: "bg-sky-50 text-sky-700", keywords: [],
    description: "Uitgaven voor personeel naast het loon, zoals eten en drinken op het werk. Standaard 9% btw (eten); kerstpakket, uitje en werkkleding hebben meestal 21%. Btw is aftrekbaar zolang deze voorzieningen samen niet boven € 227 per werknemer per jaar komen (BUA). Eten, drinken en uitjes kunnen in de winst beperkt aftrekbaar zijn (80% of drempel); de app trekt alles af. Op de aangifte: Overige personeelskosten." },
  // Bewust GEEN zoekwoorden: net als "Huur (deels zakelijk)" wordt dit subtype nooit automatisch
  // toegekend. Streaming-/softwareabonnementen matchen anders via de zoekwoorden bij "Prive overige
  // abonnementen" gewoon bij die (100% privé) categorie — de gebruiker moet een abonnement dat
  // aantoonbaar ook zakelijk gebruikt wordt zelf, bewust, hierheen verplaatsen via de
  // categorie-dropdown, want alleen dan is er een percentage-zakelijk-gebruik van toepassing (zie
  // tax/categorySplit.js). Bij "Inkoop & zakelijke uitgaven" ingedeeld (zelfde groep als "Zakelijke
  // inkoop/uitgaven"), niet bij "Telecom & abonnementen" — dat zijn de vaste telefonie/internet-kosten.
  { name: "Streaming diensten", color: "bg-violet-100 text-violet-800", keywords: [],
    description: "Streaming-abonnement (bijv. video/muziek) dat aantoonbaar deels zakelijk gebruikt wordt — in tegenstelling tot \"Prive overige abonnementen\" (altijd 100% privé) is hier een handmatig ingesteld percentage zakelijk gebruik van toepassing. Wijs hier alleen transacties aan die zelf zijn beoordeeld; nooit automatisch toegekend." },
  // v288 — privé-tegenhanger van "Streaming diensten" hierboven, zelfde reden als "Prive -
  // mobiel/internet" naast "Zakelijk mobiel": "Streaming diensten" zelf valt onder
  // hoofdcategorie "Inkoop & zakelijke uitgaven" (dus standaard 100% zakelijk) en staat daardoor
  // niet tussen de subtypes onder hoofdcategorie "Privé" in de dropdown — voor een abonnement dat je
  // in eerste instantie als privé zou classificeren, maar waarvan een deel aantoonbaar zakelijk is,
  // was er dus geen vindbare categorie onder "Privé" met een instelbaar percentage. Zelfde opzet:
  // standaard 100% privé (fiscalTreatmentOf "geen"), handmatig instelbaar percentage zakelijk via
  // tax/categorySplit.js, nooit automatisch toegekend (geen keywords — "Privé overige abonnementen"
  // blijft de automatische standaard-bucket voor Netflix/Spotify/etc.).
  { name: "Privé - streaming diensten", color: "bg-violet-50 text-violet-700", keywords: [],
    description: "Streaming-abonnement dat in beginsel privé is, maar aantoonbaar deels zakelijk gebruikt wordt — de privé-tegenhanger van \"Streaming diensten\", met hetzelfde instelbare percentage zakelijk gebruik. Wijs hier alleen transacties aan die zelf zijn beoordeeld; nooit automatisch toegekend." },
  { name: "Software & Online diensten", color: "bg-sky-100 text-sky-800", keywords: [],
    description: "Software-/onlinedienst-abonnement dat deels zakelijk en deels privé gebruikt wordt (bijv. thuis én zakelijk). Net als \"Streaming diensten\" een handmatig ingesteld percentage zakelijk gebruik, nooit automatisch toegekend." },
  // ---- Alleen relevant bij rechtsvorm "bv" (zie App.jsx) — voor zzp/eenmanszaak blijven deze
  // categorieën altijd leeg, met opzet geen zoekwoorden (nooit automatisch toegekend). ----
  { name: "DGA-salaris", color: "bg-sky-300 text-sky-950", keywords: [],
    description: "Loon dat de DGA als werknemer van de eigen BV ontvangt — aftrekbaar voor de BV, belast bij de DGA in box 1. Fiscaal een gewone loonbetaling; de gebruikelijk-loonregeling bepaalt het wettelijk minimum." },
  { name: "Dividenduitkering", color: "bg-emerald-300 text-emerald-950", keywords: [],
    description: "Winstuitkering aan de DGA privé, uit al met Vpb belaste winst. Niet aftrekbaar voor de BV, belast bij de DGA in box 2 (aanmerkelijk belang)." },
  { name: "Rekening-courant DGA", color: "bg-orange-300 text-orange-950", keywords: [],
    description: "Opname of terugbetaling in rekening-courant tussen de BV en de DGA — een vordering/schuld op de balans, geen omzet of kostenpost. Boven ca. €500.000 gelden aparte regels (excessief lenen bij eigen vennootschap)." },
  { name: "Kapitaalstorting", color: "bg-violet-300 text-violet-950", keywords: [],
    description: "Storting van aandelenkapitaal bij oprichting (of later) van de BV — een balansmutatie die het eigen vermogen verhoogt, geen omzet of kostenpost." },
  { name: "Vergoeding/huur aan holding", color: "bg-amber-300 text-amber-950", keywords: [],
    description: "Huur van bedrijfspand/activa of een management fee die de werkmaatschappij aan de holding betaalt — aftrekbare kostenpost voor de werkmaatschappij, relevant bij een holdingstructuur waarin de activa in de holding zitten." },
];

// Categorienaam van "Huur (deels zakelijk)" op één centrale plek — gebruikt door tax/gedeeldeHuur.js
// en door btw.js/yearlySummary.js voor de partiële-voorbelasting-correctie, zonder dat die modules
// een circulaire import op elkaar nodig hebben (gedeeldeHuur.js importeert zelf weer computeBtw uit
// btw.js).
export const GEDEELDE_HUUR_CATEGORIE = "Huur (deels zakelijk)";
// v291 — zelfde constructie voor Energie-water en Gemeentelijke kosten (zie hierboven bij "Huur
// (deels zakelijk)" en tax/gedeeldeHuur.js).
export const GEDEELDE_ENERGIE_CATEGORIE = "Energie-water (deels zakelijk)";
export const GEDEELDE_GEMEENTELIJKE_KOSTEN_CATEGORIE = "Gemeentelijke kosten (deels zakelijk)";
// Handig om over alle drie te itereren (UI-hints, rapport) zonder ze steeds los te hoeven noemen.
export const GEDEELDE_HUISVESTING_CATEGORIEEN = [GEDEELDE_HUUR_CATEGORIE, GEDEELDE_ENERGIE_CATEGORIE, GEDEELDE_GEMEENTELIJKE_KOSTEN_CATEGORIE];

export const SPLIT_CATEGORY_NAMES = {
  "Zakelijk mobiel": "Privé - mobiel",
  "Zakelijk internet/TV": "Privé - internet/TV",
  "Bankkosten": "Privé - bankkosten",
  "Energie-water": "Privé - energie-water",
  "Gemeentelijke kosten": "Privé - gemeentelijke kosten",
  "Huur": "Privé - huur",
  "Zakelijk overige abonnementen": "Privé overige abonnementen",
  "Leningen": "Leningen (privé)",
};

export const CATEGORY_ORDER = [
  "Autokosten", "Bankkosten", "Belastingen: IB", "Belastingen: IH", "Belastingen: LH", "Belastingen: MRB", "Belastingen: OB",
  "Belastingen: ZVW", "Belastingen: Naheffingen OB voorgaande jaren", "Belastingen: Naheffingen LH voorgaande jaren", "Belastingen: Naheffingen IB voorgaande jaren", "Belastingen: overig", "Boekhouder, accountant & administratie", "Boodschappen", "Brandstof", "Energie-water", "Gemeentelijke kosten",
  "Huur", "Hypotheek", "Incasso, juridisch & schulden", "Inhuur personeel", "Inkomsten", "Inkomsten/betalingen niet dit jaar", "Personeel: eten en overige kosten", "Interne overboeking", "Interne overboeking: zakelijk sparen", "Interne overboeking: privé sparen", "Kinderopvang", "Lease (operationeel)", "Lease (financieel)", "Leningen", "Leningen (privé)", "Marketing-website", "Medische uitgaven", "Overboekingen aan personen", "Overboeking van bekenden", "Ontvangen van zakelijk",
  "Overig", "Onderhoud apparatuur/machines", "Parkeren", "Betaalautomaat kosten", "Privé - bankkosten", "Privé - energie-water", "Privé - gemeentelijke kosten", "Privé - huur", "Privé - overige kosten", "Privé - mobiel", "Privé - internet/TV", "Privé - openbaar vervoer", "Privé - vliegtickets", "Privé opnames", "Privé overige abonnementen", "Privé: overig", "Partneralimentatie", "Kinderalimentatie", "Giften & donaties",
  "Terugboeking van privé", "Terugboeking naar zakelijk",
  "Reiskosten (OV)", "Reiskosten (vliegtickets)", "Reiskosten (hotel & verblijf)", "Borg (waarborgsom)", "Schade-uitkering verzekering", "Streaming diensten", "Privé - streaming diensten", "Software & Online diensten", "Toeslagen", "Uitbetalen loon", "Privé - vrijetijd-uitgaan-vakantie & uit eten", "Privé - sport & fitness",
  "Verkoop activa", "Verkoop onderneming (goodwill)", "Verzekering: Auto", "Verzekering: Zakelijk", "Verzekeringen", "Persoonlijk & vertrouwelijk", "AOV (arbeidsongeschiktheidsverzekering)",
  "Webshops & online aankopen", "Winkels divers", "Zakelijk - apparatuur/machines", "Zakelijk mobiel", "Zakelijk internet/TV", "Zakelijk overige abonnementen", "Zakelijke inkomsten", "Zakelijke inkomsten 0%", "Zakelijke inkomsten 9%", "Zakelijke inkomsten 21%", "Zakelijke inkoop non-voedingsmiddelen", "Zakelijke inkoop voedingsmiddelen",
  "DGA-salaris", "Dividenduitkering", "Rekening-courant DGA", "Kapitaalstorting", "Vergoeding/huur aan holding",
].sort((a, b) => a.localeCompare(b));

export const CATEGORY_COLOR = Object.fromEntries([
  ["Zakelijke inkomsten", "bg-emerald-100 text-emerald-800"],
  ["Zakelijke inkomsten 0%", "bg-emerald-50 text-emerald-600"],
  ["Zakelijke inkomsten 9%", "bg-emerald-50 text-emerald-700"],
  ["Zakelijke inkomsten 21%", "bg-emerald-200 text-emerald-900"],
  ["Inkomsten", "bg-teal-100 text-teal-800"],
  ["Inkomsten/betalingen niet dit jaar", "bg-stone-200 text-stone-700"],
  ["Uitbetalen loon", "bg-sky-100 text-sky-800"],
  ["Personeel: eten en overige kosten", "bg-sky-50 text-sky-700"],
  ["Verkoop activa", "bg-lime-100 text-lime-800"],
  ["Verkoop onderneming (goodwill)", "bg-lime-200 text-lime-900"],
  ["Ontvangen van zakelijk", "bg-amber-200 text-amber-900"],
  ["Terugboeking van privé", "bg-amber-100 text-amber-800"],
  ["Terugboeking naar zakelijk", "bg-amber-100 text-amber-800"],
  ["Overboekingen aan personen", "bg-fuchsia-100 text-fuchsia-800"],
  ["Overboeking van bekenden", "bg-fuchsia-50 text-fuchsia-700"],
  ["Interne overboeking: zakelijk sparen", "bg-cyan-100 text-cyan-800"],
  ["Interne overboeking: privé sparen", "bg-cyan-50 text-cyan-700"],
  ["Interne overboeking", "bg-cyan-100 text-cyan-800"],
  ["Overig", "bg-slate-200 text-slate-700"],
  ...DEFAULT_RULES.map((r) => [r.name, r.color]),
]);

export const NEW_CATEGORY_PALETTE = [
  "bg-cyan-100 text-cyan-800", "bg-lime-200 text-lime-900", "bg-orange-200 text-orange-900",
  "bg-violet-200 text-violet-900", "bg-rose-200 text-rose-900", "bg-teal-200 text-teal-900",
  "bg-indigo-100 text-indigo-800", "bg-amber-100 text-amber-800", "bg-sky-100 text-sky-800",
  "bg-emerald-200 text-emerald-900",
];

export const DEFAULT_FIXED_CATEGORIES = [
  "Bankkosten", "Belastingen: LH", "Belastingen: MRB", "Belastingen: ZVW",
  "Energie-water", "Gemeentelijke kosten", "Huur", "Hypotheek", "Kinderopvang",
  "Lease (operationeel)", "Lease (financieel)", "Leningen", "Leningen (privé)", "Boekhouder, accountant & administratie",
  "Privé - bankkosten", "Privé - mobiel", "Privé - internet/TV", "Privé overige abonnementen", "Uitbetalen loon",
  "Verzekering: Auto", "Verzekering: Zakelijk", "Verzekeringen",
  "Zakelijk mobiel", "Zakelijk internet/TV", "Zakelijk overige abonnementen",
];

export const INCOME_TRANSFER_CATEGORIES = [
  "Zakelijke inkomsten", "Zakelijke inkomsten 0%", "Zakelijke inkomsten 9%", "Zakelijke inkomsten 21%", "Inkomsten", "Verkoop activa", "Verkoop onderneming (goodwill)", "Toeslagen",
  "Privé opnames", "Ontvangen van zakelijk", "Terugboeking van privé", "Terugboeking naar zakelijk",
  "Overboekingen aan personen", "Overboeking van bekenden", "Inkomsten/betalingen niet dit jaar", "Interne overboeking", "Interne overboeking: zakelijk sparen", "Interne overboeking: privé sparen",
];

// Route B (zie gesprek): telt een transactie mee als zakelijke omzet/kostenpost in W&V/BTW? Dat
// bepalen we voortaan op basis van de CATEGORIE, niet op basis van tx.type — een privé-uitgave die
// betaald is vanaf de zakelijke rekening (tx.type="Zakelijk") is nog steeds geen bedrijfskosten,
// en een zakelijke uitgave betaald vanaf de privérekening (tx.type="Prive") is dat juist wél.
// tx.type blijft alleen bepalen in welk overzicht je de transactie ziet en telt mee in de
// saldocontrole van de rekening zelf — niet meer in de fiscale telling.
//
// Dit vervangt de losse, verspreide uitsluitlijsten die voorheen in btw.js/yearlySummary.js/
// boxMapping.js stonden (ONTTREKKING_CATS, FINANCIERING_CATS, BTW_AANGIFTE_NIET_RELEVANT) — met
// dit veld op één centrale plek kan een categorie niet meer per ongeluk op de ene lijst wél, en de
// andere niet, staan (zoals bij "Privé: overig" en "Boodschappen" gebeurde).
//   "omzet"        - telt mee als zakelijke omzet
//   "kosten"       - telt volledig mee als aftrekbare zakelijke kostenpost
//   "financiering" - alleen de rente is aftrekbaar (Leningen/Lease financieel), niet de aflossing
//                    — de rente zelf wordt apart berekend (zie loanAmortization.js)
//   "geen"         - telt nooit mee als zakelijke omzet/kostenpost (privé, persoonlijke
//                    belastingafdracht, transfer, boekwinst, nog-te-beoordelen)
export const CATEGORY_FISCAL_TREATMENT = {
  // Omzet
  "Zakelijke inkomsten": "omzet", "Zakelijke inkomsten 0%": "omzet", "Zakelijke inkomsten 9%": "omzet", "Zakelijke inkomsten 21%": "omzet",
  // V1R1 — stakingswinst (Boska 7-12): telt in de winst, geen btw (overdracht onderneming); stakingsaftrek in incomeTax.js.
  "Verkoop onderneming (goodwill)": "omzet",
  // Financiering — alleen de rente is aftrekbaar, niet het volledige termijnbedrag
  "Leningen": "financiering", "Lease (financieel)": "financiering",
  // Nooit een kostenpost, ongeacht tx.type: persoonlijke belastingafdrachten (MRB is de
  // uitzondering, dat is een genuine zakelijke autokostenpost)
  // nieuw-V10R2 — Boska 23-11: afgedragen loonheffing voor personeel hoort bij de loonkosten (het nettoloon telt al als kosten).
  "Belastingen: LH": "kosten", "Belastingen: Naheffingen LH voorgaande jaren": "kosten",
  "Belastingen: IB": "geen", "Belastingen: IH": "geen", "Belastingen: OB": "geen",
  "Belastingen: ZVW": "geen", "Belastingen: overig": "geen",
  "Belastingen: Naheffingen OB voorgaande jaren": "geen",
  "Belastingen: Naheffingen IB voorgaande jaren": "geen",
  // Transfers/boekwinst/nog-te-beoordelen — geen gewone omzet of kostenpost
  "Inkomsten/betalingen niet dit jaar": "geen", "Verkoop activa": "geen", "Overig": "geen", "Borg (waarborgsom)": "geen",
  "Interne overboeking": "geen", "Interne overboeking: zakelijk sparen": "geen", "Interne overboeking: privé sparen": "geen",
  // Alles met hoofdcategorie "Privé" of "Persoonlijk & vertrouwelijk": nooit een kostenpost,
  // ongeacht tx.type — dit was precies het gat waardoor "Privé: overig"/"Boodschappen" e.d. op de
  // zakelijke rekening ten onrechte als bedrijfskosten werden meegeteld
  "Boodschappen": "geen", "Hypotheek": "geen", "Incasso, juridisch & schulden": "geen", "Inkomsten": "geen",
  "Kinderopvang": "geen", "Medische uitgaven": "geen", "Overboekingen aan personen": "geen", "Overboeking van bekenden": "geen", "Privé - mobiel": "geen", "Privé - internet/TV": "geen", "Privé - openbaar vervoer": "geen", "Privé - vliegtickets": "geen", "Privé - bankkosten": "geen", "Privé - energie-water": "geen", "Privé - gemeentelijke kosten": "geen", "Privé - huur": "geen", "Privé - overige kosten": "geen",
  "Privé opnames": "geen", "Privé overige abonnementen": "geen", "Privé - streaming diensten": "geen", "Terugboeking van privé": "geen", "Terugboeking naar zakelijk": "geen", "Leningen (privé)": "geen",
  "Toeslagen": "geen", "Ontvangen van zakelijk": "geen", "Privé - vrijetijd-uitgaan-vakantie & uit eten": "geen", "Privé - sport & fitness": "geen",
  "Privé: overig": "geen", "Partneralimentatie": "geen", "Kinderalimentatie": "geen", "Giften & donaties": "geen", "Verzekeringen": "geen",
  "Winkels divers": "geen", "Webshops & online aankopen": "geen", "Persoonlijk & vertrouwelijk": "geen",
  // Alle overige: gewone, volledig aftrekbare zakelijke kostenpost
  "Autokosten": "kosten", "Bankkosten": "kosten", "Belastingen: MRB": "kosten",
  "Boekhouder, accountant & administratie": "kosten", "Brandstof": "kosten", "Energie-water": "kosten",
  "Gemeentelijke kosten": "kosten", "Huur": "kosten", "Inhuur personeel": "kosten", "Lease (operationeel)": "kosten",
  "Marketing-website": "kosten", "Onderhoud apparatuur/machines": "kosten", "Parkeren": "kosten",
  "Betaalautomaat kosten": "kosten", "Reiskosten (OV)": "kosten", "Reiskosten (vliegtickets)": "kosten", "Reiskosten (hotel & verblijf)": "kosten", "Schade-uitkering verzekering": "kosten",
  "Uitbetalen loon": "kosten", "Personeel: eten en overige kosten": "kosten", "Verzekering: Auto": "kosten", "Verzekering: Zakelijk": "kosten",
  "AOV (arbeidsongeschiktheidsverzekering)": "kosten", "Zakelijk - apparatuur/machines": "kosten",
  "Zakelijk mobiel": "kosten", "Zakelijk internet/TV": "kosten", "Zakelijk overige abonnementen": "kosten", "Zakelijke inkoop non-voedingsmiddelen": "kosten", "Zakelijke inkoop voedingsmiddelen": "kosten",
  "Streaming diensten": "kosten", "Software & Online diensten": "kosten",
  // Alleen relevant bij rechtsvorm "bv" — zie de toelichting bij DEFAULT_RULES hierboven.
  "DGA-salaris": "kosten", "Vergoeding/huur aan holding": "kosten",
  "Dividenduitkering": "geen", "Rekening-courant DGA": "geen", "Kapitaalstorting": "geen",
};

// "Zakelijke inkoop" is samengevoegd met "Zakelijke uitgaven" — bestaande, eerder opgeslagen
// correcties/regels met de oude naam worden bij het laden automatisch omgezet. "Zakelijke uitgaven"
// zelf heet inmiddels "Zakelijke inkoop non-voedingsmiddelen" — de subcategorie heette daarvoor hetzelfde als
// haar hoofdcategorie "Inkoop & zakelijke uitgaven", wat verwarrend zocht. De migratieketen loopt
// door (zie migrateLegacyCategoryName): "Zakelijke inkoop" en "Overig zakelijk: overig" komen
// hierdoor via "Zakelijke uitgaven" alsnog op de nieuwe naam uit.
// 15V4: zoekwoorden die in twee categorieën voorkomen. Welke categorie wint hangt af van de rekening:
// op een zakelijke rekening de zakelijke, op een privérekening de privé-categorie (zie classify.js).
const _bouwmarkt = { Zakelijk: "Zakelijke inkoop non-voedingsmiddelen", Prive: "Winkels divers" };
const _betaalverwerker = { Zakelijk: "Betaalautomaat kosten", Prive: "Privé - vrijetijd-uitgaan-vakantie & uit eten" };
export const REKENING_VOORKEUR_KEYWORDS = {
  praxis: _bouwmarkt, gamma: _bouwmarkt, karwei: _bouwmarkt, hornbach: _bouwmarkt, hubo: _bouwmarkt, bauhaus: _bouwmarkt,
  buckaroo: _betaalverwerker,
};

export const LEGACY_CATEGORY_RENAMES = {
  "Zakelijke inkoop": "Zakelijke uitgaven",
  "Zakelijke uitgaven": "Zakelijke inkoop non-voedingsmiddelen",
  // nieuw-V3R7 — wens Boska 12-11: naast "Zakelijke inkoop voedingsmiddelen" (9%) heet de gewone inkoop "Zakelijke inkoop non-voedingsmiddelen".
  "Zakelijke inkoop/uitgaven": "Zakelijke inkoop non-voedingsmiddelen",
  // nieuw-V3R8 — Boska 12-11: de namen zoals zij ze opgaf (de verkorte namen uit nieuw-V3R7 vervallen).
  "Zakelijke inkoop non-food": "Zakelijke inkoop non-voedingsmiddelen",
  "Zakelijke inkoop voeding": "Zakelijke inkoop voedingsmiddelen",
  // nieuw-V3R9 — Boska 12-11: "drank" weg uit de naam (alcohol is geen 9%).
  "Zakelijke inkoop voedingsmiddelen/drank": "Zakelijke inkoop voedingsmiddelen",
  "Telecom & abonnementen": "Zakelijk mobiel",
  "Energie": "Energie-water",
  "Prive - vrijetijd-uitgaan-vakantie": "Prive - vrijetijd-uitgaan-vakantie & uit eten",
  "Specials": "Overige gevoelige uitgaven",
  "Overig zakelijk: overig": "Zakelijke uitgaven",
  "Verzekering: Overig": "Verzekeringen",
  "Verzekering: Ziektekosten": "Verzekeringen",
  "Verzekering: Wonen": "Verzekeringen",
  "Overige gevoelige uitgaven": "Persoonlijk & vertrouwelijk",
  "Gokken": "Persoonlijk & vertrouwelijk",
  "Dating": "Persoonlijk & vertrouwelijk",
  "Adult content": "Persoonlijk & vertrouwelijk",
  "Drugs": "Persoonlijk & vertrouwelijk",
  "Uitgaan": "Prive - vrijetijd-uitgaan-vakantie & uit eten",
  "Prive mobiel/internet": "Prive - mobiel/internet",
  "Prive Vakantie - uitstapjes": "Prive - vrijetijd-uitgaan-vakantie & uit eten",
  "Vrije tijd - Uitgaan": "Prive - vrijetijd-uitgaan-vakantie & uit eten",
  "Prive - vakantie/uitstapjes": "Prive - vrijetijd-uitgaan-vakantie & uit eten",
  "Prive Hypotheek": "Hypotheek",
  "Lease": "Lease (operationeel)",
  // 14V9: de aparte "(deels zakelijk)"-categorieën zijn samengevoegd met de gewone categorie; het
  // percentage zakelijk stel je nu per categorie per jaar in (zie migreerGedeeldeHuisvesting in dossierMigraties.js).
  "Huur (deels zakelijk)": "Huur",
  "Energie-water (deels zakelijk)": "Energie-water",
  "Gemeentelijke kosten (deels zakelijk)": "Gemeentelijke kosten",
  "Belastingen: Naheffingen voorgaande jaren": "Belastingen: Naheffingen OB voorgaande jaren",
  "Loonadministratie": "Boekhouder, accountant & administratie",
  "Boekhouder & advies": "Boekhouder, accountant & administratie",
  // v213: op de privérekening gaf deze categorienaam de boeking de formulering van de ZAKELIJKE
  // kant (alsof je zelf "uitbetaalt aan privé", terwijl je op de privérekening juist ontvangt) —
  // "Uitbetaling aan prive" werd door de classificatie uitsluitend op een privérekening gebruikt
  // (nooit op een zakelijke), dus is dit een simpele 1-op-1 hernoeming. Zie classify.js.
  "Uitbetaling aan prive": "Ontvangen van zakelijk",
  // 15V2: "Personeel: overig" was een lege restcategorie naast "Inhuur personeel" en is daarin opgegaan.
  "Personeel: overig": "Inhuur personeel",
  // 15V1: 'prive' overal als 'privé' geschreven; oude namen uit bestaande dossiers worden hernoemd.
  "Prive opnames": "Privé opnames",
  "Terugboeking van prive": "Terugboeking van privé",
  "Prive - vrijetijd-uitgaan-vakantie & uit eten": "Privé - vrijetijd-uitgaan-vakantie & uit eten",
  "Prive - mobiel/internet": "Privé - mobiel",
  "Prive: overig": "Privé: overig",
  "Prive - huur": "Privé - huur",
  "Prive overige abonnementen": "Privé overige abonnementen",
  "Prive - overige kosten": "Privé - overige kosten",
  "Prive - gemeentelijke kosten": "Privé - gemeentelijke kosten",
  "Prive - energie-water": "Privé - energie-water",
  "Prive - streaming diensten": "Privé - streaming diensten",
  // beide-V10R6 — "mobiel/internet" is gesplitst in mobiel en internet/TV. Een oude keuze gaat naar mobiel, behalve als de
  // naam een internet-/tv-aanbieder is (migrateOverridesCategories); percentages, btw en vaste lasten gelden voor beide
  // (TELECOM_SPLITSING, dossierMigraties.js).
  "Zakelijk mobiel/internet": "Zakelijk mobiel",
  "Privé - mobiel/internet": "Privé - mobiel",
  "Prive - bankkosten": "Privé - bankkosten",
};

// Volgt de hernoem-keten volledig door in plaats van maar één stap: "Specials" is ooit hernoemd naar
// "Overige gevoelige uitgaven", die op zijn beurt weer is hernoemd naar "Persoonlijk & vertrouwelijk"
// — een dossier dat nog de allereerste naam bevat (bijv. een oude override) bleef bij één enkele
// lookup op de tussenliggende naam "Overige gevoelige uitgaven" hangen, die zelf niet meer bestaat
// in CATEGORY_FISCAL_TREATMENT en dus ten onrechte als (aftrekbare) zakelijke kosten meetelde in
// plaats van als privé/"geen" te worden uitgesloten. De cyclus-bescherming (seen) is een vangnet;
// er bestaat momenteel geen kringverwijzing in LEGACY_CATEGORY_RENAMES.
export function migrateLegacyCategoryName(name) {
  let current = name;
  const seen = new Set();
  while (LEGACY_CATEGORY_RENAMES[current] && !seen.has(current)) {
    seen.add(current);
    current = LEGACY_CATEGORY_RENAMES[current];
  }
  return current;
}

// CATEGORY_ORDER/CATEGORY_COLOR leven bewust buiten React-state: ze worden direct gelezen door
// meerdere componenten zonder prop-threading. Een nieuwe custom categorie wordt hier geregistreerd
// (in place gemuteerd) én tegelijk aan de `categoryRules`-state toegevoegd, waarvan de wijziging
// dan de re-render triggert die de bijgewerkte lijst oppikt.
// mainCategory is optioneel: alleen relevant bij een door de gebruiker zelf toegevoegde categorie
// waarbij Zakelijk/Privé is gekozen (zie CategoryRulesPanel). Zonder expliciete keuze — bijv. bij
// een oudere, al bestaande custom categorie uit een eerder opgeslagen dossier — blijft het oude
// gedrag intact: mainCategoryOf/fiscalTreatmentOf vallen dan terug op hun standaardwaarde.
export function registerCategory(name, color, mainCategory) {
  if (!CATEGORY_ORDER.includes(name)) {
    CATEGORY_ORDER.push(name);
    CATEGORY_ORDER.sort((a, b) => a.localeCompare(b));
  }
  if (!CATEGORY_COLOR[name]) {
    CATEGORY_COLOR[name] = color || NEW_CATEGORY_PALETTE[CATEGORY_ORDER.length % NEW_CATEGORY_PALETTE.length];
  }
  if (mainCategory) {
    SUBTYPE_TO_MAIN[name] = mainCategory;
    CATEGORY_FISCAL_TREATMENT[name] = mainCategory === "Privé" ? "geen" : "kosten";
  }
}

// Merget een opgeslagen categoryRules-array (uit storage of een dossierbestand) met
// DEFAULT_RULES op naam, met behoud van custom categorieën die niet in DEFAULT_RULES zitten.
export function mergeCategoryRules(savedRules) {
  const rawSaved = Array.isArray(savedRules) ? savedRules : [];
  // beide-V1R6 — regels van een privédossier (prive: true) blijven zoals ze zijn en vooraan; die beheert
  // modus/prive/regels.js. Ze worden hier niet als zakelijke eigen categorie geregistreerd.
  const prive = rawSaved.filter((r) => r && r.prive);
  const saved = rawSaved.filter((r) => !(r && r.prive)).map((r) => ({ ...r, name: migrateLegacyCategoryName(r.name) }));
  const merged = DEFAULT_RULES.map((defRule) => {
    // Meerdere oudere namen kunnen na hernoemen op dezelfde nieuwe naam uitkomen (bijv. een
    // eerder losse "Loonadministratie" en "Boekhouder & advies" zijn nu allebei "Boekhouder,
    // accountant & administratie") — dan combineren we hun keywords, in plaats van dat de een de
    // ander overschrijft.
    const matches = saved.filter((r) => r.name === defRule.name);
    if (matches.length === 0) return defRule;
    // Samenvoegen met de HUIDIGE standaardlijst (niet vervangen): een opgeslagen dossier bevat
    // een momentopname van de zoekwoorden op het moment van opslaan. Zouden we die snapshot
    // domweg laten winnen, dan verdwijnen nieuwe standaard-zoekwoorden die nadien zijn toegevoegd
    // zodra een ouder project weer wordt geladen — precies het "Winkels divers is leeg"-effect.
    // Eigen, zelf toegevoegde zoekwoorden blijven zo ook behouden.
    const savedKeywords = matches.flatMap((m) => m.keywords || []);
    const combinedKeywords = [...new Set([...defRule.keywords, ...savedKeywords])];
    return { ...defRule, keywords: combinedKeywords };
  });
  const custom = saved.filter((r) => !DEFAULT_RULES.some((d) => d.name === r.name) && !(r.name in LEGACY_CATEGORY_RENAMES));
  for (const c of custom) registerCategory(c.name, c.color, c.mainCategory);
  return [...prive, ...merged, ...custom];
}

// ---- Hoofdcategorieën — een overzichtelijke laag bovenop de fijnmazige subtypes hierboven ----
//
// Alle BTW-percentages, vaste/variabele-indeling, keyword-herkenning en fiscale speciale gevallen
// (zakelijke inkomsten, spiegelboekingen, "Overig"-review, personen-overboekingen) blijven
// werken op het fijnmazige subtype hierboven (het bestaande `category`-veld op een transactie) —
// daar verandert niets aan. Deze hoofdcategorie is puur een weergavelaag erbovenop: voor de
// categorie-overzichten en de dropdown in de detailtabel ziet de gebruiker maar ~17 categorieën,
// met de subtype-precisie er direct naast beschikbaar (net als "Categorie: Vervoer & auto,
// Subtype: Brandstof").
export const MAIN_CATEGORY_ORDER = [
  "Zakelijke inkomsten", "Huisvesting", "Vervoer & auto", "Inkoop & zakelijke uitgaven",
  "Apparatuur & inventaris", "Personeel", "Telecom & abonnementen",
  "Financiering", "Interne overboekingen", "Borg & schade-uitkering", "Belastingen & heffingen", "Privé", "Persoonlijk & vertrouwelijk", "Nog te beoordelen",
];

// Alfabetische volgorde (Nederlands) voor keuzelijsten waar je in zoekt/kiest.
export const sortNl = (arr, by = (x) => x) => [...arr].sort((a, b) => String(by(a)).localeCompare(String(by(b)), "nl", { sensitivity: "base" }));
export const MAIN_CATEGORY_ALFA = sortNl(MAIN_CATEGORY_ORDER);

// Vier rustige kleurgroepen i.p.v. een eigen kleur per hoofdcategorie (release19V0):
//   groen = inkomsten, blauw = zakelijke kosten, grijs = privé/intern, oranje = nog te beoordelen,
//   donker = persoonlijk & vertrouwelijk.
const KLEUR_INKOMSTEN = "bg-emerald-100 text-emerald-800";
const KLEUR_KOSTEN = "bg-sky-100 text-sky-900";
const KLEUR_NEUTRAAL = "bg-slate-100 text-slate-700";
export const MAIN_CATEGORY_COLOR = {
  "Zakelijke inkomsten": KLEUR_INKOMSTEN,
  "Huisvesting": KLEUR_KOSTEN,
  "Vervoer & auto": KLEUR_KOSTEN,
  "Inkoop & zakelijke uitgaven": KLEUR_KOSTEN,
  "Apparatuur & inventaris": KLEUR_KOSTEN,
  "Personeel": KLEUR_KOSTEN,
  "Telecom & abonnementen": KLEUR_KOSTEN,
  "Financiering": KLEUR_KOSTEN,
  "Interne overboekingen": KLEUR_NEUTRAAL,
  "Borg & schade-uitkering": KLEUR_NEUTRAAL,
  "Belastingen & heffingen": KLEUR_KOSTEN,
  "Privé": KLEUR_NEUTRAAL,
  "Persoonlijk & vertrouwelijk": "bg-slate-700 text-slate-100",
  "Nog te beoordelen": "bg-amber-100 text-amber-800",
};

// Elk (fijnmazig) subtype hoort bij precies één hoofdcategorie. Structurele subtypes die de app
// zelf herkent op naam (zakelijke inkomsten, spiegelboekingen zoals "Privé opnames"/"Uitbetaling
// aan prive"/"Terugboeking van privé", "Overboekingen aan personen", "Overig") blijven onder de
// motorkap gewoon dat subtype — alleen hun WEERGAVE valt hier onder een bredere hoofdcategorie.
export const SUBTYPE_TO_MAIN = {
  "Autokosten": "Vervoer & auto",
  "Bankkosten": "Inkoop & zakelijke uitgaven",
  "Belastingen: IB": "Belastingen & heffingen",
  "Belastingen: IH": "Belastingen & heffingen",
  "Belastingen: LH": "Belastingen & heffingen",
  "Belastingen: MRB": "Belastingen & heffingen",
  "Belastingen: OB": "Belastingen & heffingen",
  "Belastingen: ZVW": "Belastingen & heffingen",
  "Belastingen: overig": "Belastingen & heffingen",
  "Belastingen: Naheffingen OB voorgaande jaren": "Belastingen & heffingen",
  "Belastingen: Naheffingen LH voorgaande jaren": "Belastingen & heffingen",
  "Belastingen: Naheffingen IB voorgaande jaren": "Belastingen & heffingen",
  "Boekhouder, accountant & administratie": "Inkoop & zakelijke uitgaven",
  "Boodschappen": "Privé",
  "Brandstof": "Vervoer & auto",
  "Energie-water": "Huisvesting",
  "Gemeentelijke kosten": "Huisvesting",
  "Huur": "Huisvesting",
  "Hypotheek": "Privé",
  "Incasso, juridisch & schulden": "Privé",
  "Inhuur personeel": "Personeel",
  "Personeel: eten en overige kosten": "Personeel",
  "Inkomsten": "Privé",
  "Inkomsten/betalingen niet dit jaar": "Zakelijke inkomsten",
  "Interne overboeking: zakelijk sparen": "Interne overboekingen",
  "Interne overboeking: privé sparen": "Interne overboekingen",
  "Interne overboeking": "Interne overboekingen",
  "Borg (waarborgsom)": "Borg & schade-uitkering",
  "Schade-uitkering verzekering": "Borg & schade-uitkering",
  "Kinderopvang": "Privé",
  "Medische uitgaven": "Privé",
  "Lease (operationeel)": "Vervoer & auto",
  "Lease (financieel)": "Financiering",
  "Leningen": "Financiering",
  "Leningen (privé)": "Privé",
  "Marketing-website": "Inkoop & zakelijke uitgaven",
  "Overboekingen aan personen": "Privé",
  "Overboeking van bekenden": "Privé",
  "Overig": "Nog te beoordelen",
  "Onderhoud apparatuur/machines": "Inkoop & zakelijke uitgaven",
  "Parkeren": "Vervoer & auto",
  "Betaalautomaat kosten": "Inkoop & zakelijke uitgaven",
  "Privé - mobiel": "Privé",
  "Privé - internet/TV": "Privé",
  "Privé - openbaar vervoer": "Privé",
  "Privé - vliegtickets": "Privé",
  "Privé - bankkosten": "Privé",
  "Privé - energie-water": "Privé",
  "Privé - gemeentelijke kosten": "Privé",
  "Privé - huur": "Privé",
  "Privé - overige kosten": "Privé",
  "Privé opnames": "Privé",
  "Privé overige abonnementen": "Privé",
  "Privé - streaming diensten": "Privé",
  "Terugboeking van privé": "Privé",
  "Terugboeking naar zakelijk": "Privé",
  "Reiskosten (OV)": "Vervoer & auto",
  "Reiskosten (vliegtickets)": "Vervoer & auto",
  "Reiskosten (hotel & verblijf)": "Vervoer & auto",
  "Persoonlijk & vertrouwelijk": "Persoonlijk & vertrouwelijk",
  "Toeslagen": "Privé",
  "Uitbetalen loon": "Personeel",
  "Ontvangen van zakelijk": "Privé",
  "Privé - vrijetijd-uitgaan-vakantie & uit eten": "Privé",
  "Privé - sport & fitness": "Privé",
  "Privé: overig": "Privé",
  "Partneralimentatie": "Privé",
  "Kinderalimentatie": "Privé",
  "Giften & donaties": "Privé",
  "Verkoop activa": "Zakelijke inkomsten",
  "Verkoop onderneming (goodwill)": "Zakelijke inkomsten",
  "Verzekering: Auto": "Vervoer & auto",
  "Verzekering: Zakelijk": "Inkoop & zakelijke uitgaven",
  "AOV (arbeidsongeschiktheidsverzekering)": "Inkoop & zakelijke uitgaven",
  "Verzekeringen": "Privé",
  "Winkels divers": "Privé",
  "Webshops & online aankopen": "Privé",
  "Zakelijk - apparatuur/machines": "Apparatuur & inventaris",
  "Zakelijk mobiel": "Telecom & abonnementen",
  "Zakelijk internet/TV": "Telecom & abonnementen",
  "Streaming diensten": "Telecom & abonnementen",
  "Software & Online diensten": "Telecom & abonnementen",
  "Zakelijk overige abonnementen": "Telecom & abonnementen",
  "Zakelijke inkomsten": "Zakelijke inkomsten",
  "Zakelijke inkomsten 0%": "Zakelijke inkomsten",
  "Zakelijke inkomsten 9%": "Zakelijke inkomsten",
  "Zakelijke inkomsten 21%": "Zakelijke inkomsten",
  "Zakelijke inkoop non-voedingsmiddelen": "Inkoop & zakelijke uitgaven",
  "Zakelijke inkoop voedingsmiddelen": "Inkoop & zakelijke uitgaven",
  // Alleen relevant bij rechtsvorm "bv" — zie de toelichting bij DEFAULT_RULES hierboven.
  "DGA-salaris": "Personeel",
  "Dividenduitkering": "Financiering",
  "Rekening-courant DGA": "Financiering",
  "Kapitaalstorting": "Financiering",
  "Vergoeding/huur aan holding": "Huisvesting",
};

// Als iemand in de detailtabel of bij "Zakelijke tegenpartijen/uitgaven" een hoofdcategorie kiest
// (in plaats van een specifiek subtype), moet er toch een concreet subtype worden opgeslagen —
// dat blijft namelijk het veld waarop BTW-percentage, vast/variabel en voorbelasting draaien. Dit
// is de meest voor de hand liggende, generieke vertegenwoordiger per hoofdcategorie; direct
// ernaast staat een subtype-dropdown om het gelijk preciezer te zetten als dat nodig is.
export const MAIN_CATEGORY_DEFAULT_SUBTYPE = {
  "Zakelijke inkomsten": "Zakelijke inkomsten",
  "Huisvesting": "Huur",
  "Vervoer & auto": "Autokosten",
  "Inkoop & zakelijke uitgaven": "Zakelijke inkoop non-voedingsmiddelen",
  "Apparatuur & inventaris": "Zakelijk - apparatuur/machines",
  "Personeel": "Inhuur personeel",
  "Telecom & abonnementen": "Zakelijk overige abonnementen",
  "Financiering": "Leningen",
  "Interne overboekingen": "Interne overboeking: zakelijk sparen",
  "Borg & schade-uitkering": "Borg (waarborgsom)",
  "Belastingen & heffingen": "Belastingen: overig",
  "Privé": "Privé: overig",
  "Persoonlijk & vertrouwelijk": "Persoonlijk & vertrouwelijk",
  "Nog te beoordelen": "Overig",
};

// Hoofdcategorie voor een subtype — onbekende/custom subtypes (bijv. een zelf toegevoegde
// categorie) vallen terug op "Inkoop & zakelijke uitgaven" zodat ze nooit onzichtbaar worden.
export function mainCategoryOf(subtype) {
  if (_cp) return _cp.hoofdVan(subtype);
  return SUBTYPE_TO_MAIN[subtype] || "Inkoop & zakelijke uitgaven";
}

// Zelfde soort veilige toegang als mainCategoryOf hierboven — een categorie zonder expliciete
// vermelding (bijv. een oudere, zelf toegevoegde categorie van vóór deze keuze bestond) valt terug
// op "kosten", exact het gedrag dat hij al had (mainCategoryOf valt ook terug op een zakelijke
// hoofdcategorie).
export function fiscalTreatmentOf(subtype, tx = null) {
  if (_cp) { const f = _cp.fiscaal(subtype); if (f) return f; }
  // V3R2 — zie setKorFiscaal. V3R5: met een KOR-periode per boeking (korVoorObBetaling in tax/korPeriode.js); zonder boeking telt de vlag.
  if (subtype === "Belastingen: OB" && (tx && _korPerBoeking ? _korPerBoeking(tx) : _korKosten)) return "kosten";
  return CATEGORY_FISCAL_TREATMENT[subtype] || "kosten";
}
// V3R2 — besluit Boska 22-12: onder de KOR is een betaling van omzetbelasting (verlegde btw op buitenlandse diensten) niet
// aftrekbaar en dus een kostenpost. Naheffingen over eerdere jaren blijven een afdracht ("geen"). App.jsx zet dit per render.
let _korKosten = false;
let _korPerBoeking = null;
// V3R5 — tweede argument: functie (boeking → onder de KOR?) als het dossier een KOR-periode heeft.
export function setKorFiscaal(v, perBoeking = null) { _korKosten = !!v; _korPerBoeking = v && typeof perBoeking === "function" ? perBoeking : null; }
export function isKorFiscaal() { return _korKosten; }

// Alle subtypes die onder één hoofdcategorie vallen — voor de subtype-dropdown naast de
// hoofdcategorie-dropdown, en voor het groeperen van BTW-percentages/vaste-kosten-instellingen.
export function subtypesForMainCategory(mainCategory) {
  if (_cp) return _cp.soorten(mainCategory);
  return CATEGORY_ORDER.filter((c) => mainCategoryOf(c) === mainCategory);
}

// ---------------------------------------------------------------------------------------------
// V76 — WEERGAVELAAG voor de privé-categorieën: 29 fijne categorieën → 9 zichtbare keuzes.
// De fijne categorienamen blijven de opgeslagen waarde (tx.category) — daarop draaien de
// herkenningsregels, de review-schermen, de %-zakelijk-splitsing en alle bestaande dossiers —
// maar in keuzelijsten en overzichten tonen we de samengevoegde naam. Bij "wonen" en "telecom"
// blijft de fijne soort (huur / energie-water / …) apart kiesbaar, omdat daar per soort een
// ander percentage zakelijk kan gelden.
// ---------------------------------------------------------------------------------------------
export const PRIVE_WONEN = "Privé - wonen & vaste lasten";
export const PRIVE_TELECOM = "Privé - telecom & abonnementen";
export const PRIVE_ALGEMEEN = "Privé kosten algemeen";
// release32V4 — privéverzekeringen (zorg, inboedel, aansprakelijkheid, …) als eigen zichtbare keuze i.p.v. in "Privé kosten algemeen".
export const PRIVE_VERZEKERINGEN = "Privé - verzekeringen";

export const PRIVE_GROEPEN = {
  [PRIVE_WONEN]: [
    { key: "Privé - huur", label: "Huur" },
    { key: "Privé - energie-water", label: "Energie & water" },
    { key: "Privé - gemeentelijke kosten", label: "Gemeentelijke kosten" },
  ],
  [PRIVE_TELECOM]: [
    { key: "Privé - mobiel", label: "Mobiel" },
    { key: "Privé - internet/TV", label: "Internet & tv" },
    { key: "Privé overige abonnementen", label: "Overige (bijv. Swapfiets, huur witgoed, krant)" },
    { key: "Privé - streaming diensten", label: "Streaming" },
  ],
  [PRIVE_VERZEKERINGEN]: [{ key: "Verzekeringen", label: "Verzekeringen" }],
  [PRIVE_ALGEMEEN]: [
    "Boodschappen", "Hypotheek", "Inkomsten", "Kinderopvang", "Medische uitgaven", "Overboekingen aan personen",
    "Overboeking van bekenden", "Privé - bankkosten", "Privé - openbaar vervoer", "Privé - vliegtickets", "Privé - overige kosten",
    "Privé - vrijetijd-uitgaan-vakantie & uit eten", "Privé - sport & fitness", "Privé: overig", "Partneralimentatie", "Kinderalimentatie",
    "Giften & donaties", "Toeslagen", "Winkels divers", "Webshops & online aankopen",
  ].map((key) => ({ key, label: key })),
};

// De 9 zichtbare privé-keuzes (volgorde = volgorde in de keuzelijst).
export const PRIVE_KEUZE = [
  "Privé opnames", "Ontvangen van zakelijk", "Terugboeking van privé", "Terugboeking naar zakelijk",
  "Incasso, juridisch & schulden", PRIVE_WONEN, PRIVE_TELECOM, PRIVE_VERZEKERINGEN, "Leningen (privé)", PRIVE_ALGEMEEN,
];

// V3R1 — controle 22-12 punt 3.2, keuze Boska "Alleen in overzichten": in een zakelijk dossier zijn alle
// privé-uitgaven vanaf de zakelijke rekening voor de aangifte hetzelfde (een privé-opname). De overzichten
// tonen ze daarom als één regel "Privé (opname)". De opgeslagen categorie, de keuzelijst en de automatische
// indeling blijven ongewijzigd; "alle soorten tonen" laat de fijne soorten weer zien.
export const PRIVE_OPNAME_WEERGAVE = "Privé (opname)";
const PRIVE_OPNAME_APART = new Set([
  "Ontvangen van zakelijk", "Terugboeking van privé", "Terugboeking naar zakelijk", "Leningen (privé)",
  "Overboekingen aan personen", "Overboeking van bekenden", "Inkomsten", "Toeslagen",
]);
export function isPriveOpnameSoort(category) {
  if (!category || PRIVE_OPNAME_APART.has(category)) return false;
  const main = mainCategoryOf(category);
  return main === "Privé" || main === "Persoonlijk & vertrouwelijk";
}
// Geldt alleen in een zakelijk dossier (geen privéprofiel), voor boekingen op de zakelijke rekening.
export function teltAlsPriveOpname(tx) {
  // Niet bij een BV: daar is een privé-uitgave rekening-courant DGA, geen opname.
  if (_cp || _toonFijn || _rechtsvorm === "bv" || !tx || tx.isMirror) return false;
  return (tx.accountType || tx.type) === "Zakelijk" && isPriveOpnameSoort(tx.category);
}

// V82 — dezelfde weergavelaag voor de ZAKELIJKE categorieën (~55 → ~18). Het eerste lid is telkens de
// standaardsoort. Opgeslagen categorie, herkenning, BTW, aangifte-rubrieken en Excel blijven fijn.
const lid = (...keys) => keys.map((key) => ({ key, label: key }));
export const ZAK_GROEPEN = {
  "Apparatuur & inventaris": lid("Zakelijk - apparatuur/machines"),
  "Zakelijke inkomsten": lid("Zakelijke inkomsten", "Zakelijke inkomsten 0%", "Zakelijke inkomsten 9%", "Zakelijke inkomsten 21%"),
  "Huisvesting": lid("Huur", "Energie-water", "Gemeentelijke kosten"),
  "Vervoer & auto": lid("Autokosten", "Brandstof", "Parkeren", "Verzekering: Auto", "Reiskosten (OV)", "Reiskosten (vliegtickets)", "Reiskosten (hotel & verblijf)"),
  "Telecom & abonnementen": lid("Zakelijk overige abonnementen", "Zakelijk mobiel", "Zakelijk internet/TV", "Streaming diensten", "Software & Online diensten"),
  "Personeel": lid("Inhuur personeel", "Uitbetalen loon", "Personeel: eten en overige kosten"),
  // V4R4 — Boska 23-12: "geen categorie voor ontvangen teruggave van belasting". Een teruggaaf hoort bij dezelfde soort als de
  // betaling (telt niet als omzet; btw-teruggaaf verlaagt de btw-afrekening, IB/Zvw-teruggaaf verlaagt wat al betaald is).
  // Alleen de naam in de keuzelijst noemt dat; opgeslagen categorie en berekening blijven gelijk.
  "Belastingen & heffingen": [
    ...lid("Belastingen: overig", "Belastingen: LH", "Belastingen: MRB", "Belastingen: Naheffingen OB voorgaande jaren", "Belastingen: Naheffingen LH voorgaande jaren", "Belastingen: Naheffingen IB voorgaande jaren"),
    { key: "Belastingen: OB", label: "Belastingen: OB (btw betaald of teruggaaf)" },
    { key: "Belastingen: IB", label: "Belastingen: IB (betaald of teruggaaf)" },
    { key: "Belastingen: ZVW", label: "Belastingen: ZVW (betaald of teruggaaf)" },
    { key: "Belastingen: IH", label: "Belastingen: IH (betaald of teruggaaf)" },
  ],
  "Interne overboekingen": lid("Interne overboeking: zakelijk sparen", "Interne overboeking", "Interne overboeking: privé sparen"),
  "Borg & schade-uitkering": lid("Borg (waarborgsom)", "Schade-uitkering verzekering"),
  "Inkoop & zakelijke uitgaven": lid("Zakelijke inkoop non-voedingsmiddelen", "Zakelijke inkoop voedingsmiddelen", "Bankkosten", "Betaalautomaat kosten", "Boekhouder, accountant & administratie",
    "Verzekering: Zakelijk", "Onderhoud apparatuur/machines", "Marketing-website"),
};

// Alle groepen (privé + zakelijk): weergavenaam → leden.
export const CATEGORIE_GROEPEN = { ...PRIVE_GROEPEN, ...ZAK_GROEPEN };
// Privé-algemeen is een bak zonder soortkeuze (17 leden, geen fiscaal verschil).
const GEEN_SOORT = new Set([PRIVE_ALGEMEEN]);
const PRIVE_ALGEMEEN_LABEL = { "Inkomsten": "Inkomsten (privé)" };

const FIJN_NAAR_WEERGAVE = (() => {
  const m = {};
  for (const [weergave, leden] of Object.entries(CATEGORIE_GROEPEN)) for (const l of leden) m[l.key] = weergave;
  return m;
})();
const STANDAARD_FIJN = (() => {
  const m = {};
  for (const [weergave, leden] of Object.entries(CATEGORIE_GROEPEN)) m[weergave] = leden[0].key;
  return m;
})();

// V82 — schakelaar "fijne categorieën tonen": zet de weergavelaag uit (alles zoals vóór V76).
let _toonFijn = false;
const _fijnAbonnees = new Set();
export function getToonFijn() { return _toonFijn; }
export function setToonFijn(v) { _toonFijn = !!v; _fijnAbonnees.forEach((f) => f()); }
export function subscribeToonFijn(f) { _fijnAbonnees.add(f); return () => _fijnAbonnees.delete(f); }

// Naam zoals die in keuzelijsten/overzichten getoond wordt (alle niet-gegroepeerde categorieën ongewijzigd).
export function displayCategory(category) {
  if (_cp) return _cp.label(category);
  if (_toonFijn) return category;
  return FIJN_NAAR_WEERGAVE[category] || category;
}

// release30V6 — categorieën die alleen bij een BV horen; bij een eenmanszaak/zzp niet in keuzelijsten
// (een transactie die er al in staat, houdt zijn categorie wel zichtbaar).
export const BV_CATEGORIEEN = new Set(["DGA-salaris", "Dividenduitkering", "Rekening-courant DGA", "Kapitaalstorting", "Vergoeding/huur aan holding"]);
let _rechtsvorm = null;
export function setActieveRechtsvorm(r) { _rechtsvorm = r || null; }

// beide-V1R6 — categorieprofiel van het geopende dossier. null = zakelijk: alles hieronder werkt precies zoals
// het altijd deed. In een privédossier zet modus/prive/useCategorieProfiel hier modus/prive/weergave.js neer, en
// volgen hoofdcategorie, labels en keuzelijsten de privéindeling.
let _cp = null;
export function setCategorieProfiel(p) { _cp = p || null; }
export function getCategorieProfiel() { return _cp; }
export function hoofdcategorieen() { return _cp ? _cp.hoofden : MAIN_CATEGORY_ORDER; }
export function hoofdcategorieenAlfa() { return _cp ? _cp.hoofdenAlfa : MAIN_CATEGORY_ALFA; }
export function hoofdKleur(main) { return (_cp ? _cp.kleur[main] : MAIN_CATEGORY_COLOR[main]) || "bg-slate-200 text-slate-700"; }
export function standaardSoortVoorHoofd(main) { return _cp ? _cp.standaard[main] : MAIN_CATEGORY_DEFAULT_SUBTYPE[main]; }
export function categorieLabel(c) { return _cp ? _cp.label(c) : c; }
export function categorieZichtbaar(c, huidige = null) { return _rechtsvorm === "bv" || !BV_CATEGORIEEN.has(c) || c === huidige; }

// release30V6 — één keuzelijst met groepen: per hoofdcategorie direct alle soorten (bijv. onder "Inkoop &
// zakelijke uitgaven" meteen "Verzekering: Zakelijk"), zodat je niet eerst een groep en dan een soort hoeft
// te kiezen. Privé kosten algemeen blijft één keuze (geen fiscaal verschil tussen de 17 leden).
// beide-V10R4 — in de keuzelijst staat de groep (bijv. "Privé") al als kop; herhaal dan niet steeds de volle groepsnaam (wens Boska 28-10).
// nieuw-V4R5 — "Abonnementen" i.p.v. "Telecom & abonnementen": overige abonnementen (Swapfiets, huur witgoed) werden niet gevonden (Boska 13-11).
const KORTE_GROEPNAAM = { [PRIVE_WONEN]: "Wonen", [PRIVE_TELECOM]: "Abonnementen" };
// V3R4 — controle 22-12 punt 3.3 (besluit Boska 22-12 "Ja, zo bouwen"): bij deze 7 paren volgt de keuze in 92–100% van de
// boekingen de rekening. In de keuzelijst van één boeking staat dan alleen de soort van die rekening (zakelijke rekening:
// "Mobiel" = Zakelijk mobiel; privérekening: de privé-soort). Opgeslagen blijft de fijne categorie: geen dossiermigratie.
export const PAREN_OP_REKENING = {
  "Zakelijk mobiel": "Privé - mobiel", "Zakelijk internet/TV": "Privé - internet/TV", "Streaming diensten": "Privé - streaming diensten",
  "Huur": "Privé - huur", "Energie-water": "Privé - energie-water", "Gemeentelijke kosten": "Privé - gemeentelijke kosten", "Bankkosten": "Privé - bankkosten",
};
const PAAR_LABEL = { "Zakelijk mobiel": "Mobiel", "Zakelijk internet/TV": "Internet & tv", "Streaming diensten": "Streaming", "Energie-water": "Energie & water" };
const PRIVE_VAN_PAAR = new Set(Object.values(PAREN_OP_REKENING));
function verbergtOpRekening(c, rekening, huidige) {
  if (!rekening || _toonFijn || c === huidige) return false;
  return rekening === "Zakelijk" ? PRIVE_VAN_PAAR.has(c) : !!PAREN_OP_REKENING[c];
}
// V3R4 — knop "Toch privé" / "Toch zakelijk" bij een boeking: de tegenhanger van de categorie. Ook bij de paren die niet
// samengaan (abonnementen, verzekeringen, OV, vliegtickets, leningen). Autosoorten hebben geen privé-soort: op de zakelijke
// rekening wordt "Toch privé" een privé-opname, op de privérekening Privé - overige kosten.
const TOCH_PAREN = {
  ...PAREN_OP_REKENING, "Zakelijk overige abonnementen": "Privé overige abonnementen", "Verzekering: Zakelijk": "Verzekeringen",
  "Reiskosten (OV)": "Privé - openbaar vervoer", "Reiskosten (vliegtickets)": "Privé - vliegtickets", "Leningen": "Leningen (privé)",
};
const TOCH_TERUG = Object.fromEntries(Object.entries(TOCH_PAREN).map(([z, p]) => [p, z]));
const HUISVESTING_PRIVE = new Set(["Privé - huur", "Privé - energie-water", "Privé - gemeentelijke kosten"]);
const AUTO_SOORTEN = new Set(["Autokosten", "Brandstof", "Parkeren", "Verzekering: Auto", "Belastingen: MRB"]);
export function tochTegenhanger(tx) {
  if (_cp || !tx || tx.isMirror || (tx.transferLocked && !tx.transferAanpasbaar)) return null;
  const c = tx.category;
  const rek = tx.accountType || tx.type;
  if (TOCH_PAREN[c]) return { label: "Toch privé", category: TOCH_PAREN[c], type: "Prive" };
  // Review V3R4: huur, energie en gemeentelijke kosten op een privérekening tellen via het zakelijke deel (werkruimte/percentage);
  // "Huur" kiezen zonder percentage zet useClassified terug naar Privé - huur. Daar dus geen knop.
  if (TOCH_TERUG[c]) return rek !== "Zakelijk" && HUISVESTING_PRIVE.has(c) ? null : { label: "Toch zakelijk", category: TOCH_TERUG[c], type: "Zakelijk" };
  if (AUTO_SOORTEN.has(c)) return { label: "Toch privé", category: rek !== "Zakelijk" ? "Privé - overige kosten" : _rechtsvorm === "bv" ? "Rekening-courant DGA" : "Privé opnames", type: "Prive" };
  return null;
}
export function keuzeGroepen(huidige = null, rekening = null) {
  if (_cp) return _cp.keuzeGroepen(huidige);
  return MAIN_CATEGORY_ORDER.map((main) => {
    const fijn = CATEGORY_ORDER.filter((c) => mainCategoryOf(c) === main && categorieZichtbaar(c, huidige) && !verbergtOpRekening(c, rekening, huidige));
    const opties = [];
    const gezien = new Set();
    for (const c of fijn) {
      const w = _toonFijn ? null : FIJN_NAAR_WEERGAVE[c];
      // beide-V10R9 — ook de soorten van "Privé kosten algemeen" los kiesbaar (Boska 29-10: o.a. inkomsten en
      // overboeking van bekenden ontbraken in de keuzelijst); er is hier geen tweede keuzeveld voor de soort.
      if (w && GEEN_SOORT.has(w)) { opties.push({ value: c, label: PRIVE_ALGEMEEN_LABEL[c] || c }); continue; }
      if (w) {
        const leden = CATEGORIE_GROEPEN[w];
        const lid = leden.find((l) => l.key === c);
        const label = rekening === "Zakelijk" && PAAR_LABEL[c] ? PAAR_LABEL[c] : leden.length > 1 ? (w === main ? lid.label : `${KORTE_GROEPNAAM[w] || w} – ${lid.label}`) : w;
        opties.push({ value: c, label });
      } else opties.push({ value: c, label: rekening === "Zakelijk" && PAAR_LABEL[c] ? PAAR_LABEL[c] : c });
    }
    return { groep: main, opties: sortNl(opties, (o) => o.label) };
  }).filter((g) => g.opties.length > 0);
}
// nieuw-V5R0 — naam van de gekozen optie zoals in de keuzelijst (bijv. "Boodschappen" i.p.v. de groepsnaam
// "Privé kosten algemeen"), zodat de vraag na het kiezen precies noemt wat je koos (Boska 15-11).
export function keuzeLabel(category) {
  for (const g of keuzeGroepen(category)) {
    const o = g.opties.find((x) => x.value === category);
    if (o) return o.label;
  }
  return displayCategory(category);
}
// Welke optie hoort bij de huidige categorie (voor privé-algemeen: de standaardsoort van die groep).
export function keuzeWaarde(category) {
  return category; // beide-V10R9 — elke soort heeft een eigen optie
}

// Keuzes voor het subtype-keuzeveld.
export function subtypeChoicesFor(mainCategory) {
  if (_cp) return _cp.keuzes(mainCategory);
  const fijn = subtypesForMainCategory(mainCategory).filter((c) => categorieZichtbaar(c));
  if (mainCategory === "Privé") {
    return sortNl(_toonFijn ? CATEGORY_ORDER.filter((c) => mainCategoryOf(c) === "Privé") : PRIVE_KEUZE);
  }
  if (_toonFijn) return sortNl(fijn);
  return sortNl([...new Set(fijn.map((c) => FIJN_NAAR_WEERGAVE[c] || c))]);
}

// Welke opgeslagen (fijne) categorie hoort bij een gekozen weergavenaam? Behoort de huidige categorie
// al tot die groep, dan blijft die staan; anders de tegenhanger (zakelijk ↔ privé) of de standaardsoort.
export function storedCategoryForChoice(choice, currentCategory) {
  if (_cp) return _cp.opgeslagenVoorKeuze(choice);
  if (_toonFijn) return choice;
  if (displayCategory(currentCategory) === choice) return currentCategory;
  // V77 — zakelijke tegenhanger (bijv. "Energie-water" of "Huur (deels zakelijk)") → de privé-soort die erbij hoort.
  const basis = String(currentCategory || "").replace(/ \(deels zakelijk\)$/, "");
  const tegenhanger = SPLIT_CATEGORY_NAMES[basis];
  if (tegenhanger && displayCategory(tegenhanger) === choice) return tegenhanger;
  return STANDAARD_FIJN[choice] || choice;
}

// V77 — categorie na wisselen van hoofdcategorie: naar "Privé" houdt de privé-tegenhanger van de huidige
// zakelijke categorie (Energie-water → Prive - energie-water, Huur → Prive - huur, ...), anders de standaardsoort.
export function categoryForMainChange(mainName, currentCategory) {
  if (_cp) return _cp.standaard[mainName] || currentCategory;
  if (mainName === "Privé") {
    const basis = String(currentCategory || "").replace(/ \(deels zakelijk\)$/, "");
    if (SPLIT_CATEGORY_NAMES[basis]) return SPLIT_CATEGORY_NAMES[basis];
  }
  return MAIN_CATEGORY_DEFAULT_SUBTYPE[mainName] || currentCategory;
}

// Fijne soorten voor het kleine extra keuzeveld naast een samengevoegde keuze (huur / energie-water / …).
export function soortenVoor(category) {
  if (_cp) return null;
  if (_toonFijn) return null;
  const w = FIJN_NAAR_WEERGAVE[category];
  if (!w || GEEN_SOORT.has(w)) return null;
  const leden = CATEGORIE_GROEPEN[w];
  return leden.length > 1 ? sortNl(leden, (o) => o.label) : null;
}

for (const [naam, leden] of Object.entries(ZAK_GROEPEN)) {
  CATEGORY_COLOR[naam] = CATEGORY_COLOR[leden[0].key] || "bg-slate-200 text-slate-700";
}
CATEGORY_COLOR[PRIVE_WONEN] = CATEGORY_COLOR["Privé - huur"] || "bg-stone-200 text-stone-800";
CATEGORY_COLOR[PRIVE_TELECOM] = CATEGORY_COLOR["Privé - mobiel"] || "bg-stone-200 text-stone-800";
CATEGORY_COLOR[PRIVE_VERZEKERINGEN] = CATEGORY_COLOR["Verzekeringen"] || "bg-teal-100 text-teal-800";
CATEGORY_COLOR[PRIVE_ALGEMEEN] = CATEGORY_COLOR["Privé: overig"] || "bg-stone-100 text-stone-700";

// V89 — voor de instellingenpanelen (BTW-tarieven, vast/variabel, zoekwoorden): zet een lijst fijne
// categorieën om in blokken per weergavenaam. Blokken met één lid blijven gewoon een rij; blokken met meer
// leden kunnen onder één kopregel worden ingeklapt. De instelling blijft per fijne soort.
export function groepeerPerWeergave(fijneNamen) {
  if (_cp) return fijneNamen.map((c) => ({ naam: c, leden: [c], groep: false }));
  const blokken = [];
  const index = {};
  for (const c of fijneNamen) {
    const d = FIJN_NAAR_WEERGAVE[c];
    if (!d) { blokken.push({ naam: c, leden: [c], groep: false }); continue; }
    if (!(d in index)) { index[d] = blokken.length; blokken.push({ naam: d, leden: [], groep: true }); }
    blokken[index[d]].leden.push(c);
  }
  return blokken.map((b) => (b.groep && b.leden.length === 1 ? { naam: b.leden[0], leden: b.leden, groep: false } : b));
}

// beide-V10R6 — oude categorie → nieuwe categorieën die samen haar plek innemen (percentage, btw-tarief, vaste last).
export const TELECOM_SPLITSING = {
  "Zakelijk mobiel/internet": ["Zakelijk mobiel", "Zakelijk internet/TV"],
  "Privé - mobiel/internet": ["Privé - mobiel", "Privé - internet/TV"],
};
export const INTERNET_TV = /ziggo|xs4all|delta fiber|caiw|solcon|online\.nl|glasvezel|eurofiber|brightfiber|freedom internet|canal ?digitaal|m7 group|fiber nederland|kabelnoord|trined|jonaz|\binternet\b|\btv\b|televisie/i;

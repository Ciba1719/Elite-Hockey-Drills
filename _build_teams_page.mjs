// _build_teams_page.mjs — the team offer page for coaches and clubs (2026-12-05).
// One team is 15 to 20 yearly plans in one sale: a coach asks for a team price,
// the owner answers with the total and how to pay, each player signs in to the
// app with their email and gets a year switched on.
//
// Builds teams.html + cs|sv|de|fi|ru/teams.html from the texts below (not through
// the _ru_work segment pipeline). Served at /teams and /<lang>/teams.
// The form posts to netlify/functions/team-enquiry.mjs (/api/team-enquiry).
//   node _build_teams_page.mjs            pages only
//   node _build_teams_page.mjs --links    pages + footer link on the six homepages + sitemap entry
//
// THE PRICE is TEAM_PRICE below (per player, per year) and MIN_PLAYERS. Change
// the numbers there and run the script again; nothing else holds a price.
import fs from 'node:fs';
import path from 'node:path';

const LANGS = ['en', 'cs', 'sv', 'de', 'fi', 'ru'];
const NAMES = { en: 'English', cs: 'Čeština', sv: 'Svenska', de: 'Deutsch', fi: 'Suomi', ru: 'Русский' };
const pagePath = (l) => (l === 'en' ? '/teams' : `/${l}/teams`);
const appLink = (l) => (l === 'en' ? '/app?src=teams' : `/${l}/app.html?src=teams`);
const privacyLink = (l) => (l === 'en' ? '/privacy.html' : `/${l}/privacy.html`);
const homeLink = (l) => (l === 'en' ? '/' : `/${l}/`);
const shot = (name, l) => `/assets/app/${name}${['cs', 'sv', 'de', 'fi'].includes(l) ? `-${l}` : ''}.webp`;
const EMAIL = 'coach@elitehockeydrills.com';

// ── The offer ────────────────────────────────────────────────────────────────
const MIN_PLAYERS = 10;
const DEFAULT_PLAYERS = 18;
// Per player, per year, in the currency each language's homepage uses.
const TEAM_PRICE = { en: 59, cs: 1590, sv: 749, de: 59, fi: 59, ru: 59 };
// What one player pays in the app for a year (as each homepage states it).
const YEAR_PRICE = { en: '$99.90', cs: '2 790 Kč', sv: '1 295 kr', de: '99,90 €', fi: '99,90 €', ru: '$99.90' };
const MONEY = {
  en: { pre: '$', suf: '', th: ',' },
  cs: { pre: '', suf: ' Kč', th: ' ' },
  sv: { pre: '', suf: ' kr', th: ' ' },
  de: { pre: '', suf: ' €', th: '.' },
  fi: { pre: '', suf: ' €', th: ' ' },
  ru: { pre: '$', suf: '', th: ',' },
};
const money = (n, l) => MONEY[l].pre + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, MONEY[l].th) + MONEY[l].suf;

const T = {
  en: {
    title: 'Team plans for coaches and clubs — Elite Hockey Drills',
    desc: 'Off-ice training for your whole hockey team: every player gets a personal program on video, planned around your practices and games. One price per player, one payment for the club.',
    kicker: 'For coaches and clubs',
    h1: 'Off-ice training for your whole team. Already planned.',
    lead: 'Every player gets their own program in the Elite Hockey Drills app: strength, speed and conditioning for their age and position, built around your practices and games. Made by Coach David Ciboch, M.Ed. Sport Science and former UAE national-team coach.',
    ctaTop: 'Get a team price',
    shotProgram: 'A player’s week in the Elite Hockey Drills app',
    shotTraining: 'A workout screen with the demo video, sets and reps',
    playersH: 'What every player gets',
    players: [
      'Their own program for their age, position and week: 2 to 5 sessions around your practices and games, with lighter weeks built in.',
      'A demo video for every exercise (390+), so they train right when you are not in the room.',
      'Training that fits their age. Players 14 and under use bodyweight and light equipment only, never barbells.',
      'Tests and personal records they can show you.',
      'Works at home, outside or in a gym, with the equipment each player has.',
    ],
    coachH: 'What you get as a coach',
    coach: [
      'Your off-ice plan is done. No programs to write, no videos to hunt for.',
      'Your own access is free with the team plan.',
      'A short start message to forward to players and parents.',
      'One contact: Coach David answers your questions himself.',
    ],
    priceH: 'Team price',
    priceLine: '{team} per player for a full year',
    priceCompare: 'The same app costs {year} a year for a single player.',
    terms: [
      'From {min} players.',
      'One payment for the whole team, with a receipt for the club.',
      'Coaches are free.',
      'Every player uses the app on their own phone, iOS or Android.',
    ],
    calcLabel: 'Number of players',
    calcResult: '{n} players × {team} = {total} for the year',
    calcMin: 'Team plans start at {min} players.',
    howH: 'How it works',
    how: [
      'Send the form below: your team, the age group and how many players.',
      'Coach David replies by email within two working days with your total and how to pay.',
      'Players install the app and sign in with their email.',
      'We switch on a full year for every player on your list.',
    ],
    tryH: 'Want to see it first?',
    try: 'Start the free week in the app and go through a session yourself.',
    tryCta: 'Get the app',
    faqH: 'Good to know',
    faq: [
      ['How young can players be?', 'The app has programs from age 9 to 40+. For players under 13, a parent sets up the app with them.'],
      ['Which languages?', 'English, Czech, German, Swedish, Finnish, Spanish and Russian. Each player picks their own.'],
      ['What if a new player joins?', 'Write to us. New players can be added at any time for the same price per player.'],
      ['Can I see what my players do?', 'Each player has their sessions, tests and records in their own app and can show you. A coach view of the whole team does not exist yet.'],
    ],
    formH: 'Get your team price',
    formLead: 'Takes a minute. No payment now.',
    f: { name: 'Your name', email: 'Email', team: 'Team or club', age: 'Age group', players: 'Number of players', country: 'Country', message: 'Anything we should know? (optional)' },
    ages: { u11: 'Up to 11', u14: '12 to 14', u18: '15 to 18', adult: 'Adults', mixed: 'Several groups' },
    send: 'Send request',
    note: 'We reply by email. By sending, you agree to receive emails about your request and training emails from Elite Hockey Drills. You can unsubscribe anytime.',
    okH: 'Request sent',
    ok: 'Thank you. Coach David will reply to {email} within two working days.',
    err: 'That did not go through. Please write to {email} instead.',
    errEmail: 'Please enter a valid email address.',
    errTeam: 'Please enter your team or club.',
    errPlayers: 'Please enter the number of players.',
    contactH: 'Questions?',
    contact: 'Write to Coach David: {email}',
    privacyLink: 'Privacy policy',
    langs: 'Languages',
    footerLink: 'For Coaches & Clubs',
  },
  cs: {
    title: 'Týmové plány pro trenéry a kluby — Elite Hockey Drills',
    desc: 'Suchá příprava pro celý hokejový tým: každý hráč dostane vlastní program s videi, naplánovaný kolem vašich tréninků a zápasů. Jedna cena za hráče, jedna platba za klub.',
    kicker: 'Pro trenéry a kluby',
    h1: 'Suchá příprava pro celý tým. Už naplánovaná.',
    lead: 'Každý hráč dostane v aplikaci Elite Hockey Drills vlastní program: sílu, rychlost a kondici podle věku a pozice, postavené kolem vašich tréninků na ledě a zápasů. Aplikaci postavil trenér David Ciboch, M.Ed. sportovní vědy a bývalý trenér reprezentace SAE.',
    ctaTop: 'Zjistit cenu pro tým',
    shotProgram: 'Týden hráče v aplikaci Elite Hockey Drills',
    shotTraining: 'Obrazovka tréninku s videem, sériemi a opakováními',
    playersH: 'Co dostane každý hráč',
    players: [
      'Vlastní program podle věku, pozice a týdne: 2 až 5 tréninků kolem ledu a zápasů, s lehčími týdny v plánu.',
      'Video ke každému cviku (390+), aby cvičil správně, i když u toho nejste.',
      'Trénink přiměřený věku. Hráči do 14 let cvičí jen s vlastní vahou a lehkými pomůckami, nikdy s činkou.',
      'Testy a osobní rekordy, které vám může ukázat.',
      'Funguje doma, venku i v posilovně, s vybavením, které hráč má.',
    ],
    coachH: 'Co získáte jako trenér',
    coach: [
      'Suchou přípravu máte hotovou. Žádné psaní programů, žádné hledání videí.',
      'Váš vlastní přístup je v týmovém plánu zdarma.',
      'Krátkou úvodní zprávu, kterou přepošlete hráčům a rodičům.',
      'Jeden kontakt: na otázky vám odpovídá trenér David osobně.',
    ],
    priceH: 'Cena pro tým',
    priceLine: '{team} za hráče na celý rok',
    priceCompare: 'Jednotlivý hráč platí za stejnou aplikaci {year} ročně.',
    terms: [
      'Od {min} hráčů.',
      'Jedna platba za celý tým, s dokladem pro klub.',
      'Trenéři zdarma.',
      'Každý hráč používá aplikaci na vlastním telefonu, iOS nebo Android.',
    ],
    calcLabel: 'Počet hráčů',
    calcResult: '{n} hráčů × {team} = {total} za rok',
    calcMin: 'Týmové plány začínají na {min} hráčích.',
    howH: 'Jak to funguje',
    how: [
      'Pošlete formulář níže: tým, věkovou kategorii a počet hráčů.',
      'Trenér David vám do dvou pracovních dnů odpoví e-mailem s celkovou cenou a způsobem platby.',
      'Hráči si nainstalují aplikaci a přihlásí se svým e-mailem.',
      'Každému hráči ze seznamu zapneme přístup na celý rok.',
    ],
    tryH: 'Chcete si to nejdřív prohlédnout?',
    try: 'Spusťte si v aplikaci týden zdarma a projděte si jeden trénink sami.',
    tryCta: 'Stáhnout aplikaci',
    faqH: 'Dobré vědět',
    faq: [
      ['Od kolika let?', 'Aplikace má programy od 9 do 40+ let. Hráčům mladším 13 let nastaví aplikaci rodič spolu s nimi.'],
      ['V jakých jazycích?', 'Česky, anglicky, německy, švédsky, finsky, španělsky a rusky. Každý hráč si vybere svůj.'],
      ['Co když přibude nový hráč?', 'Napište nám. Nové hráče přidáme kdykoli za stejnou cenu za hráče.'],
      ['Uvidím, co hráči dělají?', 'Každý hráč má tréninky, testy a rekordy ve své aplikaci a může vám je ukázat. Trenérský přehled celého týmu zatím neexistuje.'],
    ],
    formH: 'Zjistěte cenu pro váš tým',
    formLead: 'Zabere to minutu. Teď nic neplatíte.',
    f: { name: 'Vaše jméno', email: 'E-mail', team: 'Tým nebo klub', age: 'Věková kategorie', players: 'Počet hráčů', country: 'Země', message: 'Chcete nám něco napsat? (nepovinné)' },
    ages: { u11: 'Do 11 let', u14: '12 až 14 let', u18: '15 až 18 let', adult: 'Dospělí', mixed: 'Více kategorií' },
    send: 'Odeslat poptávku',
    note: 'Odpovíme e-mailem. Odesláním souhlasíte se zasíláním e-mailů k vaší poptávce a tréninkových e-mailů od Elite Hockey Drills. Odhlásit se můžete kdykoli.',
    okH: 'Poptávka odeslána',
    ok: 'Děkujeme. Trenér David odpoví na {email} do dvou pracovních dnů.',
    err: 'Odeslání se nepovedlo. Napište nám prosím na {email}.',
    errEmail: 'Zadejte prosím platný e-mail.',
    errTeam: 'Zadejte prosím tým nebo klub.',
    errPlayers: 'Zadejte prosím počet hráčů.',
    contactH: 'Máte otázky?',
    contact: 'Napište trenérovi Davidovi: {email}',
    privacyLink: 'Zásady ochrany osobních údajů',
    langs: 'Jazyky',
    footerLink: 'Pro trenéry a kluby',
  },
  sv: {
    title: 'Lagpaket för tränare och klubbar — Elite Hockey Drills',
    desc: 'Barmarksträning för hela hockeylaget: varje spelare får ett eget program med video, planerat runt era isträningar och matcher. Ett pris per spelare, en betalning för klubben.',
    kicker: 'För tränare och klubbar',
    h1: 'Barmarksträning för hela laget. Redan planerad.',
    lead: 'Varje spelare får ett eget program i appen Elite Hockey Drills: styrka, snabbhet och kondition för sin ålder och position, byggt runt era isträningar och matcher. Appen är byggd av tränaren David Ciboch, M.Ed. i idrottsvetenskap och tidigare förbundskapten för Förenade Arabemiratens landslag.',
    ctaTop: 'Få ett lagpris',
    shotProgram: 'En spelares vecka i appen Elite Hockey Drills',
    shotTraining: 'Träningsskärmen med demovideo, set och repetitioner',
    playersH: 'Det här får varje spelare',
    players: [
      'Ett eget program för sin ålder, position och vecka: 2 till 5 pass runt isträningar och matcher, med lättare veckor inplanerade.',
      'En demovideo för varje övning (390+), så att de gör rätt även när du inte är där.',
      'Träning som passar åldern. Spelare som är 14 år eller yngre tränar bara med kroppsvikt och lätt utrustning, aldrig med skivstång.',
      'Tester och personbästan som de kan visa dig.',
      'Fungerar hemma, ute eller på gym, med den utrustning spelaren har.',
    ],
    coachH: 'Det här får du som tränare',
    coach: [
      'Barmarksplanen är klar. Inga program att skriva, inga videor att leta efter.',
      'Din egen åtkomst ingår gratis i lagpaketet.',
      'Ett kort startmeddelande att skicka vidare till spelare och föräldrar.',
      'En kontakt: tränaren David svarar själv på dina frågor.',
    ],
    priceH: 'Lagpris',
    priceLine: '{team} per spelare för ett helt år',
    priceCompare: 'Samma app kostar {year} per år för en enskild spelare.',
    terms: [
      'Från {min} spelare.',
      'En betalning för hela laget, med kvitto till klubben.',
      'Tränare ingår gratis.',
      'Varje spelare använder appen i sin egen telefon, iOS eller Android.',
    ],
    calcLabel: 'Antal spelare',
    calcResult: '{n} spelare × {team} = {total} för året',
    calcMin: 'Lagpaket börjar vid {min} spelare.',
    howH: 'Så fungerar det',
    how: [
      'Skicka formuläret nedan: lag, åldersgrupp och antal spelare.',
      'Tränaren David svarar via e-post inom två arbetsdagar med totalpriset och hur ni betalar.',
      'Spelarna installerar appen och loggar in med sin e-postadress.',
      'Vi aktiverar ett helt år för varje spelare på din lista.',
    ],
    tryH: 'Vill du se den först?',
    try: 'Starta gratisveckan i appen och gå igenom ett pass själv.',
    tryCta: 'Hämta appen',
    faqH: 'Bra att veta',
    faq: [
      ['Hur unga kan spelarna vara?', 'Appen har program från 9 år till 40+. För spelare under 13 år gör en förälder inställningarna tillsammans med dem.'],
      ['Vilka språk?', 'Svenska, engelska, tjeckiska, tyska, finska, spanska och ryska. Varje spelare väljer själv.'],
      ['Om en ny spelare kommer till?', 'Skriv till oss. Nya spelare läggs till när som helst till samma pris per spelare.'],
      ['Kan jag se vad spelarna gör?', 'Varje spelare har sina pass, tester och rekord i sin egen app och kan visa dig. En tränarvy för hela laget finns inte ännu.'],
    ],
    formH: 'Få ditt lagpris',
    formLead: 'Det tar en minut. Ingen betalning nu.',
    f: { name: 'Ditt namn', email: 'E-post', team: 'Lag eller klubb', age: 'Åldersgrupp', players: 'Antal spelare', country: 'Land', message: 'Något vi bör veta? (valfritt)' },
    ages: { u11: 'Upp till 11 år', u14: '12 till 14 år', u18: '15 till 18 år', adult: 'Vuxna', mixed: 'Flera grupper' },
    send: 'Skicka förfrågan',
    note: 'Vi svarar via e-post. Genom att skicka godkänner du att få e-post om din förfrågan och träningsmejl från Elite Hockey Drills. Du kan avsluta när som helst.',
    okH: 'Förfrågan skickad',
    ok: 'Tack. Tränaren David svarar till {email} inom två arbetsdagar.',
    err: 'Det gick inte att skicka. Skriv till {email} i stället.',
    errEmail: 'Ange en giltig e-postadress.',
    errTeam: 'Ange lag eller klubb.',
    errPlayers: 'Ange antal spelare.',
    contactH: 'Frågor?',
    contact: 'Skriv till tränaren David: {email}',
    privacyLink: 'Integritetspolicy',
    langs: 'Språk',
    footerLink: 'För tränare och klubbar',
  },
  de: {
    title: 'Team-Pakete für Trainer und Vereine — Elite Hockey Drills',
    desc: 'Off-Ice-Training für das ganze Eishockeyteam: Jeder Spieler bekommt ein eigenes Programm mit Videos, geplant um Ihr Eistraining und Ihre Spiele. Ein Preis pro Spieler, eine Zahlung für den Verein.',
    kicker: 'Für Trainer und Vereine',
    h1: 'Off-Ice-Training für das ganze Team. Fertig geplant.',
    lead: 'Jeder Spieler bekommt in der App Elite Hockey Drills sein eigenes Programm: Kraft, Schnelligkeit und Kondition für sein Alter und seine Position, geplant um Ihr Eistraining und Ihre Spiele. Entwickelt von Coach David Ciboch, M.Ed. Sportwissenschaft und früherer Nationaltrainer der VAE.',
    ctaTop: 'Teampreis anfragen',
    shotProgram: 'Die Woche eines Spielers in der App Elite Hockey Drills',
    shotTraining: 'Trainingsbildschirm mit Demovideo, Sätzen und Wiederholungen',
    playersH: 'Das bekommt jeder Spieler',
    players: [
      'Ein eigenes Programm für Alter, Position und Woche: 2 bis 5 Einheiten rund um Eistraining und Spiele, mit eingeplanten leichteren Wochen.',
      'Ein Demovideo zu jeder Übung (390+), damit sie auch ohne Sie richtig ausgeführt wird.',
      'Training, das zum Alter passt. Spieler bis 14 Jahre trainieren nur mit Körpergewicht und leichtem Material, nie mit der Langhantel.',
      'Tests und Bestleistungen, die er Ihnen zeigen kann.',
      'Funktioniert zu Hause, draußen oder im Kraftraum, mit dem Material, das der Spieler hat.',
    ],
    coachH: 'Das bekommen Sie als Trainer',
    coach: [
      'Ihr Off-Ice-Plan steht. Keine Programme schreiben, keine Videos suchen.',
      'Ihr eigener Zugang ist im Team-Paket gratis.',
      'Eine kurze Startnachricht zum Weiterleiten an Spieler und Eltern.',
      'Ein Ansprechpartner: Coach David beantwortet Ihre Fragen selbst.',
    ],
    priceH: 'Teampreis',
    priceLine: '{team} pro Spieler für ein ganzes Jahr',
    priceCompare: 'Für einen einzelnen Spieler kostet dieselbe App {year} im Jahr.',
    terms: [
      'Ab {min} Spielern.',
      'Eine Zahlung für das ganze Team, mit Beleg für den Verein.',
      'Trainer sind gratis dabei.',
      'Jeder Spieler nutzt die App auf dem eigenen Handy, iOS oder Android.',
    ],
    calcLabel: 'Anzahl Spieler',
    calcResult: '{n} Spieler × {team} = {total} für das Jahr',
    calcMin: 'Team-Pakete gibt es ab {min} Spielern.',
    howH: 'So funktioniert es',
    how: [
      'Senden Sie das Formular unten: Team, Altersgruppe und Anzahl der Spieler.',
      'Coach David antwortet innerhalb von zwei Werktagen per E-Mail mit dem Gesamtpreis und der Zahlungsart.',
      'Die Spieler installieren die App und melden sich mit ihrer E-Mail-Adresse an.',
      'Wir schalten für jeden Spieler auf Ihrer Liste ein ganzes Jahr frei.',
    ],
    tryH: 'Erst ansehen?',
    try: 'Starten Sie die Gratiswoche in der App und gehen Sie selbst eine Einheit durch.',
    tryCta: 'App holen',
    faqH: 'Gut zu wissen',
    faq: [
      ['Ab welchem Alter?', 'Die App hat Programme von 9 bis 40+ Jahren. Bei Spielern unter 13 Jahren richtet ein Elternteil die App mit ihnen ein.'],
      ['Welche Sprachen?', 'Deutsch, Englisch, Tschechisch, Schwedisch, Finnisch, Spanisch und Russisch. Jeder Spieler wählt seine eigene.'],
      ['Was, wenn ein Spieler dazukommt?', 'Schreiben Sie uns. Neue Spieler kommen jederzeit zum selben Preis pro Spieler dazu.'],
      ['Sehe ich, was meine Spieler machen?', 'Jeder Spieler hat seine Einheiten, Tests und Bestleistungen in der eigenen App und kann sie Ihnen zeigen. Eine Trainer-Übersicht für das ganze Team gibt es noch nicht.'],
    ],
    formH: 'Teampreis anfragen',
    formLead: 'Dauert eine Minute. Jetzt keine Zahlung.',
    f: { name: 'Ihr Name', email: 'E-Mail', team: 'Team oder Verein', age: 'Altersgruppe', players: 'Anzahl Spieler', country: 'Land', message: 'Sollen wir noch etwas wissen? (optional)' },
    ages: { u11: 'Bis 11 Jahre', u14: '12 bis 14 Jahre', u18: '15 bis 18 Jahre', adult: 'Erwachsene', mixed: 'Mehrere Gruppen' },
    send: 'Anfrage senden',
    note: 'Wir antworten per E-Mail. Mit dem Senden stimmen Sie zu, E-Mails zu Ihrer Anfrage und Trainings-E-Mails von Elite Hockey Drills zu erhalten. Abmelden ist jederzeit möglich.',
    okH: 'Anfrage gesendet',
    ok: 'Danke. Coach David antwortet innerhalb von zwei Werktagen an {email}.',
    err: 'Das hat nicht geklappt. Bitte schreiben Sie an {email}.',
    errEmail: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
    errTeam: 'Bitte geben Sie Team oder Verein an.',
    errPlayers: 'Bitte geben Sie die Anzahl der Spieler an.',
    contactH: 'Fragen?',
    contact: 'Schreiben Sie Coach David: {email}',
    privacyLink: 'Datenschutzerklärung',
    langs: 'Sprachen',
    footerLink: 'Für Trainer und Vereine',
  },
  fi: {
    title: 'Joukkuepaketit valmentajille ja seuroille — Elite Hockey Drills',
    desc: 'Oheisharjoittelu koko jääkiekkojoukkueelle: jokainen pelaaja saa oman ohjelman videoineen, suunniteltuna jäätreenienne ja pelienne ympärille. Yksi hinta per pelaaja, yksi maksu seuralle.',
    kicker: 'Valmentajille ja seuroille',
    h1: 'Oheisharjoittelu koko joukkueelle. Valmiiksi suunniteltuna.',
    lead: 'Jokainen pelaaja saa Elite Hockey Drills -sovelluksessa oman ohjelman: voimaa, nopeutta ja kuntoa iän ja pelipaikan mukaan, rakennettuna jäätreenienne ja pelienne ympärille. Sovelluksen on tehnyt valmentaja David Ciboch, liikuntatieteiden maisteri (M.Ed.) ja Arabiemiirikuntien maajoukkueen entinen valmentaja.',
    ctaTop: 'Pyydä joukkuehinta',
    shotProgram: 'Pelaajan viikko Elite Hockey Drills -sovelluksessa',
    shotTraining: 'Treeninäkymä, jossa demovideo, sarjat ja toistot',
    playersH: 'Mitä jokainen pelaaja saa',
    players: [
      'Oman ohjelman iän, pelipaikan ja viikon mukaan: 2–5 treeniä jäätreenien ja pelien ympärillä, kevyemmät viikot valmiiksi suunniteltuna.',
      'Demovideon jokaisesta liikkeestä (390+), jotta tekniikka on kunnossa silloinkin, kun et ole paikalla.',
      'Ikään sopivaa harjoittelua. Enintään 14-vuotiaat treenaavat vain kehonpainolla ja kevyillä välineillä, ei koskaan levytangolla.',
      'Testit ja ennätykset, jotka hän voi näyttää sinulle.',
      'Toimii kotona, ulkona tai salilla, niillä välineillä, jotka pelaajalla on.',
    ],
    coachH: 'Mitä saat valmentajana',
    coach: [
      'Oheisharjoittelun suunnitelma on valmis. Ei ohjelmien kirjoittamista, ei videoiden etsimistä.',
      'Oma käyttöoikeutesi kuuluu joukkuepakettiin ilmaiseksi.',
      'Lyhyen aloitusviestin, jonka voit välittää pelaajille ja vanhemmille.',
      'Yksi yhteyshenkilö: valmentaja David vastaa kysymyksiisi itse.',
    ],
    priceH: 'Joukkuehinta',
    priceLine: '{team} per pelaaja koko vuodeksi',
    priceCompare: 'Yksittäiselle pelaajalle sama sovellus maksaa {year} vuodessa.',
    terms: [
      'Alkaen {min} pelaajasta.',
      'Yksi maksu koko joukkueesta, kuitti seuralle.',
      'Valmentajat ilmaiseksi.',
      'Jokainen pelaaja käyttää sovellusta omassa puhelimessaan, iOS tai Android.',
    ],
    calcLabel: 'Pelaajien määrä',
    calcResult: '{n} pelaajaa × {team} = {total} vuodessa',
    calcMin: 'Joukkuepaketit alkavat {min} pelaajasta.',
    howH: 'Näin se toimii',
    how: [
      'Lähetä alla oleva lomake: joukkue, ikäluokka ja pelaajien määrä.',
      'Valmentaja David vastaa sähköpostilla kahden arkipäivän kuluessa ja kertoo kokonaishinnan ja maksutavan.',
      'Pelaajat asentavat sovelluksen ja kirjautuvat sähköpostiosoitteellaan.',
      'Avaamme koko vuoden käyttöoikeuden jokaiselle listasi pelaajalle.',
    ],
    tryH: 'Haluatko nähdä sen ensin?',
    try: 'Aloita ilmainen viikko sovelluksessa ja käy yksi treeni itse läpi.',
    tryCta: 'Lataa sovellus',
    faqH: 'Hyvä tietää',
    faq: [
      ['Kuinka nuoria pelaajat voivat olla?', 'Sovelluksessa on ohjelmat 9-vuotiaista yli 40-vuotiaisiin. Alle 13-vuotiaan kanssa sovelluksen ottaa käyttöön vanhempi.'],
      ['Millä kielillä?', 'Suomeksi, englanniksi, tšekiksi, saksaksi, ruotsiksi, espanjaksi ja venäjäksi. Jokainen pelaaja valitsee omansa.'],
      ['Entä jos joukkueeseen tulee uusi pelaaja?', 'Kirjoita meille. Uudet pelaajat lisätään milloin tahansa samalla pelaajakohtaisella hinnalla.'],
      ['Näenkö, mitä pelaajat tekevät?', 'Jokaisella pelaajalla on treenit, testit ja ennätykset omassa sovelluksessaan, ja hän voi näyttää ne sinulle. Koko joukkueen valmentajanäkymää ei vielä ole.'],
    ],
    formH: 'Pyydä joukkuehinta',
    formLead: 'Vie minuutin. Ei maksua nyt.',
    f: { name: 'Nimesi', email: 'Sähköposti', team: 'Joukkue tai seura', age: 'Ikäluokka', players: 'Pelaajien määrä', country: 'Maa', message: 'Jotain, mitä meidän pitäisi tietää? (valinnainen)' },
    ages: { u11: 'Enintään 11 v', u14: '12–14 v', u18: '15–18 v', adult: 'Aikuiset', mixed: 'Useita ikäluokkia' },
    send: 'Lähetä pyyntö',
    note: 'Vastaamme sähköpostilla. Lähettämällä hyväksyt, että saat pyyntöäsi koskevia sähköposteja ja harjoitteluaiheisia sähköposteja Elite Hockey Drillsiltä. Voit perua tilauksen milloin tahansa.',
    okH: 'Pyyntö lähetetty',
    ok: 'Kiitos. Valmentaja David vastaa osoitteeseen {email} kahden arkipäivän kuluessa.',
    err: 'Lähetys ei onnistunut. Kirjoita meille osoitteeseen {email}.',
    errEmail: 'Anna kelvollinen sähköpostiosoite.',
    errTeam: 'Anna joukkue tai seura.',
    errPlayers: 'Anna pelaajien määrä.',
    contactH: 'Kysyttävää?',
    contact: 'Kirjoita valmentaja Davidille: {email}',
    privacyLink: 'Tietosuojaseloste',
    langs: 'Kielet',
    footerLink: 'Valmentajille ja seuroille',
  },
  ru: {
    title: 'Командные планы для тренеров и клубов — Elite Hockey Drills',
    desc: 'Тренировки вне льда для всей хоккейной команды: каждый игрок получает свою программу с видео, спланированную вокруг ваших тренировок на льду и игр. Одна цена за игрока, один платёж за клуб.',
    kicker: 'Для тренеров и клубов',
    h1: 'Тренировки вне льда для всей команды. Уже спланированы.',
    lead: 'Каждый игрок получает в приложении Elite Hockey Drills свою программу: сила, скорость и выносливость под его возраст и позицию, выстроенные вокруг ваших тренировок на льду и игр. Приложение создал тренер Давид Цибох, магистр спортивной науки (M.Ed.) и бывший тренер сборной ОАЭ.',
    ctaTop: 'Узнать цену для команды',
    shotProgram: 'Неделя игрока в приложении Elite Hockey Drills',
    shotTraining: 'Экран тренировки с демовидео, подходами и повторами',
    playersH: 'Что получает каждый игрок',
    players: [
      'Свою программу под возраст, позицию и неделю: от 2 до 5 тренировок вокруг льда и игр, с запланированными лёгкими неделями.',
      'Видео к каждому упражнению (390+), чтобы он выполнял всё правильно, даже когда вас нет рядом.',
      'Тренировки по возрасту. Игроки 14 лет и младше занимаются только с собственным весом и лёгким инвентарём, никогда со штангой.',
      'Тесты и личные рекорды, которые он может вам показать.',
      'Подходит для дома, улицы и зала, с тем инвентарём, который есть у игрока.',
    ],
    coachH: 'Что получаете вы как тренер',
    coach: [
      'План вне льда готов. Не нужно писать программы и искать видео.',
      'Ваш собственный доступ входит в командный план бесплатно.',
      'Короткое стартовое сообщение, которое можно переслать игрокам и родителям.',
      'Один контакт: на ваши вопросы отвечает тренер Давид лично.',
    ],
    priceH: 'Цена для команды',
    priceLine: '{team} за игрока на целый год',
    priceCompare: 'Для одного игрока то же приложение стоит {year} в год.',
    terms: [
      'От {min} игроков.',
      'Один платёж за всю команду, с чеком для клуба.',
      'Тренерам бесплатно.',
      'Каждый игрок пользуется приложением на своём телефоне, iOS или Android.',
    ],
    calcLabel: 'Количество игроков',
    calcResult: 'Игроков: {n} × {team} = {total} за год',
    calcMin: 'Командные планы начинаются от {min} игроков.',
    howH: 'Как это работает',
    how: [
      'Отправьте форму ниже: команда, возрастная группа и число игроков.',
      'Тренер Давид ответит по электронной почте в течение двух рабочих дней: общая сумма и способ оплаты.',
      'Игроки устанавливают приложение и входят по своему адресу электронной почты.',
      'Мы открываем доступ на целый год каждому игроку из вашего списка.',
    ],
    tryH: 'Хотите сначала посмотреть?',
    try: 'Начните бесплатную неделю в приложении и пройдите одну тренировку сами.',
    tryCta: 'Скачать приложение',
    faqH: 'Полезно знать',
    faq: [
      ['С какого возраста?', 'В приложении есть программы от 9 до 40+ лет. Игрокам младше 13 лет приложение настраивает родитель вместе с ними.'],
      ['На каких языках?', 'Русский, английский, чешский, немецкий, шведский, финский и испанский. Каждый игрок выбирает свой.'],
      ['Что, если придёт новый игрок?', 'Напишите нам. Новых игроков добавляем в любой момент по той же цене за игрока.'],
      ['Увижу ли я, что делают игроки?', 'У каждого игрока тренировки, тесты и рекорды в его приложении, и он может показать их вам. Тренерского обзора всей команды пока нет.'],
    ],
    formH: 'Узнайте цену для вашей команды',
    formLead: 'Займёт минуту. Сейчас ничего платить не нужно.',
    f: { name: 'Ваше имя', email: 'Эл. почта', team: 'Команда или клуб', age: 'Возрастная группа', players: 'Количество игроков', country: 'Страна', message: 'Что нам стоит знать? (необязательно)' },
    ages: { u11: 'До 11 лет', u14: '12–14 лет', u18: '15–18 лет', adult: 'Взрослые', mixed: 'Несколько групп' },
    send: 'Отправить заявку',
    note: 'Мы ответим по электронной почте. Отправляя форму, вы соглашаетесь получать письма по вашей заявке и письма о тренировках от Elite Hockey Drills. Отписаться можно в любой момент.',
    okH: 'Заявка отправлена',
    ok: 'Спасибо. Тренер Давид ответит на {email} в течение двух рабочих дней.',
    err: 'Не получилось отправить. Напишите нам на {email}.',
    errEmail: 'Введите действительный адрес электронной почты.',
    errTeam: 'Укажите команду или клуб.',
    errPlayers: 'Укажите количество игроков.',
    contactH: 'Есть вопросы?',
    contact: 'Напишите тренеру Давиду: {email}',
    privacyLink: 'Политика конфиденциальности',
    langs: 'Языки',
    footerLink: 'Для тренеров и клубов',
  },
};

const esc = (s) => String(s).replace(/&(?!(nbsp|amp|lt|gt|quot|#\d+);)/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? `{${k}}`);

function page(lang) {
  const t = T[lang];
  const team = money(TEAM_PRICE[lang], lang);
  const v = { team, year: YEAR_PRICE[lang], min: MIN_PLAYERS };
  const url = `https://elitehockeydrills.com${pagePath(lang)}`;
  const alternates = LANGS.map(l => `  <link rel="alternate" hreflang="${l}" href="https://elitehockeydrills.com${pagePath(l)}" />`).join('\n');
  const langLinks = LANGS.map(l => (l === lang
    ? `<span aria-current="page">${NAMES[l]}</span>`
    : `<a href="${pagePath(l)}" hreflang="${l}" lang="${l}">${NAMES[l]}</a>`)).join(' · ');
  const email = `<a href="mailto:${EMAIL}">${EMAIL}</a>`;
  // Everything the page script needs, as data (no text is built from user input as HTML).
  const cfg = {
    lang, price: TEAM_PRICE[lang], min: MIN_PLAYERS, money: MONEY[lang], team,
    calcResult: t.calcResult, calcMin: fill(t.calcMin, v),
    ok: t.ok, errEmail: t.errEmail, errTeam: t.errTeam, errPlayers: t.errPlayers,
  };
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <!-- Google tag (gtag.js) -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-JH623WRMN8"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-JH623WRMN8');
  </script>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#070708" />
<!-- Built by _build_teams_page.mjs — edit the texts and the price there, not this file. -->
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<title>${esc(t.title)}</title>
<meta name="description" content="${esc(t.desc)}" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(t.h1)}" />
<meta property="og:description" content="${esc(t.desc)}" />
<meta property="og:image" content="https://elitehockeydrills.com/coach.jpg" />
<meta property="og:url" content="${url}" />
<link rel="canonical" href="${url}" />
${alternates}
  <link rel="alternate" hreflang="x-default" href="https://elitehockeydrills.com/teams" />
<style>
  :root { --bg:#070708; --card:#101015; --line:#23232c; --fg:#f2f5f9; --mut:#a6acb4; --gold:#eeb158; --ice:#4fc3f7; --bad:#ff8f8f; }
  * { box-sizing:border-box; }
  html { scroll-behavior:smooth; -webkit-text-size-adjust:100%; }
  html,body { margin:0; background:var(--bg); color:var(--fg);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, Arial, sans-serif; }
  main { max-width:680px; margin:0 auto; padding:36px 16px 48px; }
  .brand { font-size:13px; letter-spacing:.18em; text-transform:uppercase; color:var(--mut); text-decoration:none; }
  .kicker { display:block; margin-top:26px; font-size:12px; font-weight:700; letter-spacing:.2em; text-transform:uppercase; color:var(--gold); }
  h1 { font-size:32px; line-height:1.1; margin:10px 0 16px; font-weight:900; overflow-wrap:break-word; }
  .rule { width:96px; height:4px; background:var(--gold); margin:0 0 18px; }
  .lead { display:flex; gap:14px; align-items:flex-start; }
  .lead img { width:64px; height:64px; border-radius:50%; object-fit:cover; flex:none; border:1px solid var(--line); }
  p, li { color:var(--mut); font-size:16.5px; line-height:1.55; }
  p { margin:0 0 14px; }
  h2 { font-size:15px; letter-spacing:.14em; text-transform:uppercase; color:var(--fg); margin:38px 0 12px; }
  ul, ol { margin:0; padding-left:22px; }
  li { margin:0 0 10px; }
  li::marker { color:var(--gold); font-weight:700; }
  a { color:var(--ice); }
  .btn { display:block; width:100%; text-align:center; margin:22px 0 0; padding:16px 18px; border:0; border-radius:12px; background:var(--gold); color:#121212;
    font:inherit; font-size:17px; font-weight:800; text-decoration:none; letter-spacing:.02em; cursor:pointer; }
  .btn[disabled] { opacity:.6; cursor:default; }
  .btn.ghost { background:transparent; color:var(--fg); border:1px solid var(--line); font-weight:700; margin-top:12px; }
  .shots { display:flex; gap:14px; justify-content:center; margin:30px 0 0; }
  .shots img { width:calc(50% - 7px); max-width:250px; height:auto; aspect-ratio:640/1380; object-fit:cover; object-position:top;
    border-radius:22px; border:1px solid var(--line); background:var(--card); }
  .card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:18px 16px; }
  .card.best { border-color:var(--gold); }
  .price { color:var(--fg); font-size:22px; font-weight:800; line-height:1.25; margin:0 0 6px; }
  .price b { color:var(--gold); font-size:34px; font-weight:900; white-space:nowrap; }
  .compare { font-size:15px; margin:0 0 14px; }
  .card ul { margin-bottom:4px; }
  .card li { font-size:15.5px; margin-bottom:6px; }
  .calc { margin-top:16px; padding-top:16px; border-top:1px solid var(--line); }
  label { display:block; color:var(--fg); font-size:14px; font-weight:700; margin:0 0 6px; }
  input, select, textarea { display:block; width:100%; background:#0b0b0f; color:var(--fg); border:1px solid var(--line); border-radius:10px;
    padding:13px 12px; font:inherit; font-size:16px; line-height:1.3; }
  input:focus, select:focus, textarea:focus { outline:2px solid var(--gold); outline-offset:1px; }
  textarea { min-height:92px; resize:vertical; }
  .calc input { max-width:150px; }
  .total { color:var(--fg); font-size:17px; font-weight:700; margin:12px 0 0; min-height:26px; }
  .total.low { color:var(--mut); font-weight:400; }
  .field { margin:0 0 14px; }
  .row { display:grid; grid-template-columns:1fr 1fr; gap:12px; align-items:end; }
  .hp { position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden; }
  .note { font-size:13.5px; line-height:1.5; margin:14px 0 0; }
  .msg { font-size:15px; margin:12px 0 0; color:var(--bad); }
  .msg a { color:var(--fg); }
  .done h3 { margin:0 0 8px; font-size:20px; color:var(--fg); }
  .done p { margin:0; color:var(--fg); overflow-wrap:anywhere; }
  .faq h3 { font-size:16.5px; color:var(--fg); margin:18px 0 4px; }
  .faq p { margin:0; }
  [hidden] { display:none !important; }
  footer { max-width:680px; margin:0 auto; padding:0 16px 40px; color:var(--mut); font-size:13.5px; line-height:1.8; }
  footer a { color:var(--mut); }
  footer [aria-current] { color:var(--fg); }
  @media (max-width:380px) { h1 { font-size:27px; } .row { grid-template-columns:1fr; } .price b { font-size:30px; } }
  @media (min-width:700px) { main { padding-top:56px; } h1 { font-size:42px; } .btn { max-width:340px; } form .btn { max-width:none; } }
</style>
</head>
<body>
<main>
  <a class="brand" href="${homeLink(lang)}">Elite Hockey Drills · Coach David Ciboch</a>
  <span class="kicker">${esc(t.kicker)}</span>
  <h1>${esc(t.h1)}</h1>
  <div class="rule"></div>
  <div class="lead">
    <img src="/coach-face.jpg" alt="Coach David Ciboch" width="64" height="64" />
    <p>${esc(t.lead)}</p>
  </div>
  <a class="btn" href="#team-form" data-ev="teams_cta_top">${esc(t.ctaTop)}</a>

  <div class="shots">
    <img src="${shot('app-program', lang)}" alt="${esc(t.shotProgram)}" width="640" height="1380" />
    <img src="${shot('app-training', lang)}" alt="${esc(t.shotTraining)}" width="640" height="1380" />
  </div>

  <h2>${esc(t.playersH)}</h2>
  <ul>
${t.players.map(s => `    <li>${esc(s)}</li>`).join('\n')}
  </ul>

  <h2>${esc(t.coachH)}</h2>
  <ul>
${t.coach.map(s => `    <li>${esc(s)}</li>`).join('\n')}
  </ul>

  <h2>${esc(t.priceH)}</h2>
  <div class="card best">
    <p class="price">${fill(esc(t.priceLine), { team: `<b>${esc(team)}</b>` })}</p>
    <p class="compare">${esc(fill(t.priceCompare, v))}</p>
    <ul>
${t.terms.map(s => `      <li>${esc(fill(s, v))}</li>`).join('\n')}
    </ul>
    <div class="calc">
      <label for="calc-players">${esc(t.calcLabel)}</label>
      <input id="calc-players" type="number" inputmode="numeric" min="1" max="2000" value="${DEFAULT_PLAYERS}" />
      <p class="total" id="calc-total" aria-live="polite"></p>
    </div>
  </div>

  <h2>${esc(t.howH)}</h2>
  <ol>
${t.how.map(s => `    <li>${esc(s)}</li>`).join('\n')}
  </ol>

  <h2 id="team-form">${esc(t.formH)}</h2>
  <div class="card" id="form-card">
    <p>${esc(t.formLead)}</p>
    <form id="enquiry" novalidate>
      <div class="field"><label for="f-team">${esc(t.f.team)}</label><input id="f-team" name="team" type="text" autocomplete="organization" maxlength="120" required /></div>
      <div class="row">
        <div class="field"><label for="f-age">${esc(t.f.age)}</label>
          <select id="f-age" name="ageGroup">
${Object.entries(t.ages).map(([k, s]) => `            <option value="${k}"${k === 'u14' ? ' selected' : ''}>${esc(s)}</option>`).join('\n')}
          </select></div>
        <div class="field"><label for="f-players">${esc(t.f.players)}</label><input id="f-players" name="players" type="number" inputmode="numeric" min="1" max="2000" value="${DEFAULT_PLAYERS}" required /></div>
      </div>
      <div class="row">
        <div class="field"><label for="f-name">${esc(t.f.name)}</label><input id="f-name" name="name" type="text" autocomplete="name" maxlength="80" /></div>
        <div class="field"><label for="f-country">${esc(t.f.country)}</label><input id="f-country" name="country" type="text" autocomplete="country-name" maxlength="60" /></div>
      </div>
      <div class="field"><label for="f-email">${esc(t.f.email)}</label><input id="f-email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="254" required /></div>
      <div class="field"><label for="f-message">${esc(t.f.message)}</label><textarea id="f-message" name="message" maxlength="1000"></textarea></div>
      <div class="hp" aria-hidden="true"><label for="f-website">Website</label><input id="f-website" name="website" type="text" tabindex="-1" autocomplete="off" /></div>
      <button class="btn" type="submit" id="send">${esc(t.send)}</button>
      <p class="msg" id="form-msg" role="alert" hidden></p>
      <p class="msg" id="form-fail" role="alert" hidden>${fill(esc(t.err), { email })}</p>
      <p class="note">${esc(t.note)} <a href="${privacyLink(lang)}">${esc(t.privacyLink)}</a></p>
    </form>
  </div>
  <div class="card best done" id="form-done" role="status" hidden>
    <h3>${esc(t.okH)}</h3>
    <p id="done-text"></p>
  </div>

  <h2>${esc(t.tryH)}</h2>
  <p>${esc(t.try)}</p>
  <a class="btn ghost" href="${appLink(lang)}" data-ev="teams_get_app">${esc(t.tryCta)}</a>

  <h2>${esc(t.faqH)}</h2>
  <div class="faq">
${t.faq.map(([q, a]) => `    <h3>${esc(q)}</h3>\n    <p>${esc(a)}</p>`).join('\n')}
  </div>

  <h2>${esc(t.contactH)}</h2>
  <p>${fill(esc(t.contact), { email })}</p>
</main>
<footer>
  <div>${esc(t.langs)}: ${langLinks}</div>
  <div>© Elite Hockey Drills</div>
</footer>
<script>
(function () {
  var C = ${JSON.stringify(cfg).replace(/</g, '\\u003c')};
  var ev = function (name, extra) { try { var p = { page_lang: C.lang }; for (var k in (extra || {})) p[k] = extra[k]; gtag('event', name, p); } catch (e) {} };
  var $ = function (id) { return document.getElementById(id); };
  var money = function (n) { return C.money.pre + String(Math.round(n)).replace(/\\B(?=(\\d{3})+(?!\\d))/g, C.money.th) + C.money.suf; };
  var fill = function (s, v) { return s.replace(/\\{(\\w+)\\}/g, function (_, k) { return v[k] == null ? '' : v[k]; }); };
  var src = (new URLSearchParams(location.search).get('src') || 'teams').replace(/[^\\w-]/g, '').slice(0, 40) || 'teams';
  ev('teams_page_view', { link_source: src });

  // Price for the team as the number of players changes. The two number boxes stay in step.
  var calc = $('calc-players'), fPlayers = $('f-players'), total = $('calc-total');
  function showTotal() {
    var n = Math.floor(Number(calc.value));
    if (!(n >= 1)) { total.textContent = ''; return; }
    if (n < C.min) { total.textContent = C.calcMin; total.className = 'total low'; return; }
    total.textContent = fill(C.calcResult, { n: n, team: C.team, total: money(n * C.price) });
    total.className = 'total';
  }
  calc.addEventListener('input', function () { fPlayers.value = calc.value; showTotal(); });
  fPlayers.addEventListener('input', function () { calc.value = fPlayers.value; showTotal(); });
  showTotal();

  document.querySelectorAll('[data-ev]').forEach(function (a) {
    a.addEventListener('click', function () { ev(a.getAttribute('data-ev')); });
  });

  var form = $('enquiry'), msg = $('form-msg'), fail = $('form-fail'), send = $('send'), started = false;
  form.addEventListener('focusin', function () { if (!started) { started = true; ev('teams_form_start'); } });
  function say(text, field) { msg.textContent = text; msg.hidden = false; fail.hidden = true; if (field) field.focus(); }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = {
      team: $('f-team').value.trim(), ageGroup: $('f-age').value, players: Math.floor(Number(fPlayers.value)),
      name: $('f-name').value.trim(), country: $('f-country').value.trim(), email: $('f-email').value.trim(),
      message: $('f-message').value.trim(), website: $('f-website').value, lang: C.lang, src: src
    };
    if (!d.team) return say(C.errTeam, $('f-team'));
    if (!(d.players >= 1 && d.players <= 2000)) return say(C.errPlayers, fPlayers);
    if (!/^[^\\s@<>]+@[^\\s@<>]+\\.[^\\s@<>]+$/.test(d.email)) return say(C.errEmail, $('f-email'));
    msg.hidden = true; fail.hidden = true; send.disabled = true;
    fetch('/api/team-enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { if (!r.ok) throw new Error('status ' + r.status); return r.json(); })
      .then(function () {
        ev('teams_enquiry_sent', { players: d.players, age_group: d.ageGroup, link_source: src });
        $('done-text').textContent = fill(C.ok, { email: d.email });
        $('form-card').hidden = true; $('form-done').hidden = false;
        $('team-form').scrollIntoView({ block: 'start' });
      })
      .catch(function () { send.disabled = false; fail.hidden = false; ev('teams_enquiry_failed'); });
  });
})();
</script>
</body>
</html>
`;
}

for (const lang of LANGS) {
  const file = lang === 'en' ? 'teams.html' : path.join(lang, 'teams.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page(lang));
  console.log('wrote', file);
}

// ── --links: a footer link on each homepage and one sitemap entry ────────────
// Adds lines only, once (marker data-place="footer_teams" / the /teams loc).
if (process.argv.includes('--links')) {
  for (const lang of LANGS) {
    const file = lang === 'en' ? 'index.html' : path.join(lang, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    if (html.includes('data-place="footer_teams"')) { console.log('footer link already in', file); continue; }
    // The footer's "Hockey Training App" row: the team link goes right after it.
    const re = /^([ \t]*)<li><a href="[^"]*hockey-training-app\.html">[^<]*<\/a><\/li>(\r?\n)/m;
    const m = html.match(re);
    if (!m) { console.error('NO footer row found in', file); process.exitCode = 1; continue; }
    const row = `${m[1]}<li><a href="${pagePath(lang)}" data-place="footer_teams">${esc(T[lang].footerLink)}</a></li>${m[2]}`;
    fs.writeFileSync(file, html.replace(re, (all) => all + row));
    console.log('footer link added to', file);
  }
  const sm = fs.readFileSync('sitemap.xml', 'utf8');
  if (sm.includes('<loc>https://elitehockeydrills.com/teams</loc>')) {
    console.log('sitemap already lists /teams');
  } else {
    const nl = sm.includes('\r\n') ? '\r\n' : '\n';
    const today = new Date().toISOString().slice(0, 10);
    const alts = [...LANGS.map(l => `    <xhtml:link rel="alternate" hreflang="${l}" href="https://elitehockeydrills.com${pagePath(l)}"/>`),
      '    <xhtml:link rel="alternate" hreflang="x-default" href="https://elitehockeydrills.com/teams"/>'].join(nl);
    const block = LANGS.map(l => `  <url><loc>https://elitehockeydrills.com${pagePath(l)}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.8</priority>${nl}${alts}${nl}  </url>`).join(nl);
    if (!sm.includes('</urlset>')) { console.error('sitemap.xml has no </urlset>'); process.exitCode = 1; }
    else { fs.writeFileSync('sitemap.xml', sm.replace('</urlset>', `${block}${nl}</urlset>`)); console.log('sitemap: /teams added in six languages'); }
  }
}

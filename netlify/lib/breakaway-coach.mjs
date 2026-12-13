// BREAKAWAY weekly emails: one short email on the first day of each week of the player's OWN six
// weeks (they pick the first day in the program), and one on retest day. Seven in all:
//   d1 (Day 1) · w2 · w3 · w4 · w5 · w6 (first day of weeks 2–6) · d42 (Day 42, the retest)
// They go to the buyer's email, in the buyer's language, in the morning where the player is.
// Sent by netlify/functions/breakaway-coach.mjs (hourly); stopped at /breakaway/emails.
// No selling in these emails: only the week ahead, the program's own rules and the progress.
import { T, pickLang, esc, fill, CONTACT, FROM } from './breakaway.mjs';
import PROGRAM from './breakaway-i18n/page/program.mjs';

export const TOTAL = 19; // training sessions; the retest is extra
export const SEND_FROM = 8; // local hour, first send
export const SEND_UNTIL = 21; // local hour, no send from here on
// If the page never told us the time zone (minutes east of UTC): a guess by language.
export const TZ_GUESS = { en: -360, cs: 60, sv: 60, de: 60, fi: 120, ru: 180 };
export const STOP_PREFIX = 'stop:'; // the stop link's token is for "stop:<email>", so it opens nothing else
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// The calendar the sales page and the calendar file use: day number (0 = Day 1) -> session.
export const DAYS = Object.entries(PROGRAM.en.days).map(([i, d]) => ({ i: Number(i), ...d })).sort((a, b) => a.i - b.i);
const weekStart = (w) => Math.min(...DAYS.filter((d) => d.w === w).map((d) => d.i));
export const RETEST_DAY = DAYS.find((d) => d.r).i;
export const PLAN = [
  { id: 'd1', day: weekStart(1), week: 1 },
  ...[2, 3, 4, 5, 6].map((w) => ({ id: `w${w}`, day: weekStart(w), week: w })),
  { id: 'd42', day: RETEST_DAY, week: 6 },
];

// ---------- texts ----------
export const C = {
  en: {
    loc: 'en-US', today: 'Today', thisWeek: 'This week', weekOf: 'Week {w} of 6', dayOf: 'Day {d} of 42',
    rowS: 'Session {n}: {title}', rowD1: 'Day 1 test + Session 1: {title}', rowRetest: 'Day 42: retest',
    mails: {
      d1: { s: 'Day 1 is today', h: 'Day 1 is today.', p: 'Warm up, then the four tests: broad jump, 10 m sprint, bar hang and wall sit. Write the numbers in the test card: on Day 42 you measure the same four again. Then Session 1. About {min} minutes in all.' },
      w2: { s: 'Week 2 starts today', h: 'Week 2 starts today.', p: 'The same four sessions as last week, one step harder. You know the exercises now, so chase the speed: every sprint and every jump at 100%, with full rest. In The Shift, beat the number of full-speed shifts you finished last week.' },
      w3: { s: 'Week 3 starts today: THE RETURN', h: 'Week 3 starts today.', p: 'Back on the ice, so the plan changes: three sessions a week, less volume, more speed. Never The Shift the day before a game. Lots of games this week? Skip The Shift: the games are your shifts.' },
      w4: { s: 'Week 4 starts today: halfway', h: 'Halfway. Week 4 starts today.', p: 'The same three sessions as last week, a little more in the first two. A game this week? The Game days rule at the bottom of the program says what to do the day before and the day after.' },
      w5: { s: 'Week 5 starts today: THE BREAKAWAY', h: 'Week 5 starts today.', p: 'This is the peak: less work, top speed, full rest, every rep at 100%. The feeling to look for is fresh and fast, not tired. If you are not fresh, you are not fast.' },
      w6: { s: 'The last week starts today', h: 'The last week starts today.', p: 'Two short sessions, then the retest ({retest}). Fewer sets than last week, on purpose: stop while it still feels fast. Before the retest, look at the Day 1 numbers in the test card.' },
      d42: { s: 'Day 42: retest day', h: 'Day 42. Retest day.', p: 'The same four tests as on Day 1, done the same way: same place, same shoes, same warm-up. Type the numbers into the test card and it shows the change in %. Then reply to this email with the numbers: we would love to see them.', btn: 'Open the test card' },
      late: { s: 'Not started yet? Move your first day', h: 'Not started yet? No problem.', p: 'Week 2 would start today, but no session is ticked as done. Open the program, change the first day in the calendar and every date moves with it. Day 1 is the four tests and Session 1, about {min} minutes.' },
    },
    onTrack: 'Done so far: {x} of 19 sessions.',
    behind: 'Done so far: {x} of 19 sessions ({y} were planned by today). Missed one? Do not double up: do the next session and keep the order.',
    day1nums: 'Day 1 numbers',
    hol: 'Christmas or New Year: move this one a day if you want.',
    giftNote: 'This is about the player who uses your gift code. Forward this email to them: the button opens the program on the phone where the code was typed.',
    btn: 'Open the program',
    why: 'You get this email because you bought BREAKAWAY and the first day was set to {date}. One short email on the first day of each week, and one on retest day.',
    pick: { s: 'Pick your first day', k: 'One step left', h: 'Pick your first day.', p: 'Your program is ready, but it has no first day yet. Open it, pick your level and the day you start, and every session gets its date. Day 1 is the four tests and Session 1: about {min} minutes.', gift: 'Bought it as a gift? Then there is nothing to do: the player picks the day after typing the gift code {code}.', btn: 'Pick my first day', why: 'You get this email because you bought BREAKAWAY and no first day is picked yet. It is the only reminder.' },
    stop: 'Stop these emails',
    stopTitle: 'BREAKAWAY weekly emails', stopH: 'Stop the weekly emails?',
    stopP: 'One short email on the first day of each week and one on retest day. Your access to the program stays either way.',
    stopBtn: 'Stop the weekly emails', offH: 'Done. No more weekly emails.', offP: 'Your access to the program stays. Changed your mind?',
    onBtn: 'Turn them back on', onH: 'The weekly emails are back on.', onP: 'The next one comes on the first day of the next week.',
    bad: 'This link does not work any more. Reply to any of our emails and we will stop them for you.',
  },
  cs: {
    loc: 'cs-CZ', today: 'Dnes', thisWeek: 'Tento týden', weekOf: 'Týden {w} ze 6', dayOf: 'Den {d} ze 42',
    rowS: 'Trénink {n}: {title}', rowD1: 'Test Dne 1 + Trénink 1: {title}', rowRetest: 'Den 42: přeměření',
    mails: {
      d1: { s: 'Dnes je Den 1', h: 'Dnes je Den 1.', p: 'Nejdřív rozcvička, pak čtyři testy: skok z místa, sprint na 10 m, vis na hrazdě a sed u zdi. Čísla zapište do karty testů: v Den 42 změříte stejné čtyři znovu. Potom Trénink 1. Celkem asi {min} minut.' },
      w2: { s: 'Dnes začíná Týden 2', h: 'Dnes začíná Týden 2.', p: 'Stejné čtyři tréninky jako minulý týden, jen o stupeň těžší. Cviky už znáte, takže teď jde o rychlost: každý sprint a každý skok na 100%, s plnou pauzou. V tréninku Střídání překonejte počet střídání, která jste minulý týden zvládli v plné rychlosti.' },
      w3: { s: 'Dnes začíná Týden 3: NÁVRAT', h: 'Dnes začíná Týden 3.', p: 'Zpátky na ledě, takže se plán mění: tři tréninky týdně, méně objemu, víc rychlosti. Nikdy trénink Střídání den před zápasem. Hodně zápasů tento týden? Střídání vynechte: střídání jsou v zápasech.' },
      w4: { s: 'Dnes začíná Týden 4: polovina', h: 'Polovina. Dnes začíná Týden 4.', p: 'Stejné tři tréninky jako minulý týden, v prvních dvou o něco víc. Zápas tento týden? Co dělat den před ním a den po něm, říká pravidlo Dny zápasů dole v programu.' },
      w5: { s: 'Dnes začíná Týden 5: ÚNIK', h: 'Dnes začíná Týden 5.', p: 'Tohle je vrchol: méně práce, maximální rychlost, plné pauzy, každé opakování na 100%. Správný pocit je svěžest a rychlost, ne únava. Kdo není čerstvý, není rychlý.' },
      w6: { s: 'Dnes začíná poslední týden', h: 'Dnes začíná poslední týden.', p: 'Dva krátké tréninky, pak přeměření ({retest}). Sérií je méně než minulý týden, a je to záměr: skončete, dokud se cítíte rychle. Před přeměřením se podívejte na čísla ze Dne 1 v kartě testů.' },
      d42: { s: 'Den 42: den přeměření', h: 'Den 42. Přeměření.', p: 'Stejné čtyři testy jako v Den 1 a stejným způsobem: stejné místo, stejné boty, stejná rozcvička. Čísla napište do karty testů a ukáže vám změnu v %. Pak na tento e-mail odpovězte a čísla nám pošlete: rádi je uvidíme.', btn: 'Otevřít kartu testů' },
      late: { s: 'Ještě jste nezačali? Posuňte si první den', h: 'Ještě jste nezačali? Nevadí.', p: 'Dnes by začínal Týden 2, ale žádný trénink není odškrtnutý. Otevřete program, v kalendáři změňte první den a všechna data se posunou s ním. Den 1 jsou čtyři testy a Trénink 1, asi {min} minut.' },
    },
    onTrack: 'Zatím hotovo: {x} z 19 tréninků.',
    behind: 'Zatím hotovo: {x} z 19 tréninků (do dneška jich bylo v plánu {y}). Vypadl trénink? Nedělejte dva naráz: dejte další trénink a držte pořadí.',
    day1nums: 'Čísla ze Dne 1',
    hol: 'Vánoce nebo Nový rok: tenhle si klidně posuňte o den.',
    giftNote: 'Týká se hráče, který používá váš dárkový kód. Přepošlete mu tento e-mail: tlačítko otevře program na telefonu, kde byl kód zadán.',
    btn: 'Otevřít program',
    why: 'Tento e-mail dostáváte, protože jste si koupili BREAKAWAY a první den je nastaven na {date}. Jeden krátký e-mail první den každého týdne a jeden v den přeměření.',
    pick: { s: 'Vyberte si první den', k: 'Zbývá jeden krok', h: 'Vyberte si první den.', p: 'Váš program je připravený, ale ještě nemá první den. Otevřete ho, vyberte úroveň a den, kdy začnete, a každý trénink dostane své datum. Den 1 jsou čtyři testy a Trénink 1: asi {min} minut.', gift: 'Koupili jste ho jako dárek? Pak nemusíte dělat nic: den si vybere hráč, až zadá dárkový kód {code}.', btn: 'Vybrat první den', why: 'Tento e-mail dostáváte, protože jste si koupili BREAKAWAY a první den zatím není vybraný. Je to jediná připomínka.' },
    stop: 'Tyto e-maily už neposílat',
    stopTitle: 'BREAKAWAY: týdenní e-maily', stopH: 'Zastavit týdenní e-maily?',
    stopP: 'Jeden krátký e-mail první den každého týdne a jeden v den přeměření. Přístup k programu vám zůstává v každém případě.',
    stopBtn: 'Zastavit týdenní e-maily', offH: 'Hotovo. Týdenní e-maily už nepřijdou.', offP: 'Přístup k programu vám zůstává. Rozmysleli jste si to?',
    onBtn: 'Znovu je zapnout', onH: 'Týdenní e-maily jsou znovu zapnuté.', onP: 'Další přijde první den dalšího týdne.',
    bad: 'Tento odkaz už nefunguje. Odpovězte na kterýkoli náš e-mail a zastavíme je za vás.',
  },
  sv: {
    loc: 'sv-SE', today: 'Idag', thisWeek: 'Den här veckan', weekOf: 'Vecka {w} av 6', dayOf: 'Dag {d} av 42',
    rowS: 'Pass {n}: {title}', rowD1: 'Dag 1-test + Pass 1: {title}', rowRetest: 'Dag 42: omtest',
    mails: {
      d1: { s: 'Dag 1 är idag', h: 'Dag 1 är idag.', p: 'Värm upp, sen de fyra testerna: stående längdhopp, 10 m sprint, häng i stång och jägarvila. Skriv in siffrorna i testkortet: Dag 42 mäter du samma fyra igen. Sen Pass 1. Ungefär {min} minuter totalt.' },
      w2: { s: 'Vecka 2 börjar idag', h: 'Vecka 2 börjar idag.', p: 'Samma fyra pass som förra veckan, ett steg tuffare. Nu kan du övningarna, så jaga farten: varje sprint och varje hopp på 100%, med full vila. I Bytet: slå antalet byten du klarade i full fart förra veckan.' },
      w3: { s: 'Vecka 3 börjar idag: TILLBAKA', h: 'Vecka 3 börjar idag.', p: 'Tillbaka på isen, så planen ändras: tre pass i veckan, mindre volym, mer fart. Aldrig Bytet dagen före match. Många matcher den här veckan? Hoppa över Bytet: matcherna är dina byten.' },
      w4: { s: 'Vecka 4 börjar idag: halvvägs', h: 'Halvvägs. Vecka 4 börjar idag.', p: 'Samma tre pass som förra veckan, lite mer i de två första. Match den här veckan? Regeln Matchdagar längst ner i programmet säger vad du gör dagen före och dagen efter.' },
      w5: { s: 'Vecka 5 börjar idag: FRILÄGET', h: 'Vecka 5 börjar idag.', p: 'Det här är toppen: mindre jobb, toppfart, full vila, varje rep på 100%. Känslan du letar efter är pigg och snabb, inte trött. Är du inte pigg är du inte snabb.' },
      w6: { s: 'Sista veckan börjar idag', h: 'Sista veckan börjar idag.', p: 'Två korta pass, sen omtestet ({retest}). Färre set än förra veckan, med flit: sluta medan det fortfarande känns snabbt. Titta på siffrorna från Dag 1 i testkortet före omtestet.' },
      d42: { s: 'Dag 42: dags för omtest', h: 'Dag 42. Omtest.', p: 'Samma fyra tester som Dag 1, på samma sätt: samma plats, samma skor, samma uppvärmning. Skriv in siffrorna i testkortet så visar det skillnaden i %. Svara sen på det här mejlet med siffrorna: vi vill gärna se dem.', btn: 'Öppna testkortet' },
      late: { s: 'Inte börjat än? Flytta din första dag', h: 'Inte börjat än? Ingen fara.', p: 'Vecka 2 skulle börja idag, men inget pass är avbockat. Öppna programmet och ändra första dagen i kalendern, så flyttas alla datum med. Dag 1 är de fyra testerna och Pass 1, ungefär {min} minuter.' },
    },
    onTrack: 'Klart hittills: {x} av 19 pass.',
    behind: 'Klart hittills: {x} av 19 pass ({y} var planerade till idag). Missat ett? Kör inga dubbelpass: kör nästa pass och håll ordningen.',
    day1nums: 'Siffror från Dag 1',
    hol: 'Jul eller nyår: flytta det här passet en dag om du vill.',
    giftNote: 'Det här gäller spelaren som använder din presentkod. Skicka vidare mejlet: knappen öppnar programmet på telefonen där koden skrevs in.',
    btn: 'Öppna programmet',
    why: 'Du får det här mejlet för att du har köpt BREAKAWAY och första dagen är satt till {date}. Ett kort mejl första dagen varje vecka och ett på omtestdagen.',
    pick: { s: 'Välj din första dag', k: 'Ett steg kvar', h: 'Välj din första dag.', p: 'Ditt program är klart, men det har ingen första dag än. Öppna det, välj nivå och dagen du startar, så får varje pass sitt datum. Dag 1 är de fyra testerna och Pass 1: ungefär {min} minuter.', gift: 'Köpt det som present? Då behöver du inte göra något: spelaren väljer dag efter att ha skrivit in presentkoden {code}.', btn: 'Välj min första dag', why: 'Du får det här mejlet för att du har köpt BREAKAWAY och ingen första dag är vald än. Det är den enda påminnelsen.' },
    stop: 'Sluta skicka de här mejlen',
    stopTitle: 'BREAKAWAY: veckomejl', stopH: 'Stoppa veckomejlen?',
    stopP: 'Ett kort mejl första dagen varje vecka och ett på omtestdagen. Din åtkomst till programmet finns kvar oavsett.',
    stopBtn: 'Stoppa veckomejlen', offH: 'Klart. Inga fler veckomejl.', offP: 'Din åtkomst till programmet finns kvar. Ångrat dig?',
    onBtn: 'Slå på dem igen', onH: 'Veckomejlen är på igen.', onP: 'Nästa kommer första dagen nästa vecka.',
    bad: 'Den här länken fungerar inte längre. Svara på något av våra mejl så stoppar vi dem åt dig.',
  },
  de: {
    loc: 'de-DE', today: 'Heute', thisWeek: 'Diese Woche', weekOf: 'Woche {w} von 6', dayOf: 'Tag {d} von 42',
    rowS: 'Einheit {n}: {title}', rowD1: 'Test Tag 1 + Einheit 1: {title}', rowRetest: 'Tag 42: Retest',
    mails: {
      d1: { s: 'Heute ist Tag 1', h: 'Heute ist Tag 1.', p: 'Erst aufwärmen, dann die vier Tests: Standweitsprung, 10-m-Sprint, Dead Hang und Wandsitz. Trag die Zahlen in die Testkarte ein: An Tag 42 misst du dieselben vier noch einmal. Danach Einheit 1. Insgesamt etwa {min} Minuten.' },
      w2: { s: 'Woche 2 beginnt heute', h: 'Woche 2 beginnt heute.', p: 'Dieselben vier Einheiten wie letzte Woche, eine Stufe härter. Die Übungen kennst du jetzt, also geh aufs Tempo: jeder Sprint und jeder Sprung mit 100%, mit voller Pause. In „Der Wechsel“: Schlag die Zahl der Wechsel, die du letzte Woche mit vollem Tempo geschafft hast.' },
      w3: { s: 'Woche 3 beginnt heute: DIE RÜCKKEHR', h: 'Woche 3 beginnt heute.', p: 'Zurück auf dem Eis, also ändert sich der Plan: drei Einheiten pro Woche, weniger Umfang, mehr Tempo. Nie „Der Wechsel“ am Tag vor einem Spiel. Viele Spiele diese Woche? Lass „Der Wechsel“ weg: Die Spiele sind deine Wechsel.' },
      w4: { s: 'Woche 4 beginnt heute: Halbzeit', h: 'Halbzeit. Woche 4 beginnt heute.', p: 'Dieselben drei Einheiten wie letzte Woche, in den ersten beiden etwas mehr. Ein Spiel diese Woche? Die Regel „Spieltage“ ganz unten im Programm sagt, was du am Tag davor und am Tag danach machst.' },
      w5: { s: 'Woche 5 beginnt heute: BREAKAWAY', h: 'Woche 5 beginnt heute.', p: 'Das ist die Formspitze: weniger Arbeit, Höchsttempo, volle Pausen, jede Wiederholung mit 100%. Das Gefühl, das du suchst: frisch und schnell, nicht müde. Bist du nicht frisch, bist du nicht schnell.' },
      w6: { s: 'Die letzte Woche beginnt heute', h: 'Die letzte Woche beginnt heute.', p: 'Zwei kurze Einheiten, dann der Retest ({retest}). Weniger Sätze als letzte Woche, mit Absicht: Hör auf, solange es sich noch schnell anfühlt. Schau dir vor dem Retest die Zahlen von Tag 1 in der Testkarte an.' },
      d42: { s: 'Tag 42: Retest-Tag', h: 'Tag 42. Retest.', p: 'Dieselben vier Tests wie an Tag 1, genau gleich: gleicher Ort, gleiche Schuhe, gleiches Aufwärmen. Trag die Zahlen in die Testkarte ein, und sie zeigt dir die Veränderung in %. Antworte dann auf diese E-Mail mit deinen Zahlen: Wir würden sie gern sehen.', btn: 'Testkarte öffnen' },
      late: { s: 'Noch nicht angefangen? Verschieb deinen ersten Tag', h: 'Noch nicht angefangen? Kein Problem.', p: 'Heute würde Woche 2 beginnen, aber es ist noch keine Einheit abgehakt. Öffne das Programm und ändere den ersten Tag im Kalender, dann wandern alle Termine mit. Tag 1 sind die vier Tests und Einheit 1, etwa {min} Minuten.' },
    },
    onTrack: 'Bisher geschafft: {x} von 19 Einheiten.',
    behind: 'Bisher geschafft: {x} von 19 Einheiten (bis heute waren {y} geplant). Eine verpasst? Nicht doppelt trainieren: Mach die nächste Einheit und halt die Reihenfolge.',
    day1nums: 'Zahlen von Tag 1',
    hol: 'Weihnachten oder Neujahr: Verschieb diese Einheit um einen Tag, wenn du willst.',
    giftNote: 'Hier geht es um die Person, die deinen Geschenkcode nutzt. Leite diese E-Mail weiter: Der Button öffnet das Programm auf dem Handy, auf dem der Code eingegeben wurde.',
    btn: 'Programm öffnen',
    why: 'Du bekommst diese E-Mail, weil du BREAKAWAY gekauft hast und der erste Tag auf den {date} gesetzt ist. Eine kurze E-Mail am ersten Tag jeder Woche und eine am Retest-Tag.',
    pick: { s: 'Wähl deinen ersten Tag', k: 'Ein Schritt fehlt noch', h: 'Wähl deinen ersten Tag.', p: 'Dein Programm ist bereit, hat aber noch keinen ersten Tag. Öffne es, wähl dein Level und den Tag, an dem du startest, dann bekommt jede Einheit ihr Datum. Tag 1 sind die vier Tests und Einheit 1: etwa {min} Minuten.', gift: 'Als Geschenk gekauft? Dann musst du nichts tun: Der Spieler wählt den Tag, nachdem er den Geschenkcode {code} eingegeben hat.', btn: 'Ersten Tag wählen', why: 'Du bekommst diese E-Mail, weil du BREAKAWAY gekauft hast und noch kein erster Tag gewählt ist. Es ist die einzige Erinnerung.' },
    stop: 'Diese E-Mails abbestellen',
    stopTitle: 'BREAKAWAY: Wochen-E-Mails', stopH: 'Wochen-E-Mails abbestellen?',
    stopP: 'Eine kurze E-Mail am ersten Tag jeder Woche und eine am Retest-Tag. Dein Zugang zum Programm bleibt in jedem Fall.',
    stopBtn: 'Wochen-E-Mails abbestellen', offH: 'Erledigt. Keine Wochen-E-Mails mehr.', offP: 'Dein Zugang zum Programm bleibt. Doch anders überlegt?',
    onBtn: 'Wieder einschalten', onH: 'Die Wochen-E-Mails sind wieder an.', onP: 'Die nächste kommt am ersten Tag der nächsten Woche.',
    bad: 'Dieser Link funktioniert nicht mehr. Antworte auf eine unserer E-Mails, und wir bestellen sie für dich ab.',
  },
  fi: {
    loc: 'fi-FI', today: 'Tänään', thisWeek: 'Tällä viikolla', weekOf: 'Viikko {w}/6', dayOf: 'Päivä {d}/42',
    rowS: 'Treeni {n}: {title}', rowD1: 'Päivän 1 testi + Treeni 1: {title}', rowRetest: 'Päivä 42: uusintatesti',
    mails: {
      d1: { s: 'Tänään on Päivä 1', h: 'Tänään on Päivä 1.', p: 'Lämmittele ensin, sitten neljä testiä: vauhditon pituus, 10 m sprintti, riipunta ja seinäistunta. Kirjaa tulokset testikorttiin: Päivänä 42 mittaat samat neljä uudelleen. Sen jälkeen Treeni 1. Yhteensä noin {min} minuuttia.' },
      w2: { s: 'Viikko 2 alkaa tänään', h: 'Viikko 2 alkaa tänään.', p: 'Samat neljä treeniä kuin viime viikolla, askeleen kovempina. Liikkeet ovat jo tuttuja, joten hae nyt nopeutta: jokainen sprintti ja jokainen hyppy 100 % teholla ja täydellä palautuksella. Vaihto-treenissä: tee täysillä useampi vaihto kuin viime viikolla.' },
      w3: { s: 'Viikko 3 alkaa tänään: PALUU', h: 'Viikko 3 alkaa tänään.', p: 'Takaisin jäälle, joten suunnitelma muuttuu: kolme treeniä viikossa, vähemmän määrää, enemmän nopeutta. Ei koskaan Vaihtoa pelin edellisenä päivänä. Paljon pelejä tällä viikolla? Jätä Vaihto väliin: pelit ovat vaihtosi.' },
      w4: { s: 'Viikko 4 alkaa tänään: puoliväli', h: 'Puoliväli. Viikko 4 alkaa tänään.', p: 'Samat kolme treeniä kuin viime viikolla, kahdessa ensimmäisessä vähän enemmän. Peli tällä viikolla? Ohjelman lopussa oleva Pelipäivät-sääntö kertoo, mitä teet pelin edellisenä ja seuraavana päivänä.' },
      w5: { s: 'Viikko 5 alkaa tänään: LÄPIAJO', h: 'Viikko 5 alkaa tänään.', p: 'Tämä on huippu: vähemmän työtä, huippunopeus, täysi palautus, jokainen toisto 100 % teholla. Olon pitää olla virkeä ja nopea, ei väsynyt. Jos et ole levännyt, et ole nopea.' },
      w6: { s: 'Viimeinen viikko alkaa tänään', h: 'Viimeinen viikko alkaa tänään.', p: 'Kaksi lyhyttä treeniä, sitten uusintatesti ({retest}). Sarjoja on tarkoituksella vähemmän kuin viime viikolla: lopeta, kun olo on vielä nopea. Katso Päivän 1 tulokset testikortista ennen uusintatestiä.' },
      d42: { s: 'Päivä 42: uusintatestin päivä', h: 'Päivä 42. Uusintatesti.', p: 'Samat neljä testiä kuin Päivänä 1 ja samalla tavalla: sama paikka, samat kengät, sama lämmittely. Kirjaa tulokset testikorttiin, niin näet muutoksen prosentteina. Vastaa sitten tähän sähköpostiin ja kerro tuloksesi: näemme ne mielellämme.', btn: 'Avaa testikortti' },
      late: { s: 'Etkö ole vielä aloittanut? Siirrä ensimmäistä päivää', h: 'Etkö ole vielä aloittanut? Ei hätää.', p: 'Viikko 2 alkaisi tänään, mutta yhtään treeniä ei ole kuitattu tehdyksi. Avaa ohjelma ja vaihda ensimmäinen päivä kalenterissa, niin kaikki päivämäärät siirtyvät mukana. Päivä 1 on neljä testiä ja Treeni 1, noin {min} minuuttia.' },
    },
    onTrack: 'Tehty tähän mennessä: {x}/19 treeniä.',
    behind: 'Tehty tähän mennessä: {x}/19 treeniä (tähän päivään mennessä oli suunniteltu {y}). Jäikö treeni väliin? Älä tuplaa: tee seuraava treeni ja pidä järjestys.',
    day1nums: 'Päivän 1 tulokset',
    hol: 'Joulu tai uusivuosi: siirrä tätä treeniä päivällä, jos haluat.',
    giftNote: 'Tämä koskee pelaajaa, joka käyttää lahjakoodiasi. Välitä tämä sähköposti hänelle: painike avaa ohjelman puhelimessa, jossa koodi syötettiin.',
    btn: 'Avaa ohjelma',
    why: 'Saat tämän sähköpostin, koska ostit BREAKAWAYn ja ensimmäiseksi päiväksi on asetettu {date}. Yksi lyhyt sähköposti jokaisen viikon ensimmäisenä päivänä ja yksi uusintatestin päivänä.',
    pick: { s: 'Valitse aloituspäivä', k: 'Yksi askel jäljellä', h: 'Valitse aloituspäivä.', p: 'Ohjelmasi on valmis, mutta sillä ei ole vielä aloituspäivää. Avaa ohjelma, valitse tasosi ja aloituspäivä, niin jokainen treeni saa päivämääränsä. Päivä 1 on neljä testiä ja Treeni 1: noin {min} minuuttia.', gift: 'Ostitko sen lahjaksi? Silloin sinun ei tarvitse tehdä mitään: pelaaja valitsee päivän syötettyään lahjakoodin {code}.', btn: 'Valitse aloituspäivä', why: 'Saat tämän sähköpostin, koska ostit BREAKAWAYn eikä aloituspäivää ole vielä valittu. Tämä on ainoa muistutus.' },
    stop: 'Lopeta nämä sähköpostit',
    stopTitle: 'BREAKAWAY: viikkoviestit', stopH: 'Lopetetaanko viikkoviestit?',
    stopP: 'Yksi lyhyt sähköposti jokaisen viikon ensimmäisenä päivänä ja yksi uusintatestin päivänä. Pääsysi ohjelmaan säilyy joka tapauksessa.',
    stopBtn: 'Lopeta viikkoviestit', offH: 'Valmista. Viikkoviestejä ei enää tule.', offP: 'Pääsysi ohjelmaan säilyy. Muutitko mielesi?',
    onBtn: 'Ota ne takaisin käyttöön', onH: 'Viikkoviestit ovat taas käytössä.', onP: 'Seuraava tulee seuraavan viikon ensimmäisenä päivänä.',
    bad: 'Tämä linkki ei enää toimi. Vastaa mihin tahansa sähköpostiimme, niin lopetamme viestit puolestasi.',
  },
  ru: {
    loc: 'ru-RU', today: 'Сегодня', thisWeek: 'На этой неделе', weekOf: 'Неделя {w} из 6', dayOf: 'День {d} из 42',
    rowS: 'Занятие {n}: {title}', rowD1: 'Тест дня 1 + занятие 1: {title}', rowRetest: 'День 42: повторный тест',
    mails: {
      d1: { s: 'Сегодня день 1', h: 'Сегодня день 1.', p: 'Сначала разминка, затем четыре теста: прыжок в длину с места, ускорение 10 м, вис на перекладине и стульчик у стены. Запишите цифры в карточку тестов: в день 42 вы измерите те же четыре снова. Потом занятие 1. Всего около {min} минут.' },
      w2: { s: 'Сегодня начинается неделя 2', h: 'Сегодня начинается неделя 2.', p: 'Те же четыре тренировки, что и на прошлой неделе, на ступень тяжелее. Упражнения уже знакомы, поэтому теперь главное — скорость: каждый спринт и каждый прыжок на 100%, с полным отдыхом. В «Смене» побейте число смен, которые на прошлой неделе вышли на полной скорости.' },
      w3: { s: 'Сегодня начинается неделя 3: ВОЗВРАЩЕНИЕ', h: 'Сегодня начинается неделя 3.', p: 'Снова на льду, поэтому план меняется: три тренировки в неделю, меньше объёма, больше скорости. Никогда не делайте «Смену» накануне игры. Много игр на этой неделе? Пропустите «Смену»: игры и есть ваши смены.' },
      w4: { s: 'Сегодня начинается неделя 4: половина пути', h: 'Половина пути. Сегодня начинается неделя 4.', p: 'Те же три тренировки, что и на прошлой неделе, в первых двух — чуть больше. Игра на этой неделе? Что делать накануне и на следующий день, сказано в правиле «Игровые дни» внизу программы.' },
      w5: { s: 'Сегодня начинается неделя 5: ОДИН НА ОДИН', h: 'Сегодня начинается неделя 5.', p: 'Это пик: меньше работы, максимальная скорость, полный отдых, каждый повтор на 100%. Нужное ощущение — свежесть и скорость, а не усталость. Нет свежести — нет скорости.' },
      w6: { s: 'Сегодня начинается последняя неделя', h: 'Сегодня начинается последняя неделя.', p: 'Две короткие тренировки, затем повторный тест ({retest}). Подходов меньше, чем на прошлой неделе, и это специально: заканчивайте, пока ещё чувствуете скорость. Перед повторным тестом посмотрите цифры дня 1 в карточке тестов.' },
      d42: { s: 'День 42: повторный тест', h: 'День 42. Повторный тест.', p: 'Те же четыре теста, что и в день 1, и точно так же: то же место, та же обувь, та же разминка. Впишите цифры в карточку тестов — она покажет изменение в %. А потом ответьте на это письмо и пришлите свои цифры: нам будет очень интересно.', btn: 'Открыть карточку тестов' },
      late: { s: 'Ещё не начали? Перенесите первый день', h: 'Ещё не начали? Ничего страшного.', p: 'Сегодня началась бы неделя 2, но ни одна тренировка не отмечена как выполненная. Откройте программу, измените первый день в календаре — и все даты сдвинутся вместе с ним. День 1 — это четыре теста и занятие 1, около {min} минут.' },
    },
    onTrack: 'Сделано: {x} из 19 тренировок.',
    behind: 'Сделано: {x} из 19 тренировок (к сегодняшнему дню по плану {y}). Пропустили тренировку? Не делайте две за раз: делайте следующую и сохраняйте порядок.',
    day1nums: 'Цифры дня 1',
    hol: 'Праздничный день: если хотите, сдвиньте эту тренировку на день.',
    giftNote: 'Это письмо об игроке, который пользуется вашим подарочным кодом. Перешлите ему это письмо: кнопка откроет программу на телефоне, где был введён код.',
    btn: 'Открыть программу',
    why: 'Вы получили это письмо, потому что купили BREAKAWAY и первым днём выбрано {date}. Одно короткое письмо в первый день каждой недели и одно в день повторного теста.',
    pick: { s: 'Выберите первый день', k: 'Остался один шаг', h: 'Выберите первый день.', p: 'Ваша программа готова, но у неё пока нет первого дня. Откройте её, выберите уровень и день старта — и у каждой тренировки появится дата. День 1 — это четыре теста и занятие 1: около {min} минут.', gift: 'Купили в подарок? Тогда ничего делать не нужно: игрок сам выберет день, когда введёт подарочный код {code}.', btn: 'Выбрать первый день', why: 'Вы получили это письмо, потому что купили BREAKAWAY, а первый день ещё не выбран. Это единственное напоминание.' },
    stop: 'Больше не присылать эти письма',
    stopTitle: 'BREAKAWAY: еженедельные письма', stopH: 'Отключить еженедельные письма?',
    stopP: 'Одно короткое письмо в первый день каждой недели и одно в день повторного теста. Доступ к программе остаётся у вас в любом случае.',
    stopBtn: 'Отключить еженедельные письма', offH: 'Готово. Еженедельных писем больше не будет.', offP: 'Доступ к программе остаётся у вас. Передумали?',
    onBtn: 'Включить снова', onH: 'Еженедельные письма снова включены.', onP: 'Следующее придёт в первый день следующей недели.',
    bad: 'Эта ссылка больше не работает. Ответьте на любое наше письмо, и мы отключим их за вас.',
  },
};

// ---------- dates and progress ----------
export function localNow(now, tz) {
  const d = new Date(now + tz * 60000);
  return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}
export const dayIndex = (start, date) => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 864e5);
export const addDays = (start, n) => new Date(Date.parse(`${start}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
export const tzOf = (state, lang) => (Number.isInteger(state?.tz) && state.tz >= -720 && state.tz <= 840 ? state.tz : TZ_GUESS[pickLang(lang)]);
const fmt = (lang, iso, opts) => new Intl.DateTimeFormat(C[pickLang(lang)].loc, { timeZone: 'UTC', ...opts }).format(new Date(`${iso}T12:00:00Z`));
export const shortDate = (lang, iso) => fmt(lang, iso, { weekday: 'short', day: 'numeric', month: 'short' });
export const longDate = (lang, iso) => fmt(lang, iso, { day: 'numeric', month: 'long' });

// x = training sessions ticked as done, y = how many were planned before day number idx.
export function progress(state, idx) {
  const done = (state && state.done) || {};
  let x = 0;
  let y = 0;
  for (const d of DAYS) {
    if (d.r) continue;
    if (done[`w${d.w}s${d.n - 1}`]) x += 1;
    if (d.i < idx) y += 1;
  }
  return { x, y };
}

// A buyer can have two saved copies: their own (opened with their email) and the gift code's
// (the player typed the code). One series per purchase: the copy with more sessions done,
// then the one whose first day was set last.
export function mainState(own, gift) {
  const ok = (s) => s && typeof s === 'object' && DAY_RE.test(s.start || '');
  const c = [{ who: 'buyer', s: own }, { who: 'gift', s: gift }].filter((x) => ok(x.s));
  if (!c.length) return null;
  const n = (s) => Object.values(s.done || {}).filter(Boolean).length;
  c.sort((p, q) => n(q.s) - n(p.s) || ((q.s.ts && q.s.ts.start) || 0) - ((p.s.ts && p.s.ts.start) || 0));
  return c[0];
}

// The email this saved progress should get right now, or null.
// Only on the day itself, between 08:00 and 21:00 where the player is.
// Nobody who never ticked a session hears from us after week 2.
export function due(state, lang, now) {
  if (!state || !DAY_RE.test(state.start || '')) return null;
  const tz = tzOf(state, lang);
  const { date, hour } = localNow(now, tz);
  if (hour < SEND_FROM || hour >= SEND_UNTIL) return null;
  const idx = dayIndex(state.start, date);
  const item = PLAN.find((p) => p.day === idx);
  if (!item) return null;
  const { x, y } = progress(state, idx);
  if (x === 0 && item.id !== 'd1' && item.id !== 'w2') return null;
  return { ...item, idx, date, tz, x, y, late: item.id === 'w2' && x === 0 };
}

// the same four days the program's own calendar marks
const HOLIDAYS = ['12-24', '12-25', '12-31', '01-01'];
function minutesOf(arr, level) {
  if ([1, 2, 3].includes(level)) return String(arr[level - 1]);
  const lo = Math.min(...arr);
  const hi = Math.max(...arr);
  return lo === hi ? String(lo) : `${lo}–${hi}`;
}
export function day1Minutes(lang, level) {
  return minutesOf(PROGRAM[pickLang(lang)].sessions[DAYS[0].s].mt, level);
}
export function weekRows(lang, start, week, level, today) {
  const l = pickLang(lang);
  const g = PROGRAM[l];
  const x = C[l];
  return DAYS.filter((d) => d.w === week).map((d) => {
    const date = addDays(start, d.i);
    const hol = HOLIDAYS.includes(date.slice(5));
    if (d.r) return { date, label: x.rowRetest, min: '', today: date === today, hol };
    const s = g.sessions[d.s];
    const test = d.i === DAYS[0].i && Array.isArray(s.mt);
    const arr = test ? s.mt : s.m.map((a) => a[(week - 1) % 2]);
    return { date, label: fill(test ? x.rowD1 : x.rowS, { n: d.n, title: s.t }), min: `${minutesOf(arr, level)} ${g.w.min}`, today: date === today, hol };
  });
}

// ---------- the email ----------
const F = 'font-family:Arial,Helvetica,sans-serif;';
// the top and the end every one of these emails shares (the free Day 1 test emails use them too)
export function mailTop(l, kicker, h, p) {
  return `<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"></head>
<body style="margin:0;padding:0;background:#f4f4f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 14px;"><tr><td align="center">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background:#0E0E13;border:1px solid #25252E;border-radius:16px;">
<tr><td style="padding:28px 32px 0;${F}font-weight:900;letter-spacing:2px;font-size:30px;color:#ECEDEF;">BREAK<span style="color:#E2574C;">AWAY</span></td></tr>
<tr><td style="padding:18px 32px 0;${F}font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#E8B777;">${esc(kicker)}</td></tr>
<tr><td style="padding:8px 32px 0;"><h1 style="margin:0 0 12px;${F}font-size:22px;line-height:1.3;color:#ECEDEF;">${esc(h)}</h1>
<p style="margin:0 0 18px;${F}font-size:15px;line-height:1.6;color:#C8CCD3;">${esc(p)}</p></td></tr>`;
}
export function mailEnd(l, btn, link, why, stopLink) {
  return `<tr><td align="center" style="padding:4px 32px 0;"><a href="${esc(link)}" style="display:inline-block;background:#E8B777;color:#1A0F00;text-decoration:none;font-weight:700;font-size:16px;${F}padding:15px 38px;border-radius:100px;">${esc(btn)} &rarr;</a></td></tr>
<tr><td style="padding:22px 32px 0;${F}font-size:13px;line-height:1.6;color:#9398A2;">${esc(T[l].mailQuestions)}</td></tr>
<tr><td style="padding:10px 32px 30px;${F}font-size:12px;line-height:1.6;color:#5A5F6B;">${esc(why)}<br><a href="${esc(stopLink)}" style="color:#9398A2;text-decoration:underline;">${esc(C[l].stop)}</a><br>&copy; Elite Hockey Drills</td></tr>
</table></td></tr></table></body></html>`;
}
// item = what due() returned; who = 'buyer' (their own progress) or 'gift' (the gift code's).
export function coachMail({ lang, item, state, who = 'buyer', link, stopLink }) {
  const l = pickLang(lang);
  const x = C[l];
  const t = T[l];
  const g = PROGRAM[l];
  const m = x.mails[item.late ? 'late' : item.id];
  const level = state.level;
  const retest = shortDate(l, addDays(state.start, RETEST_DAY));
  const p = fill(m.p, { min: day1Minutes(l, level), retest });
  const phase = t.phases[DAYS.find((d) => d.w === item.week).p].n;
  const kicker = item.id === 'd1' ? fill(x.dayOf, { d: 1 }) : item.id === 'd42' ? fill(x.dayOf, { d: RETEST_DAY + 1 }) : `${fill(x.weekOf, { w: item.week })} · ${phase}`;
  const rows = item.late || item.id === 'd42' ? [] : weekRows(l, state.start, item.week, level, item.date);
  let prog = '';
  if (!item.late && /^w\d$/.test(item.id)) prog = fill(item.x >= item.y ? x.onTrack : x.behind, { x: item.x, y: item.y });
  // Day 1 numbers on retest day: only in the copy that is the buyer's own
  const nums = [];
  if (item.id === 'd42' && who === 'buyer') {
    for (const ts of g.tests) {
      const v = state.tests && state.tests[ts.id] && state.tests[ts.id].a;
      if (v == null || String(v).trim() === '') continue;
      const s = String(v).trim();
      nums.push(`${ts.n}: ${s}${/^[\d.,]+$/.test(s) ? ` ${ts.unit}` : ''}`);
    }
  }
  const btn = m.btn || x.btn;
  const why = fill(x.why, { date: longDate(l, state.start) });
  const subject = `BREAKAWAY: ${m.s}`;

  const rowHtml = rows.map((r) => `<tr>
<td width="92" valign="top" style="padding:9px 0;border-top:1px solid #1B1B22;${F}font-size:13px;line-height:1.4;color:${r.today ? '#E8B777' : '#9398A2'};${r.today ? 'font-weight:700;' : ''}white-space:nowrap;">${esc(r.today ? x.today : shortDate(l, r.date))}</td>
<td valign="top" style="padding:9px 0 9px 10px;border-top:1px solid #1B1B22;${F}font-size:14px;line-height:1.4;color:#ECEDEF;">${esc(r.label)}${r.min ? `<br><span style="font-size:12px;color:#9398A2;">${esc(r.min)}</span>` : ''}${r.hol ? `<br><span style="font-size:12px;color:#E8B777;">${esc(x.hol)}</span>` : ''}</td></tr>`).join('');
  const html = `${mailTop(l, kicker, m.h, p)}
${who === 'gift' ? `<tr><td style="padding:0 32px 18px;"><div style="background:#15151c;border:1px solid #25252E;border-radius:10px;padding:12px 14px;${F}font-size:13px;line-height:1.55;color:#C8CCD3;">${esc(x.giftNote)}</div></td></tr>` : ''}
${rows.length ? `<tr><td style="padding:0 32px 6px;${F}font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#9398A2;">${esc(x.thisWeek)}</td></tr>
<tr><td style="padding:0 32px 16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rowHtml}</table></td></tr>` : ''}
${nums.length ? `<tr><td style="padding:0 32px 16px;${F}font-size:14px;line-height:1.6;color:#ECEDEF;"><span style="font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#9398A2;">${esc(x.day1nums)}</span><br>${nums.map(esc).join('<br>')}</td></tr>` : ''}
${prog ? `<tr><td style="padding:0 32px 18px;${F}font-size:14px;line-height:1.55;color:#C8CCD3;">${esc(prog)}</td></tr>` : ''}
${mailEnd(l, btn, link, why, stopLink)}`;

  const text = [
    kicker.toUpperCase(), '', m.h, '', p, '',
    who === 'gift' ? x.giftNote : '', '',
    ...(rows.length ? [`${x.thisWeek}:`, ...rows.map((r) => `- ${r.today ? x.today : shortDate(l, r.date)}: ${r.label}${r.min ? ` (${r.min})` : ''}${r.hol ? `. ${x.hol}` : ''}`), ''] : []),
    ...(nums.length ? [`${x.day1nums}:`, ...nums.map((n) => `- ${n}`), ''] : []),
    prog, '',
    `${btn}: ${link}`, '',
    t.mailQuestions, '', why, `${x.stop}: ${stopLink}`, '', '— Elite Hockey Drills',
  ].filter((v, i, a) => !(v === '' && (i === 0 || a[i - 1] === ''))).join('\n');

  return { subject, html, text };
}

// ---------- the one reminder: bought, but no first day picked ----------
export const PICK_AFTER = 3 * 864e5; // three days after buying
export const PICK_UNTIL = 10 * 864e5; // and never later than ten
// Is this buyer due the reminder right now? rec = the buyer record; own / gift = saved progress (or null).
export function pickDue(rec, own, gift, lang, now) {
  if (!rec || !rec.t) return false;
  const used = (st) => st && (DAY_RE.test(st.start || '') || Object.values(st.done || {}).some(Boolean) || Object.values(st.tests || {}).some((v) => v && (v.a || v.b)));
  if (used(own) || used(gift)) return false; // a first day is set, or they train without one
  const age = now - rec.t;
  if (age < PICK_AFTER || age >= PICK_UNTIL) return false;
  const { hour } = localNow(now, tzOf(own || gift, lang));
  return hour >= SEND_FROM && hour < SEND_UNTIL;
}
export function pickMail({ lang, level, code, link, stopLink }) {
  const l = pickLang(lang);
  const m = C[l].pick;
  const p = fill(m.p, { min: day1Minutes(l, level) });
  const gift = code ? fill(m.gift, { code }) : '';
  const html = `${mailTop(l, m.k, m.h, p)}
${gift ? `<tr><td style="padding:0 32px 18px;"><div style="background:#15151c;border:1px solid #25252E;border-radius:10px;padding:12px 14px;${F}font-size:13px;line-height:1.55;color:#C8CCD3;">${esc(gift)}</div></td></tr>` : ''}
${mailEnd(l, m.btn, link, m.why, stopLink)}`;
  const text = [m.k.toUpperCase(), '', m.h, '', p, '', gift, '', `${m.btn}: ${link}`, '', T[l].mailQuestions, '', m.why, `${C[l].stop}: ${stopLink}`, '', '— Elite Hockey Drills']
    .filter((v, i, a) => !(v === '' && (i === 0 || a[i - 1] === ''))).join('\n');
  return { subject: `BREAKAWAY: ${m.s}`, html, text };
}

// Sends one weekly email through Resend. The same key twice within a day is sent once.
export async function sendCoachEmail({ to, mail, stopLink, key, fetchImpl = fetch, apiKey = process.env.RESEND_API_KEY }) {
  if (!apiKey || !to) throw new Error('no key or address');
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify({
      from: FROM, to: [to], reply_to: CONTACT, subject: mail.subject, html: mail.html, text: mail.text,
      headers: { 'List-Unsubscribe': `<${stopLink}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text().catch(() => '')).slice(0, 200)}`);
  return true;
}

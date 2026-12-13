// BREAKAWAY — the free Day 1 test by email (Dec 2026).
// A visitor of the sales page types an email address and gets the four tests of Day 1 with how to
// do each one. After that, at most two short reminders about BREAKAWAY before the Christmas price
// ends, each with a stop link. Nothing else is ever sent to these addresses and they are NOT added
// to the newsletter. The address is deleted 45 days after it was typed.
//   sign-up + stop page: netlify/functions/breakaway-test.mjs
//   the two reminders:   netlify/functions/breakaway-test-remind.mjs (hourly)
// The "how" of each test is the program's own text (_breakaway/program.mjs and its translations).
import { T, PRICE, pickLang, esc, fill, priceNow, salesPath } from './breakaway.mjs';
import PROGRAM from './breakaway-i18n/page/program.mjs';
import { C, mailTop, mailEnd, localNow, addDays, TZ_GUESS } from './breakaway-coach.mjs';
import { makeToken } from './paywall.mjs';

export const STOP_PREFIX = 'stoptest:'; // the stop link's token is for "stoptest:<email>": it opens nothing else
export const STOP_PATH = '/breakaway/test-emails';
export const DAY_CAP = 60; // new addresses a day: the form can never be used to flood strangers
export const RESEND_GAP = 24 * 3600e3; // the same address gets the test at most once a day
export const KEEP = 45 * 864e5; // an address is deleted 45 days after it was typed
// Reminder 1: the Saturday the Christmas break starts (19 Dec), or three days after asking for the
// test if that is later; never on 24 or 25 Dec, never after 27 Dec.
// Reminder 2: 30 Dec, the day before the Christmas price ends; only for people who asked by 28 Dec.
export const R1_FROM = '2026-12-19';
export const R1_LAST = '2026-12-27';
export const R2_DAY = '2026-12-30';
export const R2_ASKED_BY = '2026-12-28';
export const SEND_FROM = 9; // local hour
export const SEND_UNTIL = 20;
const QUIET = ['2026-12-24', '2026-12-25'];

export function cleanEmail(v) {
  const s = String(v || '').trim().toLowerCase();
  return s.length <= 120 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[a-z0-9-]{2,}$/.test(s) ? s : '';
}
export const tzOfLead = (lead) => (Number.isInteger(lead?.tz) && lead.tz >= -720 && lead.tz <= 840 ? lead.tz : TZ_GUESS[pickLang(lead?.lang)]);

// Which reminder this address should get right now: 'r1', 'r2' or null.
export function remindDue(lead, now) {
  if (!lead || !lead.t) return null;
  const tz = tzOfLead(lead);
  const { date, hour } = localNow(now, tz);
  if (hour < SEND_FROM || hour >= SEND_UNTIL) return null;
  const asked = localNow(lead.t, tz).date;
  const sent = lead.sent || {};
  let r1 = addDays(asked, 3);
  if (r1 < R1_FROM) r1 = R1_FROM;
  if (QUIET.includes(r1)) r1 = '2026-12-26';
  if (!sent.r1 && date === r1 && r1 <= R1_LAST) return 'r1';
  if (!sent.r2 && date === R2_DAY && asked <= R2_ASKED_BY) return 'r2';
  return null;
}

export async function stopLinkFor(secret, origin, lang, email) {
  return `${origin}${STOP_PATH}?l=${pickLang(lang)}&t=${await makeToken(secret, STOP_PREFIX + email, 60 * 60 * 24 * 365)}`;
}

// ---------- texts ----------
// s = subject, k = small line over the headline, h = headline, p = first paragraph.
// {price} / {regular} are filled in from netlify/lib/breakaway.mjs.
export const X = {
  en: {
    s: 'Your Day 1 test: four numbers to beat',
    k: 'The Day 1 test · free',
    h: 'Four tests. About 15 minutes.',
    p: 'Warm up first, the way you do before practice. Then do the four tests in this order and write every number down.',
    need: 'You need a tape measure, a phone and a pull-up bar (one at a playground works).',
    how: [
      'Best of 3. Toes behind a line. Measure from the line to the back of the heel that is closest to it. Fall or step back and it does not count.',
      'Best of 2. Mark 10 m and film the sprint from the side. Then time the video with a stopwatch: start on your first move, stop when your chest crosses the line. No 10 m of space? Skip this one.',
      'Hang from a pull-up bar with straight arms, palms facing away, as long as you can. One try. The clock stops when a hand comes off or your feet touch the floor. No bar at home: use one at a playground or gym.',
      'Back flat on the wall, thighs level with the floor, knees over your ankles, hands off your legs. Hold as long as you can. One try. The clock stops when your hips rise or your hands touch your legs.',
    ],
    videos: 'Watch each test on video',
    nextH: 'Now you have your Day 1 numbers.',
    next: 'BREAKAWAY is the six weeks that move them: 19 off-ice sessions at home with a video for every exercise, and the same four tests again on Day 42. It opens in your browser, in six languages.',
    priceX: '{price} until 31 December, then {regular}.',
    priceR: '{price}. One payment.',
    btn: 'See the six weeks',
    why: 'You get this email because you asked for the free Day 1 test on elitehockeydrills.com.',
    whyX: 'At most two short reminders follow before the Christmas price ends on 31 December.',
    r1: {
      s: 'Did you get your four numbers?', k: 'After the Day 1 test', h: 'Four numbers are the start. Six weeks move them.',
      p: 'BREAKAWAY starts where the test ends. Weeks 1–2 are the hard work, four sessions a week, best done while there is no ice. Weeks 3–6 are built for the season, with clear rules for game days. On Day 42 you do the same four tests again and the test card shows the change in %.',
      why: 'You get this email because you asked for the free Day 1 test on elitehockeydrills.com. One more short email comes before the Christmas price ends, then nothing.',
    },
    r2: {
      s: 'The Christmas price ends on 31 December', k: 'Christmas price', h: 'On 1 January BREAKAWAY goes from {price} to {regular}.',
      p: 'The program stays the same: six weeks, 19 sessions, a video for every exercise, the four tests on Day 1 and Day 42. And 30 days to get your money back if it is not for you.',
      why: 'You get this email because you asked for the free Day 1 test on elitehockeydrills.com. This is the last one.',
    },
    stopTitle: 'BREAKAWAY: Day 1 test emails', stopH: 'Stop the reminders?',
    stopP: 'After the Day 1 test we send at most two short emails about BREAKAWAY.',
    stopBtn: 'Stop the reminders', offH: 'Done. No more emails.', offP: 'Changed your mind?',
    onBtn: 'Turn them back on', onH: 'The reminders are back on.',
    bad: 'This link does not work any more. Reply to any of our emails and we will stop them for you.',
  },
  cs: {
    s: 'Tvůj test Dne 1: čtyři čísla k překonání',
    k: 'Test Dne 1 · zdarma',
    h: 'Čtyři testy. Asi 15 minut.',
    p: 'Nejdřív se rozcvič, stejně jako před tréninkem. Pak udělej čtyři testy v tomhle pořadí a každé číslo si zapiš.',
    need: 'Potřebuješ metr, telefon a hrazdu (stačí ta na hřišti).',
    how: [
      'Nejlepší ze 3 pokusů. Špičky za čárou. Měř od čáry k zadní hraně té paty, která je čáře blíž. Když spadneš nebo ukročíš dozadu, pokus neplatí.',
      'Nejlepší ze 2 pokusů. Odměř 10 m a natoč sprint z boku. Pak video změř stopkami: start při prvním pohybu, stop, když hrudník protne čáru. Nemáš 10 m místa? Tenhle vynech.',
      'Vis na hrazdě s napnutýma rukama, nadhmatem (dlaně od sebe), co nejdéle vydržíš. Jeden pokus. Čas končí, když se pustíš jednou rukou nebo se nohama dotkneš země. Doma hrazdu nemáš: použij hrazdu na hřišti nebo v posilovně.',
      'Záda celá na zdi, stehna vodorovně se zemí, kolena nad kotníky, ruce mimo nohy. Vydrž co nejdéle. Jeden pokus. Čas končí, když se boky zvednou nebo se rukama dotkneš nohou.',
    ],
    videos: 'Pusť si každý test na videu',
    nextH: 'Teď máš svá čísla ze Dne 1.',
    next: 'BREAKAWAY je šest týdnů, které je posunou: 19 tréninků mimo led, doma, s videem ke každému cviku, a v Den 42 stejné čtyři testy znovu. Otevře se v prohlížeči, v šesti jazycích.',
    priceX: '{price} do 31. prosince, potom {regular}.',
    priceR: '{price}. Jedna platba.',
    btn: 'Podívat se na šest týdnů',
    why: 'Tento e-mail je odpověď na žádost o test Dne 1 zdarma na elitehockeydrills.com.',
    whyX: 'Do konce vánoční ceny 31. prosince přijdou nejvýš dvě krátké připomínky.',
    r1: {
      s: 'Máš svá čtyři čísla?', k: 'Po testu Dne 1', h: 'Čtyři čísla jsou začátek. Posune je šest týdnů.',
      p: 'BREAKAWAY začíná tam, kde test končí. Týdny 1–2 jsou tvrdá práce, čtyři tréninky týdně, nejlíp v době, kdy není led. Týdny 3–6 jsou postavené na sezónu, s jasnými pravidly pro dny zápasů. V Den 42 uděláš stejné čtyři testy znovu a karta testů ukáže změnu v %.',
      why: 'Tento e-mail je odpověď na žádost o test Dne 1 zdarma na elitehockeydrills.com. Před koncem vánoční ceny přijde ještě jeden krátký e-mail, potom už nic.',
    },
    r2: {
      s: 'Vánoční cena končí 31. prosince', k: 'Vánoční cena', h: 'Od 1. ledna stojí BREAKAWAY {regular} místo {price}.',
      p: 'Program zůstává stejný: šest týdnů, 19 tréninků, video ke každému cviku, čtyři testy v Den 1 a v Den 42. A 30 dní na vrácení peněz, kdyby to nebylo pro tebe.',
      why: 'Tento e-mail je odpověď na žádost o test Dne 1 zdarma na elitehockeydrills.com. Je poslední.',
    },
    stopTitle: 'BREAKAWAY: e-maily k testu Dne 1', stopH: 'Zastavit připomínky?',
    stopP: 'Po testu Dne 1 posíláme nejvýš dva krátké e-maily o programu BREAKAWAY.',
    stopBtn: 'Zastavit připomínky', offH: 'Hotovo. Další e-maily už nepřijdou.', offP: 'Rozmysleli jste si to?',
    onBtn: 'Znovu je zapnout', onH: 'Připomínky jsou znovu zapnuté.',
    bad: 'Tento odkaz už nefunguje. Odpovězte na kterýkoli náš e-mail a zastavíme je za vás.',
  },
  sv: {
    s: 'Ditt Dag 1-test: fyra siffror att slå',
    k: 'Dag 1-testet · gratis',
    h: 'Fyra tester. Ungefär 15 minuter.',
    p: 'Värm upp först, som du gör före träning. Gör sen de fyra testerna i den här ordningen och skriv upp varje siffra.',
    need: 'Du behöver ett måttband, en telefon och en räckhävsstång (en på en lekplats funkar).',
    how: [
      'Bäst av 3. Tårna bakom en linje. Mät från linjen till baksidan av den häl som är närmast linjen. Faller du eller kliver bakåt räknas det inte.',
      'Bäst av 2. Mät upp 10 m och filma sprinten från sidan. Ta sedan tid på videon med ett stoppur: starta vid din första rörelse, stoppa när bröstet passerar linjen. Ingen plats för 10 m? Hoppa över det här testet.',
      'Häng i en räckhävsstång med raka armar och handflatorna framåt, så länge du kan. Ett försök. Klockan stoppas när en hand släpper eller fötterna nuddar golvet. Ingen stång hemma: använd en på en lekplats eller ett gym.',
      'Ryggen platt mot väggen, låren parallella med golvet, knäna över fotlederna, händerna borta från benen. Håll så länge du kan. Ett försök. Klockan stoppas när höfterna åker upp eller händerna nuddar benen.',
    ],
    videos: 'Se varje test på video',
    nextH: 'Nu har du dina siffror från Dag 1.',
    next: 'BREAKAWAY är de sex veckorna som flyttar dem: 19 pass utanför isen, hemma, med video till varje övning, och samma fyra tester igen Dag 42. Det öppnas i webbläsaren, på sex språk.',
    priceX: '{price} till den 31 december, sen {regular}.',
    priceR: '{price}. En betalning.',
    btn: 'Se de sex veckorna',
    why: 'Du får det här mejlet för att du bad om det kostnadsfria Dag 1-testet på elitehockeydrills.com.',
    whyX: 'Högst två korta påminnelser kommer innan julpriset slutar den 31 december.',
    r1: {
      s: 'Fick du dina fyra siffror?', k: 'Efter Dag 1-testet', h: 'Fyra siffror är starten. Sex veckor flyttar dem.',
      p: 'BREAKAWAY börjar där testet slutar. Vecka 1–2 är det tunga jobbet, fyra pass i veckan, bäst när det inte är någon is. Vecka 3–6 är byggda för säsongen, med tydliga regler för matchdagar. Dag 42 gör du samma fyra tester igen och testkortet visar skillnaden i %.',
      why: 'Du får det här mejlet för att du bad om det kostnadsfria Dag 1-testet på elitehockeydrills.com. Ett kort mejl till kommer innan julpriset slutar, sen inget mer.',
    },
    r2: {
      s: 'Julpriset slutar den 31 december', k: 'Julpris', h: 'Den 1 januari går BREAKAWAY från {price} till {regular}.',
      p: 'Programmet är detsamma: sex veckor, 19 pass, video till varje övning, de fyra testerna Dag 1 och Dag 42. Och 30 dagar att få pengarna tillbaka om det inte är något för dig.',
      why: 'Du får det här mejlet för att du bad om det kostnadsfria Dag 1-testet på elitehockeydrills.com. Det här är det sista.',
    },
    stopTitle: 'BREAKAWAY: mejl om Dag 1-testet', stopH: 'Stoppa påminnelserna?',
    stopP: 'Efter Dag 1-testet skickar vi högst två korta mejl om BREAKAWAY.',
    stopBtn: 'Stoppa påminnelserna', offH: 'Klart. Inga fler mejl.', offP: 'Ångrat dig?',
    onBtn: 'Slå på dem igen', onH: 'Påminnelserna är på igen.',
    bad: 'Den här länken fungerar inte längre. Svara på något av våra mejl så stoppar vi dem åt dig.',
  },
  de: {
    s: 'Dein Test von Tag 1: vier Zahlen, die du schlagen kannst',
    k: 'Der Test von Tag 1 · gratis',
    h: 'Vier Tests. Etwa 15 Minuten.',
    p: 'Wärm dich zuerst auf, so wie vor dem Training. Mach dann die vier Tests in dieser Reihenfolge und schreib jede Zahl auf.',
    need: 'Du brauchst ein Maßband, ein Handy und eine Klimmzugstange (eine auf dem Spielplatz reicht).',
    how: [
      'Bester von 3 Versuchen. Zehen hinter einer Linie. Miss von der Linie bis zur Rückseite der Ferse, die näher an der Linie ist. Fällst oder trittst du nach hinten, zählt es nicht.',
      'Bester von 2 Versuchen. Miss 10 m ab und film den Sprint von der Seite. Stopp dann die Zeit im Video mit einer Stoppuhr: Start bei deiner ersten Bewegung, Stopp, wenn deine Brust die Linie überquert. Keine 10 m Platz? Lass diesen Test weg.',
      'Häng mit gestreckten Armen an einer Klimmzugstange, Handflächen nach vorn, so lange du kannst. Ein Versuch. Die Zeit stoppt, wenn eine Hand loslässt oder deine Füße den Boden berühren. Keine Stange zu Hause: nimm eine auf dem Spielplatz oder im Gym.',
      'Rücken flach an der Wand, Oberschenkel parallel zum Boden, Knie über den Knöcheln, Hände weg von den Beinen. Halte so lange du kannst. Ein Versuch. Die Zeit stoppt, wenn die Hüfte hochgeht oder die Hände die Beine berühren.',
    ],
    videos: 'Jeden Test im Video ansehen',
    nextH: 'Jetzt hast du deine Zahlen von Tag 1.',
    next: 'BREAKAWAY sind die sechs Wochen, die sie bewegen: 19 Einheiten abseits vom Eis, zu Hause, mit einem Video zu jeder Übung, und an Tag 42 dieselben vier Tests noch einmal. Es öffnet sich im Browser, in sechs Sprachen.',
    priceX: '{price} bis zum 31. Dezember, danach {regular}.',
    priceR: '{price}. Eine Zahlung.',
    btn: 'Die sechs Wochen ansehen',
    why: 'Du bekommst diese E-Mail, weil du auf elitehockeydrills.com den kostenlosen Test von Tag 1 angefordert hast.',
    whyX: 'Bis der Weihnachtspreis am 31. Dezember endet, kommen höchstens zwei kurze Erinnerungen.',
    r1: {
      s: 'Hast du deine vier Zahlen?', k: 'Nach dem Test von Tag 1', h: 'Vier Zahlen sind der Anfang. Sechs Wochen bewegen sie.',
      p: 'BREAKAWAY beginnt dort, wo der Test aufhört. Woche 1–2 sind die harte Arbeit, vier Einheiten pro Woche, am besten, solange kein Eis ist. Woche 3–6 sind für die Saison gebaut, mit klaren Regeln für Spieltage. An Tag 42 machst du dieselben vier Tests noch einmal, und die Testkarte zeigt dir die Veränderung in %.',
      why: 'Du bekommst diese E-Mail, weil du auf elitehockeydrills.com den kostenlosen Test von Tag 1 angefordert hast. Vor dem Ende des Weihnachtspreises kommt noch eine kurze E-Mail, danach nichts mehr.',
    },
    r2: {
      s: 'Der Weihnachtspreis endet am 31. Dezember', k: 'Weihnachtspreis', h: 'Ab dem 1. Januar kostet BREAKAWAY {regular} statt {price}.',
      p: 'Das Programm bleibt gleich: sechs Wochen, 19 Einheiten, ein Video zu jeder Übung, die vier Tests an Tag 1 und Tag 42. Und 30 Tage, um dein Geld zurückzubekommen, falls es nichts für dich ist.',
      why: 'Du bekommst diese E-Mail, weil du auf elitehockeydrills.com den kostenlosen Test von Tag 1 angefordert hast. Das ist die letzte.',
    },
    stopTitle: 'BREAKAWAY: E-Mails zum Test von Tag 1', stopH: 'Erinnerungen abbestellen?',
    stopP: 'Nach dem Test von Tag 1 schicken wir höchstens zwei kurze E-Mails zu BREAKAWAY.',
    stopBtn: 'Erinnerungen abbestellen', offH: 'Erledigt. Keine weiteren E-Mails.', offP: 'Doch anders überlegt?',
    onBtn: 'Wieder einschalten', onH: 'Die Erinnerungen sind wieder an.',
    bad: 'Dieser Link funktioniert nicht mehr. Antworte auf eine unserer E-Mails, und wir bestellen sie für dich ab.',
  },
  fi: {
    s: 'Päivän 1 testisi: neljä tulosta voitettavaksi',
    k: 'Päivän 1 testi · ilmainen',
    h: 'Neljä testiä. Noin 15 minuuttia.',
    p: 'Lämmittele ensin samalla tavalla kuin ennen treeniä. Tee sitten neljä testiä tässä järjestyksessä ja kirjaa jokainen tulos ylös.',
    need: 'Tarvitset mittanauhan, puhelimen ja leuanvetotangon (leikkikentän tanko käy).',
    how: [
      'Paras 3 yrityksestä. Varpaat viivan takana. Mittaa viivasta sen kantapään takareunaan, joka on lähempänä viivaa. Jos kaadut tai astut taaksepäin, hyppy ei kelpaa.',
      'Paras 2 yrityksestä. Mittaa 10 m ja kuvaa sprintti sivusta. Ota sitten aika videosta sekuntikellolla: käynnistä ensimmäisestä liikkeestäsi, pysäytä kun rintasi ylittää viivan. Ei 10 m tilaa? Jätä tämä väliin.',
      'Roiku leuanvetotangossa suorin käsin, kämmenet eteenpäin, niin pitkään kuin jaksat. Yksi yritys. Aika pysähtyy, kun toinen käsi irtoaa tai jalat koskevat lattiaan. Ei tankoa kotona: käytä leikkikentän tai salin tankoa.',
      'Selkä tiiviisti seinää vasten, reidet lattian suuntaisesti, polvet nilkkojen yläpuolella, kädet irti jaloista. Pidä niin pitkään kuin jaksat. Yksi yritys. Aika pysähtyy, kun lantio nousee tai kädet koskevat jalkoihin.',
    ],
    videos: 'Katso jokainen testi videolta',
    nextH: 'Nyt sinulla on Päivän 1 tuloksesi.',
    next: 'BREAKAWAY on kuusi viikkoa, jotka parantavat niitä: 19 treeniä jään ulkopuolella, kotona, video jokaisesta liikkeestä, ja samat neljä testiä uudelleen Päivänä 42. Se aukeaa selaimessa, kuudella kielellä.',
    priceX: '{price} 31. joulukuuta asti, sen jälkeen {regular}.',
    priceR: '{price}. Yksi maksu.',
    btn: 'Katso kuusi viikkoa',
    why: 'Saat tämän sähköpostin, koska pyysit ilmaista Päivän 1 testiä osoitteessa elitehockeydrills.com.',
    whyX: 'Ennen kuin jouluhinta päättyy 31. joulukuuta, tulee enintään kaksi lyhyttä muistutusta.',
    r1: {
      s: 'Saitko neljä tulostasi?', k: 'Päivän 1 testin jälkeen', h: 'Neljä tulosta on alku. Kuusi viikkoa parantaa niitä.',
      p: 'BREAKAWAY alkaa siitä, mihin testi päättyy. Viikot 1–2 ovat kova työ, neljä treeniä viikossa, parhaiten silloin kun jäätä ei ole. Viikot 3–6 on rakennettu kauteen, ja pelipäiville on selkeät säännöt. Päivänä 42 teet samat neljä testiä uudelleen ja testikortti näyttää muutoksen prosentteina.',
      why: 'Saat tämän sähköpostin, koska pyysit ilmaista Päivän 1 testiä osoitteessa elitehockeydrills.com. Ennen jouluhinnan päättymistä tulee vielä yksi lyhyt sähköposti, sen jälkeen ei mitään.',
    },
    r2: {
      s: 'Jouluhinta päättyy 31. joulukuuta', k: 'Jouluhinta', h: '1. tammikuuta alkaen BREAKAWAY maksaa {regular}, nyt vielä {price}.',
      p: 'Ohjelma pysyy samana: kuusi viikkoa, 19 treeniä, video jokaisesta liikkeestä, neljä testiä Päivänä 1 ja Päivänä 42. Ja 30 päivää aikaa saada rahat takaisin, jos se ei ole sinua varten.',
      why: 'Saat tämän sähköpostin, koska pyysit ilmaista Päivän 1 testiä osoitteessa elitehockeydrills.com. Tämä on viimeinen.',
    },
    stopTitle: 'BREAKAWAY: Päivän 1 testin viestit', stopH: 'Lopetetaanko muistutukset?',
    stopP: 'Päivän 1 testin jälkeen lähetämme enintään kaksi lyhyttä sähköpostia BREAKAWAYsta.',
    stopBtn: 'Lopeta muistutukset', offH: 'Valmista. Viestejä ei enää tule.', offP: 'Muutitko mielesi?',
    onBtn: 'Ota ne takaisin käyttöön', onH: 'Muistutukset ovat taas käytössä.',
    bad: 'Tämä linkki ei enää toimi. Vastaa mihin tahansa sähköpostiimme, niin lopetamme viestit puolestasi.',
  },
  ru: {
    s: 'Твой тест дня 1: четыре цифры, которые нужно побить',
    k: 'Тест дня 1 · бесплатно',
    h: 'Четыре теста. Около 15 минут.',
    p: 'Сначала разомнись так же, как перед тренировкой. Потом сделай четыре теста в этом порядке и запиши каждую цифру.',
    need: 'Понадобятся рулетка, телефон и турник (подойдёт турник на площадке).',
    how: [
      'Лучшая из 3 попыток. Носки за линией. Меряй от линии до задней части той пятки, которая ближе к линии. Падение или шаг назад — попытка не в зачёт.',
      'Лучшая из 2 попыток. Отмерь 10 м и сними спринт сбоку. Потом засеки время по видео секундомером: старт — с первого движения, стоп — когда грудь пересекает линию. Нет 10 м места? Пропусти этот тест.',
      'Виси на турнике на прямых руках, хватом сверху (ладони от себя), сколько сможешь. Одна попытка. Время стоп, когда одна рука отпускает турник или ноги касаются пола. Нет турника дома — используй турник на площадке или в зале.',
      'Спина плотно к стене, бёдра параллельно полу, колени над лодыжками, руки не на ногах. Держи сколько сможешь. Одна попытка. Время стоп, когда таз поднимается или руки касаются ног.',
    ],
    videos: 'Посмотреть каждый тест на видео',
    nextH: 'Теперь у тебя есть цифры дня 1.',
    next: 'BREAKAWAY — это шесть недель, которые их сдвинут: 19 тренировок вне льда, дома, с видео к каждому упражнению, и те же четыре теста снова в день 42. Открывается в браузере, на шести языках.',
    priceX: '{price} до 31 декабря, потом {regular}.',
    priceR: '{price}. Один платёж.',
    btn: 'Посмотреть шесть недель',
    why: 'Это письмо пришло, потому что на elitehockeydrills.com был запрошен бесплатный тест дня 1.',
    whyX: 'До конца новогодней цены 31 декабря придёт не больше двух коротких напоминаний.',
    r1: {
      s: 'Есть четыре цифры?', k: 'После теста дня 1', h: 'Четыре цифры — это старт. Сдвигают их шесть недель.',
      p: 'BREAKAWAY начинается там, где заканчивается тест. Недели 1–2 — тяжёлая работа, четыре тренировки в неделю, лучше всего, пока нет льда. Недели 3–6 построены под сезон, с понятными правилами для игровых дней. В день 42 ты делаешь те же четыре теста снова, и карточка тестов покажет изменение в %.',
      why: 'Это письмо пришло, потому что на elitehockeydrills.com был запрошен бесплатный тест дня 1. До конца новогодней цены придёт ещё одно короткое письмо, потом ничего.',
    },
    r2: {
      s: 'Новогодняя цена заканчивается 31 декабря', k: 'Новогодняя цена', h: 'С 1 января BREAKAWAY стоит {regular} вместо {price}.',
      p: 'Программа та же: шесть недель, 19 тренировок, видео к каждому упражнению, четыре теста в день 1 и в день 42. И 30 дней, чтобы вернуть деньги, если программа не подойдёт.',
      why: 'Это письмо пришло, потому что на elitehockeydrills.com был запрошен бесплатный тест дня 1. Оно последнее.',
    },
    stopTitle: 'BREAKAWAY: письма о тесте дня 1', stopH: 'Отключить напоминания?',
    stopP: 'После теста дня 1 мы присылаем не больше двух коротких писем о BREAKAWAY.',
    stopBtn: 'Отключить напоминания', offH: 'Готово. Писем больше не будет.', offP: 'Передумали?',
    onBtn: 'Включить снова', onH: 'Напоминания снова включены.',
    bad: 'Эта ссылка больше не работает. Ответьте на любое наше письмо, и мы отключим их за вас.',
  },
};

// ---------- the emails ----------
// Link names: email_day1 (the test email), email_day1_r1 and email_day1_r2 (the reminders). Never a
// name with "test" or "check" in it: the owner's morning summary leaves those out as our own checks.
const stopLabel = (l) => C[l].stop; // "Stop these emails": the same words as under the weekly emails
const F = 'font-family:Arial,Helvetica,sans-serif;';
const squeeze = (a) => a.filter((v, i) => !(v === '' && (i === 0 || a[i - 1] === ''))).join('\n');
const pageLink = (origin, l, src, hash = '') => `${origin}${salesPath(l)}?src=${src}${hash}`;
function priceLine(l, now) {
  const x = X[l];
  const P = PRICE[l];
  return priceNow(l, now).xmas ? fill(x.priceX, { price: P.xl, regular: P.rl }) : fill(x.priceR, { price: P.rl });
}

// Email 1: the four tests, how to do each one, and what BREAKAWAY is.
export function testMail({ lang, origin, stopLink, now = Date.now() }) {
  const l = pickLang(lang);
  const x = X[l];
  const g = PROGRAM[l];
  const names = T[l].tests;
  const link = pageLink(origin, l, 'email_day1');
  const vlink = pageLink(origin, l, 'email_day1', '#proof');
  const price = priceLine(l, now);
  const why = priceNow(l, now).xmas ? `${x.why} ${x.whyX}` : x.why;
  const rows = g.tests.map((q, i) => ({ no: `0${i + 1}`, n: names[i], unit: q.unit, opt: q.opt ? g.w.optional : '', how: x.how[i] }));

  const rowHtml = rows.map((r) => `<tr><td style="padding:0 32px 12px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#15151c;border:1px solid #25252E;border-radius:10px;"><tr><td style="padding:14px 16px;${F}">
<div style="font-size:11px;font-weight:700;letter-spacing:2px;color:#E8B777;">${r.no}${r.opt ? ` &middot; ${esc(r.opt)}` : ''}</div>
<div style="font-size:16px;line-height:1.3;font-weight:700;color:#ECEDEF;margin-top:3px;">${esc(r.n)} <span style="font-weight:400;color:#9398A2;">(${esc(r.unit)})</span></div>
<div style="font-size:14px;line-height:1.55;color:#C8CCD3;margin-top:6px;">${esc(r.how)}</div>
</td></tr></table></td></tr>`).join('\n');
  const html = `${mailTop(l, x.k, x.h, x.p)}
<tr><td style="padding:0 32px 16px;${F}font-size:14px;line-height:1.55;color:#E8B777;">${esc(x.need)}</td></tr>
${rowHtml}
<tr><td style="padding:2px 32px 22px;${F}font-size:14px;"><a href="${esc(vlink)}" style="color:#5DB4E5;text-decoration:underline;">${esc(x.videos)} &rarr;</a></td></tr>
<tr><td style="padding:0 32px;"><div style="border-top:1px solid #25252E;padding-top:20px;${F}font-size:18px;line-height:1.3;font-weight:700;color:#ECEDEF;">${esc(x.nextH)}</div>
<p style="margin:8px 0 6px;${F}font-size:15px;line-height:1.6;color:#C8CCD3;">${esc(x.next)}</p>
<p style="margin:0 0 18px;${F}font-size:15px;line-height:1.6;color:#ECEDEF;font-weight:700;">${esc(price)}</p></td></tr>
${mailEnd(l, x.btn, link, why, stopLink)}`;

  const text = squeeze([
    x.k.toUpperCase(), '', x.h, '', x.p, '', x.need, '',
    ...rows.flatMap((r) => [`${r.no}  ${r.n} (${r.unit})${r.opt ? `, ${r.opt}` : ''}`, r.how, '']),
    `${x.videos}: ${vlink}`, '',
    x.nextH, x.next, price, '',
    `${x.btn}: ${link}`, '',
    T[l].mailQuestions, '', why, `${stopLabel(l)}: ${stopLink}`, '', '— Elite Hockey Drills',
  ]);
  return { subject: x.s, html, text };
}

// Reminders: id = 'r1' (after the test) or 'r2' (the day before the Christmas price ends).
export function remindMail({ lang, id, origin, stopLink, now = Date.now() }) {
  const l = pickLang(lang);
  const x = X[l];
  const m = x[id];
  if (!m) throw new Error(`no reminder "${id}"`);
  const P = PRICE[l];
  const v = { price: P.xl, regular: P.rl };
  const h = fill(m.h, v);
  const p = fill(m.p, v);
  const link = pageLink(origin, l, `email_day1_${id}`);
  const price = id === 'r1' ? priceLine(l, now) : '';
  const html = `${mailTop(l, m.k, h, p)}
${price ? `<tr><td style="padding:0 32px 18px;${F}font-size:15px;line-height:1.6;color:#ECEDEF;font-weight:700;">${esc(price)}</td></tr>` : ''}
${mailEnd(l, x.btn, link, m.why, stopLink)}`;
  const text = squeeze([m.k.toUpperCase(), '', h, '', p, '', price, '', `${x.btn}: ${link}`, '', T[l].mailQuestions, '', m.why, `${stopLabel(l)}: ${stopLink}`, '', '— Elite Hockey Drills']);
  return { subject: `BREAKAWAY: ${fill(m.s, v)}`, html, text };
}


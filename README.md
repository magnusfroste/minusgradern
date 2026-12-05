# Minusgradern

Negativa tal, bråk och decimaltal för åk 7–9, gjord för åk 8 (matematik, kapitlet "Tal och räkning"). Ren HTML,
CSS och JavaScript utan byggsteg, byggd på Skolappars startmall "stationer" (`core.js` är motorn, `num.js` räknar
med exakta bråk, `tasks.js` skapar uppgifterna och `app.js` har modellerna och uppgiftsmotorn).

## Upplägg
Varje station börjar med en **modell att utforska** och en fråga där eleven gissar först. Ett räknat exempel finns
att öppna. Sedan kommer sex uppgifter som klättrar från **Nivå 1 (åk 7)** via Nivå 2 (åk 8) och Nivå 3 (åk 9) till
**Kluring**. Rätt på första försöket ger en nivå upp, två missar en nivå ned. Ledtrådar finns i tre steg
(knuff → metod → ett löst steg), en omgång utan ledtrådar ger en extra stjärna, missade uppgifter kommer tillbaka
som repetition, och fyra rätt i rad gör stationen "klar". Varje station slutar med "Det här kan du nu".

Uppgifterna skapas slumpmässigt och räknas med exakta bråk, så svar och förklaringar alltid stämmer. Eleven svarar
med en sifferknappsats med minustecken, decimalkomma, bråkstreck och blandad form – eller väljer bland svar där de
felaktiga bygger på vanliga misstag (lägga ihop nämnarna, −3 − 5 = 2, avrunda 2,449 i två steg till 2,5). Ett fel
svar får en förklaring av just det misstaget. Är värdet rätt men formen fel (11/4 när blandad form efterfrågas)
säger appen det utan att räkna det som fel. När uppgiften är klar ritas den i modellen.

## Stationer
1. **Tallinjen och termometern** – dra i en termometer, markera en temperatur och se skillnaden till en annan,
   delad vid 0. Läsa av tallinjen, jämföra, skillnad och förändring, mitt emellan, medeltemperatur och SMHI:s
   rekord (Kluring).
2. **Räkna med minus** – hopp på tallinjen för + och −, och "gånger" som upprepade hopp. Två tecken i rad,
   skulder, teckenreglerna för · och /, uttryck i flera steg, potenser med negativ bas och saknade tal.
3. **Bråk och blandad form** – staplar delade i bitar och samma tal på tallinjen, även negativt. Avläsa bråk,
   byta mellan bråkform och blandad form, förkorta och förlänga, jämföra, mitt emellan och saknade tal.
4. **Räkna med bråk** – två bråk som bitar: gemensam nämnare för + och −, en del av en del för ·, "hur många
   gånger ryms" för /. Blandad form, negativa bråk, problem i text och att ordna bråk.
5. **Decimaltal och avrundning** – en tallinje att zooma från heltal till tusendelar, där de två strecken och
   mitten mellan dem syns. Avrunda (även negativa tal), bråk ↔ decimal, avrunda bråk, jämföra och räkna med
   decimaltal, vilka tal som avrundas till ett givet tal.
6. **Blandad utmaning** – åtta uppgifter från alla stationer, från Nivå 2.

## Lgr22 (matematik 7–9)
- **MA.7-9.1.1** Reella tal och deras egenskaper samt talens användning i matematiska situationer.
- **MA.7-9.1.4** Matematiska lagar och regler samt deras användning vid beräkningar med tal i bråk-, decimal- och
  potensform.
- **MA.7-9.1.5** Metoder för beräkningar med tal i bråk- och decimalform vid överslagsräkning, huvudräkning och
  skriftlig beräkning. Användning av digitala verktyg vid beräkningar.

Samma id:n står i `curriculum.json` och i appens ruta "För dig som är vuxen".

## Integritet
Inget konto, ingen reklam, inga uppgifter om barn. Stjärnor, nivåer och ljudval sparas bara i `localStorage`
(nycklar som börjar med `minusgradern:`). Den enda externa filen är Skolappars `kotten.js` (anonyma räkningar av
omgångar). Ingen talsyntes och inga ljudfiler; ljuden görs i webbläsaren.

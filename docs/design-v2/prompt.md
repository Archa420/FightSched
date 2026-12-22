# Cīņu kalendārs: savs dizains, nevis UFC kopija

Pārveido publiskās vietnes izskatu. Funkcijas, dati un adreses paliek. Šis uzdevums **aizstāj** iepriekšējos UFC stila norādījumus un README teikumu "dark only".

## Pirms sāc

1. Pārbaudi, ka repo ir šie faili. Ja kāda nav, apstājies un pasaki man, ka jāatarhivē `design-v2-pack.zip` repo saknē.
   - `docs/design-v2/skice.html`: apstiprināmā sākumlapas skice. **Tā ir izskata paraugs.** Atver to pārlūkā 1366 un 390 px platumā un izlasi tās CSS.
   - `public/img/sports/boks.jpg`, `mma.jpg`, `kikbokss.jpg`: gatavi melnbalti sporta foto (1024 px plati, ap 60–110 KB).
   - `docs/design-v2/foto-avoti.md`: foto autori un licence.
   - `public/img/sports/josta.svg`: raksta josla.
2. Izlasi `AGENTS.md`, `styles/*.css`, `components/home/Home.tsx`, `components/shell/Shell.tsx`, `components/ui/PageHead.tsx` un `tests/e2e/`.
3. Ja ir nesaglabātas izmaiņas, neaiztiec tās un pasaki man. Citādi izveido zaru `design-v2` no zara, kurā pašlaik strādāju, lai pieslēgšanās un paneļa kods paliek.
4. Īsi uzraksti plānu (līdz 15 rindām) un tad sāc. Jautā tikai tad, ja kaut kas tiešām bloķē darbu.

## Kas mainās

| Tagad (kā ufc.com) | Turpmāk |
|---|---|
| Balta, peldoša josla ar logo vidū | Melna josla visā platumā, logo pa kreisi, izvēlne tam blakus, "Pieslēgties" pa labi |
| Ringa foto ar zelta slīpsvītru un baltu kartīti pāri | Trīs lielas sporta kartes ar melnbaltiem foto uz zelta, melna un pelēka laukuma |
| Atsevišķa josla ar siluetiem un atskaites kasti | Viena galvenās cīņas sadaļa: abu cīkstoņu salīdzinājums un zelta bloks ar laiku |
| Melns panelis ar numuriem zelta kvadrātos | Vienkāršs saraksts ar lielu rekordu labajā pusē |
| Pelēka josla ar kartīšu karuseli | Balts saraksts: datums, mazs sporta foto, nosaukums, galvenā cīņa |
| Zelta reklāmas josla, pielipusi apakšā | Noņemta. Tas pats jau ir galvenās cīņas sadaļā |
| Viss ar lielajiem burtiem, Barlow Condensed | Parasts rakstījums, fonts **Chakra Petch** |

**Paliek:** melns, balts un zelts `#f5c518`, taisni stūri, karogi, lieli rekordi, visas lapas un latviešu teksti.

## Noteikumi

- Zelts ir laukums vai josla ar melnu tekstu. Zelta teksts drīkst būt tikai uz melna, nekad uz balta vai pelēka.
- Bez gradientiem, spīdumiem, ēnām, noapaļotām kartītēm, iniciāļu avatāriem, emoji, saukļiem un paskaidrojošiem teikumiem.
- Bez sīkiem, izretinātiem lielo burtu virsrakstiņiem. Klasei `.label` noņem `uppercase` un `letter-spacing`.
- Raksta josla `josta.svg` (48 × 16 px, atkārtojas horizontāli) ir vietnes pazīme: čempiona josta un latviešu raksts reizē. Lieto to **tikai** divās vietās: zem galvenes un starp sporta kartēm un galveno cīņu. Nekur citur. Ornamentu nemaini un nepievieno citas zīmes.
- **Fonts: Chakra Petch visā vietnē**, arī panelī un pieslēgšanās lapās. Failā `app/layout.tsx` abus Barlow fontus aizstāj ar `Chakra_Petch` no `next/font/google` (`latin` un `latin-ext`, svari 400, 500, 600, 700). Mainīgos `--font-head` un `--font-body` saglabā, abi norāda uz to pašu fontu. Rezerves fontu sarakstos `styles/tokens.css` izņem Barlow, Roboto Condensed un Arial Narrow. Virsraksti, vārdi un rekordi 700, pogas un izcelts teksts 600, izvēlne 500, pārējais 400. Svaru 800 aizstāj ar 700, jo šim fontam 800 nav.
- Chakra Petch ir platāks par Barlow Condensed. Pārbaudi vietas, kur teksts bija šaurs: cīņu rindas, turnīru tabulas, tiesnešu kartītes, apakšējā izvēlne telefonā, paneļa tabulas. Ja netilpst, samazini izmēru vai ļauj pāriet jaunā rindā, nevis nogriez.
- Krāsas un izmērus liec `styles/tokens.css`, nevis pa vienam komponentos. Tokenu nosaukumus saglabā, jo tos lieto arī `styles/admin.css`.

Tokeni: `--page #ffffff`, `--surface #ffffff`, `--surface-hover #f4f4f5`, `--ink #111114`, `--text-2 #55575e`, `--label #55575e`, `--line #d9d9dc`, `--line-dark #3a3a40`, `--muted-dark #c5c5ca`, `--accent #f5c518`, jauns `--sport-kik #e9e9eb`. Sadaļu virsraksti 30 px, telefonā 26 px. Pamatteksts 16 px, mazākais 14 px (apakšējā izvēlne telefonā 13 px, līdz 380 px platumā 12 px).

## 1. Sporta kartes (galvenais)

Jauns komponents `components/home/SportCards.tsx` sākumlapas augšā, uzreiz pēc tiešraides joslas. Kartes iet no malas līdz malai bez atstarpēm.

| Sports | Teksta laukums | Teksts | Foto |
|---|---|---|---|
| Bokss (`boks`) | `#f5c518` | melns | `boks.jpg`, sitiens ringā |
| MMA (`mma`) | `#111114` | balts | `mma.jpg`, cīņa aiz būra sieta |
| Kikbokss (`kik`) | `#e9e9eb` | melns | `kikbokss.jpg`, augsts spēriens |

Katrā kartē:
- foto, sporta nosaukums (52 px, telefonā 36 px);
- tuvākās šī sporta sacensības: datums un laiks vai "Tiešraide", nosaukums, galvenā cīņa ("Kalniņa vs Tamm") vai "Turnīrs, 19 kategorijas";
- apakšā "Gaidāmās: 2 • Cīkstoņi: 4" un bulta. Skaitļus rēķina no datiem;
- ja sacensību nav: "Nav gaidāmu sacensību". Karte paliek un strādā.

Visa karte ir viena saite uz `/sacensibas`. Klikšķis uzliek esošo kopīgo filtru (`useFilters`: `sport` = šis sports, `when` = `upcoming`), lai lapa atveras jau izfiltrēta. Datus sagatavo servera pusē. Klienta komponents ir tikai saite.

Izkārtojums:
- no 761 px: trīs kolonnas, foto augšā (420 px augsts), krāsas laukums ar tekstu zem tā, visām kartēm vienāds augstums;
- līdz 760 px: kartes cita zem citas, vismaz 236 px augstas, teksts pa kreisi, foto pa labi 46 % platumā visā kartes augstumā;
- foto izgriezums katram sportam un platumam ir savs (`object-position`). Vērtības ņem no skices klasēm `.p-boks`, `.p-mma`, `.p-kik`. Sejai un cimdam vai kājai jābūt redzamiem;
- teksts nekad nav uz foto, tāpēc aptumšojums vai gradients nav vajadzīgs;
- peles kustība: foto palielinās līdz 1,04. Izslēgts ar `prefers-reduced-motion`.

### Foto

Izveido vienu konfigurāciju, piemēram, `lib/sports.ts`: katram sportam nosaukums, krāsas, foto ceļš, `object-position` datoram un telefonam, foto autors un saite. No tās ņem gan kartes, gan sarakstu mazos foto, gan detaļu lapu galvenes, gan foto norādi.

- Lai nomainītu foto, pietiek ielikt jaunu failu un izlabot vienu ierakstu. Krāsainu foto CSS padara melnbaltu.
- Foto rādi ar `next/image` no `public/`, ar pareizu `sizes`. Kartēm tie ir pirmajā ekrānā, tāpēc tos ielādē uzreiz, pārējos vēlāk. Neielādē bildes no citām vietnēm.
- Ja foto trūkst, paliek tikai krāsas laukums ar tekstu. Nerādi siluetu vai salauztu bildi.
- Foto licence CC BY 2.0 prasa norādi. Ieliec to kājenē tāpat kā skicē, ar saitēm uz autoriem un licenci. Ja konfigurācijā autora nav, norādi nerāda.
- Foto cilvēki ir īsti. **Neliec šos foto cīkstoņu profilos, cīņu lapās vai blakus konkrēta cīkstoņa vārdam** kā viņa attēlu. Tie apzīmē tikai sporta veidu.
- Alternatīvais teksts kartēs ir tukšs, jo sporta nosaukums ir blakus.
- Jaunu sporta veidu vēlāk pievieno ar vienu ierakstu. Pie četriem sportiem režģis ir 2 × 2, pie pieciem un vairāk 3 kolonnas. Tagad jaunus sportus **nepievieno**, jo tiem nav datu.

## 2. Pārējā sākumlapa, šādā secībā

1. **Tiešraides josla**: balta, ar melnu tekstu. Rāda tikai tad, kad kaut kas notiek.
2. **Sporta kartes.**
3. **Galvenā cīņa** (melna): apvieno tagadējo `Hero` un `EventBand`. Pa kreisi sacensību nosaukums, abi cīkstoņi ar karogu un klubu, tad salīdzinājums: Rekords (lielākais, zeltā), Uzvaru %, Vecums, Augums, Roku vēziens. Pa labi zelta bloks: datums, vieta, atskaite, "Cīņu kartīte" un "Saglabāt". Vārdi joprojām ir saite uz cīņas lapu. Turnīram vai dalībniekam bez profila rādi tikai to, kas ir datos, bez tukšām rindām.
4. **Tuvākās sacensības**: saraksts, bez karuseļa. Izdzēs `Carousel.tsx`, ja to vairs nekur nelieto.
5. **Jaunākie rezultāti**: divas kolonnas, uzvarētājs treknrakstā, metode pa labi.
6. **Labākie cīkstoņi** un **Komandas** blakus, telefonā viens zem otra.

Lapai ir tieši viens `h1`: galvenās cīņas vārdi, vai "Cīņu kalendārs", ja gaidāmu sacensību nav.

## 3. Pārējās publiskās lapas

Tām jāizskatās pēc tās pašas vietnes, bet izkārtojumu un saturu nepārbūvē.

- **Galvene un izvēlne**: melna, kā skicē. Aktīvā sadaļa ir balta un trekna ar zelta svītru apakšā. Telefonā augšā paliek favorītu zvaigzne un "Pieslēgties", apakšā melna izvēlne ar esošajām ikonām, aktīvā poga zelta. `AuthButton` loģiku neaiztiec.
- **Detaļu lapas**: sacensību lapas galvenē ringa foto vietā ir melns fons un attiecīgā sporta foto labajā trešdaļā, ar taisnu malu. Teksts paliek uz melnā. Telefonā foto ir josla virs virsraksta, 160 px augsta. Cīņas, cīkstoņa un komandas lapā galvene ir tikai melna, bez sporta foto. Sacensību pašu attēls (`image`), ja tāds ir, vienmēr ir svarīgāks par sporta foto.
- **Saraksti, cīņu rindas, logs, turnīru tabulas, tiesnešu kartītes**: jaunie tokeni un burti, tievas līnijas balto kartīšu vietā.
- **Reklāmas josla**: izņem `Promo`, `PromoBar`, tās CSS un atstarpi lapas apakšā.
- **Panelis (`/admin`) un pieslēgšanās lapas**: tikai pārbaudi, ka ar jaunajiem tokeniem viss ir salasāms. Izkārtojumu nemaini.
- `public/img/ring.jpg` izdzēs, kad to vairs nekur nelieto.

## Nedrīkst mainīt

Adreses, datu slāni, aprēķinus, datubāzi, filtru, meklēšanu, kārtošanu, cīņas logu, favorītu atslēgu `cinu-fav`, vecās `#e-…` saites, latviešu nosaukumus.

## Gatavs, kad

- [ ] Sākumlapa 1366 un 390 px platumā atbilst skicei. Saliec blakus abus ekrānattēlus un pats uzskaiti atšķirības.
- [ ] Pirmajā ekrānā 1366 × 900 redzami visi trīs sporta foto un nosaukumi.
- [ ] Klikšķis uz "Kikbokss" atver Sacensības, kur jau izvēlēts Kikbokss un redzamas tikai kikboksa sacensības. Tāpat pārējiem.
- [ ] Pārbaudīti stāvokļi: tiešraide un bez tās, sports bez sacensībām, galvenās sacensības ir turnīrs, garš vārds (Stankevičius, "Baltijas kikboksa Grand Prix"), dalībnieks bez profila.
- [ ] 360, 390, 820 un 1366 px platumā nav horizontālas ritināšanas, un teksts nekur neiet pāri foto.
- [ ] Izņemot viena sporta foto no konfigurācijas, karte joprojām izskatās kārtīga. Pēc pārbaudes foto atlikts.
- [ ] Kājenē ir foto autori un licence ar strādājošām saitēm.
- [ ] Nekur vairs nav Barlow, un ā, č, ē, ģ, ī, ķ, ļ, ņ, š, ū, ž visur ir tajā pašā fontā.
- [ ] Kodā vairs nav: slīpsvītras, zelta numuru kvadrātu, atskaites kastes uz joslas malas, pelēkās karuseļa joslas, reklāmas joslas.
- [ ] Teksta kontrasts vismaz 4,5 : 1, fokuss redzams uz visiem trim karšu foniem, karti var atvērt ar tastatūru.
- [ ] Ziņots, kuri testi mainīti. `tests/e2e/home-event.spec.ts`, `shell.spec.ts` un `crawl.spec.ts` meklē vecās klases un reklāmas joslu, tāpēc tos drīkst pielāgot. Pārbaudes par saitēm, secību, rekordiem, atskaiti un saglabāšanu **paliek**. Pievieno testu sporta kartēm. Neko neizslēdz ar `skip`.
- [ ] Iziet `format:check`, `lint`, `typecheck`, `test`, `build`, `e2e`. Pēc kļūdas atkārto tikai to, kas neizdevās.

Ekrānattēlus saglabā ar `STEP=v2 pnpm review`. README izlabo teikumus par "dark only" un prototipu kā dizaina avotu: tagad tas ir `docs/design-v2/skice.html`.

Commit sadali trīs daļās: tokeni un galvene, sākumlapa, pārējās lapas. Beigās parādi sākumlapas ekrānattēlus datorā un telefonā. **Nemerge un nepublicē**, to daru es.

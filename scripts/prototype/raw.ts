/**
 * Demo data, copied value for value from docs/prototype/cinu-kalendars.html (v14), lines 537–615.
 * Do not edit values here. The only change: Rīgas boksa kauss takes "today" (a Riga calendar
 * day) as a parameter instead of reading the browser clock.
 */
import type { RawEvent, RawFighter } from "../../lib/demo/types";

// prettier-ignore
export const RAW_FIGHTERS: RawFighter[] = [
 {id:"ozols", n:"Mārtiņš Ozols", nick:"Ozols", sport:"mma", w:"Vieglā (70 kg)", club:"Tērauds MMA", c:"LV", age:28, h:178, reach:182, stance:"Ortodoksālā", coach:"Jānis Kļaviņš", base:[7,2,0], bm:[3,3,1]},
 {id:"liepins", n:"Edgars Liepiņš", sport:"mma", w:"Vieglā (70 kg)", club:"Ziemeļblāzma Gym", c:"LV", age:25, h:175, reach:177, stance:"Kreisā", coach:"Inga Sīle", base:[7,2,0], bm:[2,1,4]},
 {id:"vaitkus", n:"Tomas Vaitkus", sport:"mma", w:"Pusvidējā (77 kg)", club:"Kaunas Combat", c:"LT", age:31, h:183, reach:188, stance:"Ortodoksālā", coach:"Darius Jonaitis", base:[10,4,0], bm:[5,2,3]},
 {id:"berzins", n:"Kristaps Bērziņš", sport:"mma", w:"Pusvidējā (77 kg)", club:"Tērauds MMA", c:"LV", age:26, h:180, reach:183, stance:"Ortodoksālā", coach:"Jānis Kļaviņš", base:[6,0,1], bm:[2,3,1]},
 {id:"kalnina", n:"Laura Kalniņa", sport:"mma", w:"Salmu, sievietes (52 kg)", club:"Ziemeļblāzma Gym", c:"LV", age:27, h:163, reach:165, stance:"Ortodoksālā", coach:"Inga Sīle", base:[4,1,0], bm:[1,2,1]},
 {id:"tamm", n:"Kertu Tamm", sport:"mma", w:"Salmu, sievietes (52 kg)", club:"Tallinn Fight Club", c:"EE", age:29, h:165, reach:166, stance:"Kreisā", coach:"Mart Saar", base:[6,1,0], bm:[2,1,3]},
 {id:"krumins", n:"Andris Krūmiņš", sport:"mma", w:"Smagā (120 kg)", club:"Rīgas Cīņu centrs", c:"LV", age:33, h:193, reach:198, stance:"Ortodoksālā", coach:"Pēteris Grava", base:[8,2,0], bm:[6,1,1]},
 {id:"nowicki", n:"Marek Nowicki", sport:"mma", w:"Smagā (120 kg)", club:"Gdańsk Top Team", c:"PL", age:34, h:191, reach:196, stance:"Ortodoksālā", coach:"Paweł Lis", base:[9,5,0], bm:[6,1,1]},
 {id:"zarins", n:"Rihards Zariņš", sport:"boks", w:"Vidējā (72,6 kg)", club:"Boksa klubs Liepāja", c:"LV", age:29, h:181, reach:186, stance:"Ortodoksālā", coach:"Aivars Rudzītis", base:[11,1,0], bm:[7,0,4]},
 {id:"petraitis", n:"Jonas Petraitis", sport:"boks", w:"Vidējā (72,6 kg)", club:"Vilnius Boxing Academy", c:"LT", age:30, h:179, reach:183, stance:"Kreisā", coach:"Rokas Žukas", base:[9,3,0], bm:[4,0,5]},
 {id:"sprogis", n:"Valters Sproģis", sport:"boks", w:"Vieglā (61,2 kg)", club:"Rīgas Cīņu centrs", c:"LV", age:23, h:172, reach:176, stance:"Ortodoksālā", coach:"Pēteris Grava", base:[6,0,0], bm:[4,0,2]},
 {id:"kask", n:"Siim Kask", sport:"boks", w:"Vieglā (61,2 kg)", club:"Tartu Poksiklubi", c:"EE", age:27, h:170, reach:173, stance:"Ortodoksālā", coach:"Mart Saar", base:[7,2,0], bm:[2,0,5]},
 {id:"vitola", n:"Elīna Vītola", sport:"kik", w:"60 kg, sievietes", club:"Daugavpils Kikbokss", c:"LV", age:24, h:168, reach:170, stance:"Kreisā", coach:"Sergejs Orlovs", base:[13,3,0], bm:[5,0,8]},
 {id:"kovalova", n:"Anna Kovaļova", sport:"kik", w:"60 kg, sievietes", club:"Rīgas Cīņu centrs", c:"LV", age:26, h:166, reach:167, stance:"Ortodoksālā", coach:"Pēteris Grava", base:[11,3,0], bm:[4,0,7]},
 {id:"lacis", n:"Roberts Lācis", sport:"kik", w:"75 kg", club:"Daugavpils Kikbokss", c:"LV", age:28, h:184, reach:187, stance:"Ortodoksālā", coach:"Sergejs Orlovs", base:[9,2,0], bm:[6,0,3]},
 {id:"mets", n:"Ivo Mets", sport:"kik", w:"75 kg", club:"Tallinn Fight Club", c:"EE", age:30, h:182, reach:184, stance:"Kreisā", coach:"Mart Saar", base:[8,3,0], bm:[3,0,5]},
];

// winner: "r" red corner, "b" blue corner, "n" draw. m: KO, SUB, DEC
// prettier-ignore
export const rawEvents = (today: string): RawEvent[] => [
 {id:"bfn14", n:"Baltic Fight Night 14", sport:"mma", date:"2026-12-12", city:"Rīga", venue:"Olimpiskais sporta centrs", org:"Baltic Fight Night", tickets:"no 25 €",
  bouts:[
   {r:"kalnina", b:"tamm", w:"Salmu, sievietes", rounds:"5 × 5 min", title:"Titula cīņa", note:"Revanšs"},
   {r:"ozols", b:"vaitkus", w:"Līguma svars 74 kg", rounds:"3 × 5 min"},
   {r:"krumins", b:"nowicki", w:"Smagā", rounds:"3 × 5 min", note:"Revanšs"},
   {r:"liepins", b:"berzins", w:"Vieglā", rounds:"3 × 5 min"},
  ]},
 {id:"zr7", n:"Ziemeļu Rings 7", sport:"boks", date:"2027-01-24", city:"Liepāja", venue:"Liepājas Olimpiskais centrs", org:"Ziemeļu Rings", tickets:"no 18 €",
  bouts:[
   {r:"zarins", b:"petraitis", w:"Vidējā", rounds:"10 × 3 min", title:"Baltijas titula cīņa"},
   {r:"sprogis", b:"kask", w:"Vieglā", rounds:"8 × 3 min"},
  ]},
 {id:"dk26", n:"Daugavas kauss", sport:"kik", date:"2027-02-21", city:"Daugavpils", venue:"Daugavpils Olimpiskais centrs", org:"Latgales Kikboksa federācija", tickets:"no 10 €",
  bouts:[
   {r:"kovalova", b:"vitola", w:"60 kg, sievietes", rounds:"3 × 2 min", note:"Revanšs"},
   {r:"mets", b:"lacis", w:"75 kg", rounds:"3 × 2 min", note:"Revanšs"},
  ]},
 {id:"rk26", n:"Rīgas boksa kauss", sport:"boks", date:today, city:"Rīga", venue:"Arēna Rīga", org:"Latvijas Boksa federācija", bracket:true, live:true, tickets:"no 15 €",
  bouts:[
   {stage:"F", r:{n:"1. PF uzvarētājs",tbd:true}, b:{n:"2. PF uzvarētājs",tbd:true}, div:"E-M-60", w:"Pieaugušie · Vīrieši · 60 kg", rounds:"5 × 3 min", title:"Rīgas kausa fināls", time:"Vakara noslēgumā"},
   {stage:"SF", r:"sprogis", b:{n:"Rasmus Ilves", c:"EE"}, div:"E-M-60", w:"Pieaugušie · Vīrieši · 60 kg", rounds:"3 × 3 min", time:"6. cīņa vakarā"},
   {stage:"SF", r:{n:"3. CF uzvarētājs",tbd:true}, b:{n:"4. CF uzvarētājs",tbd:true}, div:"E-M-60", w:"Pieaugušie · Vīrieši · 60 kg", rounds:"3 × 3 min", time:"7. cīņa vakarā"},
   {stage:"QF", r:"sprogis", b:{n:"Edvīns Krauze", c:"LV"}, div:"E-M-60", w:"Pieaugušie · Vīrieši · 60 kg", rounds:"3 × 3 min", res:{win:"r", m:"DEC", d:"Vienbalsīgs lēmums (30-27, 30-27, 29-28)", rd:3, t:"3:00"}},
   {stage:"QF", r:{n:"Lukas Petrauskas", c:"LT"}, b:{n:"Rasmus Ilves", c:"EE"}, div:"E-M-60", w:"Pieaugušie · Vīrieši · 60 kg", rounds:"3 × 3 min", res:{win:"b", m:"KO", d:"KO (labais āķis)", rd:2, t:"2:15"}},
   {stage:"QF", r:"kask", b:{n:"Daniels Siliņš", c:"LV"}, div:"E-M-60", w:"Pieaugušie · Vīrieši · 60 kg", rounds:"3 × 3 min", live:{rd:2, t:"1:37", cards:[[10,9],[10,9],[9,10]]}},
   {stage:"QF", r:{n:"Tomas Bružas", c:"LT"}, b:{n:"Gustavs Lapa", c:"LV"}, div:"E-M-60", w:"Pieaugušie · Vīrieši · 60 kg", rounds:"3 × 3 min", time:"Nākamā cīņa"},
  ]},
 {id:"kgp26", n:"Baltijas kikboksa Grand Prix", sport:"kik", date:"2026-11-14", city:"Rīga", venue:"Rīgas Sporta manēža", org:"Latvijas Kikboksa federācija", bracket:true,
  bouts:[
   {stage:"F", r:"lacis", b:"mets", div:"E-M-75", w:"Pieaugušie · Vīrieši · -75 kg", rounds:"5 × 2 min", title:"Grand Prix fināls", res:{win:"r", m:"DEC", d:"Vienbalsīgs lēmums (49-46, 48-47, 49-46)", rd:5, t:"2:00"}},
   {stage:"SF", r:"lacis", b:{n:"Mantas Kazlauskas", c:"LT"}, div:"E-M-75", w:"Pieaugušie · Vīrieši · -75 kg", rounds:"3 × 2 min", res:{win:"r", m:"DEC", d:"Vienbalsīgs lēmums (30-27, 30-27, 29-28)", rd:3, t:"2:00"}},
   {stage:"SF", r:"mets", b:{n:"Paulius Grigas", c:"LT"}, div:"E-M-75", w:"Pieaugušie · Vīrieši · -75 kg", rounds:"3 × 2 min", res:{win:"r", m:"KO", d:"TKO (tiesnesis aptur cīņu)", rd:3, t:"1:12"}},
   {stage:"QF", r:"lacis", b:{n:"Deniss Volkovs", c:"LV"}, div:"E-M-75", w:"Pieaugušie · Vīrieši · -75 kg", rounds:"3 × 2 min", res:{win:"r", m:"KO", d:"KO (labais tiešais)", rd:1, t:"1:44"}},
   {stage:"QF", r:{n:"Karl Põder", c:"EE"}, b:{n:"Mantas Kazlauskas", c:"LT"}, div:"E-M-75", w:"Pieaugušie · Vīrieši · -75 kg", rounds:"3 × 2 min", res:{win:"b", m:"DEC", d:"Vienbalsīgs lēmums (27-30, 28-29, 28-29)", rd:3, t:"2:00"}},
   {stage:"QF", r:"mets", b:{n:"Jānis Ēcis", c:"LV"}, div:"E-M-75", w:"Pieaugušie · Vīrieši · -75 kg", rounds:"3 × 2 min", res:{win:"r", m:"DEC", d:"Dalīts lēmums (29-28, 28-29, 29-28)", rd:3, t:"2:00"}},
   {stage:"QF", r:{n:"Oskars Dreimanis", c:"LV"}, b:{n:"Paulius Grigas", c:"LT"}, div:"E-M-75", w:"Pieaugušie · Vīrieši · -75 kg", rounds:"3 × 2 min", res:{win:"b", m:"KO", d:"TKO (sitieni ar ceļgalu)", rd:2, t:"0:58"}},
  ]},
 {id:"bfn13", n:"Baltic Fight Night 13", sport:"mma", date:"2026-10-18", city:"Rīga", venue:"Olimpiskais sporta centrs", org:"Baltic Fight Night",
  bouts:[
   {r:"ozols", b:"liepins", w:"Vieglā", rounds:"3 × 5 min", res:{win:"r", m:"KO", d:"TKO (sitieni)", rd:2, t:"3:41"}},
   {r:"vaitkus", b:"berzins", w:"Pusvidējā", rounds:"3 × 5 min", res:{win:"r", m:"DEC", d:"Vienbalsīgs lēmums (29-28, 29-28, 30-27)", rd:3, t:"5:00"}},
   {r:"kalnina", b:"tamm", w:"Salmu, sievietes", rounds:"3 × 5 min", res:{win:"r", m:"SUB", d:"Padošanās (žņaugšana no aizmugures)", rd:1, t:"4:12"}},
   {r:"nowicki", b:"krumins", w:"Smagā", rounds:"3 × 5 min", res:{win:"r", m:"KO", d:"TKO (ceļgals un sitieni)", rd:1, t:"2:05"}},
  ]},
 {id:"zr6", n:"Ziemeļu Rings 6", sport:"boks", date:"2026-09-12", city:"Liepāja", venue:"Liepājas Olimpiskais centrs", org:"Ziemeļu Rings",
  bouts:[
   {r:"zarins", b:{n:"Marko Lind", c:"EE"}, w:"Vidējā", rounds:"10 × 3 min", res:{win:"r", m:"DEC", d:"Vienbalsīgs lēmums (98-92, 97-93, 99-91)", rd:10, t:"3:00"}},
   {r:"petraitis", b:{n:"Oskars Vilks", c:"LV"}, w:"Vidējā", rounds:"8 × 3 min", res:{win:"n", m:"DEC", d:"Neizšķirts (76-76, 77-75, 75-77)", rd:8, t:"3:00"}},
   {r:"sprogis", b:{n:"Pāvels Jurčenko", c:"LV"}, w:"Vieglā", rounds:"6 × 3 min", res:{win:"r", m:"KO", d:"KO (kreisais āķis)", rd:4, t:"1:58"}},
   {r:"kask", b:{n:"Gints Ābele", c:"LV"}, w:"Vieglā", rounds:"6 × 3 min", res:{win:"r", m:"DEC", d:"Dalīts lēmums (58-56, 57-57, 58-56)", rd:6, t:"3:00"}},
  ]},
 {id:"dk25", n:"Latgales kauss", sport:"kik", date:"2026-09-06", city:"Daugavpils", venue:"Daugavpils Olimpiskais centrs", org:"Latgales Kikboksa federācija",
  bouts:[
   {r:"vitola", b:"kovalova", w:"60 kg, sievietes", rounds:"3 × 2 min", res:{win:"r", m:"DEC", d:"Dalīts lēmums (29-28, 28-29, 29-28)", rd:3, t:"2:00"}},
   {r:"lacis", b:"mets", w:"75 kg", rounds:"3 × 2 min", res:{win:"r", m:"KO", d:"KO (augstais sitiens ar kāju)", rd:2, t:"1:30"}},
  ]},
];

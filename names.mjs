/* Šaljiva imena v igri. Izvorni podatki (OSM, lidar) ostanejo s pravimi imeni, zamenjava se naredi ob gradnji. */
const N=[
 // Krvavec
 [/Krvav/g,"Kravav"],[/KRVAV(?!EC_MAP)/g,"KRAVAV"],[/\bZvoh/g,"Zvon"],[/\bZVOH/g,"ZVON"],
 [/Krišk/g,"Hrušk"],[/KRIŠK/g,"HRUŠK"],[/Gospinc/g,"Gosinc"],[/GOSPINC/g,"GOSINC"],[/Gospinec/g,"Gosinec"],
 [/Njivic/g,"Njamic"],[/NJIVIC/g,"NJAMIC"],[/\bLuža/g,"Kuža"],[/\bHanek/g,"Janek"],
 [/Tiha dolina/g,"Glasna dolina"],[/TIHA DOLINA/g,"GLASNA DOLINA"],[/Tihi dol/g,"Glasni dol"],[/\bPlato –/g,"Blato –"],
 [/Gradišče/g,"Igrišče"],[/Križišče/g,"Križkraž"],[/Kržišče/g,"Križkraž"],[/Košutna/g,"Košatna"],[/"Dedec"/g,'"Dedek"'],[/"Turna"/g,'"Tuna"'],
 [/Grintovec/g,"Grintavec"],[/"Skuta"/g,'"Smuta"'],[/Kalški greben/g,"Kolaški greben"],
 [/Hotel Rozka/g,"Hotel Rozina"],[/HOTEL ROZKA/g,"HOTEL ROZINA"],[/Sonček/g,"Lonček"],[/SONČEK/g,"LONČEK"],[/\bKekec/g,"Keks"],[/\bKEKEC/g,"KEKS"],
 [/Sladka terasa/g,"Slana terasa"],[/SLADKA TERASA/g,"SLANA TERASA"],[/Pr' Florjan/g,"Pr' Fižolu"],[/PR' FLORJAN/g,"PR' FIŽOLU"],
 [/Koča Koren\b/g,"Koča Korenje"],[/Planina Koren\b/g,"Planina Korenje"],[/Koširjeva/g,"Košarjeva"],[/Poligon FIS/g,"Poligon FIKS"],
 [/"Ror"/g,'"Ropot"'],[/"Otroška"/g,'"Otročja"'],[/"n":"Panorama"/g,'"n":"Paradajz"'],[/"Spomladanska"/g,'"Zaspanska"'],[/Tekmovalna steza/g,"Tekmovalna jeza"],
 [/Pastirska bajta/g,"Pastirska fajta"],[/Viženčar/g,"Vrtičkar"],
 [/NJAMICE BAND/g,"NJAMICE BEND"],
 // Kranjska Gora
 [/Kranjsk(a|e|o|i) Gor/g,"Sanjsk$1 Gor"],[/Vitranc/g,"Vetranc"],[/Podkor(?=[en])/g,"Pokor"],[/Pokoren FIS/g,"Pokoren FIKS"],
 [/Bedanec/g,"Bananec"],[/Brsnina/g,"Brusnica"],[/Dolenčev rut/g,"Zajčev rut"],[/Kolovrat/g,"Kolobar"],[/"Mojca /g,'"Majca '],[/"Podles"/g,'"Podlez"'],
 [/"Rožle"/g,'"Rogelj"'],[/"Ruteč"/g,'"Rutka"'],[/Tinkara/g,"Tintara"],[/Velika dolina/g,"Velika malina"],
 [/"Ciprnik"/g,'"Čipsnik"'],[/"Prisojnik"/g,'"Prisolnik"'],[/"Razor"/g,'"Brivnik"'],[/"Špik"/g,'"Špeh"'],[/"Rateče"/g,'"Ratrače"'],[/"Planica"/g,'"Plankica"'],[/Jezero Jasna/g,"Jezero Krasna"],[/"Zelenci"/g,'"Zeljenci"'],
];
// dolgi nizi so stisnjeni podatki (base64): teh se ne dotikamo
export const funny=(s)=>s.split(/("[A-Za-z0-9+\/=]{300,}")/).map((t,i)=>i%2?t:N.reduce((a,[r,b])=>a.replace(r,b),t)).join("");

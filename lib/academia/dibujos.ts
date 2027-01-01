/**
 * Academia · los dibujos en cuadritos de lo que vende cada empresa. Doce por doce, sin imágenes ni IA. No traen secretos: también los
 * usa el navegador. `a` es el color de la empresa, `b` el mismo más oscuro y `c` más claro; lo demás siempre es igual.
 */
export const TINTAS: Record<string, string> = {
  a: "var(--club)", b: "color-mix(in oklab, var(--club) 62%, #050508)", c: "color-mix(in oklab, var(--club) 45%, #f6f3ec)",
  n: "#1c1c26", w: "#f6f3ec", d: "#c4a882", r: "#ff4d5e", y: "#ffd23f", o: "#ff8a3d", g: "#5fd38d", z: "#7cc6ff", m: "#7a4a2a", k: "#4a2a18", s: "#8a8a99",
};
export const LADO_DIBUJO = 12;
const d = (...x: string[]) => x;
export const PRODUCTOS: Record<string, readonly string[]> = {
  globo: d("....aaaa....", "...acaaaa...", "..accaaaaa..", "..acaaaaaa..", "..aaaaaaaa..", "..aaaaaaab..", "..aaaaaabb..", "...aaaabb...", "....aabb....", ".....bb.....", "......w.....", ".....w......"),
  paleta: d("...aaaaaa...", "..accaaaab..", "..acaaaaab..", "..acabbaab..", "..aaabbaab..", "..aaabbaab..", "..aaabbaab..", "..aaaaaaab..", "..aaaaaabb..", ".....dd.....", ".....dd.....", ".....dd....."),
  pastel: d(".....rr.....", ".....rw.....", "...wwwwww...", "...waawaw...", "...aaaaaa...", "...acaaab...", ".wwwwwwwwww.", ".waawaawaaw.", ".aaaaaaaaaa.", ".acaacaaaab.", ".aaaaaaaabb.", "dddddddddddd"),
  patineta: d("............", "............", "............", "aa........aa", "acaaaaaaaaaa", ".bbbbbbbbbb.", "...ss..ss...", "..swwsswws..", "..swwsswws..", "...ss..ss...", "............", "............"),
  tenis: d("............", "..aaa.......", "..acaa......", "..aacaw.....", "..aaaawa....", "..aaaaawaa..", ".baaaaaaaaa.", ".bbaawwaaaaa", ".bbbaaawwaaa", "wwwwwwwwwwww", "ssswsswsswss", "............"),
  control: d("............", "............", "...aa..aa...", "..aaaaaaaa..", ".aawaaaaraa.", ".awwwaayaga.", ".aawaaaazaa.", "aaaaaaaaaaaa", "aaaabbbbaaaa", "aaab....baaa", ".aa......aa.", "............"),
  peluche: d(".aa......aa.", "acca....acca", "acaaaaaaaaca", ".aaaaaaaaaa.", ".aanaaaanaa.", ".aaaaaaaaaa.", ".aaaccccaaa.", ".aaacnncaaa.", "..aaccccaa..", ".aaabbbbaaa.", "aaaabbbbaaaa", "..aaa..aaa.."),
  chocolate: d("..kkkkkkkk..", "..kmmkkmmk..", "..kmmkkmmk..", "..kkkkkkkk..", "..kmmkkmmk..", "..kmmkkmmk..", ".wwwwwwwwww.", ".aaaaaaaaaa.", ".acccccaaaa.", ".accaaaaaba.", ".aaaaaabbba.", ".wwwwwwwwww."),
  sombrero: d("............", "....aaaa....", "...accaaa...", "...acaaaa...", "...acaaab...", "...aaaaab...", "...wwwwww...", "...wwwwww...", "aaaaaaaaaaaa", ".abbbbbbbba.", "............", "............"),
  robot: d(".....r......", ".....s......", "..aaaaaaaa..", "..awwwwwwa..", "..awnwwnwa..", "..awwwwwwa..", "..aaaaaaaa..", "s.abbbbbba.s", "ssabyybrbass", "s.abbbbbba.s", "...ss..ss...", "..sss..sss.."),
  vela: d(".....y......", ".....yy.....", "....yoy.....", "....yoy.....", ".....w......", "...aaaaaa...", "...acaaab...", "...acaaab...", "...aaaaab...", "...aaaaab...", "...aaaabb...", "..dddddddd.."),
  jabon: d("....zz......", "....zz..z...", ".zz.........", ".zz...zz....", ".aaaaaaaaaa.", "acccaaaaaaaa", "acaabbbbaaaa", "aaabaaaabaab", "aaabaaaabaab", "aaaabbbbaabb", ".aaaaaaaabb.", "............"),
  libro: d(".aaaaaaaaa..", ".acaaaaaaab.", ".awwwwwwwab.", ".awnwwwnwab.", ".awwwwwwwab.", ".awwwnwwwab.", ".aaawwaaaab.", ".aaawaaaaab.", ".ayyyyyyyab.", ".aaaaaaaaab.", ".wwwwwwwwwb.", "..bbbbbbbbb."),
  mascara: d("............", "aa........aa", "aaa......aaa", ".aaaaaaaaaa.", ".accaaaaaaa.", ".annnaannna.", ".anwnaanwna.", ".aaaaaaaaaa.", ".aabbbbbbaa.", "..awbwbwba..", "...aaaaaa...", "............"),
  papalote: d(".....aa.....", "....accb....", "...accabb...", "..accaabbb..", ".waaaaabbbw.", "..aaaaabbb..", "...aaaabb...", "....aabb....", ".....ab.....", ".....w.yy...", "....w..yy...", "...rr.w....."),
  frasco: d("...wwwwww...", "...wswsws...", "...aaaaaa...", "..aaaaaaaa..", "..acaaaaab..", "..wwwwwwww..", "..wwwrrwww..", "..wwrrrrww..", "..wwwrrwww..", "..wwwwwwww..", "..acaaaaab..", "...bbbbbb..."),
  engrane: d("....ssss....", ".ss.ssss.ss.", ".ssssssssss.", "..ssaaaass..", "sssaacaaasss", "sssac..aasss", "sssaa..absss", "sssaaaabasss", "..ssaabbss..", ".ssssssssss.", ".ss.ssss.ss.", "....ssss...."),
  lata: d("..ssssssss..", ".swwwwwwwws.", ".ssssssssss.", ".acaaaaaaab.", ".acaaaaaaab.", ".acwwwwwwab.", ".acwrrggwab.", ".acwrrrgwab.", ".acwwwwwwab.", ".acaaaaaabb.", ".ssssssssss.", "..ssssssss.."),
  hueso: d(".......ww...", "......wwww..", "......wwwww.", "......wwwwww", ".....wwwwwww", "....wwwdwww.", "..wwwwdd....", "wwwwwwd.....", "wwwwwd......", ".wwwww......", "..wwww......", "...ww......."),
  cubeta: d("...ssssss...", "..s......s..", ".s..zz....s.", ".swwzzwwzws.", ".aaaaaaaaaa.", "..acaaaaab..", "..acaaaaab..", "..acaaaaab..", "...acaaab...", "...acaaab...", "...aaaabb...", "....bbbb...."),
  caja: d("............", "bbbbbbbbbbbb", "bccccddccccb", "bbbbbddbbbbb", ".aaaaddaaaa.", ".acaaddaaaa.", ".acaaaaaaaa.", ".aaaaaaaaaa.", ".aaaaaawwwa.", ".aaaaaawnwa.", ".aaaaaawwwa.", ".bbbbbbbbbb."),
};
/** Lo que sale en los videos de Tiki Taka. */
export const COSITAS: Record<string, readonly string[]> = {
  gato: d("............", ".o........o.", ".oo......oo.", ".orooooooro.", ".oooooooooo.", ".oygooooygo.", ".oynooooyno.", "s.ooorrooo.s", ".swwwrrwwws.", "s.wwwwwwww.s", "..oowwwwoo..", "............"),
  perro: d("............", "..dddddddd..", ".mddddddddm.", "mmddddddddmm", "mmdnnddnndmm", "mmdnwddnwdmm", "mmddddddddmm", ".mddnnnnddm.", "..ddwnnwdd..", "...dwwwwd...", ".....rr.....", ".....rr....."),
  paloma: d("............", "...sss......", "..snsss.....", "yysssss.....", "...ggmss....", "...ssssssss.", "...ssssssszz", "...sssszzzzz", "....ssssss..", ".....ssss...", ".....o.o....", "....oo.oo..."),
  planta: d("....gg......", "...gggg..gg.", "...gggg.gggg", "....ggg.gggg", ".gg..gg.ggg.", "gggg.ggggg..", ".gggggg.....", ".....gg.....", "..oooooooo..", "..oooooooo..", "...oooooo...", "...oooooo..."),
  taco: d("............", "............", "...grgrgr...", "..grgmgmgr..", ".yyygmrmgyy.", ".yyyyyyyyyyy", "yyyyyyyyyyyy", "yyoyyyyyoyyy", "yyyyyyyyyyyy", ".yyyoyyyyyy.", "............", "............"),
  calcetin: d("...rrrrrr...", "...wwwwww...", "...rrrrrr...", "...wwwwww...", "...rrrrrr...", "...wwwwww...", "...rrrrrr...", "..wwwwwww...", ".rrrrrrrr...", "wwwwwwww....", "wwwwwww.....", ".wwwww......"),
  fuego: d("......r.....", ".....rr.....", ".r...rrr....", ".rr.rrrr..r.", "..rrrooorrr.", "..rroooorrr.", ".rroooooorr.", ".rrooyyooorr", ".rooyyyyoorr", ".rooyyyyoor.", "..rooyyoor..", "...rrrrrr..."),
  trofeo: d(".yyyyyyyyyy.", ".yywyyyyyyy.", "y.ywyyyyyy.y", "y.ywyyyyyy.y", ".yywyyyyyyy.", "...yyyyyy...", "....yyyy....", ".....yy.....", ".....yy.....", "....yyyy....", "...mmmmmm...", "..mmmmmmmm.."),
  silla: d("...bbbbbb...", "..baaaaaab..", "..baaaaaab..", "..baaaaaab..", "...bbbbbb...", ".....ss.....", ".aaaaaaaaaa.", ".bbbbbbbbbb.", ".....ss.....", ".....ss.....", "..ssssssss..", ".nn...n..nn."),
  reloj: d("............", "...dddddd...", "..dwwwnwwd..", ".dwwwwwwwwd.", ".dwwwnwwwwd.", ".dnwwnwwwnd.", ".dwwwnrrrwd.", ".dwwwwwwwwd.", "..dwwwnwwd..", "...dddddd...", "..dd....dd..", "............"),
  camioneta: d("............", "............", ".wwwwwww....", ".wwwwwwwaaa.", ".wwwwwwwazza", ".wwwwwwwazza", ".aaaaaaaaaaa", ".aaaaaaaaayy", ".bbbbbbbbbbb", "..nnn...nnn.", "..nsn...nsn.", "...n.....n.."),
  maquina: d("..s.........", "..s....s....", ".ssssssssss.", ".saaaaaaaas.", ".sawwawwaas.", ".sanwanwaas.", ".saaaaaaaas.", ".sarrrraagas", ".saaaaaayasy", ".ssssssssss.", "..ss....ss..", ".sss....sss."),
  sobre: d("............", "............", "wwwwwwwwwwww", "wdwwwwwwwwdw", "wwdwwwwwwdww", "wwwdwwwwdwww", "wwwwdrrdwwww", "wwwwwrrwwwww", "wwwwwwwwwwww", "wwwwwwwwwwww", "............", "............"),
  foco: d("....yyyy....", "..yyyyyyyy..", ".yywwyyyyyy.", ".ywwyyyyyyy.", ".ywyyyyyyyy.", ".yyyyyyyyyy.", "..yyyooyyy..", "...yyooyy...", "....yooy....", "....ssss....", "....ssss....", ".....ss....."),
  escoba: d(".........mm.", "........mm..", ".......mm...", "......mm....", ".....mm.....", "....rrr.....", "...yyyyy....", "..yyyyyyy...", ".yyoyyoyy...", "yyoyyoyyy...", "yoyyoyyy....", "yy.yy.y....."),
  taza: d("....s..s....", "...s..s.....", "....s..s....", "............", ".wwwwwwww...", ".wkkkkkkwww.", ".wwwwwwww.w.", ".waawwaaw.w.", ".waaaaaawww.", ".wwaaaaww...", "..wwaaww....", ".ssssssss..."),
  pato: d("....yyyy....", "...yyyyyy...", "...ynyyyy...", ".oooyyyyy...", ".oooyyyyy...", "....yyyy...y", "..yyyyyyyyyy", ".yyyyoooyyyy", ".yyyyyyoyyyy", ".yyyyyyyyyy.", "..yyyyyyyy..", "............"),
  nube: d("............", "....www.....", "..wwwwwww...", ".wwwwwwwwww.", "wwwwwwwwwwww", "wwwwwwwwwwww", ".ssssssssss.", "............", "..z..z..z...", ".z..z..z..z.", "............", "...z..z..z.."),
  corazon: d("............", "..rrr..rrr..", ".rwwrrrrrrr.", "rrwrrrrrrrrr", "rrrrrrrrrrrr", "rrrrrrrrrrrr", ".rrrrrrrrrr.", "..rrrrrrrr..", "...rrrrrr...", "....rrrr....", ".....rr.....", "............"),
  cama: d("............", "............", "m...........", "m...........", "mwwwzzzzzzz.", "mwwwzzzzzzzm", "mzzzzzzzzzzm", "mzzzzzzzzzzm", "mmmmmmmmmmmm", "m..........m", "m..........m", "............"),
  cuaderno: d(".s.s.s.s.s..", ".swswswswsw.", ".wwwwwwwwww.", ".wzzzzzzzzw.", ".wwwwwwwwww.", ".wzzzzzzzww.", ".wwwwwwwwww.", ".wzzzzzzzzw.", ".wwwwwwwwww.", ".wzzzzwwwww.", ".wwwwwwwrrw.", "..ssssssss.."),
  palmera: d("...gg.gg....", ".gggggggg...", "ggg.gggggg..", "gg.ggmg.ggg.", "g..g.mm..gg.", "...g..m...g.", "......m.....", ".....mm.....", ".....m......", ".....m......", "...dddddd...", "zzddddddddzz"),
  bocina: d("............", ".......s....", "......ss..y.", "....ssss...y", ".aaassss.y.y", ".aaassss.y.y", ".aaassss.y.y", ".aaassss.y.y", "....ssss...y", "......ss..y.", ".......s....", "............"),
};
export const producto = (id: string): readonly string[] => PRODUCTOS[id] ?? COSITAS[id] ?? PRODUCTOS.caja;

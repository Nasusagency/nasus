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
  caja: d("............", "bbbbbbbbbbbb", "bccccddccccb", "bbbbbddbbbbb", ".aaaaddaaaa.", ".acaaddaaaa.", ".acaaaaaaaa.", ".aaaaaaaaaa.", ".aaaaaawwwa.", ".aaaaaawnwa.", ".aaaaaawwwa.", ".bbbbbbbbbb."),
};
export const producto = (id: string): readonly string[] => PRODUCTOS[id] ?? PRODUCTOS.caja;

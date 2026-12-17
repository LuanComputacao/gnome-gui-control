// Checagem numérica da animação líquida (liquid.js), sem GNOME Shell.
// uso, na raiz do repo: gjs -I . dev/liquid-check.js
const {liquidFrame} = imports.liquid;

const fails = [];
const check = (ok, msg) => ok || fails.push(msg);
const row = h => ({height: h});

for (const [name, from, to] of [
    ['descendo', {top: 0, ...row(46)}, {top: 52, ...row(46)}],
    ['subindo', {top: 156, ...row(46)}, {top: 104, ...row(46)}],
    ['pulo longo', {top: 0, ...row(46)}, {top: 364, ...row(46)}],
]) {
    const dist = Math.abs(to.top - from.top);
    const start = liquidFrame(0, from, to);
    const end = liquidFrame(1, from, to);
    check(Math.abs(start.top - from.top) < 0.01 && Math.abs(start.height - from.height) < 0.01, `${name}: não começa na linha de origem`);
    check(Math.abs(end.top - to.top) < 0.5 && Math.abs(end.height - to.height) < 0.5, `${name}: não termina na linha de destino`);
    let overshoot = 0;
    for (let t = 0; t <= 1.0001; t += 0.01) {
        const f = liquidFrame(t, from, to);
        check(f.height >= to.height * 0.6 - 1e-9, `${name}: altura abaixo de 60% em t=${t.toFixed(2)}`);
        check(f.widthScale >= 0.88 && f.widthScale <= 1.04, `${name}: widthScale ${f.widthScale} fora de [0.88, 1.04]`);
        const past = to.top > from.top ? f.top - to.top : to.top - f.top;
        overshoot = Math.max(overshoot, past);
    }
    check(overshoot > 0 && overshoot <= dist * 0.15, `${name}: overshoot de ${(100 * overshoot / dist).toFixed(1)}% (esperado entre 0 e 15%)`);
    // A borda da frente sai na dianteira: a pílula estica antes de andar inteira.
    const early = liquidFrame(0.2, from, to);
    check(early.height > from.height, `${name}: não estica no início do pulo`);
}

print(fails.length ? `FALHOU:\n${fails.join('\n')}` : 'liquid.js ok');
if (fails.length)
    imports.system.exit(1);

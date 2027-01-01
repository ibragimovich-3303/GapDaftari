import * as store from './store.js?v=1';

const $ = s => document.querySelector(s);
const OY = ['yanvar','fevral','mart','aprel','may','iyun','iyul','avgust','sentabr','oktabr','noyabr','dekabr'];
const PER = { oy: 'har oy', ikki: 'har ikki haftada', hafta: 'har hafta' };
const BOT = 'Daromadim11_bot';
const T = window.Telefon; // faqat APK ichida bor
const SITE = T ? 'https://ibragimovich-3303.github.io/GapDaftari/' : location.origin + location.pathname;
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// ---- yordamchilar
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const som = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u00a0');
const num = s => Number(String(s).replace(/\D/g, '')) || 0;
const copy = x => JSON.parse(JSON.stringify(x));
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const day = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const fmt = d => d.getDate() + '-' + OY[d.getMonth()];
const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const addM = (d, n) => { const r = new Date(d.getFullYear(), d.getMonth() + n, 1); r.setDate(Math.min(d.getDate(), new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); return r; };
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const parse = t => t.split(/[\n,;]+/).map(s => s.trim()).filter(Boolean).map(s => s.slice(0, 30));
const dup = a => a.find((n, i) => a.findIndex(x => x.toLowerCase() === n.toLowerCase()) !== i);
const mem = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} } };
const phoneOf = id => '+' + id.split('@')[0];
const normPhone = s => { const d = s.replace(/\D/g, ''); if (d.length === 9) return '998' + d; if (d.startsWith('998')) return d.length === 12 ? d : ''; return s.trim().startsWith('+') && d.length >= 10 && d.length <= 15 ? d : ''; };

// ---- holat
let U = null, gaps = null, tab = 'pay', active = mem.get('gap-active') || '', joins = [], mode = 'in', undo = null, timer, subs = [], subFor = '';
const claims = {};          // gap id -> "men berdim" belgilari
let waits = [];             // javob kutayotgan so'rovlarim
const waitSubs = {};

// Serverdan kelgan ma'lumotni tekshirib olamiz: boshqa odam yozgan bo'lishi mumkin.
const okId = s => typeof s === 'string' && /^[a-z0-9]{1,40}$/i.test(s), okDay = s => /^\d{4}-\d\d-\d\d$/.test(s);
const clean = g => {
  if (!okId(g.id) || !okDay(g.start) || !Array.isArray(g.members)) return null;
  const members = g.members.filter(m => m && okId(m.id)).map(m => ({ id: m.id, name: String(m.name || '').slice(0, 30) })), ids = new Set(members.map(m => m.id));
  const order = [...new Set(Array.isArray(g.order) ? g.order : [])].filter(x => ids.has(x)); members.forEach(m => order.includes(m.id) || order.push(m.id));
  const paid = {};
  for (const [r, c] of Object.entries(g.paid || {})) if (/^\d{1,2}$/.test(r)) { paid[r] = {}; for (const [id, v] of Object.entries(c || {})) if (ids.has(id) && v) paid[r][id] = { d: okDay(v.d) ? v.d : iso(today()), a: Number(v.a) || 0, h: v.h === 'karta' || v.h === '' ? v.h : 'naqd' }; }
  return { id: g.id, name: String(g.name).slice(0, 40), amount: Number(g.amount) || 0, period: PER[g.period] ? g.period : 'oy', start: g.start, self: !!g.self, owner: String(g.owner), people: (g.people || []).map(String), uids: { ...g.uids }, members, order, round: Math.max(0, Number(g.round) || 0), paid, code: okId(g.code) ? g.code : '' };
};
const G = () => gaps?.find(g => g.id === active) || gaps?.[0] || null;
const boss = g => g.owner === U.id;
const mine = g => g.order.includes(g.uids[U.id]) ? g.uids[U.id] : '';

// ---- hisob-kitob
const due = (g, i) => { const s = day(g.start); return g.period === 'oy' ? addM(s, i) : addD(s, i * (g.period === 'hafta' ? 7 : 14)); };
const who = (g, id) => g.members.find(m => m.id === id)?.name ?? '';
const payers = (g, i) => g.order.filter(id => g.self || id !== g.order[i]);
const pot = g => (g.members.length - (g.self ? 0 : 1)) * g.amount;
const amt = (g, i, id) => g.paid[i]?.[id]?.a || 0;
const has = (g, i, id) => amt(g, i, id) >= g.amount;
const rest = (g, i, id) => g.amount - amt(g, i, id);
const left = (g, i) => payers(g, i).filter(id => !has(g, i, id));
const got = (g, i) => payers(g, i).reduce((t, id) => t + amt(g, i, id), 0);
const over = g => g.round >= g.order.length;
const debts = g => { const r = []; for (let i = 0; i < Math.min(g.round, g.order.length); i++) left(g, i).forEach(id => r.push({ i, id, q: rest(g, i, id) })); return r; };
const claimsOf = g => (claims[g.id] || []).filter(c => Number.isInteger(c.r) && c.r <= g.round && payers(g, c.r).includes(c.m) && !has(g, c.r, c.m) && okDay(c.d));
const claim = (g, i, id) => claimsOf(g).find(c => c.r === i && c.m === id);
const busy = (g, i) => Object.keys(g.paid[i] || {}).length + claimsOf(g).filter(c => c.r === i).length > 0;
const firstFree = g => g.round + (busy(g, g.round) ? 1 : 0);
const fresh = g => g.round === 0 && !busy(g, 0);
const when = g => { const d = due(g, g.round), n = Math.round((d - today()) / 864e5); return fmt(d) + (n > 0 ? `, ${n} kun qoldi` : n === 0 ? ', bugun' : `, ${-n} kun o‘tdi`); };
// davr nomi: oylik gapda "Dekabr 2026", haftalikda sana
const per = (g, i) => { const d = due(g, i), m = OY[d.getMonth()]; return g.period === 'oy' ? m[0].toUpperCase() + m.slice(1) + (d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '') : fmt(d); };
const rel = (g, i) => { if (g.period !== 'oy') return ''; const d = due(g, i), t = today(); return ['shu oy', 'o‘tgan oy', 'undan oldingi oy'][(t.getFullYear() - d.getFullYear()) * 12 + t.getMonth() - d.getMonth()] || ''; };
const pays = p => fmt(day(p.d)) + (p.h ? ', ' + p.h : '');
const link = g => SITE + '#k=' + g.code;
const tg = (url, text) => 'https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text);

// ---- yozish (faqat boshliq)
const FIELDS = ['name', 'amount', 'start', 'people', 'uids', 'members', 'order', 'round', 'paid'];
const pick = g => copy(Object.fromEntries(FIELDS.map(k => [k, g[k]])));
const inviteOf = g => ({ owner: g.owner, name: g.name, amount: g.amount, period: g.period, members: g.order.map(id => ({ id, name: who(g, id), taken: Object.values(g.uids).includes(id) })) });
const oops = e => { console.error(e); toast(e?.code === 'permission-denied' ? 'Bunga ruxsat yo‘q. Sahifani yangilab ko‘ring.' : 'Saqlanmadi. Internetni tekshirib, qayta urining.'); };
const write = (g, next, ops) => { if (JSON.stringify(inviteOf(g)) !== JSON.stringify(inviteOf(next))) ops = { ...ops, invite: { code: g.code, data: inviteOf(next) } }; store.saveGap(g.id, pick(next), ops).catch(oops); };
const change = (msg, fn, ops = {}, can = true) => {
  const g = G(), next = copy(g); fn(next); write(g, next, ops);
  undo = can ? () => write(next, copy(g), { drop: ops.put, put: ops.drop }) : null; toast(msg, can);
};
const settle = (g, i, id, a, h, d) => { (g.paid[i] ||= {})[id] = { d: d || iso(today()), a, h: h || 'naqd' }; };
const raw = c => c ? [{ r: c.r, m: c.m, h: c.h, d: c.d, u: c.u }] : [];
const toast = (msg, can) => { const t = $('#toast'); t.firstElementChild.textContent = msg; t.lastElementChild.hidden = !can; t.hidden = false; clearTimeout(timer); timer = setTimeout(() => { t.hidden = true; undo = null; }, 6500); };

// Ikki kishining navbatini almashtiradi, o'sha navbatlardagi to'lov yozuvi ham joyini topadi
const swapTurn = (g, i, j) => { const o = g.order, a = o[i], b = o[j]; o[i] = b; o[j] = a; if (!g.self) for (const [r, was, now] of [[i, a, b], [j, b, a]]) { const c = g.paid[r]; if (!c) continue; if (c[now]) c[was] = c[now]; delete c[now]; } };

// ---- davra rasmi
const PLATE = pct => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="47.5" r="27" fill="var(--table)"/><circle cx="50" cy="47.5" r="24.5" fill="none" stroke="#ffffff55" stroke-width="1.1" stroke-linecap="round" stroke-dasharray="0 2.565"/><circle cx="50" cy="47.5" r="27" fill="none" stroke="#ffffff40" stroke-width="1.6"/><circle cx="50" cy="47.5" r="27" fill="none" stroke="#ffc83d" stroke-width="2.2" pathLength="100" stroke-dasharray="${pct} 100" transform="rotate(-90 50 47.5)"/></svg>`;
const spot = (k, n) => { const a = k / n * 2 * Math.PI - Math.PI / 2; return `left:${50 + 40.5 * Math.cos(a)}%;top:${47.5 + 40.5 * Math.sin(a)}%`; };
const blank = ok => PLATE(ok / 8 * 100) + [...Array(8)].map((_, k) => `<span class="seat ${k === 0 ? 'ol' : k <= ok ? 'ok' : ''}" style="${spot(k, 8)};width:13%;height:13%"></span>`).join('');
const ring = g => {
  const n = g.order.length, end = over(g), i = g.round, sum = end ? 0 : got(g, i), self = mine(g), size = Math.min(13, Math.floor(2 * Math.PI * 39 / n * .8 * 10) / 10), names = n <= 12;
  const seats = g.order.map((id, k) => {
    const nm = who(g, id), rec = !end && k === i, ok = end || has(g, i, id), cl = !ok && claim(g, i, id), pt = !ok && amt(g, i, id) > 0;
    const st = rec ? 'navbat oladi' : ok ? 'berdi' : cl ? 'tasdiq kutyapti' : pt ? 'bir qismini berdi' : 'hali bermadi';
    return `<button class="seat ${rec ? 'ol' : ok ? 'ok' : cl ? 'cl' : pt ? 'pt' : ''}" style="${spot(k, n)};width:${size}%;height:${size}%;font-size:${size * (n > 16 ? .5 : .33)}cqi" data-k="s${id}" data-i="${id}" data-a="${!boss(g) || end || rec && !g.self ? 'see' : 'pay'}" aria-label="${esc(nm)}: ${st}">${esc(nm.slice(0, n > 16 ? 1 : 2))}${names ? `<i>${id === self ? 'Siz' : esc(nm)}</i>` : ''}</button>`;
  }).join('');
  const L = end ? [] : left(g, i), key = [['a', 'berdi'], ['', 'hali bermadi'], L.some(id => claim(g, i, id)) && ['q', 'tasdiq kutyapti'], L.some(id => amt(g, i, id) && !claim(g, i, id)) && ['p', 'bir qismini berdi'], ['c', 'navbat oladi']];
  $('#key').innerHTML = end ? '' : key.filter(Boolean).map(([c, t]) => `<span class="${c}">${t}</span>`).join('');
  return PLATE(end ? 100 : sum / (payers(g, i).length * g.amount || 1) * 100) + `<div class="mid" style="top:24.5%;bottom:29.5%">${end ? '<b>Tugadi</b><span>hamma navbatini oldi</span>' : `<span>yig‘ildi</span><b>${som(sum)}</b><span>jami ${som(pot(g))} so‘m</span>`}</div>` + seats;
};

// ---- sahifalar
const bellCard = () => T && !T.eslatmaBor() && !mem.get('gap-bell') ? `<section class="debt ask"><p>Gap kunini eslatib turaymi?</p><p class="mut" style="font-weight:400;margin:4px 0 12px">To‘lov kunidan bir kun oldin va o‘sha kuni telefoningizga xabar chiqadi.</p><div class="two" style="margin-bottom:12px"><button class="sec" data-a="nobell">Kerak emas</button><button class="sec yes" data-a="bell">Ha</button></div></section>` : '';
const waitCards = () => waits.length ? `<section class="debt ask"><p>Javob kutilyapti</p><ul>${waits.map(w => `<li><div class="row"><span><strong>${esc(w.name)}</strong><span class="mut">Boshliq ruxsat bersa, gap shu yerda ochiladi</span></span><button class="sec" data-a="unwait" data-i="${w.gid}">Bekor qilish</button></div></li>`).join('')}</ul></section>` : '';
const joinCards = g => joins.length && boss(g) ? `<section class="debt ask"><p>Gapga qo‘shilmoqchi</p><ul>${joins.map(j => { const t = g.members.some(m => m.id === j.m), taken = Object.values(g.uids).includes(j.m); return `<li><div class="row"><span><strong>${esc(j.name || 'Ismsiz')}</strong><span class="mut">${esc(phoneOf(j.id))}<br>${t ? `“${esc(who(g, j.m))}” men deyapti${taken ? '. Diqqat: bu ism boshqa odamga ulangan' : ''}` : 'Tanlagan ismi ro‘yxatda yo‘q'}</span></span><button class="sec" data-a="nojoin" data-i="${esc(j.id)}">Yo‘q</button>${t ? `<button class="sec yes" data-a="join" data-i="${esc(j.id)}">Ha</button>` : ''}</div></li>`; }).join('')}</ul></section>` : '';
const views = {
  home: () => waitCards() + `<h2>${waits.length ? 'Yoki o‘z gapingizni oching' : 'Hali gapingiz yo‘q'}</h2><p class="mut" style="margin-top:6px">Gapni o‘zingiz boshlang yoki boshliq yuborgan havola orqali qo‘shiling.</p><div class="act"><button class="pri" data-a="new">Yangi gap ochish</button><button class="sec" data-a="code">Havola bilan qo‘shilish</button><button class="sec" data-a="out">Chiqish</button></div><p class="mut note">Ilova faqat hisob yuritadi. Pulni o‘zida saqlamaydi va o‘tkazmaydi.</p>`,
  pay(g) {
    if (!boss(g)) return views.my(g);
    const ds = debts(g), cs = claimsOf(g), me = mine(g);
    const head = joinCards(g) + bellCard() + (cs.length ? `<section class="debt ask"><p>Tasdiqlang: pulni oldingizmi?</p><ul>${cs.map(c => `<li><div class="row"><span><strong>${esc(who(g, c.m))}</strong><span class="mut">${som(rest(g, c.r, c.m))} so‘m, ${c.h === 'karta' ? 'karta' : 'naqd'}${c.r < g.round ? ', ' + fmt(due(g, c.r)) : ''}</span></span><button class="sec" data-a="deny" data-i="${c.r}|${c.m}">Yo‘q</button><button class="sec yes" data-a="ok" data-i="${c.r}|${c.m}">Ha</button></div></li>`).join('')}</ul></section>` : '')
      + (ds.length ? `<section class="debt"><p>Oldingi navbatlardan qarz</p><ul>${ds.map(({ i, id, q }) => `<li><div class="row"><span><strong>${esc(who(g, id))}</strong><span class="mut">${fmt(due(g, i))}, ${som(q)} so‘m</span></span><button class="sec" data-a="debt" data-i="${i}|${id}">Berdi</button><button class="more" data-a="part" data-i="${i}|${id}" aria-label="${esc(who(g, id))}: bo‘lib berish">⋯</button></div></li>`).join('')}</ul></section>` : '');
    if (over(g)) return head + `<h2>Gap tugadi</h2><p class="mut">Hamma navbatini oldi. Shu odamlar bilan yana boshlash mumkin.</p><div class="act"><button class="pri" data-a="again">Yangi davra boshlash</button><button class="sec" data-a="report">Guruhga hisobot</button></div>`;
    const i = g.round, l = left(g, i), alone = g.people.length < 2;
    const began = g.round === 0 && due(g, 1) <= today();
    return head + (began ? `<section class="debt ask"><p>Bu gap oldin boshlanganmi?</p><p class="mut" style="font-weight:400;margin:4px 0 12px">Oldin kim navbat olganini belgilang, hisob to‘g‘ri oydan davom etadi.</p><div class="act" style="margin:0 0 12px"><button class="sec yes" data-a="past">O‘tgan navbatlarni belgilash</button></div></section>` : '') + (alone ? `<section class="debt"><p>A’zolarni chaqiring</p><p class="mut" style="font-weight:400;margin:4px 0 12px">Havolani Telegram guruhiga tashlang. Har kim o‘z navbati va to‘lovini ko‘radi.</p><div class="act" style="margin:0 0 12px"><button class="pri" data-a="invite">Taklif havolasi</button></div></section>` : '')
      + `<div class="hd"><h2>${l.length ? l.length + ' kishi qoldi' : 'Hamma berdi'}</h2>${l.length ? '<button class="sec" data-a="remind">Eslatma</button>' : ''}</div>
    <ul>${payers(g, i).map(id => { const p = g.paid[i]?.[id], ok = has(g, i, id); return `<li class="pair"><button class="row" data-a="pay" data-i="${id}" data-k="p${id}" aria-pressed="${ok ? true : p ? 'mixed' : false}"><span class="box" style="flex:none">${CHECK}</span><span style="flex:1"><strong>${esc(who(g, id))}${id === me ? ' (siz)' : ''}</strong></span><span class="mut">${ok ? pays(p) : claim(g, i, id) ? 'tasdiq kutyapti' : p ? som(rest(g, i, id)) + ' qoldi' : som(g.amount) + ' so‘m'}</span></button><button class="more" data-a="part" data-i="${i}|${id}" aria-label="${esc(who(g, id))}: summa va usul">⋯</button></li>`; }).join('')}</ul>
    <div class="act"><button class="pri" data-a="hand">Pul topshirildi: ${esc(who(g, g.order[i]))}</button><button class="sec" data-a="report">Guruhga hisobot</button></div>
    ${g.round === 0 && !began ? '<div class="act" style="margin-top:10px"><button class="sec" data-a="past">Oldin o‘tgan navbatlarni belgilash</button></div>' : ''}<p class="mut note">⋯ tugmasi: bo‘lib berish, naqd yoki karta.</p>`;
  },
  my(g) {
    const id = mine(g); if (!id) return `<h2>Siz bu gapda a’zo emassiz</h2><p class="mut">Boshliqdan ismingizni qayta ulashni so‘rang.</p>`;
    const k = g.order.indexOf(id), i = g.round, d = due(g, k), ds = debts(g).filter(x => x.id === id), tot = Object.values(g.paid).reduce((t, c) => t + (c[id]?.a || 0), 0);
    const c = over(g) ? null : claim(g, i, id), p = g.paid[i]?.[id];
    const st = over(g) ? '<h2>Gap tugadi</h2>' : k === i && !g.self ? '<h2>Bu safar pulni siz olasiz</h2>' : has(g, i, id) ? `<h2>Bu safar berdingiz</h2><p class="mut">${pays(p)}. Boshliq tasdiqlagan.</p>`
      : c ? `<h2>Boshliq tasdiqlashi kutilyapti</h2><p class="mut">Siz ${fmt(day(c.d))} kuni “berdim” deb belgiladingiz, ${c.h === 'karta' ? 'karta' : 'naqd'}.</p><div class="act"><button class="sec" data-a="unclaim" data-i="${i}|${id}">Bekor qilish</button></div>`
        : `<h2>Bu safar ${som(rest(g, i, id))} so‘m berasiz</h2><p class="mut">${p ? `${som(p.a)} so‘m bergansiz. ` : ''}Muddat: ${when(g)}.</p><div class="two" style="margin-top:12px"><label class="rad"><input type="radio" name="how" value="naqd" checked>Naqd</label><label class="rad"><input type="radio" name="how" value="karta">Karta</label></div><div class="act"><button class="pri" data-a="claim" data-i="${i}|${id}">Men berdim</button></div>`;
    return waitCards() + bellCard() + `<section class="mine" style="margin-top:0"><span>${k < i ? 'Navbatingizni olgansiz' : 'Sizning navbatingiz'}</span><b>${fmt(d)}${d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : ''}</b><span>${som(pot(g))} so‘m. Shu paytgacha ${som(tot)} so‘m bergansiz.</span></section>
    <section style="margin-top:22px">${st}</section>
    ${ds.length ? `<section class="debt" style="margin-top:22px"><p>Qarzingiz bor</p><ul>${ds.map(x => `<li><div class="row"><span><strong>${som(x.q)} so‘m</strong><span class="mut">${fmt(due(g, x.i))} navbatidan</span></span>${claim(g, x.i, id) ? '<span class="tag">kutilyapti</span>' : `<button class="sec" data-a="claim" data-i="${x.i}|${id}">Men berdim</button>`}</div></li>`).join('')}</ul></section>` : ''}`;
  },
  turn(g) {
    const b = boss(g), f = b ? firstFree(g) : g.order.length, y = new Date().getFullYear(), me = mine(g);
    return `<div class="hd"><h2>Kim qachon oladi</h2>${g.order.length - f > 1 ? '<button class="sec" data-a="lots">Qur’a tashlash</button>' : ''}</div><p class="mut">Har safar ${som(pot(g))} so‘m.${b ? ' Hali kelmagan navbatlarni almashtirsa bo‘ladi.' : ''}</p>
    <ul>${g.order.map((id, k) => { const d = due(g, k); return `<li><div class="row"><div class="date">${fmt(d)}${d.getFullYear() !== y ? `<small>${d.getFullYear()}</small>` : ''}</div><span><strong>${esc(who(g, id))}${id === me ? ' (siz)' : ''}</strong></span>${k < g.round ? '<span class="tag">olgan</span>' : k === g.round ? '<span class="tag now">hozir</span>' : ''}${k >= f ? `<div class="mv"><button data-a="mv" data-i="${k}|-1" data-k="u${id}" aria-label="${esc(who(g, id))}: oldinga" ${k === f ? 'disabled' : ''}>↑</button><button data-a="mv" data-i="${k}|1" data-k="d${id}" aria-label="${esc(who(g, id))}: orqaga" ${k === g.order.length - 1 ? 'disabled' : ''}>↓</button></div>` : ''}</div></li>`; }).join('')}</ul>${b && !over(g) ? `<div class="act"><button class="sec" data-a="past">${g.round ? 'O‘tgan navbatlarni tuzatish' : 'Oldin o‘tgan navbatlarni belgilash'}</button></div>` : ''}`;
  },
  rep(g) {
    const n = Math.min(g.round, g.order.length), b = boss(g), past = [...Array(n).keys()].reverse(), card = i => `<div><span>${per(g, i)}${rel(g, i) ? ', ' + rel(g, i) : ''}</span><b>${esc(who(g, g.order[i]))}</b><span>${som(got(g, i))} so‘m oldi</span></div>`;
    const row = i => { const l = left(g, i).length, now = i === g.round; return `<li><button class="row" data-a="month" data-i="${i}"><div class="date" style="width:104px">${per(g, i)}</div><span><strong>${esc(who(g, g.order[i]))}</strong><span class="mut">${som(got(g, i))} so‘m${now ? ' yig‘ildi' : l ? `, <b style="color:var(--link)">${l} kishi qarzdor</b>` : ', hamma berdi'}</span></span><span class="tag ${now ? 'now' : ''}">${now ? 'hozir' : 'olgan'}</span></button></li>`; };
    return `<div class="hd"><h2>${g.period === 'oy' ? 'Oylik hisobot' : 'Navbatlar hisoboti'}</h2></div>` + (n ? `<div class="last">${card(n - 1)}${n > 1 ? card(n - 2) : ''}</div><p>${n} kishi oldi, ${g.order.length - n} kishi qoldi. Jami ${som(past.reduce((t, i) => t + got(g, i), 0))} so‘m tarqatildi.</p>` : '<p class="mut">Hali hech kim navbat olmagan.</p>')
      + `<ul style="margin-top:8px">${over(g) ? '' : row(n)}${past.map(row).join('')}</ul><p class="mut" style="margin-top:10px">Oyni bossangiz, kim qachon bergani ochiladi.</p><div class="act">${n ? '<button class="pri" data-a="repall">To‘liq hisobotni yuborish</button>' : ''}${b && !over(g) ? `<button class="sec" data-a="past">${n ? 'O‘tgan navbatlarni tuzatish' : 'Oldin o‘tgan navbatlarni belgilash'}</button>` : ''}</div>`;
  },
  mem(g) {
    const b = boss(g), ds = debts(g), fr = fresh(g) && b, me = mine(g);
    return joinCards(g) + `<div class="hd"><h2>${g.members.length} a’zo</h2>${b ? '<button class="sec" data-a="invite">Taklif havolasi</button>' : ''}</div>
    <ul>${g.order.map(id => { const sum = Object.values(g.paid).reduce((t, c) => t + (c[id]?.a || 0), 0), q = ds.filter(x => x.id === id).reduce((t, x) => t + x.q, 0), u = Object.keys(g.uids).find(x => g.uids[x] === id); return `<li><div class="row"><span><strong>${esc(who(g, id))}${id === me ? ' (siz)' : ''}</strong><span class="mut">Jami berdi: ${som(sum)} so‘m${q ? `<br><b style="color:var(--link)">Qarzi: ${som(q)} so‘m</b>` : ''}${id === me ? '' : u ? `<br><a class="tel" href="tel:${esc(phoneOf(u))}">${esc(phoneOf(u))}</a>` : '<br>Ilovaga hali kirmagan'}</span></span>${b ? `<button class="sec" data-a="edit" data-i="${id}" aria-label="${esc(who(g, id))}: tahrirlash">Tahrir</button>` : ''}</div></li>`; }).join('')}</ul>
    ${fr ? '<div class="act"><button class="sec" data-a="add">A’zo qo‘shish</button></div>' : b ? '<p class="mut note">To‘lovlar boshlangan, shuning uchun a’zo soni o‘zgarmaydi. Birovning o‘rniga boshqa odam kirsa, ismini almashtiring.</p>' : ''}`;
  }
};
const draw = () => {
  if (!U) return;
  if (gaps === null) { $('#main').innerHTML = '<p class="mut">Yuklanmoqda…</p>'; $('#gname').textContent = 'Gap daftari'; $('#gmeta').textContent = ''; $('#ring').innerHTML = blank(0); $('#nav').hidden = $('#menu').hidden = true; $('.app').dataset.t = 'home'; return; }
  const g = G(), k = document.activeElement?.dataset?.k, how = $('[name=how]:checked')?.value;
  $('#nav').hidden = $('#menu').hidden = !g; $('.app').dataset.t = g ? tab : 'home';
  if (!g) { $('#gname').textContent = 'Gap daftari'; $('#gmeta').textContent = 'Salom, ' + (U.name || phoneOf(U.id)); $('#ring').innerHTML = blank(4); $('#key').innerHTML = ''; $('#main').innerHTML = views.home(); return; }
  $('#gname').textContent = g.name;
  $('#gmeta').textContent = over(g) ? g.members.length + ' kishi, tugagan' : `Navbat: ${who(g, g.order[g.round])}. ${when(g)}`;
  $('#ring').innerHTML = ring(g); $('#main').innerHTML = views[tab](g);
  document.querySelectorAll('#nav button').forEach(b => b.dataset.i === tab ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (k) document.querySelector(`[data-k="${k}"]`)?.focus({ preventScroll: true });
  if (how) { const r = document.querySelector(`[name=how][value=${how}]`); if (r) r.checked = true; }
};

// ---- oynalar
const dlg = $('#dlg'), open = html => { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }, shut = () => { if (dlg.open) dlg.close(); };
dlg.addEventListener('click', e => { if (e.target === dlg && !$('#nf')) shut(); });
const X = '<button class="sec" data-a="shut" type="button">Yopish</button>';
const ask = (h, p, a, i, t) => open(`<h2>${h}</h2><p>${p}</p><div class="act"><button class="pri bad" data-a="${a}" data-i="${esc(i || '')}">${t}</button>${X}</div>`);
const share = (h, p, url, text) => open(`<h2>${h}</h2><p class="mut">${p}</p><textarea id="rtext" aria-label="Matn" style="min-height:190px">${esc(text)}</textarea><div class="act"><a class="pri" id="rtg" href="${esc(tg(url, text))}" target="_blank" rel="noopener">Telegramda yuborish</a><button class="sec" data-a="copy">Nusxa olish</button>${X}</div>`);
const owe = (g, i, id) => who(g, id) + (amt(g, i, id) ? ` (${som(rest(g, i, id))} qoldi)` : '');
const reminder = g => `Assalomu alaykum! «${g.name}» bo‘yicha eslatma.\nNavbat: ${who(g, g.order[g.round])}, ${fmt(due(g, g.round))}.\nHar kishidan: ${som(g.amount)} so‘m.\nHali bermaganlar: ${left(g, g.round).map(id => owe(g, g.round, id)).join(', ')}.`;
const report = g => {
  const i = g.round, d = debts(g), t = [`«${g.name}» hisoboti, ${fmt(today())}`];
  if (over(g)) t.push('Gap tugadi, hamma navbatini oldi.');
  else {
    const ok = payers(g, i).filter(id => has(g, i, id)), l = left(g, i);
    t.push(`Navbat: ${who(g, g.order[i])}, ${fmt(due(g, i))}`, `Yig‘ildi: ${som(got(g, i))} / ${som(pot(g))} so‘m`);
    if (ok.length) t.push(`Berdi: ${ok.map(id => who(g, id)).join(', ')}`);
    if (l.length) t.push(`Qoldi: ${l.map(id => owe(g, i, id)).join(', ')}`);
    if (g.order[i + 1]) t.push(`Keyingi navbat: ${who(g, g.order[i + 1])}, ${fmt(due(g, i + 1))}`);
  }
  if (d.length) t.push(`Oldingi qarzlar: ${d.map(x => `${who(g, x.id)} ${som(x.q)} so‘m (${fmt(due(g, x.i))})`).join(', ')}`);
  return t.join('\n');
};
const repMonth = (g, i) => { const ok = payers(g, i).filter(id => has(g, i, id)), l = left(g, i), t = [`«${g.name}», ${per(g, i)} hisoboti`, `${i < g.round ? 'Navbatni oldi' : 'Navbat'}: ${who(g, g.order[i])}, ${fmt(due(g, i))}`, `Yig‘ildi: ${som(got(g, i))} / ${som(pot(g))} so‘m`]; if (ok.length) t.push(`Berdi: ${ok.map(id => who(g, id)).join(', ')}`); if (l.length) t.push(`${i < g.round ? 'Qarzdor' : 'Qoldi'}: ${l.map(id => owe(g, i, id)).join(', ')}`); return t.join('\n'); };
const repAll = g => { const n = Math.min(g.round, g.order.length), next = g.order.slice(n + 1), d = debts(g), t = [`«${g.name}» to‘liq hisoboti, ${fmt(today())}`, '']; for (let i = 0; i < n; i++) t.push(`${per(g, i)}: ${who(g, g.order[i])} oldi, ${som(got(g, i))} so‘m`); t.push('', `Olganlar: ${n} kishi, qolganlar: ${g.order.length - n} kishi`); if (!over(g)) t.push(`Hozirgi navbat: ${who(g, g.order[n])}, ${fmt(due(g, n))}`); if (next.length) t.push(`Keyingilar: ${next.map((id, k) => `${who(g, id)} (${per(g, n + 1 + k)})`).join(', ')}`); if (d.length) t.push(`Qarzlar: ${d.map(x => `${who(g, x.id)} ${som(x.q)} so‘m (${per(g, x.i)})`).join(', ')}`); return t.join('\n'); };
// O'tgan navbatlar oynasi: gap ilovadan oldin boshlangan bo'lsa
let P = null;
const back = (g, k) => iso(g.period === 'oy' ? addM(day(g.start), -k) : addD(day(g.start), -k * (g.period === 'hafta' ? 7 : 14)));
const pastRows = () => {
  const g = G(), v = { ...g, start: P.start, order: [...P.who, ...g.order.filter(id => !P.who.includes(id))] }, okd = okDay(P.start);
  $('#prows').innerHTML = P.who.map((id, i) => `<label class="prow"><b>${okd ? per(v, i) : i + 1 + '-navbat'}</b><select id="h-p${i}" data-p="${i}" aria-label="${i + 1}-navbatni kim olgan">${g.order.map(m => `<option value="${m}" ${m === id ? 'selected' : ''}>${esc(who(g, m))}</option>`).join('')}</select></label>`).join('');
  $('#hsum').textContent = okd ? `Hozirgi navbat: ${who(g, v.order[P.who.length])}, ${fmt(due(v, P.who.length))}. Yana ${g.order.length - P.who.length} kishi qoldi.` : 'Birinchi navbat kunini tanlang.';
};
const two = v => { const [i, id] = v.split('|'); return [+i, id]; };
let D = null; // yangi gap qoralamasi, sahifa yangilansa ham saqlanadi
const draft = () => D ||= JSON.parse(mem.get('gap-draft') || 'null') || { name: '', amount: '', period: 'oy', start: iso(addD(today(), 7)), names: '', self: false, lots: false, me: true, old: false };
const people = d => [...(d.me && U.name ? [U.name] : []), ...parse(d.names)];
const sumLine = () => { const d = draft(), n = people(d).length, a = num(d.amount), e = $('#nsum'); if (!e) return; e.hidden = !(n > 1 && a); e.textContent = `${n} kishi. Har safar navbatdagi odam ${som((n - (d.self ? 0 : 1)) * a)} so‘m oladi.`; };
const nextRound = () => { const g = G(), n = who(g, g.order[g.round]); shut(); change(`${n} navbatini oldi`, x => { x.paid[x.round] ||= {}; x.round++; }); $('.app').scrollTo({ top: 0 }); };
const openInvite = async code => {
  let v; try { v = await store.getInvite(code); } catch (e) { return oops(e); }
  mem.set('gap-inv', null);
  if (!v || !okId(v.gid) || !Array.isArray(v.members)) return open(`<h2>Havola eskirgan</h2><p>Boshliqdan yangi taklif havolasini so‘rang.</p><div class="act">${X}</div>`);
  if (gaps?.some(g => g.id === v.gid)) { active = v.gid; mem.set('gap-active', active); draw(); return toast('Siz bu gapda borsiz'); }
  const list = v.members.filter(m => okId(m.id));
  open(`<form id="jf" data-gid="${v.gid}" data-code="${esc(code)}" data-name="${esc(String(v.name).slice(0, 40))}"><h2>${esc(String(v.name).slice(0, 40))}</h2><p class="mut">${list.length} kishi, ${PER[v.period] || ''} ${som(Number(v.amount) || 0)} so‘m.</p><p style="margin-top:14px;font-weight:700">Siz kimsiz?</p>${list.map(m => `<label class="opt"><input type="radio" name="jm" value="${m.id}" ${m.taken ? 'disabled' : ''}><span>${esc(String(m.name).slice(0, 30))}</span>${m.taken ? '<small>band</small>' : ''}</label>`).join('')}<p class="err" id="jerr" role="alert"></p><p class="mut note" style="margin-top:4px">Boshliq ruxsat bergach qo‘shilasiz. Telefon raqamingizni shu gap a’zolari ko‘radi.</p><div class="act"><button class="pri">So‘rov yuborish</button>${X}</div></form>`);
};
const setWaits = w => { waits = w; mem.set('gap-waits-' + U.id, JSON.stringify(w)); w.forEach(x => { waitSubs[x.gid] ||= store.watchMyJoin(x.gid, there => { if (there) return; waitSubs[x.gid]?.(); delete waitSubs[x.gid]; if (!waits.some(y => y.gid === x.gid)) return; setWaits(waits.filter(y => y.gid !== x.gid)); draw(); setTimeout(() => toast(gaps?.some(g => g.id === x.gid) ? `«${x.name}» gapiga qo‘shildingiz` : `«${x.name}»: so‘rovingiz qabul qilinmadi`), 1500); }, () => {}); }); };

// ---- amallar
const act = {
  mode(m) { mode = m; authView(); },
  eye(_, b) { const p = $('#a-pass'), s = p.type === 'password'; p.type = s ? 'text' : 'password'; b.textContent = s ? 'Yashirish' : 'Ko‘rsatish'; },
  forgot() { open(`<h2>Parolni unutdingizmi?</h2><p>Telegramda yordam botiga yozing va telefon raqamingizni ayting. Gaplaringiz yo‘qolmaydi.</p><div class="act"><a class="pri" href="https://t.me/${BOT}" target="_blank" rel="noopener">@${BOT}</a>${X}</div>`); },
  tab(i) { tab = i; draw(); $('.app').scrollTo({ top: 0 }); },
  see(id) { const g = G(), i = g.round; toast(over(g) ? who(g, id) : `${who(g, id)}: ${id === g.order[i] && !g.self ? 'bu safar pul oladi' : has(g, i, id) ? 'berdi' : claim(g, i, id) ? 'tasdiq kutyapti' : 'hali bermadi'}`); },
  pay(id) { const g = G(), i = g.round, was = has(g, i, id); if (claim(g, i, id)) return act.ok(i + '|' + id); if (amt(g, i, id) && !was) return act.part(i + '|' + id); change(`${who(g, id)}: ${was ? 'belgi olib tashlandi' : 'berdi'}`, x => { was ? delete x.paid[i][id] : settle(x, i, id, x.amount); }); },
  ok(v) { const [i, id] = two(v), g = G(), c = claim(g, i, id); if (c) change(`${who(g, id)}: tasdiqlandi`, x => settle(x, i, id, x.amount, c.h === 'karta' ? 'karta' : 'naqd', c.d), { drop: raw(c) }); },
  deny(v) { const [i, id] = two(v), g = G(), c = claim(g, i, id); if (c) change(`${who(g, id)}: tasdiqlanmadi`, () => {}, { drop: raw(c) }); },
  debt(v) { const [i, id] = two(v), g = G(); change(`${who(g, id)} qarzini berdi`, x => settle(x, i, id, x.amount), { drop: raw(claim(g, i, id)) }); },
  part(v) { const [i, id] = two(v), g = G(), p = g.paid[i]?.[id], h = p?.h || claim(g, i, id)?.h || 'naqd'; open(`<form id="pf" data-i="${v}"><h2>${esc(who(g, id))}</h2><p class="mut">${fmt(due(g, i))} navbati uchun ${som(g.amount)} so‘m berishi kerak.</p><label>Hozirgacha jami bergani, so‘m<input id="p-sum" inputmode="numeric" maxlength="20" value="${som(p?.a || g.amount)}"></label><div class="two" style="margin-top:12px"><label class="rad"><input type="radio" name="ph" value="naqd" ${h !== 'karta' ? 'checked' : ''}>Naqd</label><label class="rad"><input type="radio" name="ph" value="karta" ${h === 'karta' ? 'checked' : ''}>Karta</label></div><p class="err" id="perr" role="alert"></p><div class="act"><button class="pri">Saqlash</button>${p ? `<button class="sec" type="button" data-a="clear" data-i="${v}">Belgini olib tashlash</button>` : ''}${X}</div></form>`); },
  clear(v) { const [i, id] = two(v); shut(); change(`${who(G(), id)}: belgi olib tashlandi`, x => { delete x.paid[i][id]; }); },
  claim(v) { const [i, id] = two(v), g = G(), h = i === g.round && $('[name=how]:checked')?.value || 'naqd'; store.putClaim(g.id, { r: i, m: id, h, d: iso(today()) }).catch(oops); toast('Boshliqqa yuborildi'); },
  unclaim(v) { const [i, id] = two(v); store.dropClaim(G().id, { r: i, m: id }).catch(oops); toast('Bekor qilindi'); },
  hand() { const g = G(), l = left(g, g.round); if (!l.length) return nextRound(); open(`<h2>Hali ${l.length} kishi to‘liq bermadi</h2><p>${l.map(id => esc(who(g, id))).join(', ')}.</p><p style="margin-top:10px">Keyingi navbatga o‘tsangiz, ular qarzdor bo‘lib yozilib qoladi.</p><div class="act"><button class="pri" data-a="next">Baribir o‘tish</button>${X}</div>`); },
  next: nextRound,
  remind() { const g = G(); share('Guruhga eslatma', 'Kerak bo‘lsa, matnni o‘zgartiring.', link(g), reminder(g)); },
  report() { const g = G(); share('Guruhga hisobot', 'Telegram guruhiga yuboring.', link(g), report(g)); },
  async copy() { const t = $('#rtext') || $('#ilink'); try { T ? T.nusxa(t.value) : await navigator.clipboard.writeText(t.value); shut(); toast('Nusxa olindi'); } catch { t.focus(); t.select(); toast('Matn belgilandi, ustiga bosib nusxa oling'); } },
  lots() { change('Qur’a tashlandi', (x, f = firstFree(G())) => { x.order = [...x.order.slice(0, f), ...shuffle(x.order.slice(f))]; }); },
  mv(v) { const [k, d] = v.split('|').map(Number); change('Navbat almashdi', ({ order: o }) => { [o[k], o[k + d]] = [o[k + d], o[k]]; }); },
  month(v) { const g = G(), i = +v, b = boss(g), done = i < g.round; open(`<h2>${per(g, i)}</h2><p><b>${esc(who(g, g.order[i]))}</b> ${done ? 'navbatini olgan' : 'navbatda'}. ${som(got(g, i))} / ${som(pot(g))} so‘m yig‘il${done ? 'gan' : 'di'}.</p><ul style="margin-top:8px">${payers(g, i).map(id => { const p = g.paid[i]?.[id], ok = has(g, i, id); return `<li class="pair"><div class="row"><span><strong>${esc(who(g, id))}</strong></span><span class="mut">${ok ? p.h ? pays(p) : 'bergan' : p ? som(rest(g, i, id)) + ' qoldi' : done ? '<b style="color:var(--link)">qarzdor</b>' : 'bermadi'}</span></div>${b ? `<button class="more" data-a="part" data-i="${i}|${id}" aria-label="${esc(who(g, id))}: o‘zgartirish">⋯</button>` : ''}</li>`; }).join('')}</ul><div class="act"><button class="pri" data-a="repm" data-i="${i}">Shu oyni yuborish</button>${X}</div>`.replace('Shu oyni', g.period === 'oy' ? 'Shu oyni' : 'Shu navbatni')); },
  repm(i) { const g = G(); share(`${per(g, +i)} hisoboti`, 'Telegram guruhiga yuboring.', link(g), repMonth(g, +i)); },
  repall() { const g = G(); share('To‘liq hisobot', 'Telegram guruhiga yuboring.', link(g), repAll(g)); },
  past() {
    const g = G(), n = g.order.length, gone = g.order.filter((_, i) => i < n - 1 && due(g, i) < today()).length, k = g.round || Math.max(1, gone);
    P = { shift: !g.round && !gone, start: g.start, who: g.order.slice(0, k), moved: false }; if (P.shift) P.start = back(g, k);
    open(`<form id="hf" novalidate><h2>O‘tgan navbatlar</h2><p class="mut">${g.round ? 'Kim qaysi oyda olganini tuzating.' : 'Ilovadan oldin nechta navbat o‘tganini va kim olganini belgilang.'}</p><div class="${g.round ? '' : 'two'}">${g.round ? '' : `<label>Nechtasi o‘tgan<select id="h-k">${[...Array(n - 1)].map((_, i) => `<option ${i + 1 === k ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label>`}<label>Birinchi navbat kuni<input id="h-start" type="date" value="${P.start}"></label></div><p style="font-weight:700;margin-top:16px">Kim olgan?</p><div id="prows"></div>${g.round ? '' : '<label class="chk"><input id="h-all" type="checkbox" checked>O‘tgan navbatlarda hamma pulini bergan</label>'}<p class="sum" id="hsum"></p><p class="err" id="herr" role="alert"></p><div class="act"><button class="pri">Saqlash</button>${X}</div></form>`); pastRows();
  },
  invite() { const g = G(), u = link(g); open(`<h2>A’zolarni chaqirish</h2><p>Bu havolani faqat gap a’zolariga yuboring. Kirgan odamni baribir o‘zingiz tasdiqlaysiz.</p><input id="ilink" aria-label="Taklif havolasi" readonly value="${esc(u)}"><div class="act"><a class="pri" href="${esc(tg(u, `«${g.name}» gapimiz hisobi endi shu yerda. Havolani oching, ro‘yxatdan o‘ting va ismingizni tanlang.`))}" target="_blank" rel="noopener">Telegramda yuborish</a><button class="sec" data-a="copy">Nusxa olish</button><button class="sec" data-a="rotate">Eskisini bekor qilib, yangi havola olish</button>${X}</div>`); },
  rotate() { const g = G(), code = rnd(16); store.saveGap(g.id, { code }, { oldCode: g.code, invite: { code, data: inviteOf(g) } }).then(() => { act.invite(); toast('Yangi havola tayyor, eskisi ishlamaydi'); }).catch(oops); },
  join(id) { const g = G(), j = joins.find(x => x.id === id); if (!j) return; change(`${who(g, j.m)} qo‘shildi`, x => { for (const u in x.uids) if (x.uids[u] === j.m) { delete x.uids[u]; if (u !== x.owner) x.people = x.people.filter(p => p !== u); } x.people = [...x.people.filter(p => p !== id), id]; x.uids[id] = j.m; }, { join: id }, false); },
  nojoin(id) { store.dropJoin(G().id, id).catch(oops); toast('So‘rov rad etildi'); },
  unwait(gid) { waitSubs[gid]?.(); delete waitSubs[gid]; setWaits(waits.filter(w => w.gid !== gid)); store.dropJoin(gid).catch(() => {}); draw(); },
  add() { open(`<form id="mf"><h2>A’zo qo‘shish</h2><label>Ismi<input id="m-name" maxlength="30" autocomplete="off"></label><p class="err" id="merr" role="alert"></p><div class="act"><button class="pri">Qo‘shish</button>${X}</div></form>`); $('#m-name').focus(); },
  edit(id) { const g = G(), u = Object.keys(g.uids).find(x => g.uids[x] === id); open(`<form id="mf" data-id="${id}"><h2>${esc(who(g, id))}</h2><label>Ismi<input id="m-name" maxlength="30" autocomplete="off" value="${esc(who(g, id))}"></label><p class="err" id="merr" role="alert"></p><div class="act"><button class="pri">Saqlash</button>${!u && !mine(g) ? `<button class="sec" type="button" data-a="itsme" data-i="${id}">Bu men</button>` : ''}${u && u !== g.owner ? `<button class="sec" type="button" data-a="unlinkq" data-i="${id}">Telefonini uzish</button>` : ''}${fresh(g) && g.members.length > 2 && !u ? `<button class="sec" type="button" data-a="drop" data-i="${id}">Gapdan chiqarish</button>` : ''}${X}</div></form>`); },
  itsme(id) { shut(); change('Bu ism sizga ulandi', x => { x.uids[U.id] = id; }); },
  unlinkq(id) { ask('Telefonini uzasizmi?', `${esc(who(G(), id))} bu gapni o‘z telefonida ko‘rmay qoladi. Ismi va to‘lovlari ro‘yxatda qoladi, keyin havola orqali qayta qo‘shilishi mumkin.`, 'unlink', id, 'Uzish'); },
  unlink(id) { shut(); change('Telefoni uzildi', x => { for (const u in x.uids) if (x.uids[u] === id && u !== x.owner) { delete x.uids[u]; x.people = x.people.filter(p => p !== u); } }, {}, false); },
  drop(id) { const n = who(G(), id); shut(); change(`${n} chiqarildi`, x => { x.members = x.members.filter(m => m.id !== id); x.order = x.order.filter(o => o !== id); }); },
  menu() { const c = G(); open(`<h2>Gaplarim</h2><ul>${gaps.map(g => `<li><button class="row" data-a="pick" data-i="${g.id}"><span><strong>${esc(g.name)}</strong><span class="mut">${g.members.length} kishi, ${PER[g.period]} ${som(g.amount)} so‘m${boss(g) ? ', siz boshliq' : ''}</span></span>${g === c ? '<span class="tag now">ochiq</span>' : ''}</button></li>`).join('')}</ul><div class="act"><button class="pri" data-a="new">Yangi gap ochish</button><button class="sec" data-a="code">Havola bilan qo‘shilish</button>${boss(c) ? '<button class="sec" data-a="set">Ochiq gap sozlamalari</button>' : ''}${T ? `<button class="sec" data-a="bell" data-i="${T.eslatmaBor() ? 'off' : ''}">${T.eslatmaBor() ? 'Eslatmani o‘chirish' : 'Eslatmani yoqish'}</button>` : ''}<button class="sec" data-a="out">Chiqish</button>${X}</div><p class="mut note">${esc(U.name)}, ${esc(phoneOf(U.id))}</p>`); },
  pick(id) { active = id; mem.set('gap-active', id); tab = 'pay'; shut(); follow(); draw(); },
  code() { open(`<form id="cf"><h2>Havola bilan qo‘shilish</h2><label>Boshliq yuborgan havola<input id="c-link" autocomplete="off" placeholder="https://…"></label><p class="err" id="cerr" role="alert"></p><div class="act"><button class="pri">Davom etish</button>${X}</div></form>`); $('#c-link').focus(); },
  new() {
    const d = draft(); open(`<form id="nf" novalidate><h2>Yangi gap</h2><label>Nomi<input id="n-name" name="name" maxlength="40" value="${esc(d.name)}" placeholder="Masalan: Qo‘shnilar gapi"></label><label>Har kishi beradigan summa, so‘m<input id="n-amount" name="amount" inputmode="numeric" maxlength="20" value="${esc(d.amount)}" placeholder="500 000"></label>
    <div class="two"><label>Qachon<select id="n-period" name="period">${[['oy', 'Har oy'], ['ikki', 'Ikki haftada'], ['hafta', 'Har hafta']].map(([v, t]) => `<option value="${v}" ${d.period === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Birinchi kun<input id="n-start" name="start" type="date" value="${esc(d.start)}"></label></div>
    ${U.name ? `<label class="chk"><input id="n-me" name="me" type="checkbox" ${d.me ? 'checked' : ''}>Men ham qatnashaman (${esc(U.name)})</label>` : ''}<label style="margin-top:6px">Boshqa a’zolar <small>har qatorga bitta ism</small><textarea id="n-names" name="names" placeholder="Anvar&#10;Gulnora&#10;Botir">${esc(d.names)}</textarea></label>
    <label class="chk"><input id="n-lots" name="lots" type="checkbox" ${d.lots ? 'checked' : ''}>Navbatni qur’a bilan aniqlash</label><label class="chk" style="margin-top:0"><input id="n-self" name="self" type="checkbox" ${d.self ? 'checked' : ''}>Navbat olgan kishi ham pul qo‘shadi</label>
    <label class="chk" style="margin-top:0"><input id="n-old" name="old" type="checkbox" ${d.old ? 'checked' : ''}>Bu gap oldin boshlangan, ba’zilar olib bo‘lgan</label>
    <p class="sum" id="nsum" hidden></p><p class="err" id="nerr" role="alert"></p><div class="act"><button class="pri">Gapni boshlash</button>${X}</div></form>`); sumLine();
  },
  set() { const g = G(), f = fresh(g); open(`<form id="sf"><h2>Gap sozlamalari</h2><label>Nomi<input id="g-name" maxlength="40" value="${esc(g.name)}"></label>${f ? `<label>Har kishi beradigan summa, so‘m<input id="g-amount" inputmode="numeric" maxlength="20" value="${som(g.amount)}"></label><label>Birinchi kun<input id="g-start" type="date" value="${g.start}"></label>` : '<p class="mut note">To‘lovlar boshlangani uchun summa va sana o‘zgarmaydi.</p>'}<p class="err" id="serr" role="alert"></p><div class="act"><button class="pri">Saqlash</button><button class="sec" type="button" data-a="delq">Gapni o‘chirish</button>${X}</div></form>`); },
  delq() { ask('Gap butunlay o‘chsinmi?', `«${esc(G().name)}» hamma a’zolarning telefonidan o‘chadi. Buni qaytarib bo‘lmaydi.`, 'del', '', 'Butunlay o‘chirish'); },
  del() { const g = G(); shut(); store.deleteGap(g.id, g.code).then(() => toast('Gap o‘chirildi')).catch(oops); },
  again() { const g = G(); if (debts(g).length) return toast('Avval eski qarzlarni yoping'); ask('Yangi davra boshlansinmi?', 'Shu odamlar va shu navbat bilan qaytadan boshlanadi. Eski to‘lovlar ro‘yxati tozalanadi, kerak bo‘lsa avval hisobotni saqlab oling.', 'again2', '', 'Boshlash'); },
  again2() { shut(); change('Yangi davra boshlandi', x => { x.start = iso(due(x, x.order.length)); x.round = 0; x.paid = {}; }); },
  bell(off) { shut(); T.eslatma(off !== 'off'); },
  nobell() { mem.set('gap-bell', '1'); draw(); },
  async out() { shut(); T?.reja('[]'); await store.leave(); location.reload(); },
  undo() { const f = undo; undo = null; $('#toast').hidden = true; f?.(); },
  shut
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) act[b.dataset.a]?.(b.dataset.i, b); });
document.addEventListener('change', e => {
  const t = e.target; if (!P || !t.closest('#hf')) return; const g = G();
  if (t.id === 'h-k') { const k = +t.value; P.who = [...P.who, ...g.order.filter(id => !P.who.includes(id))].slice(0, k); if (P.shift && !P.moved) $('#h-start').value = P.start = back(g, k); }
  else if (t.id === 'h-start') { P.start = t.value; P.moved = true; }
  else if (t.dataset.p) { const i = +t.dataset.p, j = P.who.indexOf(t.value); if (j >= 0) P.who[j] = P.who[i]; P.who[i] = t.value; }
  pastRows();
});
document.addEventListener('input', e => {
  const t = e.target;
  if (['p-sum', 'g-amount', 'n-amount'].includes(t.id)) t.value = num(t.value) ? som(num(t.value)) : '';
  if (t.id === 'rtext') $('#rtg').href = tg(link(G()), t.value);
  if (t.closest('#nf')) { draft()[t.name] = t.type === 'checkbox' ? t.checked : t.value; $('#nerr').textContent = ''; mem.set('gap-draft', JSON.stringify(D)); sumLine(); }
});

// ---- formalar
const ERR = { 'auth/email-already-in-use': 'Bu raqam ro‘yxatdan o‘tgan. “Kirish”ni bosing.', 'auth/invalid-credential': 'Raqam yoki parol noto‘g‘ri.', 'auth/wrong-password': 'Raqam yoki parol noto‘g‘ri.', 'auth/user-not-found': 'Raqam yoki parol noto‘g‘ri.', 'auth/weak-password': 'Parol kamida 6 belgidan iborat bo‘lsin.', 'auth/too-many-requests': 'Juda ko‘p urinish bo‘ldi. Biroz kutib, qayta urining.', 'auth/network-request-failed': 'Internetga ulanib bo‘lmadi.', 'auth/operation-not-allowed': 'Firebase’da Email/Password hali yoqilmagan.', 'auth/configuration-not-found': 'Firebase’da Authentication hali yoqilmagan.' };
const forms = {
  async af0() {
    const up = mode === 'up', name = $('#a-name').value.trim(), phone = normPhone($('#a-phone').value), pass = $('#a-pass').value, say = t => { $('#aerr').textContent = t; };
    if (up && !name) return say('Ismingizni yozing.'); if (!phone) return say('Telefon raqamini to‘liq yozing, masalan +998 90 123 45 67.'); if (pass.length < 6) return say('Parol kamida 6 belgidan iborat bo‘lsin.');
    const b = $('#a-go'); b.disabled = true; say('');
    try { if (up) { pendingName = name; await store.signUp(phone, pass, name); } else await store.signIn(phone, pass); $('#a-pass').value = ''; }
    catch (e) { pendingName = ''; console.error(e); say(ERR[e?.code] || 'Kirib bo‘lmadi. Birozdan keyin qayta urining.'); }
    b.disabled = false;
  },
  async nf(f) {
    const d = draft(), names = people(d), a = num(d.amount), x = dup(names);
    const err = !d.name.trim() ? 'Gap nomini yozing.' : !a || a > 1e12 ? 'Summani to‘g‘ri yozing.' : !okDay(d.start) ? 'Birinchi kunni tanlang.' : names.length < 2 ? 'Kamida 2 kishi bo‘lsin.' : names.length > 30 ? 'Ko‘pi bilan 30 kishi bo‘lsin.' : x ? `«${x}» ikki marta yozilgan. Farqlash uchun familiya qo‘shing.` : '';
    if (err) { $('#nerr').textContent = err; return; }
    const members = names.map(name => ({ id: rnd(8), name })), order = members.map(m => m.id); if (d.lots) shuffle(order);
    const g = { name: d.name.trim(), amount: a, period: d.period, start: d.start, self: !!d.self, owner: U.id, people: [U.id], uids: d.me && U.name ? { [U.id]: members[0].id } : {}, members, order, round: 0, paid: {}, code: rnd(16) };
    const b = f.querySelector('.pri'); b.disabled = true;
    try { const id = await store.createGap(g, inviteOf(g)); active = id; mem.set('gap-active', id); mem.set('gap-draft', null); D = null; tab = 'pay'; shut(); follow(); draw(); toast('Gap boshlandi'); if (d.old) { for (let n = 0; n < 40 && G()?.id !== id; n++) await new Promise(r => setTimeout(r, 50)); if (G()?.id === id) act.past(); } }
    catch (e) { console.error(e); b.disabled = false; $('#nerr').textContent = e?.code === 'permission-denied' ? 'Baza ruxsat bermadi. Firestore qoidalari qo‘yilganini tekshiring.' : 'Saqlanmadi. Internetni tekshirib, qayta urining.'; }
  },
  hf() {
    const g = G(), first = !g.round, k = P.who.length, all = first && $('#h-all').checked;
    if (!okDay(P.start)) { $('#herr').textContent = 'Birinchi navbat kunini tanlang.'; return; }
    const mv = first && P.shift ? (claims[g.id] || []).filter(c => c.r === 0).flatMap(raw) : [];
    shut(); change('O‘tgan navbatlar belgilandi', x => {
      if (first) {
        if (P.shift) x.paid = x.paid[0] ? { [k]: x.paid[0] } : {};
        x.order = [...P.who, ...x.order.filter(id => !P.who.includes(id))]; x.round = k;
      } else P.who.forEach((id, i) => { const j = x.order.indexOf(id); if (j !== i) swapTurn(x, i, j); });
      x.start = P.start;
      for (let i = 0; i <= k && i < x.order.length && first; i++) { if (!x.self && x.paid[i]) delete x.paid[i][x.order[i]]; if (i < k && all) payers(x, i).forEach(id => { if (!has(x, i, id)) (x.paid[i] ||= {})[id] = { d: iso(due(x, i)), a: x.amount, h: '' }; }); }
    }, { drop: mv, put: mv.map(c => ({ ...c, r: k })) }); tab = 'rep'; draw(); $('.app').scrollTo({ top: 0 });
  },
  pf(f) { const [i, id] = two(f.dataset.i), a = num($('#p-sum').value), g = G(), h = $('[name=ph]:checked').value; if (!a || a > g.amount) { $('#perr').textContent = a ? `Ko‘pi bilan ${som(g.amount)} so‘m bo‘ladi.` : 'Summani yozing.'; return; } shut(); change(`${who(g, id)}: ${som(a)} so‘m yozildi`, x => settle(x, i, id, a, h), { drop: raw(claim(g, i, id)) }); },
  sf() { const n = $('#g-name').value.trim(), A = $('#g-amount'), a = A ? num(A.value) : 1, d = A ? $('#g-start').value : ''; if (!n || !a || a > 1e12 || A && !okDay(d)) { $('#serr').textContent = 'Hamma joyini to‘g‘ri to‘ldiring.'; return; } shut(); change('Sozlamalar saqlandi', x => { x.name = n; if (A) { x.amount = a; x.start = d; } }); },
  mf(f) { const n = $('#m-name').value.trim(), id = f.dataset.id, g = G(), err = !n ? 'Ism yozing.' : g.members.some(m => m.id !== id && m.name.toLowerCase() === n.toLowerCase()) ? 'Bunday ism bor. Farqlash uchun familiya qo‘shing.' : !id && g.members.length >= 30 ? 'Ko‘pi bilan 30 kishi bo‘lsin.' : ''; if (err) { $('#merr').textContent = err; return; } shut(); change(id ? 'Ism saqlandi' : `${n} qo‘shildi`, x => { if (id) x.members.find(m => m.id === id).name = n; else { const m = { id: rnd(8), name: n }; x.members.push(m); x.order.push(m.id); } }); },
  cf() { const m = $('#c-link').value.match(/(?:#k=|^\s*)([a-z0-9]{16})\s*$/i); if (!m) { $('#cerr').textContent = 'Havolani to‘liq qo‘ying.'; return; } openInvite(m[1]); },
  async jf(f) { const m = $('[name=jm]:checked')?.value, { gid, code, name } = f.dataset; if (!m) { $('#jerr').textContent = 'Ismingizni tanlang.'; return; } const b = f.querySelector('.pri'); b.disabled = true; try { await store.putJoin(gid, { code, m, name: (U.name || '').slice(0, 30) }); shut(); setWaits([...waits.filter(w => w.gid !== gid), { gid, name }]); draw(); toast('So‘rov boshliqqa yuborildi'); } catch (e) { console.error(e); b.disabled = false; $('#jerr').textContent = 'Yuborilmadi. Internetni tekshirib, qayta urining.'; } }
};
document.addEventListener('submit', e => { e.preventDefault(); forms[e.target.id]?.(e.target); });

// ---- APK: eslatma, orqaga tugmasi, havola
let planned = '';
const plan = () => {
  if (!T || !gaps) return;
  const out = [], now = Date.now(), add = (d, h, t, x) => { const at = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h).getTime(); if (at > now) out.push({ t: at, s: t, m: x }); };
  for (const g of gaps) {
    const id = mine(g), b = boss(g), n = `«${g.name}»`;
    for (let i = g.round; i < Math.min(g.order.length, g.round + 3); i++) {
      const d = due(g, i), rec = id && g.order[i] === id, owes = id && payers(g, i).includes(id) && !has(g, i, id) && !claim(g, i, id);
      if (rec) add(addD(d, -1), 19, 'Ertaga navbat sizniki', `${n} gapida pulni siz olasiz.`);
      else if (owes) add(addD(d, -1), 19, 'Ertaga gap kuni', `${n} uchun pulni tayyorlab qo‘ying.`);
      if (b) add(d, 9, 'Bugun gap kuni', `${n}: kim bermaganini ko‘ring.`); else if (owes) add(d, 9, 'Bugun gap kuni', `${n} uchun pul berishni unutmang.`);
    }
  }
  const j = JSON.stringify(out.sort((a, b) => a.t - b.t).slice(0, 60)); if (j !== planned) { planned = j; T.reja(j); }
};
window.eslatmaHolat = (on, msg) => { if (on) mem.set('gap-bell', '1'); planned = ''; plan(); draw(); toast(msg || (on ? 'Eslatma yoqildi' : 'Eslatma o‘chirildi')); };
window.ortga = () => { if (dlg.open) { shut(); return true; } if (U && G() && tab !== 'pay') { act.tab('pay'); return true; } return false; };
window.taklif = k => { if (!/^[a-z0-9]{16}$/.test(k || '')) return; mem.set('gap-inv', k); if (U && gaps) openInvite(k); else { mode = 'up'; authView(); } };

// ---- ishga tushirish
let pendingName = '';
const authView = () => {
  const up = mode === 'up', inv = mem.get('gap-inv');
  document.querySelectorAll('.tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.i === mode));
  $('#l-name').hidden = !up; $('#l-forgot').hidden = up; $('#a-go').textContent = up ? 'Ro‘yxatdan o‘tish' : 'Kirish'; $('#a-pass').autocomplete = up ? 'new-password' : 'current-password'; $('#aerr').textContent = '';
  $('#l-app').hidden = !(inv && !T && /Android/.test(navigator.userAgent)); if (inv) $('#a-app').href = `intent://k/${inv}#Intent;scheme=gapdaftari;end`;
  if (inv) $('#ahint').textContent = 'Sizni gapga taklif qilishdi. Davom etish uchun kiring yoki ro‘yxatdan o‘ting.';
};
const follow = () => { // ochiq gapning belgi va so'rovlarini kuzatish
  const g = G(), want = g ? g.id + boss(g) : ''; if (want === subFor) return;
  subs.forEach(f => f()); subs = []; subFor = want; joins = []; if (!g) return;
  subs.push(store.watchClaims(g.id, c => { claims[g.id] = c; draw(); plan(); }, e => console.error(e)));
  if (boss(g)) subs.push(store.watchJoins(g.id, j => { joins = j; draw(); }, e => console.error(e)));
};
const takeHash = () => { const m = location.hash.match(/^#k=([a-z0-9]{16})$/i); if (!m) return; mem.set('gap-inv', m[1]); history.replaceState(null, '', location.pathname); if (U && gaps) openInvite(m[1]); else { mode = 'up'; authView(); } };
addEventListener('hashchange', takeHash);
const net = () => { $('#off').hidden = navigator.onLine; }; addEventListener('online', net); addEventListener('offline', net); net();
$('#aring').innerHTML = blank(4); authView(); takeHash(); if (T) window.taklif(T.taklif());

store.onUser(u => {
  $('#boot').hidden = true; $('#auth').hidden = !!u; $('.app').hidden = !u;
  if (!u) { U = null; return; }
  U = { id: u.id, name: u.name || pendingName }; pendingName = ''; gaps = null; draw();
  try { setWaits((JSON.parse(mem.get('gap-waits-' + U.id)) || []).filter(w => okId(w.gid))); } catch { waits = []; }
  let first = true;
  store.watchGaps(list => {
    gaps = list.map(clean).filter(Boolean).sort((a, b) => a.name.localeCompare(b.name)); follow(); draw(); plan();
    if (first) { first = false; const c = mem.get('gap-inv'); if (c) openInvite(c); }
  }, e => { console.error(e); gaps ||= []; draw(); toast(e?.code === 'permission-denied' ? 'Baza ruxsat bermadi. Firestore qoidalari qo‘yilmagan bo‘lishi mumkin.' : 'Ma’lumot yuklanmadi. Sahifani yangilang.'); });
});

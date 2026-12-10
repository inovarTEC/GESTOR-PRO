// Backup completo: exportar, apagar e restaurar todos os dados de um usuário.
// Sem 'use server': só é chamado por ações e rotas que já conferiram a sessão.
import { createHash } from 'node:crypto';

// Ordem de restauração e chaves que apontam para outras tabelas.
export const TABLES = [
  ['vehicles', {}], ['vehicle_insurance', { vehicle_id: 'vehicles' }], ['vehicle_financing', { vehicle_id: 'vehicles' }],
  ['vehicle_reminders', { vehicle_id: 'vehicles' }], ['vehicle_tasks', { vehicle_id: 'vehicles' }],
  ['clients', {}], ['appointments', { client_id: 'clients' }], ['appointment_items', { appointment_id: 'appointments' }], ['work_entries', {}],
  ['bills', {}], ['bill_months', { bill_id: 'bills' }], ['pantry_products', {}], ['lists', {}], ['list_items', { list_id: 'lists', product_id: 'pantry_products' }],
  ['purchases', {}], ['pantry', { purchase_id: 'purchases' }], ['expenses', { vehicle_id: 'vehicles' }],
  ['plans', {}], ['extras', {}], ['goals', {}], ['checklists', {}], ['checklist_steps', { checklist_id: 'checklists' }],
];
const PARENT = { list_items: ['lists', 'list_id'], checklist_steps: ['checklists', 'checklist_id'] }; // tabelas sem user_id
const OPTIONAL = new Set(['list_items.product_id', 'pantry.purchase_id', 'expenses.vehicle_id']);
const SKIP = new Set(['id', 'user_id', 'paid_month']);
const MAX_ROWS = 6000;

export async function dump(run, uid) {
  const data = {};
  for (const [t] of TABLES) {
    const [pt, fk] = PARENT[t] ?? [];
    const sql = pt ? `select x.* from ${t} x join ${pt} p on p.id=x.${fk} where p.user_id=$1` : `select * from ${t} where user_id=$1`;
    const [{ j }] = await run(`select coalesce(json_agg(r),'[]'::json) j from (${sql}) r`, [uid]);
    data[t] = j;
  }
  return data;
}
export const pack = (data) => { const s = JSON.stringify(data); return { app: 'autogestor-pro', fmt: 2, at: new Date().toISOString(), sum: createHash('sha256').update(s).digest('hex'), data: s }; };

export async function wipe(run, uid) {
  for (const t of ['checklists', 'work_entries', 'clients', 'goals', 'extras', 'plans', 'expenses', 'lists', 'vehicles', 'bills', 'purchases', 'pantry', 'pantry_products']) {
    await run(`delete from ${t} where user_id=$1`, [uid]);
  }
}

// Insere as linhas trocando os ids antigos pelos novos. O dono é sempre o usuário logado.
export async function restore(run, uid, data) {
  const cols = {};
  for (const r of await run("select table_name t, column_name c from information_schema.columns where table_schema = current_schema() and table_name = any($1::text[])", [TABLES.map((x) => x[0])])) {
    (cols[r.t] ??= []).push(r.c);
  }
  const ids = {}, count = {};
  for (const [t, fks] of TABLES) {
    const rows = Array.isArray(data?.[t]) ? data[t].slice(0, MAX_ROWS) : [];
    const hasId = cols[t]?.includes('id'), hasUser = cols[t]?.includes('user_id');
    ids[t] = new Map();
    count[t] = 0;
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const rec = {};
      let skip = false;
      for (const c of cols[t] ?? []) {
        if (SKIP.has(c) || !(c in row)) continue;
        if (fks[c]) {
          const nv = row[c] == null ? undefined : ids[fks[c]].get(String(row[c]));
          if (nv === undefined) { if (OPTIONAL.has(`${t}.${c}`)) rec[c] = null; else { skip = true; break; } }
          else rec[c] = nv;
        } else {
          const v = row[c];
          rec[c] = v !== null && typeof v === 'object' ? JSON.stringify(v) : typeof v === 'string' ? v.slice(0, 2000) : v;
        }
      }
      if (skip) continue;
      if (t === 'expenses' && rec.ref) { // a referência da parcela leva o id do veículo
        const m = /^(seg|fin):(\d+):(\d+)$/.exec(String(rec.ref)), nv = m && ids.vehicles.get(m[2]);
        rec.ref = nv ? `${m[1]}:${nv}:${m[3]}` : null;
      }
      if (hasUser) rec.user_id = uid;
      const keys = Object.keys(rec);
      if (!keys.length) continue;
      const out = await run(`insert into ${t} (${keys.map((k) => `"${k}"`).join(',')}) values (${keys.map((_, i) => `$${i + 1}`).join(',')})${hasId ? ' returning id' : ''}`, keys.map((k) => rec[k]));
      if (hasId && row.id != null) ids[t].set(String(row.id), out[0].id);
      count[t]++;
    }
  }
  return count;
}

// Lê um arquivo de backup: formato deste app (fmt 2) ou da versão HTML (v41).
export function parse(raw) {
  const f = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!f || typeof f !== 'object') throw new Error('formato');
  if (f.enc) throw new Error('senha');
  if (typeof f.data === 'string') {
    if (f.sum && createHash('sha256').update(f.data).digest('hex') !== String(f.sum).toLowerCase()) throw new Error('alterado');
    const d = JSON.parse(f.data);
    return f.fmt === 2 ? d : fromV41(d);
  }
  if (f.fmt === 2 && f.data && typeof f.data === 'object') return f.data;
  if (Array.isArray(f.cars) || f.casa || f.trab) return fromV41(f);
  throw new Error('formato');
}

// Converte o estado da versão HTML (v41) para as tabelas deste app.
const arr = (a, n = 3000) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object').slice(0, n) : []);
const str = (v, n = 80) => String(v ?? '').trim().slice(0, n);
const val = (v) => { const x = Math.round(Number(v) * 100) / 100; return x > 0 && x <= 10000000 ? x : 0; };
const day = (v) => { const d = String(v ?? '').slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) ? d : null; };
const int = (v, a, b, d = a) => { const x = Math.trunc(Number(v)); return Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d; };
const plusM = (d, n) => { const [y, m, dd] = d.split('-').map(Number), last = new Date(Date.UTC(y, m + n, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + n, Math.min(dd, last))).toISOString().slice(0, 10); };
const splitV = (t, n) => { const c = Math.round(t * 100), b = Math.floor(c / n), r = c - b * n; return Array.from({ length: n }, (_, i) => (b + (i < r ? 1 : 0)) / 100); };

export function fromV41(S) {
  let seq = 1;
  const nid = () => seq++, D = Object.fromEntries(TABLES.map(([t]) => [t, []]));
  const vmap = new Map();
  for (const c of arr(S.cars, 50)) {
    const id = nid(), kind = ['moto', 'bike'].includes(c.tipo) ? c.tipo : c.tipo === 'ebike' ? 'bike' : 'carro';
    vmap.set(String(c.id), id);
    D.vehicles.push({ id, kind, name: str(c.nome, 60) || 'Veículo', brand: str(c.m, 40), model: str(c.mo, 40), year: int(c.ano, 1900, 2100, null) || null,
      usage: c.uso === 'trabalho' ? 'trabalho' : 'pessoal', km: int(c.km, 0, 5000000, 0), km_start: int(c.ki ?? c.km, 0, 5000000, 0), electric: c.tipo === 'ebike' });
    const s = c.seg;
    if (s && val(s.tot) && day(s.sd)) {
      const n = int(s.n, 1, 24, 1);
      D.vehicle_insurance.push({ vehicle_id: id, insurer: str(s.nome, 60) || 'Seguro', coverage: str(s.cob, 60), policy: str(s.ap, 60), total: val(s.tot), parcels: n, first_due: day(s.sd), ends_on: day(s.fim) });
      const P = splitV(val(s.tot), n);
      for (const k of Object.keys(s.pg ?? {})) { const i = int(k, -1, 23, -1); if (i >= 0 && i < n && s.pg[k]) D.expenses.push({ vehicle_id: id, description: `Seguro: parcela ${i + 1}/${n}`, amount: P[i], spent_on: day(s.pg[k]) ?? plusM(day(s.sd), i), category: 'Veículo', kind: 'seguro', place: str(s.nome, 60), ref: `seg:${id}:${i}` }); }
    }
    const f = c.fin;
    if (f && val(f.tot) && day(f.sd)) {
      const n = int(f.n, 1, 120, 1), parcel = Math.round(val(f.tot) / n * 100) / 100, ja = int(f.ja, 0, n, 0);
      if (parcel > 0) {
        D.vehicle_financing.push({ vehicle_id: id, bank: str(f.nome, 60) || 'Financiamento', parcel, parcels: n, first_due: day(f.sd), paid_before: ja });
        for (const k of Object.keys(f.pg ?? {})) { const i = int(k, -1, 119, -1); if (i >= ja && i < n && f.pg[k]) D.expenses.push({ vehicle_id: id, description: `Financiamento: parcela ${i + 1}/${n}`, amount: parcel, spent_on: day(f.pg[k]) ?? plusM(day(f.sd), i), category: 'Veículo', kind: 'financiamento', place: str(f.nome, 60), ref: `fin:${id}:${i}` }); }
      }
    }
    for (const m of arr(c.man, 10)) { const every = int(m.cada, 0, 1000000, 0); if (every > 0) D.vehicle_reminders.push({ vehicle_id: id, name: str(m.nome, 60) || 'Manutenção', every_km: every, last_km: int(m.ult, 0, 5000000, 0) }); }
    for (const t of arr(c.chk, 50)) { const tx = str(t.t ?? t.d ?? t.nome); if (tx) D.vehicle_tasks.push({ vehicle_id: id, text: tx, done: !!(t.ok ?? t.f ?? t.feito) }); }
  }
  const KIND = { c: 'combustivel', o: 'oficina', i: 'ipva' };
  for (const r of arr(S.regs, 6000)) {
    const vid = vmap.get(String(r.vid)), kind = KIND[r.t], d = day(r.dt);
    if (!vid || !kind || !d) continue;
    const parts = val(r.p), labor = kind === 'oficina' ? val(r.m) : 0, amount = Math.round((parts + labor) * 100) / 100;
    if (!amount) continue;
    D.expenses.push({ vehicle_id: vid, description: str(r.d) || { combustivel: 'Abastecimento', oficina: 'Oficina', ipva: 'IPVA' }[kind], amount, spent_on: d, category: 'Veículo', kind,
      place: str(r.l, 60), mechanic: str(r.mc, 60), parts: kind === 'oficina' ? parts : 0, labor, liters: kind === 'combustivel' && Number(r.lt) > 0 ? Math.round(Number(r.lt) * 100) / 100 : null,
      odometer: int(r.k, 0, 5000000, 0) || null, pending: !!r.ag });
  }
  const CATS = ['Mercado', 'Lanche na rua', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Outros'];
  for (const g of arr(S.casa?.gastos, 6000)) {
    const a = val(g.p ?? g.v), d = day(g.dt), n = int(g.n, 1, 24, 1);
    if (!a || !d) continue;
    const P = splitV(a, n), gk = n > 1 ? `v41${nid()}` : null;
    for (let i = 0; i < n; i++) D.expenses.push({ description: (str(g.d) || str(g.cat) || 'Gasto') + (n > 1 ? ` (${i + 1}/${n})` : ''), amount: P[i], spent_on: plusM(d, i),
      category: CATS.includes(g.cat) ? g.cat : 'Outros', payment: n > 1 ? 'Cartão de crédito' : str(g.fp ?? g.pg, 30) || 'À vista', group_key: gk, parcel_no: i + 1, parcel_total: n });
  }
  for (const c of arr(S.casa?.compras, 1000)) { const d = day(c.dt); if (d) D.purchases.push({ id: nid(), name: str(c.nome, 60) || 'Compra', total: val(c.total), bought_on: d, store: str(c.local, 60) }); }
  const UN = ['un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz'];
  for (const p of arr(S.casa?.desp, 300)) { const n = str(p.n, 60); if (n) D.pantry_products.push({ id: nid(), name: n, unit: UN.includes(p.u) ? p.u : 'un', ideal: Math.max(0, Number(p.i) || 0), qty: Math.max(0, Number(p.a) || 0), price: val(p.pu), price_on: day(p.pd) }); }
  for (const l of arr(S.casa?.listas, 200)) {
    const id = nid();
    D.lists.push({ id, name: str(l.nome) || 'Lista', kind: l.tipo === 'compra' ? 'compra' : 'servico' });
    for (const i of arr(l.itens, 300)) { const t = str(i.t); if (t) D.list_items.push({ list_id: id, text: t, done: !!i.d, price: val(i.p) || null }); }
  }
  const BK = ['cartao', 'agua', 'luz', 'internet', 'outra'];
  for (const b of arr(S.contas?.itens, 300)) {
    const id = nid();
    D.bills.push({ id, name: str(b.nome) || 'Conta', due_day: int(b.dia, 1, 31, 1), amount: Math.max(0, Number(b.valor) || 0), kind: BK.includes(b.tipo) ? b.tipo : 'outra' });
    const months = new Set([...Object.keys(b.pg ?? {}), ...Object.keys(b.vm ?? {})].filter((m) => /^\d{4}-\d{2}$/.test(m)));
    for (const m of months) {
      const paid = b.pg?.[m];
      D.bill_months.push({ bill_id: id, month: m, amount: b.vm?.[m] != null ? Math.max(0, Number(b.vm[m]) || 0) : null, paid_on: paid ? day(paid) ?? `${m}-01` : null });
    }
  }
  const p = S.plano ?? {};
  let save = int(p.gu ?? 10, 0, 100, 10), invest = int(p.iv ?? 10, 0, 100, 10);
  if (save + invest > 100) save = invest = 10;
  D.plans.push({ salary: val(p.sal), save_pct: save, invest_pct: invest });
  for (const e of arr(p.extras, 100)) if (val(e.v)) D.extras.push({ name: str(e.nome) || 'Extra', amount: val(e.v), freq: ['mensal', 'semanal'].includes(e.fr) ? e.fr : 'unico', month: /^\d{4}-\d{2}$/.test(e.mk) ? e.mk : new Date().toISOString().slice(0, 7) });
  for (const g of arr(S.obj, 3)) if (val(g.meta) && /^\d{4}-(0[1-9]|1[0-2])$/.test(g.prazo)) D.goals.push({ name: str(g.nome) || 'Objetivo', target: val(g.meta), saved: val(g.saldo), deadline: g.prazo, kind: 'outro', place: str(g.onde, 60) });
  // Trabalho: os clientes nascem dos atendimentos.
  const T = S.trab ?? {}, cmap = new Map();
  const client = (name, tel = '', addr = '') => {
    const k = str(name).toLowerCase() || 'cliente';
    if (!cmap.has(k)) { const id = nid(); cmap.set(k, id); D.clients.push({ id, name: str(name) || 'Cliente', phone: str(tel, 20), address: str(addr, 120) }); }
    return cmap.get(k);
  };
  const ST = ['agendado', 'andamento', 'atendido', 'nao'];
  for (const a of arr(T.ats, 3000)) {
    const dt = String(a.dt ?? ''), d = day(dt);
    if (!d) continue;
    const id = nid(), h = /T(\d{2}:\d{2})/.exec(dt)?.[1] ?? '08:00', at = (x) => (/^\d{2}:\d{2}$/.test(String(x ?? '')) ? `${d}T${x}` : day(x) ? String(x).slice(0, 16) : null);
    D.appointments.push({ id, client_id: client(a.cli, a.tel, a.loc), kind: ['orcamento', 'ocorrencia'].includes(a.tp) ? a.tp : 'servico', starts_at: `${d}T${h}`, amount: 0,
      status: ST.includes(a.st) ? a.st : 'agendado', paid_on: a.pago ? day(a.pgdt) ?? d : null, description: str(a.dsc, 300), address: str(a.loc, 120), location: str(a.geo, 300),
      arrived_at: at(a.ent), left_at: at(a.sai), archived: !!a.arq, from_quote: a.orig === 'orcamento' });
    for (const x of arr(a.srv, 50)) D.appointment_items.push({ appointment_id: id, kind: 'servico', description: str(x.d) || 'Serviço', amount: val(x.v), charge: true });
    for (const x of arr(a.mat, 50)) D.appointment_items.push({ appointment_id: id, kind: 'material', description: str(x.d) || 'Material', amount: val(x.v), charge: x.cob !== false });
  }
  for (const g of arr(T.ganhos, 5000)) { const d = day(g.dt); if (d && val(g.v)) D.work_entries.push({ type: 'ganho', description: str(g.d) || 'Ganho', amount: val(g.v), day: d, category: 'Ganho', client: str(g.cli) }); }
  const TCAT = ['Alimentação', 'Ferramenta', 'Material', 'Pedágio e estacionamento', 'Outros', 'Veículo de trabalho'];
  for (const g of arr(T.gastos, 5000)) {
    const d = day(g.dt), a = val(g.p), n = int(g.n, 1, 24, 1);
    if (!d || !a) continue;
    const P = splitV(a, n), gk = n > 1 ? `v41${nid()}` : null;
    for (let i = 0; i < n; i++) D.work_entries.push({ type: 'gasto', description: (str(g.d) || 'Gasto') + (n > 1 ? ` (${i + 1}/${n})` : ''), amount: P[i], day: plusM(d, i), category: TCAT.includes(g.cat) ? g.cat : 'Outros', group_key: gk, parcel_no: i + 1, parcel_total: n });
  }
  return D;
}

export const summary = (D) => Object.fromEntries(TABLES.map(([t]) => [t, Array.isArray(D?.[t]) ? D[t].length : 0]));

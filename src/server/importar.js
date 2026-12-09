'use server';
import { createHash } from 'node:crypto';
import { redirect } from 'next/navigation';
import { tx } from './db';
import { requireUser } from './user';

const list = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object').slice(0, 3000) : []);
const text = (v) => String(v ?? '').trim().slice(0, 80) || 'Sem nome';
const money = (v) => (Number(v) > 0 && Number(v) < 1e9 ? Number(v) : 0);
const int = (v, min, max) => Math.min(max, Math.max(min, Math.trunc(Number(v)) || min));
const date = (v) => {
  const d = String(v ?? '').slice(0, 10);
  const t = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().startsWith(d) && d > '1900' ? d : null;
};

function read(raw) {
  const f = JSON.parse(raw);
  if (f.enc) return 'senha';
  if (typeof f.data === 'string') {
    if (f.sum && createHash('sha256').update(f.data).digest('hex') !== f.sum.toLowerCase()) throw new Error('alterado');
    return JSON.parse(f.data);
  }
  if (!Array.isArray(f.cars)) throw new Error('formato');
  return f;
}

export async function importBackup(form) {
  const u = await requireUser();
  let data;
  try { data = read(await form.get('file').text()); } catch { redirect('/pessoal/backup?m=invalido'); }
  if (data === 'senha') redirect('/pessoal/backup?m=senha');

  const ok = await tx(async (q) => {
    await q('select id from users where id=$1 for update', [u.id]);
    const [{ n }] = await q('select (select count(*) from bills where user_id=$1)+(select count(*) from vehicles where user_id=$1)+(select count(*) from lists where user_id=$1)+(select count(*) from expenses where user_id=$1)+(select count(*) from goals where user_id=$1)+(select count(*) from extras where user_id=$1)+(select count(*) from plans where user_id=$1) as n', [u.id]);
    if (Number(n)) return false;
    const ids = new Map();
    for (const c of list(data.cars).filter((c) => c.uso !== 'trabalho')) {
      const kind = c.tipo === 'ebike' ? 'bike' : ['moto', 'bike'].includes(c.tipo) ? c.tipo : 'carro';
      const [v] = await q('insert into vehicles (user_id,kind,name,km) values ($1,$2,$3,$4) returning id', [u.id, kind, text(c.nome), int(c.km, 0, 5000000)]);
      ids.set(String(c.id), v.id);
    }
    const expense = async (vehicle, desc, value, day) => {
      if (money(value) && date(day)) await q('insert into expenses (user_id,vehicle_id,description,amount,spent_on) values ($1,$2,$3,$4,$5)', [u.id, vehicle, text(desc), money(value), date(day)]);
    };
    for (const r of list(data.regs)) {
      if (!r.ag && ids.has(String(r.vid))) await expense(ids.get(String(r.vid)), r.d || r.l || 'Veículo', (Number(r.p) || 0) + (Number(r.m) || 0), r.dt);
    }
    for (const g of list(data.casa?.gastos)) await expense(null, g.d || g.cat, g.p, g.dt);
    for (const b of list(data.contas?.itens)) {
      await q('insert into bills (user_id,name,due_day,amount) values ($1,$2,$3,$4)', [u.id, text(b.nome), int(b.dia, 1, 31), money(b.valor)]);
    }
    for (const l of list(data.casa?.listas).filter((l) => l.tipo !== 'trabalho')) {
      const [row] = await q('insert into lists (user_id,name,kind) values ($1,$2,$3) returning id', [u.id, text(l.nome), l.tipo === 'compra' ? 'compra' : 'servico']);
      for (const i of list(l.itens)) await q('insert into list_items (list_id,text,done) values ($1,$2,$3)', [row.id, text(i.t), !!i.d]);
    }
    const p = data.plano ?? {};
    let save = int(p.gu ?? 10, 0, 100), invest = int(p.iv ?? 10, 0, 100);
    if (save + invest > 100) save = invest = 10;
    await q('insert into plans values ($1,$2,$3,$4)', [u.id, money(p.sal), save, invest]);
    for (const e of list(p.extras)) {
      if (money(e.v)) await q('insert into extras (user_id,name,amount,freq,month) values ($1,$2,$3,$4,$5)', [u.id, text(e.nome), money(e.v), ['mensal', 'semanal'].includes(e.fr) ? e.fr : 'unico', String(e.mk ?? '')]);
    }
    for (const g of list(data.obj).slice(0, 3)) {
      if (money(g.meta) && /^\d{4}-(0[1-9]|1[0-2])$/.test(g.prazo)) await q('insert into goals (user_id,name,target,saved,deadline) values ($1,$2,$3,$4,$5)', [u.id, text(g.nome), money(g.meta), money(g.saldo), g.prazo]);
    }
    return true;
  });
  redirect(`/pessoal/backup?m=${ok ? 'ok' : 'cheio'}`);
}

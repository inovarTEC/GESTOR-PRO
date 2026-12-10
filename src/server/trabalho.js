'use server';
import { guard } from './planos';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { q, tx } from './db';
import { requireUser, today } from './user';
import { text, id, int, money, ok, oneOf, date, split, plusMonths, groupKey } from './valid';

const KINDS = ['servico', 'orcamento', 'ocorrencia'];
const TCAT = ['Alimentação', 'Ferramenta', 'Material', 'Pedágio e estacionamento', 'Outros', 'Veículo de trabalho'];
const NOW = "(now() at time zone 'America/Recife')";
const done = () => revalidatePath('/trabalho', 'layout');
const when = (f, k = 'when') => { const w = text(f, k, 16); return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(w) && !Number.isNaN(Date.parse(w)) && w >= '1990' && w < '2101' ? w : null; };
// Só continua se o atendimento for do usuário logado.
async function mine(uid, aid) {
  const [a] = await q('select * from appointments where user_id=$1 and id=$2', [uid, aid]);
  return a;
}
async function run(sql, params) {
  const u = await requireUser();
  await q(sql, [u.id, ...params]);
  done();
}

export async function addClient(f) {
  await guard('clients');
  const n = text(f, 'name');
  if (n) await run('insert into clients (user_id,name,phone,address) values ($1,$2,$3,$4)', [n, text(f, 'phone', 20), text(f, 'address', 120)]);
}
export async function editClient(f) {
  const n = text(f, 'name');
  if (n) await run('update clients set name=$3, phone=$4, address=$5 where user_id=$1 and id=$2', [id(f), n, text(f, 'phone', 20), text(f, 'address', 120)]);
}

// Novo atendimento: cliente da lista ou cliente novo pelo nome.
export async function addAppointment(f) {
  const u = await requireUser();
  await guard('appointments');
  const w = when(f), kind = oneOf(f, 'kind', KINDS, 'servico'), a = money(f, 'amount', { allowZero: true });
  if (!w || !ok(a)) return;
  let cid = id(f, 'client');
  const newName = text(f, 'client_name');
  if (!cid && newName) {
    const [c] = await q('select id from clients where user_id=$1 and lower(name)=lower($2) limit 1', [u.id, newName]);
    if (c) cid = c.id;
    else { await guard('clients'); [{ id: cid }] = await q('insert into clients (user_id,name,phone,address) values ($1,$2,$3,$4) returning id', [u.id, newName, text(f, 'phone', 20), text(f, 'address', 120)]); }
  }
  const [r] = await q(`insert into appointments (user_id,client_id,kind,starts_at,amount,description,address)
    select $1,id,$3,$4,$5,$6,coalesce(nullif($7,''),address) from clients where user_id=$1 and id=$2 returning id`, [u.id, cid, kind, w, a, text(f, 'description', 300), text(f, 'address', 120)]);
  if (!r) return;
  done();
  redirect(`/trabalho/agenda/${r.id}`);
}
export async function updateAppointment(f) {
  const w = when(f), a = money(f, 'amount', { allowZero: true });
  if (!w || !ok(a)) return;
  await run('update appointments set starts_at=$3, kind=$4, amount=$5, description=$6, address=$7, location=$8 where user_id=$1 and id=$2',
    [id(f), w, oneOf(f, 'kind', KINDS, 'servico'), a, text(f, 'description', 300), text(f, 'address', 120), text(f, 'location', 300)]);
}
export async function arrive(f) {
  await run(`update appointments set status='andamento', arrived_at=${NOW} where user_id=$1 and id=$2 and status in ('agendado','andamento')`, [id(f)]);
}
export async function leave(f) {
  await run(`update appointments set status='atendido', left_at=${NOW}, arrived_at=coalesce(arrived_at, ${NOW}) where user_id=$1 and id=$2 and status in ('agendado','andamento')`, [id(f)]);
}
export async function setStatus(f) {
  const s = oneOf(f, 'status', ['agendado', 'andamento', 'atendido', 'nao'], null);
  if (s) await run("update appointments set status=$3, paid_on = case when $3='atendido' then paid_on end where user_id=$1 and id=$2", [id(f), s]);
}
// Pagamento: só atendimentos atendidos. A data não pode ser futura.
export async function togglePaid(f) {
  const d = date(f, 'date', { noFuture: true, dflt: today() }) ?? today();
  await run("update appointments set paid_on = case when paid_on is null then $3::date end where user_id=$1 and id=$2 and status='atendido'", [id(f), d]);
}
export async function archive(f) {
  await run('update appointments set archived = not archived where user_id=$1 and id=$2', [id(f)]);
}
// Excluir vai para a lixeira por alguns segundos (Desfazer).
export async function softDelete(f) {
  const u = await requireUser(), aid = id(f);
  await q('update appointments set deleted_at=now() where user_id=$1 and id=$2', [u.id, aid]);
  await q("delete from appointments where user_id=$1 and deleted_at < now() - interval '1 day'", [u.id]);
  done();
  redirect(`/trabalho/agenda?desfazer=${aid}`);
}
export async function undoDelete(f) {
  await run('update appointments set deleted_at=null where user_id=$1 and id=$2', [id(f)]);
}
// Reagendar: o atual vira "Não atendido" e nasce um novo com os mesmos dados e itens.
export async function reschedule(f) {
  const u = await requireUser(), w = when(f), a = await mine(u.id, id(f));
  if (!w || !a) return;
  await guard('appointments');
  const nid = await tx(async (r) => {
    await r("update appointments set status='nao' where user_id=$1 and id=$2", [u.id, a.id]);
    const [n] = await r(`insert into appointments (user_id,client_id,kind,starts_at,amount,description,address,location,from_quote)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`, [u.id, a.client_id, a.kind, w, a.amount, a.description, a.address, a.location, a.from_quote]);
    await r('insert into appointment_items (user_id,appointment_id,kind,description,amount,charge) select user_id,$3,kind,description,amount,charge from appointment_items where user_id=$1 and appointment_id=$2', [u.id, a.id, n.id]);
    return n.id;
  });
  done();
  redirect(`/trabalho/agenda/${nid}`);
}
// Serviços e materiais (até 50 de cada). Material com "Cobrar" desligado não entra no valor do cliente.
export async function addApItem(f) {
  const u = await requireUser(), kind = oneOf(f, 'kind', ['servico', 'material'], null), d = text(f, 'description'), a = money(f, 'amount', { allowZero: true });
  if (!kind || !d || !ok(a) || !(await mine(u.id, id(f)))) return;
  await q(`insert into appointment_items (user_id,appointment_id,kind,description,amount,charge) select $1,$2,$3,$4,$5,$6
    where (select count(*) from appointment_items where appointment_id=$2 and kind=$3) < 50`, [u.id, id(f), kind, d, a, kind === 'servico' || f.get('charge') === 'on']);
  done();
}
export async function toggleCharge(f) {
  await run("update appointment_items set charge = not charge where user_id=$1 and id=$2 and kind='material'", [id(f)]);
}
// "Usar em atendimento" (Ferramentas): soma deslocamento e mão de obra como serviços.
export async function applyQuote(f) {
  const u = await requireUser(), aid = id(f, 'appointment'), travel = money(f, 'travel', { allowZero: true }), labor = money(f, 'labor', { allowZero: true });
  if (!ok(travel) || !ok(labor) || !(await mine(u.id, aid))) return;
  for (const [d, v] of [['Deslocamento', travel], ['Mão de obra', labor]]) if (v > 0) {
    await q(`insert into appointment_items (user_id,appointment_id,kind,description,amount,charge) select $1,$2,'servico',$3,$4,true
      where (select count(*) from appointment_items where appointment_id=$2 and kind='servico') < 50`, [u.id, aid, d, v]);
  }
  await q('update appointments set from_quote=true where user_id=$1 and id=$2', [u.id, aid]);
  done();
  redirect(`/trabalho/agenda/${aid}`);
}

// Ganho ou gasto do trabalho. Data de hoje por padrão, sem datas futuras; gasto no cartão pode ser parcelado.
export async function addEntry(f) {
  const u = await requireUser(), type = oneOf(f, 'type', ['ganho', 'gasto'], null), d = text(f, 'description'), a = money(f, 'amount');
  const day = date(f, 'date', { noFuture: true, dflt: today() }), n = type === 'gasto' ? int(f, 'parcels', 1, 24, 1) : 1;
  if (!type || !d || !ok(a) || !day) return;
  const [{ c }] = await q('select count(*) c from work_entries where user_id=$1 and type=$2', [u.id, type]);
  if (Number(c) + n > 5000) return;
  const P = split(a, n), g = n > 1 ? groupKey() : null, cat = type === 'gasto' ? oneOf(f, 'category', TCAT, 'Outros') : 'Ganho';
  await tx(async (r) => {
    for (let i = 0; i < n; i++) await r('insert into work_entries (user_id,type,description,amount,day,category,client,group_key,parcel_no,parcel_total) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [u.id, type, n > 1 ? `${d} (${i + 1}/${n})` : d, P[i], plusMonths(day, i), cat, text(f, 'client'), g, i + 1, n]);
  });
  done();
}

export async function addChecklist(f) {
  await guard('checklists');
  const n = text(f, 'name');
  if (n) await run('insert into checklists (user_id,name) values ($1,$2)', [n]);
}
export async function renameChecklist(f) {
  const n = text(f, 'name');
  if (n) await run('update checklists set name=$3 where user_id=$1 and id=$2', [id(f), n]);
}
export async function addStep(f) {
  const t = text(f, 'text', 120);
  if (t) await run(`insert into checklist_steps (checklist_id,text,pos) select id,$3,(select coalesce(max(pos),0)+1 from checklist_steps where checklist_id=$2)
    from checklists where user_id=$1 and id=$2 and (select count(*) from checklist_steps where checklist_id=$2) < 50`, [id(f), t]);
}
export async function editStep(f) {
  const t = text(f, 'text', 120);
  if (t) await run('update checklist_steps s set text=$3 from checklists c where c.id=s.checklist_id and c.user_id=$1 and s.id=$2', [id(f), t]);
}
export async function toggleStep(f) {
  await run('update checklist_steps s set done = not done from checklists c where c.id=s.checklist_id and c.user_id=$1 and s.id=$2', [id(f)]);
}
export async function moveStep(f) {
  const u = await requireUser(), up = text(f, 'dir') === 'up';
  const [s] = await q('select s.id,s.pos,s.checklist_id from checklist_steps s join checklists c on c.id=s.checklist_id where c.user_id=$1 and s.id=$2', [u.id, id(f)]);
  if (!s) return;
  const [o] = await q(`select id,pos from checklist_steps where checklist_id=$1 and pos ${up ? '<' : '>'} $2 order by pos ${up ? 'desc' : 'asc'} limit 1`, [s.checklist_id, s.pos]);
  if (!o) return;
  await tx(async (r) => { await r('update checklist_steps set pos=$2 where id=$1', [s.id, o.pos]); await r('update checklist_steps set pos=$2 where id=$1', [o.id, s.pos]); });
  done();
}
export async function resetChecklist(f) {
  await run('update checklist_steps s set done=false from checklists c where c.id=s.checklist_id and c.user_id=$1 and c.id=$2', [id(f)]);
}

export async function dropWork(f) {
  const u = await requireUser(), t = text(f, 'type'), i = id(f);
  if (t === 'entry') {
    const [r] = await q('select group_key from work_entries where user_id=$1 and id=$2', [u.id, i]);
    if (r?.group_key) await q('delete from work_entries where user_id=$1 and group_key=$2', [u.id, r.group_key]);
    else await q('delete from work_entries where user_id=$1 and id=$2', [u.id, i]);
  } else if (t === 'step') {
    await q('delete from checklist_steps s using checklists c where c.id=s.checklist_id and c.user_id=$1 and s.id=$2', [u.id, i]);
  } else {
    const table = { client: 'clients', appointment: 'appointments', apitem: 'appointment_items', checklist: 'checklists' }[t];
    if (table) await q(`delete from ${table} where user_id=$1 and id=$2`, [u.id, i]);
  }
  done();
  if (t === 'appointment') redirect('/trabalho/agenda');
  if (t === 'client') redirect('/trabalho/clientes');
}

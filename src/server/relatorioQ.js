// Lançamentos para o Relatório (PDF) e o CSV. Sempre filtrados pelo usuário logado.
import { q } from './db';
import { month } from './user';
import { billsOf } from './queries';
import { TOTAL, MATERIAL } from './trabalhoQ';

export const AREAS = { pessoal: 'Pessoal completo', veiculos: 'Veículos pessoais', veiculo: 'Um veículo', casa: 'Casa', contas: 'Contas fixas', trabalho: 'Trabalho', geral: 'Geral (tudo)' };
export const PERIODOS = { mes: 'Mês', ano: 'Ano', tudo: 'Tudo' };

export function periodo(per, p) {
  if (per === 'tudo') return { per, p: '', label: 'Todo o período' };
  if (per === 'ano') { const y = /^\d{4}$/.test(p ?? '') ? p : month().slice(0, 4); return { per, p: y, label: `Ano ${y}` }; }
  const m = /^\d{4}-(0[1-9]|1[0-2])$/.test(p ?? '') ? p : month();
  return { per: 'mes', p: m, label: `${m.slice(5)}/${m.slice(0, 4)}` };
}

export async function lancamentos(uid, area, { per, p }, vid = 0) {
  const fmt = per === 'ano' ? 'YYYY' : 'YYYY-MM', P = [uid, p];
  const f = (col) => (per === 'tudo' ? 'true' : `to_char(${col},'${fmt}')=$2`);
  const has = (...a) => a.includes(area) || area === 'geral' || (area === 'pessoal' && a.some((x) => ['veiculos', 'casa', 'contas'].includes(x)));
  const out = [];
  const add = (rows, a) => rows.forEach((r) => out.push({ d: r.d, area: a ?? r.area, item: r.item, local: r.local ?? '', valor: Number(r.valor) }));
  if (has('veiculos') || area === 'veiculo') {
    const extra = area === 'veiculo' ? ` and v.id=${Math.trunc(Number(vid)) || 0}` : " and v.usage='pessoal'";
    add(await q(`select to_char(e.spent_on,'YYYY-MM-DD') d, 'Veículo: '||v.name area, e.description item, coalesce(nullif(e.place,''),e.kind) local, e.amount valor
      from expenses e join vehicles v on v.id=e.vehicle_id where e.user_id=$1 and not e.pending and ${f('e.spent_on')}${extra}`, per === 'tudo' ? [uid] : P));
  }
  if (has('casa')) {
    add(await q(`select to_char(spent_on,'YYYY-MM-DD') d, 'Casa' area, description item, coalesce(nullif(category,''),'Outros')||' • '||payment local, amount valor
      from expenses where user_id=$1 and vehicle_id is null and ${f('spent_on')}`, per === 'tudo' ? [uid] : P));
    add(await q(`select to_char(bought_on,'YYYY-MM-DD') d, 'Casa' area, 'Compra: '||name item, coalesce(nullif(store,''),'Mercado') local, total valor
      from purchases where user_id=$1 and ${f('bought_on')}`, per === 'tudo' ? [uid] : P));
  }
  if (has('contas')) {
    let months = per === 'mes' ? [p] : per === 'ano' ? Array.from({ length: 12 }, (_, i) => `${p}-${String(i + 1).padStart(2, '0')}`).filter((m) => m <= month())
      : (await q('select distinct month from bill_months where user_id=$1 and paid_on is not null order by 1', [uid])).map((r) => r.month);
    if (per === 'tudo' && !months.includes(month())) months = [...months, month()];
    for (const m of months.slice(-120)) {
      for (const b of await billsOf(uid, m)) if (Number(b.amount) > 0) out.push({ d: b.due, area: 'Contas fixas', item: b.name, local: b.paid_on ? 'Paga' : 'Em aberto', valor: Number(b.amount) });
    }
  }
  if (has('trabalho')) {
    const pp = per === 'tudo' ? [uid] : P;
    add(await q(`select to_char(a.paid_on,'YYYY-MM-DD') d, 'Trabalho - ganho' area, 'Atendimento: '||c.name item, a.kind local, ${TOTAL} valor
      from appointments a join clients c on c.id=a.client_id where a.user_id=$1 and a.deleted_at is null and a.paid_on is not null and ${f('a.paid_on')}`, pp));
    add(await q(`select to_char(day,'YYYY-MM-DD') d, 'Trabalho - '||type area, description item, case when type='gasto' then category else coalesce(nullif(client,''),'Ganho') end local, amount valor
      from work_entries where user_id=$1 and ${f('day')}`, pp));
    add(await q(`select to_char(a.starts_at,'YYYY-MM-DD') d, 'Trabalho - gasto' area, 'Materiais: '||c.name item, 'Material' local, ${MATERIAL} valor
      from appointments a join clients c on c.id=a.client_id where a.user_id=$1 and a.deleted_at is null and a.status='atendido' and ${MATERIAL} > 0 and ${f('a.starts_at')}`, pp));
    add(await q(`select to_char(e.spent_on,'YYYY-MM-DD') d, 'Trabalho - gasto' area, v.name||': '||e.description item, 'Veículo de trabalho' local, e.amount valor
      from expenses e join vehicles v on v.id=e.vehicle_id where e.user_id=$1 and v.usage='trabalho' and not e.pending and ${f('e.spent_on')}`, pp));
  }
  return out.sort((a, b) => a.d.localeCompare(b.d));
}

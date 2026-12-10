// Consultas da área Trabalho (sem 'use server': só leitura, usadas pelas páginas).
import { q } from './db';
export const TOTAL = "(a.amount + coalesce((select sum(i.amount) from appointment_items i where i.appointment_id=a.id and i.charge),0))";
export const MATERIAL = "coalesce((select sum(i.amount) from appointment_items i where i.appointment_id=a.id and i.kind='material'),0)";
export const TODAY = "(now() at time zone 'America/Recife')::date";
export const KINDS = { servico: '🛠️ Serviço', orcamento: '📝 Orçamento', ocorrencia: '⚠️ Ocorrência' };
export const STATES = { agendado: '🕒 Agendado', andamento: '🔧 Em andamento', atendido: '✅ Atendido', nao: '❌ Não atendido' };
export const TCAT = ['Alimentação', 'Ferramenta', 'Material', 'Pedágio e estacionamento', 'Outros', 'Veículo de trabalho'];
export const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Resultado do trabalho num período ('aaaa-mm' ou 'aaaa').
export async function resultado(uid, per) {
  const fmt = per.length === 4 ? 'YYYY' : 'YYYY-MM';
  const [r] = await q(`select
    coalesce((select sum(${TOTAL}) from appointments a where a.user_id=$1 and a.deleted_at is null and to_char(a.paid_on,'${fmt}')=$2),0) as paid,
    coalesce((select sum(amount) from work_entries where user_id=$1 and type='ganho' and to_char(day,'${fmt}')=$2),0) as extra,
    coalesce((select sum(amount) from work_entries where user_id=$1 and type='gasto' and to_char(day,'${fmt}')=$2),0) as cost,
    coalesce((select sum(${MATERIAL}) from appointments a where a.user_id=$1 and a.deleted_at is null and a.status='atendido' and to_char(a.starts_at,'${fmt}')=$2),0) as mat,
    coalesce((select sum(e.amount) from expenses e join vehicles v on v.id=e.vehicle_id where e.user_id=$1 and v.usage='trabalho' and not e.pending and to_char(e.spent_on,'${fmt}')=$2),0) as veh,
    coalesce((select sum(${TOTAL}) from appointments a where a.user_id=$1 and a.deleted_at is null and a.status='atendido' and a.paid_on is null),0) as receber,
    (select count(*) from appointments a where a.user_id=$1 and a.deleted_at is null and to_char(a.starts_at,'${fmt}')=$2) as total_at,
    (select count(*) from appointments a where a.user_id=$1 and a.deleted_at is null and a.status='atendido' and to_char(a.starts_at,'${fmt}')=$2) as done_at,
    (select count(*) from appointments a where a.user_id=$1 and a.deleted_at is null and a.kind='orcamento' and to_char(a.starts_at,'${fmt}')=$2) as orc,
    (select count(*) from appointments a where a.user_id=$1 and a.deleted_at is null and a.kind='ocorrencia' and to_char(a.starts_at,'${fmt}')=$2) as oco`, [uid, per]);
  const n = (k) => Number(r[k]) || 0, gain = n('paid') + n('extra'), cost = n('cost') + n('mat') + n('veh');
  return { paid: n('paid'), extra: n('extra'), entries: n('cost'), mat: n('mat'), veh: n('veh'), gain, cost, profit: gain - cost,
    margin: gain > 0 ? Math.round((gain - cost) / gain * 100) : null, receber: n('receber'), totalAt: n('total_at'), doneAt: n('done_at'), orc: n('orc'), oco: n('oco') };
}

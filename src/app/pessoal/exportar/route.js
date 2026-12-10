import { q } from '@/server/db';
import { currentUser } from '@/server/auth';
import { access } from '@/server/planos';
// Evita que o Excel execute fórmulas escondidas em textos digitados pelo usuário.
const cell = (v) => `"${(/^[=+\-@\t\r]/.test(String(v)) ? `'${v}` : String(v)).replaceAll('"', '""')}"`;
export async function GET(req) {
  const u = await currentUser();
  if (!u) return new Response('Entre na sua conta.', { status: 401 });
  if (!(await access(u)).pessoal) return Response.redirect(new URL('/planos?limite=relatorios', req.url));
  const rows = await q("select to_char(e.spent_on,'DD/MM/YYYY') d, e.description, e.amount, coalesce(v.name,'Casa ou dia a dia') o from expenses e left join vehicles v on v.id=e.vehicle_id where e.user_id=$1 order by e.spent_on desc", [u.id]);
  const csv = ['Data,Descrição,Valor,Origem', ...rows.map((r) => [r.d, r.description, r.amount, r.o].map(cell).join(','))].join('\n');
  return new Response('\ufeff' + csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="lancamentos.csv"', 'cache-control': 'no-store' } });
}

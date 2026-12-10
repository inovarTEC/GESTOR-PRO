import { currentUser } from '@/server/auth';
import { access } from '@/server/planos';
import { lancamentos, periodo, AREAS } from '@/server/relatorioQ';
// Excel em português: separador ';', valores com vírgula e datas dd/mm/aaaa. Evita fórmulas escondidas em textos.
const cell = (v) => { const s = String(v ?? ''); const t = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; return /[;"\n\r]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t; };
const dmy = (d) => d.split('-').reverse().join('/');
const val = (n) => n.toFixed(2).replace('.', ',');
export async function GET(req) {
  const u = await currentUser();
  if (!u) return new Response('Entre na sua conta.', { status: 401 });
  if (!(await access(u)).pessoal) return Response.redirect(new URL('/planos?limite=relatorios', req.url));
  const sp = new URL(req.url).searchParams, area = AREAS[sp.get('area')] ? sp.get('area') : 'geral';
  const P = periodo(sp.get('per') ?? 'tudo', sp.get('p'));
  const rows = await lancamentos(u.id, area, P, Number(sp.get('v')) || 0);
  const csv = ['Data;Área;Item;Local/categoria;Valor', ...rows.map((r) => [dmy(r.d), r.area, r.item, r.local, val(r.valor)].map(cell).join(';'))].join('\r\n');
  return new Response('\ufeff' + csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="autogestor-${area}-${P.p || 'tudo'}.csv"`, 'cache-control': 'no-store' } });
}

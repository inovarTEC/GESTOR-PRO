import { redirect } from 'next/navigation';
import { q } from '@/server/db';
import { access } from '@/server/planos';
import { requireUser, month } from '@/server/user';
import { getSettings } from '@/server/queries';
import { lancamentos, periodo, AREAS, PERIODOS } from '@/server/relatorioQ';
import PrintButton from '@/components/PrintButton';
import { Opts } from '@/components/Forms';
import { brl, dmy, VERSION } from '@/lib/format';

export default async function Page({ searchParams }) {
  const sp = await searchParams, u = await requireUser();
  if (!(await access(u)).pessoal) redirect('/planos?limite=relatorios');
  const area = AREAS[sp.area] ? sp.area : 'pessoal', P = periodo(sp.per, sp.p), det = sp.modo !== 'resumo';
  const cars = await q('select id,name from vehicles where user_id=$1 order by usage,id', [u.id]), vid = Number(sp.v) || cars[0]?.id || 0;
  const rows = await lancamentos(u.id, area, P, vid), s = await getSettings(u.id);
  const groups = {};
  for (const r of rows) (groups[r.area] ??= []).push(r);
  const sum = (a) => a.reduce((x, r) => x + r.valor, 0);
  const gastos = rows.filter((r) => !r.area.endsWith('ganho')), ganhos = rows.filter((r) => r.area.endsWith('ganho'));
  const titulo = area === 'veiculo' ? `Veículo: ${cars.find((c) => c.id === vid)?.name ?? '—'}` : AREAS[area];
  const csv = `/pessoal/exportar?area=${area}&per=${P.per}&p=${P.p}&v=${vid}`;
  return <>
    <form method="get" className="card noprint"><div className="ct">📄 Relatório</div>
      <div className="row"><select name="area" defaultValue={area}><Opts items={Object.entries(AREAS)} /></select>
        {cars.length > 0 && <select name="v" defaultValue={vid}>{cars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</div>
      <div className="row"><select name="per" defaultValue={P.per}><Opts items={Object.entries(PERIODOS)} /></select>
        <input name="p" defaultValue={P.p || month()} placeholder="aaaa-mm ou aaaa" maxLength={7} /></div>
      <select name="modo" defaultValue={det ? 'detalhe' : 'resumo'}><option value="detalhe">Detalhado</option><option value="resumo">Só resumo</option></select>
      <div className="row"><button className="s">Gerar</button><a className="s act" href={csv}>📤 CSV (Excel)</a></div></form>
    <div className="card"><h2>AutoGestor Pro — {titulo}</h2><small>{P.label} • gerado em {dmy(new Date().toISOString())}{s.display_name ? ` • ${s.display_name}` : ''}</small>
      <PrintButton />
      <h3>Resumo</h3><table><tbody>
        {Object.entries(groups).map(([g, a]) => <tr key={g}><td>{g}</td><td>{a.length} lançamento(s)</td><td>{brl(sum(a))}</td></tr>)}
        <tr><td><b>Total de gastos</b></td><td /><td><b>{brl(sum(gastos))}</b></td></tr>
        {ganhos.length > 0 && <tr><td><b>Total de ganhos</b></td><td /><td><b>{brl(sum(ganhos))}</b></td></tr>}</tbody></table>
      {!rows.length && <div className="emp">Nenhum lançamento neste período.</div>}
      {det && Object.entries(groups).map(([g, a]) => <div key={g}><h3>{g}</h3><table><tbody>
        {a.map((r, i) => <tr key={i}><td>{dmy(r.d)}</td><td>{r.item}</td><td>{r.local}</td><td>{brl(r.valor)}</td></tr>)}
        <tr><td colSpan={3}><b>Subtotal</b></td><td><b>{brl(sum(a))}</b></td></tr></tbody></table></div>)}
      <small>Relatório de controle pessoal. Não substitui nota fiscal nem documento contábil. AutoGestor Pro {VERSION}.</small></div></>;
}

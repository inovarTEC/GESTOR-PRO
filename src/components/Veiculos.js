import Link from 'next/link';
import { notFound } from 'next/navigation';
import { q } from '@/server/db';
import { today } from '@/server/user';
import { saveVehicle, setKm, dropVehicle, addRecord, editRecord, payRecord, dropRecord, saveInsurance, saveFinancing, dropContract, toggleParcel,
  addReminder, reminderDone, addTask, toggleTask, dropVehItem } from '@/server/veiculos';
import Sheet from './Sheet';
import Del from './Del';
import { brl, num, dmy, MAX_MONEY } from '@/lib/format';
import { split, plusMonths } from '@/server/valid';

export const KINDS = { carro: ['🚘', 'Carro'], moto: ['🏍️', 'Moto'], bike: ['🚲', 'Bicicleta'] };
const M = MAX_MONEY;
const TPL = [['Troca de óleo', 10000], ['Filtro de ar', 15000], ['Pastilhas de freio', 20000], ['Pneus', 40000], ['Correia dentada', 50000]];

// Estatísticas do veículo calculadas a partir dos registros pagos.
export function stats(v, recs, period = 'mes') {
  const t = today(), y = t.slice(0, 4), m = t.slice(0, 7), week = plusDays(t, -6);
  const paid = recs.filter((r) => !r.pending && r.day <= t);
  const inP = (r) => (period === 'semana' ? r.day >= week : period === 'ano' ? r.day.startsWith(y) : r.day.startsWith(m));
  const cats = { 'Combustível': 0, 'Peças': 0, 'Mão de obra': 0, 'IPVA/Taxas': 0, 'Seguro': 0, 'Financiamento': 0, 'Outros': 0 };
  for (const r of paid.filter(inP)) {
    const a = Number(r.amount);
    if (r.kind === 'combustivel') cats['Combustível'] += a;
    else if (r.kind === 'oficina') { cats['Peças'] += Number(r.parts); cats['Mão de obra'] += Number(r.labor); }
    else if (r.kind === 'ipva') cats['IPVA/Taxas'] += a;
    else if (r.kind === 'seguro') cats['Seguro'] += a;
    else if (r.kind === 'financiamento') cats['Financiamento'] += a;
    else cats['Outros'] += a;
  }
  const total = Object.values(cats).reduce((s, x) => s + x, 0);
  const yearSpent = paid.filter((r) => r.day.startsWith(y)).reduce((s, r) => s + Number(r.amount), 0);
  const days = Math.max(1, Math.round((Date.parse(t) - Date.parse(`${y}-01-01`)) / 864e5) + 1);
  const run = Number(v.km) - Number(v.km_start);
  const fuel = recs.filter((r) => r.kind === 'combustivel' && Number(r.liters) > 0 && r.odometer).sort((a, b) => a.odometer - b.odometer);
  const last = fuel.at(-1), prev = fuel.at(-2);
  return { cats, total, yearSpent, perDay: yearSpent / days, perKm: run > 0 ? yearSpent / run : null,
    liter: last ? Number(last.amount) / Number(last.liters) : null, kml: last && prev && last.odometer > prev.odometer ? (last.odometer - prev.odometer) / Number(last.liters) : null };
}
function plusDays(d, n) { return new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10); }
export const records = (uid, vid) => q(`select id,kind,description,amount,parts,labor,liters,odometer,place,mechanic,pending,group_key,parcel_no,parcel_total,ref,
  to_char(spent_on,'YYYY-MM-DD') as day from expenses where user_id=$1 and vehicle_id=$2 order by spent_on desc,id desc limit 3000`, [uid, vid]);

function VehicleFields({ v = {}, usage, kind }) {
  const k = v.kind ?? kind;
  return <><input type="hidden" name="id" value={v.id ?? ''} />
    <label>Categoria</label><select name="kind" defaultValue={k}>{Object.entries(KINDS).map(([x, [i, n]]) => <option key={x} value={x}>{i} {n}</option>)}</select>
    <label>Nome ou apelido</label><input name="name" placeholder="Ex.: Gol do dia a dia" defaultValue={v.name} required maxLength={60} />
    <div className="row"><input name="brand" placeholder="Marca" defaultValue={v.brand} maxLength={40} /><input name="model" placeholder="Modelo" defaultValue={v.model} maxLength={40} /></div>
    <div className="row"><input name="year" type="number" min="1900" max="2100" placeholder="Ano" defaultValue={v.year ?? ''} /><input name="km" type="number" min="0" max="5000000" placeholder="Km atual" defaultValue={v.km ?? 0} /></div>
    <label>Uso</label><select name="usage" defaultValue={v.usage ?? usage}><option value="pessoal">👤 Pessoal</option><option value="trabalho">🛠️ Trabalho</option></select>
    {k === 'bike' && <label><input type="checkbox" name="electric" defaultChecked={v.electric} /> Bicicleta elétrica</label>}</>;
}

export async function ListaVeiculos({ uid, usage }) {
  const m = today().slice(0, 7);
  const rows = await q(`select v.*, coalesce((select sum(amount) from expenses e where e.vehicle_id=v.id and not e.pending and to_char(e.spent_on,'YYYY-MM')=$3),0) as spent
    from vehicles v where v.user_id=$1 and v.usage=$2 order by v.id`, [uid, usage, m]);
  return <div className="card"><div className="ct">{usage === 'trabalho' ? '🛠️ Veículos de trabalho' : '👤 Seus veículos'}</div>
    {rows.map((v) => <Link className="it" key={v.id} href={`/${usage}/veiculos/${v.id}`}><div className="b">
      <div className="t"><b>{KINDS[v.kind][0]} {v.name}</b><span>{brl(v.spent)} no mês</span></div>
      <small>{[v.brand, v.model, v.year].filter(Boolean).join(' ')}{(v.brand || v.model || v.year) && ' • '}{num(v.km, 0)} km{v.electric && ' • elétrica'}</small></div></Link>)}
    {!rows.length && <div className="emp">Nenhum veículo {usage === 'trabalho' ? 'de trabalho' : 'pessoal'} ainda. Escolha a categoria para cadastrar.</div>}
    <div className="g2" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 12 }}>{Object.entries(KINDS).map(([k, [i, n]]) =>
      <Sheet key={k} className="act" closeOnSubmit title={`${i} Novo ${n.toLowerCase()}`} label={<strong>{i}<br />{n}</strong>}>
        <form action={saveVehicle}><VehicleFields usage={usage} kind={k} /><button>Cadastrar</button></form></Sheet>)}</div></div>;
}

function RecordForm({ v, kind, r }) {
  const edit = !!r, day = r?.day ?? today();
  return <form action={edit ? editRecord : addRecord}>
    <input type="hidden" name={edit ? 'id' : 'vehicle'} value={edit ? r.id : v.id} /><input type="hidden" name="kind" value={kind} />
    <label>Local</label><input name="place" maxLength={60} defaultValue={r?.place} placeholder={kind === 'combustivel' ? 'Posto' : kind === 'oficina' ? 'Oficina ou loja' : 'Detran, prefeitura...'} />
    {kind === 'oficina' && <><label>Mecânico</label><input name="mechanic" maxLength={60} defaultValue={r?.mechanic} />
      <div className="row"><div><label>Peças (R$)</label><input name="parts" type="number" min="0" max={M} step="0.01" defaultValue={r ? r.parts : 0} required /></div>
        <div><label>Mão de obra (R$)</label><input name="labor" type="number" min="0" max={M} step="0.01" defaultValue={r ? r.labor : 0} required /></div></div></>}
    {kind !== 'oficina' && <><label>Valor (R$)</label><input name="amount" type="number" min="0.01" max={M} step="0.01" defaultValue={r?.amount} required /></>}
    {kind === 'combustivel' && <div className="row"><div><label>Litros</label><input name="liters" type="number" min="0" max="2000" step="0.01" defaultValue={r?.liters ?? ''} /></div>
      <div><label>Km no painel</label><input name="odometer" type="number" min="0" max="5000000" defaultValue={r?.odometer ?? ''} /></div></div>}
    <label>Descrição</label><input name="description" maxLength={80} defaultValue={r?.description} placeholder={kind === 'oficina' ? 'Ex.: troca de pastilhas' : ''} />
    <label>Data</label><input name="date" type="date" defaultValue={day} required />
    {!edit && kind !== 'combustivel' && <><label>Parcelas no cartão</label><select name="parcels" defaultValue="1">
      {Array.from({ length: 24 }, (_, i) => <option key={i} value={i + 1}>{i ? `${i + 1}x` : 'À vista'}</option>)}</select></>}
    {!edit && kind === 'oficina' && <label><input type="checkbox" name="pending" /> Orçamento agendado (ainda não pago)</label>}
    <button>{edit ? 'Salvar alterações' : 'Salvar registro'}</button></form>;
}

const ABAS = { resumo: 'Resumo', historico: 'Histórico', seguro: 'Seguro e financ.', oficina: 'Oficina' };
export async function FichaVeiculo({ uid, usage, vid, aba: a, p, busca }) {
  const [v] = await q('select * from vehicles where user_id=$1 and id=$2 and usage=$3', [uid, vid, usage]);
  if (!v) notFound();
  const aba = ABAS[a] ? a : 'resumo', base = `/${usage}/veiculos/${v.id}`;
  const recs = await records(uid, v.id);
  return <>
    <div className="card"><div className="t" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div><div className="ct" style={{ margin: 0 }}>{KINDS[v.kind][0]} {v.name}</div><small>{[v.brand, v.model, v.year].filter(Boolean).join(' ')} • {num(v.km, 0)} km • {usage === 'trabalho' ? 'Trabalho' : 'Pessoal'}</small></div>
      <Link className="mini" href={`/${usage}/veiculos`}>Trocar</Link></div>
      <div className="row" style={{ marginTop: 8 }}>
        <Sheet className="s" closeOnSubmit title="Editar veículo" label="✏️ Editar"><form action={saveVehicle}><VehicleFields v={v} /><button>Salvar</button></form>
          <Del act={dropVehicle} id={v.id} warn="Apaga o veículo e todos os registros dele." label="🗑 Excluir veículo" /></Sheet>
        <form action={setKm} style={{ flex: 1 }}><input type="hidden" name="id" value={v.id} /><div className="row"><input name="km" type="number" min="0" max="5000000" defaultValue={v.km} key={v.km} required aria-label="Km atual" /><button className="s">Salvar km</button></div></form></div></div>
    <div className="seg">{Object.entries(ABAS).map(([k, n]) => <Link key={k} href={`${base}?aba=${k}`} className={k === aba ? 'on' : ''}>{n}</Link>)}</div>
    {aba === 'resumo' && <Resumo v={v} recs={recs} p={['semana', 'mes', 'ano'].includes(p) ? p : 'mes'} base={base} />}
    {aba === 'historico' && <Historico v={v} recs={recs} busca={String(busca ?? '').slice(0, 40)} base={base} usage={usage} />}
    {aba === 'seguro' && await Seguro({ uid, v, recs })}
    {aba === 'oficina' && await Oficina({ uid, v })}</>;
}

function Resumo({ v, recs, p, base }) {
  const s = stats(v, recs, p), entries = Object.entries(s.cats).filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]);
  const max = entries[0]?.[1] || 1;
  return <>
    <div className="seg">{[['semana', 'Semanal'], ['mes', 'Mensal'], ['ano', 'Anual']].map(([k, n]) => <Link key={k} href={`${base}?aba=resumo&p=${k}`} className={k === p ? 'on' : ''}>{n}</Link>)}</div>
    <div className="card big"><small>Gasto no período</small><h2>{brl(s.total)}</h2>
      <div className="g2"><div className="kpi"><span>📅 Custo por dia</span><strong>{brl(s.perDay)}</strong></div>
        <div className="kpi"><span>🛣️ Custo por km</span><strong>{s.perKm === null ? '—' : brl(s.perKm)}</strong></div>
        <div className="kpi"><span>⛽ Preço do litro</span><strong>{s.liter === null ? '—' : brl(s.liter)}</strong></div>
        <div className="kpi"><span>📈 Média (último tanque)</span><strong>{s.kml === null ? '—' : `${num(s.kml, 1)} km/l`}</strong></div></div>
      <small>Custo por dia e por km usam o gasto do ano. Para o km/l, registre 2 abastecimentos com litros e km do painel.</small></div>
    <div className="row" style={{ gap: 6 }}>
      <Sheet className="act" closeOnSubmit title="⛽ Abastecer" label={<strong>⛽ Abastecer</strong>}><RecordForm v={v} kind="combustivel" /></Sheet>
      <Sheet className="act" closeOnSubmit title="🔧 Oficina e peças" label={<strong>🔧 Oficina</strong>}><RecordForm v={v} kind="oficina" /></Sheet>
      <Sheet className="act" closeOnSubmit title="🧾 IPVA e taxas" label={<strong>🧾 IPVA</strong>}><RecordForm v={v} kind="ipva" /></Sheet></div>
    <div className="card"><div className="ct">Onde foi seu dinheiro</div>
      {!entries.length && <div className="emp">Nenhum gasto pago neste período.</div>}
      {entries.map(([k, x]) => <div key={k} style={{ marginBottom: 8 }}><div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><span>{k}</span><span>{brl(x)} ({Math.round(x / s.total * 100)}%)</span></div>
        <div className="bar"><i style={{ width: `${Math.round(x / max * 100)}%` }} /></div></div>)}
      {entries.length > 1 && <p><small>Maior gasto: <b>{entries[0][0]}</b>. Menor: <b>{entries.at(-1)[0]}</b>.</small></p>}</div></>;
}

function Historico({ v, recs, busca, base, usage }) {
  const b = busca.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const rows = b ? recs.filter((r) => [r.description, r.place, r.mechanic].some((x) => norm(x).includes(b))) : recs;
  return <div className="card"><div className="ct">Histórico ({rows.length})</div>
    <form action={base}><input type="hidden" name="aba" value="historico" /><div className="row"><input name="busca" defaultValue={busca} placeholder="Buscar peça, local ou mecânico" maxLength={40} /><button className="s">Buscar</button></div></form>
    <p><Link href={`/pessoal/relatorio?area=veiculo&v=${v.id}&per=ano`}>📄 Relatório de despesas / Salvar PDF</Link></p>
    {!rows.length && <div className="emp">Nenhum registro.</div>}
    {rows.map((r) => <div className="it" key={r.id}><div className="b">
      <div className="t"><span>{r.description}</span><span>{brl(r.amount)}</span></div>
      <small>{dmy(r.day)}{r.place && ` • ${r.place}`}{r.mechanic && ` • ${r.mechanic}`}{r.liters && ` • ${num(r.liters)} L`}{r.odometer && ` • ${num(r.odometer, 0)} km`}{r.pending && ' • ⏳ agendado (não soma)'}</small>
      <div className="row" style={{ gap: 6 }}>
        {r.pending && <form action={payRecord}><input type="hidden" name="id" value={r.id} /><button className="s">💰 Marcar como pago</button></form>}
        {r.parcel_total === 1 && !['seguro', 'financiamento'].includes(r.kind) && <Sheet className="s" closeOnSubmit title="Editar registro" label="✏️ Editar">
          <RecordForm v={v} kind={r.kind === 'outro' ? 'ipva' : r.kind} r={r} /></Sheet>}
        <Del act={dropRecord} id={r.id} warn={r.group_key ? `Compra parcelada: apaga as ${r.parcel_total} parcelas juntas.` : r.ref ? 'Desmarca a parcela paga.' : undefined} /></div></div></div>)}
    {usage === 'trabalho' && <small>Os gastos deste veículo entram sozinhos no Resultado do Trabalho.</small>}</div>;
}

async function Seguro({ uid, v, recs }) {
  const [s] = await q("select *, to_char(first_due,'YYYY-MM-DD') fd, to_char(ends_on,'YYYY-MM-DD') ed from vehicle_insurance where user_id=$1 and vehicle_id=$2", [uid, v.id]);
  const [f] = await q("select *, to_char(first_due,'YYYY-MM-DD') fd from vehicle_financing where user_id=$1 and vehicle_id=$2", [uid, v.id]);
  const paid = new Set(recs.filter((r) => r.ref).map((r) => r.ref)), t = today();
  const fPaid = f ? f.paid_before + Array.from({ length: f.parcels }, (_, i) => i).filter((i) => i >= f.paid_before && paid.has(`fin:${v.id}:${i}`)).length : 0;
  const Toggle = ({ type, n, on }) => <form action={toggleParcel}><input type="hidden" name="type" value={type} /><input type="hidden" name="vehicle" value={v.id} /><input type="hidden" name="n" value={n} />
    <button className="s">{on ? '✅ Paga. Desfazer' : 'Marcar como pago'}</button></form>;
  return <>
    <div className="card"><div className="ct">🛡️ Seguro</div>
      {s ? <><p><b>{s.insurer}</b>{s.coverage && ` • ${s.coverage}`}{s.policy && ` • apólice ${s.policy}`}<br /><small>Total {brl(s.total)} em {s.parcels}x • reserva mensal {brl(s.total / 12)}{s.ed && ` • vigência até ${dmy(s.ed)}`}</small></p>
        {s.ed && s.ed >= t && Date.parse(s.ed) - Date.parse(t) <= 30 * 864e5 && <div className="al">⚠️ O seguro termina em menos de 30 dias. Hora de renovar.</div>}
        {split(Number(s.total), s.parcels).map((val, i) => <div className="it" key={i}><div className="b"><div className="t"><span>Parcela {i + 1}/{s.parcels} • {dmy(plusMonths(s.fd, i))}</span><span>{brl(val)}</span></div>
          <Toggle type="seg" n={i} on={paid.has(`seg:${v.id}:${i}`)} /></div></div>)}
        <Del act={dropContract} id={v.id} extra={{ vehicle: v.id }} type="seg" label="🗑 Remover seguro" warn="As parcelas já pagas continuam no histórico." /></>
        : <div className="emp">Nenhum seguro cadastrado.</div>}
      <details><summary>{s ? '✏️ Editar seguro' : '+ Adicionar seguro'}</summary><form action={saveInsurance}><input type="hidden" name="vehicle" value={v.id} />
        <input name="insurer" placeholder="Seguradora" defaultValue={s?.insurer} required maxLength={60} /><input name="coverage" placeholder="Cobertura" defaultValue={s?.coverage} maxLength={60} />
        <input name="policy" placeholder="Nº da apólice (opcional)" defaultValue={s?.policy} maxLength={40} />
        <div className="row"><div><label>Valor total</label><input name="total" type="number" min="0.01" max={M} step="0.01" defaultValue={s?.total} required /></div>
          <div><label>Parcelas</label><input name="parcels" type="number" min="1" max="24" defaultValue={s?.parcels ?? 1} required /></div></div>
        <div className="row"><div><label>1ª parcela</label><input name="first_due" type="date" defaultValue={s?.fd ?? t} required /></div>
          <div><label>Fim da vigência</label><input name="ends_on" type="date" defaultValue={s?.ed ?? ''} /></div></div><button>Salvar seguro</button></form></details></div>
    <div className="card"><div className="ct">🏦 Financiamento</div>
      {f ? <><p><b>{f.bank}</b><br /><small>{fPaid} de {f.parcels} pagas • saldo {brl((f.parcels - fPaid) * f.parcel)} • parcela {brl(f.parcel)}</small></p>
        {f.paid_before > 0 && <small>{f.paid_before} parcela(s) paga(s) antes do app não entram nos gastos.</small>}
        {Array.from({ length: f.parcels }, (_, i) => i).filter((i) => i >= f.paid_before && !paid.has(`fin:${v.id}:${i}`)).slice(0, 3).map((i) =>
          <div className="it" key={i}><div className="b"><div className="t"><span>Parcela {i + 1}/{f.parcels} • {dmy(plusMonths(f.fd, i))}</span><span>{brl(f.parcel)}</span></div><Toggle type="fin" n={i} on={false} /></div></div>)}
        {[...paid].filter((r) => r.startsWith(`fin:${v.id}:`)).length > 0 && <details><summary>Parcelas pagas no app</summary>
          {Array.from({ length: f.parcels }, (_, i) => i).filter((i) => paid.has(`fin:${v.id}:${i}`)).map((i) => <div key={i} className="row"><span>Parcela {i + 1}</span><Toggle type="fin" n={i} on /></div>)}</details>}
        <Del act={dropContract} id={v.id} extra={{ vehicle: v.id }} type="fin" label="🗑 Remover financiamento" /></>
        : <div className="emp">Nenhum financiamento cadastrado.</div>}
      <details><summary>{f ? '✏️ Editar financiamento' : '+ Adicionar financiamento'}</summary><form action={saveFinancing}><input type="hidden" name="vehicle" value={v.id} />
        <input name="bank" placeholder="Banco" defaultValue={f?.bank} required maxLength={60} />
        <div className="row"><div><label>Valor da parcela</label><input name="parcel" type="number" min="0.01" max={M} step="0.01" defaultValue={f?.parcel} required /></div>
          <div><label>Nº de parcelas</label><input name="parcels" type="number" min="1" max="120" defaultValue={f?.parcels ?? 1} required /></div></div>
        <div className="row"><div><label>1ª parcela</label><input name="first_due" type="date" defaultValue={f?.fd ?? t} required /></div>
          <div><label>Já pagas antes do app</label><input name="paid_before" type="number" min="0" max="120" defaultValue={f?.paid_before ?? 0} /></div></div><button>Salvar financiamento</button></form></details></div></>;
}

async function Oficina({ uid, v }) {
  const rem = await q('select * from vehicle_reminders where user_id=$1 and vehicle_id=$2 order by id', [uid, v.id]);
  const tasks = await q('select * from vehicle_tasks where user_id=$1 and vehicle_id=$2 order by done,id', [uid, v.id]);
  return <>
    <div className="card"><div className="ct">🔧 Manutenção por km ({rem.length}/10)</div>
      {!rem.length && <div className="emp">Nenhum lembrete. Crie o primeiro abaixo.</div>}
      {rem.map((r) => { const left = r.last_km + r.every_km - v.km, color = left <= 0 ? '#DC2626' : left <= 500 ? '#D97706' : '#16A34A';
        return <div className="it" key={r.id}><div className="b"><div className="t"><span>{r.name}</span><span style={{ color }}>{left <= 0 ? `Vencida há ${num(-left, 0)} km` : `Faltam ${num(left, 0)} km`}</span></div>
          <small>A cada {num(r.every_km, 0)} km • última em {num(r.last_km, 0)} km</small>
          <div className="row" style={{ gap: 6 }}><form action={reminderDone}><input type="hidden" name="id" value={r.id} /><button className="s">✔️ Feito agora</button></form>
            <Del act={dropVehItem} type="reminder" id={r.id} /></div></div></div>; })}
      {rem.length < 10 && <details><summary>+ Novo lembrete</summary>
        {TPL.map(([n, k]) => <form key={n} action={addReminder} style={{ display: 'inline-block', margin: 2 }}><input type="hidden" name="vehicle" value={v.id} /><input type="hidden" name="name" value={n} /><input type="hidden" name="every_km" value={k} />
          <button className="mini">{n} ({num(k, 0)} km)</button></form>)}
        <form action={addReminder}><input type="hidden" name="vehicle" value={v.id} /><input name="name" placeholder="Outro (nome)" required maxLength={60} />
          <div className="row"><input name="every_km" type="number" min="1" max="500000" placeholder="A cada (km)" required /><input name="last_km" type="number" min="0" max={v.km} placeholder={`Última troca (km) até ${v.km}`} /></div>
          <button className="s">Criar lembrete</button></form></details>}
      {!v.km && <small>Informe o km atual do veículo para os avisos funcionarem.</small>}</div>
    <div className="card"><div className="ct">📋 Checklist da oficina</div>
      {!tasks.length && <div className="emp">Nenhuma pendência.</div>}
      {tasks.map((t) => <div key={t.id} style={{ display: 'flex', gap: 6 }}><form action={toggleTask} style={{ flex: 1 }}><input type="hidden" name="id" value={t.id} /><button className="s" aria-pressed={t.done}>{t.done ? '✅' : '⬜'} {t.text}</button></form>
        <Del act={dropVehItem} type="task" id={t.id} label="🗑" /></div>)}
      <form action={addTask}><input type="hidden" name="vehicle" value={v.id} /><div className="row"><input name="text" placeholder="Ex.: trocar palhetas" required maxLength={80} /><button className="s">Adicionar</button></div></form></div></>;
}

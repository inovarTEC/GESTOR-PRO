import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { getSettings } from '@/server/queries';
import { addChecklist, renameChecklist, addStep, editStep, toggleStep, moveStep, resetChecklist } from '@/server/trabalho';
import { stats, records } from '@/components/Veiculos';
import TrabalhoTabs from '@/components/TrabalhoTabs';
import Sheet from '@/components/Sheet';
import Del from '@/components/Del';
import { dmy } from '@/lib/format';
import QuantoCobrar from './QuantoCobrar';
const H = ({ id }) => <input type="hidden" name="id" value={id} />;

export default async function Page() {
  const u = await requireUser(), s = await getSettings(u.id);
  const [v] = await q("select * from vehicles where user_id=$1 and usage='trabalho' order by id limit 1", [u.id]);
  let perKm = 0.55, daily = 0, source = '';
  if (v) {
    const st = stats(v, await records(u.id, v.id), 'ano');
    if (st.perKm) perKm = st.perKm;
    daily = st.perDay;
    source = `${v.name}${st.perKm ? '' : ' (sem km rodados: usando R$ 0,55/km)'}`;
  }
  const ats = (await q(`select a.id,c.name,to_char(a.starts_at,'YYYY-MM-DD HH24:MI') d from appointments a join clients c on c.id=a.client_id
    where a.user_id=$1 and a.deleted_at is null and not a.archived and a.status in ('agendado','andamento') order by a.starts_at limit 50`, [u.id]))
    .map((a) => ({ id: a.id, label: `${a.name} • ${dmy(a.d)} ${a.d.slice(11)}` }));
  const lists = await q('select * from checklists where user_id=$1 order by id', [u.id]);
  const steps = await q('select s.* from checklist_steps s join checklists c on c.id=s.checklist_id where c.user_id=$1 order by s.pos,s.id', [u.id]);
  return <><TrabalhoTabs atual="/trabalho/ferramentas" />
    <QuantoCobrar perKm={perKm} daily={daily} source={source} ats={ats} name={s.display_name} />
    <div className="card"><div className="ct">📋 Checklists de serviço</div>
      {!lists.length && <div className="emp">Crie um checklist por serviço (ex.: Instalar chuveiro) e liste as etapas.</div>}
      {lists.map((c) => { const st = steps.filter((x) => x.checklist_id === c.id), ok = st.filter((x) => x.done).length;
        return <div className="it" key={c.id} style={{ display: 'block' }}><div className="t" style={{ display: 'flex', justifyContent: 'space-between' }}><b>{c.name}</b><small>{ok}/{st.length}</small></div>
          <div className="bar"><i style={{ width: `${st.length ? Math.round(ok / st.length * 100) : 0}%` }} /></div>
          {st.map((x, i) => <div key={x.id} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <form action={toggleStep} style={{ flex: 1 }}><H id={x.id} /><button className="s" aria-pressed={x.done}>{x.done ? '✅' : '⬜'} {x.text}</button></form>
            {i > 0 && <form action={moveStep}><H id={x.id} /><input type="hidden" name="dir" value="up" /><button className="s" aria-label="Subir">↑</button></form>}
            {i < st.length - 1 && <form action={moveStep}><H id={x.id} /><input type="hidden" name="dir" value="down" /><button className="s" aria-label="Descer">↓</button></form>}
            <Sheet aria="Editar etapa" closeOnSubmit title="✏️ Editar etapa" label="✏️"><form action={editStep}><H id={x.id} /><input name="text" defaultValue={x.text} required maxLength={120} /><button>Salvar</button></form></Sheet>
            <Del type="step" id={x.id} label="🗑" /></div>)}
          <form action={addStep}><H id={c.id} /><div className="row"><input name="text" placeholder="Nova etapa" required maxLength={120} /><button className="s">+</button></div></form>
          <div className="row rw"><form action={resetChecklist}><H id={c.id} /><button className="s">🔄 Reiniciar etapas</button></form>
            <Sheet className="s" closeOnSubmit title="✏️ Renomear" label="✏️ Renomear"><form action={renameChecklist}><H id={c.id} /><input name="name" defaultValue={c.name} required maxLength={80} /><button>Salvar</button></form></Sheet></div>
          <Del type="checklist" id={c.id} /></div>; })}
      <form action={addChecklist}><div className="row"><input name="name" placeholder="Novo checklist (ex.: Instalar chuveiro)" required maxLength={80} /><button className="s">+ Criar</button></div></form></div></>;
}

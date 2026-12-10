import Link from 'next/link';
import { cookies } from 'next/headers';
import Sheet from './Sheet';
import { requireUser } from '@/server/user';
import { getSettings } from '@/server/queries';
import { saveProfile, setMaps, setFullDay, setBackupEvery, wipeAll } from '@/server/ajustes';
import { VERSION, dmy } from '@/lib/format';
import { setTheme } from '@/server/tema';
import { signOut } from '@/server/actions';
const temas = { executivo: 'Executivo', noturno: 'Noturno', facil: 'Fácil de ler' };
const mapas = { apple: 'Apple Maps', google: 'Google Maps', waze: 'Waze' };
const Seg = ({ action, name, options, atual }) => <form action={action} className="seg">
  {Object.entries(options).map(([k, n]) => <button key={k} name={name} value={k} className={k === atual ? 'on' : ''}>{n}</button>)}</form>;

export default async function Ajustes() {
  const u = await requireUser(), s = await getSettings(u.id);
  const tema = (await cookies()).get('tema')?.value ?? 'noturno';
  const dias = s.last_backup ? Math.floor((Date.now() - new Date(s.last_backup)) / 864e5) : null;
  return <Sheet label="⚙️" aria="Ajustes" title="⚙️ Ajustes">
    <form action={saveProfile}><input name="profession" placeholder="Sua profissão" defaultValue={s.profession} maxLength={60} />
      <label>Seus dados para o recibo (opcional)</label>
      <div className="row"><input name="display_name" placeholder="Nome" defaultValue={s.display_name} maxLength={80} /><input name="phone" type="tel" placeholder="Telefone" defaultValue={s.phone} maxLength={20} /></div>
      <button className="s">Salvar dados</button></form>
    <label>Visual</label><Seg action={setTheme} name="tema" options={temas} atual={tema} />
    <label>App de mapas (iPhone)</label><Seg action={setMaps} name="maps" options={mapas} atual={s.maps} />
    <form action={setFullDay}><label>Dia cheio na agenda (atendimentos)</label><div className="row"><input name="full_day" type="number" min="1" max="20" defaultValue={s.full_day} required /><button className="s">Salvar</button></div></form>
    <label>Lembrar do backup a cada</label><Seg action={setBackupEvery} name="every" options={{ 7: '7 dias', 15: '15 dias', 30: '30 dias' }} atual={String(s.backup_every)} />
    <label>Seus dados</label>
    <p><a href="/pessoal/exportar">📤 Exportar lançamentos (CSV para Excel)</a></p>
    <p><Link href="/pessoal/relatorio">📄 Relatório de despesas (PDF)</Link></p>
    <p><Link href="/pessoal/backup">💾 Backup dos dados</Link><br /><small>{dias === null ? 'Nenhum backup baixado ainda.' : `Último backup: ${dmy(new Date(s.last_backup).toISOString())} (${dias} dia(s) atrás)`}</small></p>
    <p><Link href="/planos">⭐ Planos</Link></p>
    <details><summary style={{ color: '#DC2626' }}>🧹 Apagar todos os dados</summary>
      <form action={wipeAll}><small>Apaga tudo o que você cadastrou. Faça um backup antes.</small>
        <label><input type="checkbox" name="sure" required /> Entendo que não dá para desfazer</label><input name="confirm" autoComplete="off" placeholder="Digite APAGAR" required /><button className="s" style={{ color: '#DC2626' }}>Apagar tudo</button></form></details>
    <form action={signOut}><button className="s">Sair</button></form>
    <p style={{ textAlign: 'center' }}><small>AutoGestor Pro {VERSION}</small></p></Sheet>;
}

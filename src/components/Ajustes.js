import Link from 'next/link';
import { cookies } from 'next/headers';
import Sheet from './Sheet';
import { requireUser } from '@/server/user';
import { getSettings } from '@/server/queries';
import { saveProfile, setMaps, wipeAll } from '@/server/ajustes';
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
    <label>Seus dados</label>
    <p><a href="/pessoal/exportar">📤 Exportar todos os lançamentos (CSV)</a></p>
    <p><Link href="/pessoal/relatorio">📄 Relatório de despesas (PDF)</Link></p>
    <p><Link href="/pessoal/backup">💾 Backup dos dados</Link><br /><small>{dias === null ? 'Nenhum backup baixado ainda.' : `Último backup: ${new Date(s.last_backup).toLocaleDateString('pt-BR')} (${dias} dia(s) atrás)`}</small></p>
    <p><Link href="/planos">⭐ Planos</Link></p>
    <details><summary style={{ color: '#DC2626' }}>🧹 Apagar todos os dados</summary>
      <form action={wipeAll}><small>Apaga tudo o que você cadastrou. Digite APAGAR para confirmar.</small><input name="confirm" autoComplete="off" required /><button className="s" style={{ color: '#DC2626' }}>Apagar tudo</button></form></details>
    <form action={signOut}><button className="s">Sair</button></form>
    <p style={{ textAlign: 'center' }}><small>AutoGestor Pro</small></p></Sheet>;
}

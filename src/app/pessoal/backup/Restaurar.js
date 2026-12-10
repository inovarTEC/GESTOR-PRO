'use client';
import { useState } from 'react';
import { importBackup } from '@/server/importar';
// Abre o backup no navegador (inclusive com senha, da versão HTML) e mostra uma prévia antes de restaurar.
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function decrypt(f, pass) {
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(f.salt), iterations: Number(f.it) || 200000, hash: 'SHA-256' },
    await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(f.iv) }, key, b64(f.ct)));
}
const len = (a) => (Array.isArray(a) ? a.length : 0);
function preview(f) {
  const d = typeof f.data === 'string' ? JSON.parse(f.data) : f.fmt === 2 ? f.data : f;
  if (f.fmt === 2) return [['Veículos', len(d.vehicles)], ['Registros e gastos', len(d.expenses)], ['Contas', len(d.bills)], ['Listas', len(d.lists)], ['Produtos da despensa', len(d.pantry_products)],
    ['Objetivos', len(d.goals)], ['Clientes', len(d.clients)], ['Atendimentos', len(d.appointments)], ['Ganhos/gastos do trabalho', len(d.work_entries)]];
  return [['Veículos', len(d.cars)], ['Registros de veículos', len(d.regs)], ['Gastos da casa', len(d.casa?.gastos)], ['Contas', len(d.contas?.itens)], ['Listas', len(d.casa?.listas)],
    ['Produtos da despensa', len(d.casa?.desp)], ['Objetivos', len(d.obj)], ['Atendimentos', len(d.trab?.ats)], ['Ganhos/gastos do trabalho', len(d.trab?.ganhos) + len(d.trab?.gastos)]];
}
export default function Restaurar() {
  const [file, setFile] = useState(null), [enc, setEnc] = useState(null), [pass, setPass] = useState(''), [json, setJson] = useState(''), [rows, setRows] = useState(null), [err, setErr] = useState('');
  const load = (txt) => { const f = JSON.parse(txt); if (f.enc) { setEnc(f); return; } setRows(preview(f)); setJson(txt); };
  const pick = async (e) => {
    setErr(''); setRows(null); setEnc(null); setJson('');
    const fl = e.target.files?.[0];
    if (!fl) return;
    if (fl.size > 3.5e6) { setErr('Arquivo maior que 3,5 MB.'); return; }
    setFile(fl.name);
    try { load(await fl.text()); } catch { setErr('Este arquivo não é um backup válido.'); }
  };
  const open = async () => { try { setErr(''); const t = await decrypt(enc, pass); setEnc(null); load(t); } catch { setErr('Senha incorreta ou arquivo danificado.'); } };
  return <div className="card"><div className="ct">📥 Restaurar backup</div>
    <small>Aceita backups deste app e da versão anterior (HTML), inclusive com senha. Tudo é conferido antes de gravar.</small>
    <input type="file" accept=".json,application/json" onChange={pick} />
    {enc && <><label>Senha do backup{enc.hint ? ` (dica: ${String(enc.hint).slice(0, 60)})` : ''}</label><div className="row"><input type="password" value={pass} onChange={(e) => setPass(e.target.value)} /><button type="button" className="s" onClick={open}>Abrir</button></div></>}
    {err && <div className="al">⚠️ {err}</div>}
    {rows && <form action={importBackup}><div className="ct">Prévia de {file}</div>
      {rows.map(([n, c]) => <div className="t" key={n} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{n}</span><b>{c}</b></div>)}
      <input type="hidden" name="json" value={json} />
      <div className="al">⚠️ Restaurar substitui os dados atuais por estes. Você poderá desfazer logo depois.</div>
      <button>Restaurar este backup</button></form>}</div>;
}

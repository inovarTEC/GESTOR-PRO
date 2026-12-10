'use client';
import { useState } from 'react';
import { applyQuote } from '@/server/trabalho';
import { brl } from '@/lib/format';
// perKm e daily vêm do veículo de trabalho (sem dados: R$ 0,55/km e cota 0).
export default function QuantoCobrar({ perKm = 0.55, daily = 0, source = '', ats = [], name = '' }) {
  const [v, set] = useState({ km: '20', labor: '150', perKm: String(Math.round(perKm * 100) / 100), daily: String(Math.round(daily * 100) / 100), useDaily: daily > 0 });
  const [msg, setMsg] = useState('');
  const n = (k) => Math.min(10000000, Math.max(0, Number(v[k]) || 0));
  const fuel = n('km') * n('perKm'), cota = v.useDaily ? n('daily') : 0, travel = Math.round((fuel + cota) * 100) / 100, total = travel + n('labor');
  const text = `Orçamento${name ? ` - ${name}` : ''}\n• Deslocamento (${n('km')} km): ${brl(travel)}\n• Mão de obra: ${brl(n('labor'))}\nTotal: ${brl(total)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(text); setMsg('✅ Orçamento copiado.'); } catch { setMsg('Não foi possível copiar.'); } };
  const field = (k, label, step) => <><label>{label}</label><input type="number" min="0" max="10000000" step={step} value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} /></>;
  return <div className="card"><div className="ct">👷 Quanto cobrar</div>
    {source && <small>Sugestão do veículo: {source}</small>}
    {field('km', 'Distância ida e volta (km)', '1')}{field('labor', 'Sua mão de obra (R$)', '0.01')}
    <div className="row"><div>{field('perKm', 'Custo por km (R$)', '0.01')}</div><div>{field('daily', 'Cota diária do carro (R$)', '0.01')}</div></div>
    <label><input type="checkbox" checked={v.useDaily} onChange={(e) => set({ ...v, useDaily: e.target.checked })} style={{ marginRight: 8 }} />Incluir a cota diária do carro</label>
    <div className="it"><div className="b"><div className="t"><span>⛽ Combustível e desgaste ({n('km')} km)</span><span>{brl(fuel)}</span></div>
      <div className="t"><span>📅 Cota diária do carro</span><span>{brl(cota)}</span></div><div className="t"><span>👷 Seu lucro livre (mão de obra)</span><span>{brl(n('labor'))}</span></div>
      <div className="t" style={{ fontSize: 18 }}><span>Cobrar do cliente</span><span>{brl(total)}</span></div></div></div>
    <div className="row rw"><button type="button" className="s" onClick={copy}>📋 Copiar orçamento</button>
      <a className="s act" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">💬 WhatsApp</a></div>
    {msg && <small>{msg}</small>}
    {ats.length > 0 ? <form action={applyQuote}><label>Usar em um atendimento</label><input type="hidden" name="travel" value={travel} /><input type="hidden" name="labor" value={n('labor')} />
      <div className="row"><select name="appointment">{ats.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</select><button className="s">Usar</button></div></form>
      : <small>Agende um atendimento para poder usar este valor nele.</small>}</div>;
}

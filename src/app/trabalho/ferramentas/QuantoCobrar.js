'use client';
import { useState } from 'react';
import { brl } from '@/lib/format';
export default function QuantoCobrar() {
  const [v, set] = useState({ km: '20', labor: '150', perKm: '0.55', daily: '0', useDaily: true });
  const n = (k) => Math.max(0, Number(v[k]) || 0);
  const fuel = n('km') * n('perKm'), daily = v.useDaily ? n('daily') : 0, total = fuel + daily + n('labor');
  const field = (k, label, step) => <><label>{label}</label><input type="number" min="0" step={step} value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} /></>;
  return <div className="card"><div className="ct">👷 Quanto cobrar</div>
    {field('km', 'Distância ida e volta (km)', '1')}{field('labor', 'Sua mão de obra (R$)', '0.01')}
    <div className="row"><div>{field('perKm', 'Custo por km (R$)', '0.01')}</div><div>{field('daily', 'Cota diária do carro (R$)', '0.01')}</div></div>
    <label><input type="checkbox" checked={v.useDaily} onChange={(e) => set({ ...v, useDaily: e.target.checked })} style={{ marginRight: 8 }} />Incluir a cota diária do carro</label>
    <div className="it"><div className="b"><div className="t"><span>⛽ Combustível e desgaste ({n('km')} km)</span><span>{brl(fuel)}</span></div>
      <div className="t"><span>📅 Cota diária do carro</span><span>{brl(daily)}</span></div><div className="t"><span>👷 Seu lucro livre (mão de obra)</span><span>{brl(n('labor'))}</span></div>
      <div className="t" style={{ fontSize: 18 }}><span>Cobrar do cliente</span><span>{brl(total)}</span></div></div></div></div>;
}

// Campos reutilizados. Cada formulário começa limpo: 1 parcela e a data de hoje (corrige parcelas/data herdadas).
import { MAX_MONEY } from '@/lib/format';
export const Opts = ({ items }) => items.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>));
export const BILL_KINDS = [['cartao', '💳 Cartão'], ['agua', '💧 Água'], ['luz', '💡 Luz'], ['internet', '🌐 Internet'], ['outra', '📌 Outra']];
export const Money = ({ name = 'amount', placeholder = 'Valor (R$)', required = true, min = '0.01', ...p }) =>
  <input name={name} type="number" min={min} max={MAX_MONEY} step="0.01" placeholder={placeholder} required={required} {...p} />;

export function BillFields({ b = {} }) {
  return <><input name="name" placeholder="Ex.: energia, água, internet" required maxLength={80} defaultValue={b.name} />
    <select name="kind" defaultValue={b.kind || 'outra'}><Opts items={BILL_KINDS} /></select>
    <div className="row"><input name="day" type="number" min="1" max="31" placeholder="Dia do vencimento" required defaultValue={b.due_day} /><Money min="0" defaultValue={b.base ?? b.amount} /></div></>;
}

export function ExpenseFields({ day }) {
  return <><input name="description" placeholder="Ex.: lanche, padaria, uber..." required maxLength={80} />
    <div className="row"><Money /><input name="date" type="date" defaultValue={day} max={day} required /></div>
    <div className="row"><select name="category"><Opts items={['Mercado', 'Lanche na rua', 'Alimentação', 'Transporte', 'Saúde', 'Lazer', 'Outros']} /></select>
      <select name="payment"><Opts items={['À vista', 'Cartão de crédito', 'Débito', 'Pix']} /></select></div>
    <label>Parcelas (só no cartão de crédito)</label><input name="parcels" type="number" min="1" max="24" defaultValue="1" /></>;
}

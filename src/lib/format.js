export const VERSION = 'v4.1';
export const MAX_MONEY = 10000000; // teto de R$ 10 milhões em todos os valores
export const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const num = (v, d = 2) => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: d });
// Datas sempre em dd/mm/aaaa. Aceita 'aaaa-mm-dd', Date ou timestamp.
export function dmy(v) {
  if (!v) return '';
  if (v instanceof Date) return v.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  const s = String(v);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}
export const my = (m) => (m ? `${m.slice(5, 7)}/${m.slice(0, 4)}` : '');
export const iso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? '').slice(0, 10));
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const monthName = (m) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
export function addMonths(m, n) {
  const [y, mo] = m.split('-').map(Number), d = new Date(Date.UTC(y, mo - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}
// Dia do vencimento ajustado ao mês (31 vira o último dia em meses curtos).
export function dueDate(m, day) {
  const [y, mo] = m.split('-').map(Number), last = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return `${m}-${String(Math.min(day, last)).padStart(2, '0')}`;
}
export const onlyDigits = (s) => String(s ?? '').replace(/\D/g, '');
export const waLink = (phone, text) => {
  const d = onlyDigits(phone), n = d && d.length <= 11 ? `55${d}` : d;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
};
export function mapLink(app, place) {
  const p = String(place ?? '').trim();
  if (!p) return null;
  if (/^https?:\/\//i.test(p)) return p;
  const q = encodeURIComponent(p);
  if (app === 'google') return `https://www.google.com/maps/search/?api=1&query=${q}`;
  if (app === 'waze') return `https://waze.com/ul?q=${q}&navigate=yes`;
  return `https://maps.apple.com/?q=${q}`;
}

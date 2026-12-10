import { requireUser } from '@/server/user';
import { access, PLANS, MONTHS } from '@/server/planos';
import { subscribe } from '@/server/billing';
const nomes = { bills: 'contas', vehicles: 'veículos', lists: 'listas', goals: 'objetivos', clients: 'clientes', appointments: 'atendimentos neste mês' };
const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default async function Page({ searchParams }) {
  const { limite, m } = await searchParams, u = await requireUser(), a = await access(u);
  return <><h1>Planos</h1>
    {nomes[limite] && <p role="alert">Você atingiu o limite grátis de {nomes[limite]}. Seus dados continuam salvos. Assine para cadastrar mais.</p>}
    {m === 'erro' && <p role="alert">Não foi possível iniciar o pagamento. Tente de novo em alguns minutos.</p>}
    {m === 'retorno' && <p role="status">Se o pagamento foi aprovado, seu plano é liberado em instantes. Atualize a página.</p>}
    <p>{a.plan ? `Plano ativo: ${PLANS[a.plan].nome}.` : a.trial ? 'Teste de 14 dias com tudo liberado.' : 'Você está no plano grátis, com limites.'}</p>
    {Object.entries(PLANS).map(([k, p]) => <form key={k} action={subscribe}>
      <h2>{p.nome}</h2><input type="hidden" name="plan" value={k} />
      <label>Cobrança<select name="cycle" defaultValue="mensal">{Object.keys(MONTHS).map((c) => <option key={c} value={c}>{c}: {brl(p.preco[c])}</option>)}</select></label>
      <button>Assinar {p.nome}</button></form>)}</>;
}

import { q } from '@/server/db';
import { requireUser } from '@/server/user';
import { access, PLANS, MONTHS } from '@/server/planos';
import { subscribe, cancelSubscription } from '@/server/billing';
const nomes = { bills: 'contas', vehicles: 'veículos', lists: 'listas', goals: 'objetivos', clients: 'clientes', appointments: 'atendimentos neste mês' };
const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const msgs = { erro: 'Não foi possível iniciar o pagamento. Tente de novo em alguns minutos.', 'erro-cancelar': 'Não foi possível cancelar agora. Tente de novo em alguns minutos.',
  retorno: 'Se o pagamento foi aprovado, seu plano é liberado em instantes. Atualize a página.', cancelado: 'Assinatura cancelada. Você continua com o plano até o fim do período já pago.' };

export default async function Page({ searchParams }) {
  const { limite, m, d } = await searchParams, u = await requireUser(), a = await access(u);
  const [s] = await q('select plan,cycle,status,paid_until from subscriptions where user_id=$1', [u.id]);
  return <><h1>Planos</h1>
    {limite === 'relatorios' && <p role="alert">Relatórios e exportação fazem parte dos planos pagos.</p>}
    {nomes[limite] && <p role="alert">Você atingiu o limite grátis de {nomes[limite]}. Seus dados continuam salvos. Assine para cadastrar mais.</p>}
    {msgs[m] && <p role="status">{msgs[m]}</p>}
    {m === 'email' && <p role="alert">Informe um e-mail válido da sua conta do Mercado Pago.</p>}
    {m === 'erro' && d && <p><small>Detalhe técnico: {d}</small></p>}
    <p>{a.plan ? `Plano ativo: ${PLANS[a.plan].nome}.` : a.trial ? 'Teste de 14 dias com tudo liberado.' : 'Você está no plano grátis, com limites.'}</p>
    {s && <div className="card"><div className="ct">Sua assinatura</div>
      <p>{PLANS[s.plan].nome} ({s.cycle}), situação: {s.status}.{s.paid_until && ` Vale até ${new Date(s.paid_until).toLocaleDateString('pt-BR', { timeZone: 'America/Recife' })}.`}</p>
      {s.status !== 'cancelled' && <details><summary>Cancelar assinatura</summary><form action={cancelSubscription}><small>O plano continua até o fim do período já pago.</small><button className="s">Confirmar cancelamento</button></form></details>}</div>}
    {Object.entries(PLANS).map(([k, p]) => <form key={k} action={subscribe}>
      <h2>{p.nome}</h2><input type="hidden" name="plan" value={k} />
      <label>E-mail da sua conta no Mercado Pago<input name="payer_email" type="email" defaultValue={u.email} required /></label>
      <label>Cobrança<select name="cycle" defaultValue="mensal">{Object.keys(MONTHS).map((c) => <option key={c} value={c}>{c}: {brl(p.preco[c])}</option>)}</select></label>
      <button>Assinar {p.nome}</button></form>)}</>;
}

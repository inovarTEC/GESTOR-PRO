import { requireUser } from '@/server/user';
import { FichaVeiculo } from '@/components/Veiculos';
export default async function Page({ params, searchParams }) {
  const u = await requireUser(), { id } = await params, sp = await searchParams;
  return <FichaVeiculo uid={u.id} usage="trabalho" vid={Math.trunc(Number(id)) || 0} aba={sp.aba} p={sp.p} busca={sp.busca} />;
}

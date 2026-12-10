import { requireUser } from '@/server/user';
import { ListaVeiculos } from '@/components/Veiculos';
export default async function Page() {
  const u = await requireUser();
  return <ListaVeiculos uid={u.id} usage="trabalho" />;
}

'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { tx, q } from './db';
import { guard } from './planos';
import { requireUser, today } from './user';
import { text, id, money, ok, oneOf, date } from './valid';

const UNITS = ['un', 'kg', 'g', 'L', 'ml', 'pct', 'cx', 'dz'];
const STEP = { kg: 0.5, L: 0.5, g: 100, ml: 100 };
const qty = (f, k) => { const v = Number(String(f.get(k) ?? '').replace(',', '.')); return v >= 0 && v < 100000 ? Math.round(v * 100) / 100 : NaN; };
const done = () => revalidatePath('/pessoal', 'layout');

// Vale o total pago. Entram os itens marcados; sem nenhum marcado, entram todos.
export async function finishPurchase(f) {
  const u = await requireUser(), total = money(f, 'total', { allowZero: true }), day = date(f, 'date', { noFuture: true, dflt: today() });
  if (!ok(total) || !day) return;
  await tx(async (run) => {
    const [l] = await run("select name from lists where user_id=$1 and id=$2 and kind='compra'", [u.id, id(f)]);
    if (!l) return;
    let items = await run('select id,text,qty,price,product_id from list_items where list_id=$1 and done', [id(f)]);
    if (!items.length) items = await run('select id,text,qty,price,product_id from list_items where list_id=$1', [id(f)]);
    if (!items.length) return;
    const [p] = await run('insert into purchases (user_id,name,total,bought_on,store) values ($1,$2,$3,$4,$5) returning id', [u.id, l.name, total, day, text(f, 'store', 60)]);
    for (const i of items) {
      if (i.product_id) {
        const unit = i.price && i.qty ? Number(i.price) / Number(i.qty) : null;
        await run(`update pantry_products set qty=least(qty+coalesce($3,1),99999), price=coalesce($4,price), price_on=case when $4::numeric is null then price_on else $5::date end
          where user_id=$1 and id=$2`, [u.id, i.product_id, i.qty, unit, day]);
      } else await run('insert into pantry (user_id,purchase_id,name) values ($1,$2,$3)', [u.id, p.id, i.text]);
    }
    await run('delete from list_items where id = any($1::bigint[])', [items.map((i) => i.id)]);
    const [{ n }] = await run('select count(*) n from list_items where list_id=$1', [id(f)]);
    if (!Number(n)) await run('delete from lists where id=$1', [id(f)]); // a lista sai da tela
  });
  done();
}
export async function consume(f) {
  const u = await requireUser();
  await q('update pantry set consumed = not consumed where user_id=$1 and id=$2', [u.id, id(f)]);
  done();
}
export async function saveProduct(f) {
  const u = await requireUser(), pid = id(f), name = text(f, 'name', 60), unit = oneOf(f, 'unit', UNITS, 'un');
  const ideal = qty(f, 'ideal'), have = qty(f, 'qty'), price = money(f, 'price', { allowZero: true });
  if (!name || !ok(ideal) || !ok(have) || !ok(price)) return;
  if (pid) {
    await q('update pantry_products set name=$3,unit=$4,ideal=$5,qty=$6,price=$7,price_on=case when price<>$7 then $8::date else price_on end where user_id=$1 and id=$2',
      [u.id, pid, name, unit, ideal, have, price, today()]);
  } else {
    await guard('products');
    await q(`insert into pantry_products (user_id,name,unit,ideal,qty,price,price_on) select $1,$2,$3,$4,$5,$6,$7
      where (select count(*) from pantry_products where user_id=$1) < 300`, [u.id, name, unit, ideal, have, price, price > 0 ? today() : null]);
  }
  done();
}
// Botões − e ＋ (0,5 em kg/L, 100 em g/ml, 1 nas demais).
export async function stepProduct(f) {
  const u = await requireUser(), dir = text(f, 'dir') === 'menos' ? -1 : 1;
  const [p] = await q('select unit from pantry_products where user_id=$1 and id=$2', [u.id, id(f)]);
  if (!p) return;
  await q('update pantry_products set qty=greatest(0, least(99999, qty + $3)) where user_id=$1 and id=$2', [u.id, id(f), dir * (STEP[p.unit] ?? 1)]);
  done();
}
// Cria uma lista só com o que falta para chegar ao estoque ideal.
export async function generateList() {
  const u = await requireUser();
  const low = await q('select id,name,unit,ideal-qty as need,price from pantry_products where user_id=$1 and qty < ideal order by name', [u.id]);
  if (!low.length) redirect('/pessoal/casa?aba=despensa&m=nada');
  await tx(async (run) => {
    const [l] = await run("insert into lists (user_id,name,kind) values ($1,$2,'compra') returning id", [u.id, `Reposição ${today().split('-').reverse().join('/')}`]);
    for (const p of low) {
      const need = Math.round(Number(p.need) * 100) / 100;
      await run('insert into list_items (list_id,text,qty,unit,price,product_id) values ($1,$2,$3,$4,$5,$6)',
        [l.id, p.name, need, p.unit, Number(p.price) ? Math.round(Number(p.price) * need * 100) / 100 : null, p.id]);
    }
  });
  done();
  redirect('/pessoal/casa?lista=compra#listas');
}
export async function dropCasa(f) {
  const u = await requireUser(), t = { purchase: 'purchases', pantry: 'pantry', product: 'pantry_products' }[String(f.get('type'))];
  if (t) await q(`delete from ${t} where user_id=$1 and id=$2`, [u.id, id(f)]);
  done();
}

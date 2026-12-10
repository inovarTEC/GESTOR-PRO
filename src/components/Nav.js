'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
export default function Nav({ items }) {
  const p = usePathname();
  const on = (i, n) => (n ? [i.href, ...(i.also ?? [])].some((h) => p.startsWith(h)) : p === i.href);
  return <nav>{items.map((i, n) => <Link key={i.href} href={i.href} className={on(i, n) ? 'on' : ''}><i>{i.icon}</i>{i.label}</Link>)}</nav>;
}

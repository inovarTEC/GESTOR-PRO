'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
export default function Sheet({ label, title, aria, className = 'ib', closeOnSubmit = false, children }) {
  const [open, set] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && set(false);
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [open]);
  return <><button type="button" className={className} aria-label={aria} onClick={() => set(true)}>{label}</button>
    {open && createPortal(<div className="mo on" onClick={(e) => e.target === e.currentTarget && set(false)}>
      <div className="mb" role="dialog" aria-modal="true" aria-label={title} onSubmit={closeOnSubmit ? () => setTimeout(() => set(false), 400) : undefined}>
        <div className="mh"><span>{title}</span><button type="button" className="ib" aria-label="Fechar" onClick={() => set(false)}>✕</button></div>{children}</div></div>, document.body)}</>;
}

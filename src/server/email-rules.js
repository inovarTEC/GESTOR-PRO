// Parte da lista de provedores de e-mail temporário. Amplie quando notar novos.
const DISPOSABLE = new Set(['mailinator.com', 'guerrillamail.com', 'guerrillamail.net', '10minutemail.com', 'tempmail.com', 'temp-mail.org', 'yopmail.com',
  'trashmail.com', 'getnada.com', 'sharklasers.com', 'throwawaymail.com', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com', 'mohmal.com', 'emailondeck.com',
  'tempmailo.com', 'mintemail.com', 'spamgourmet.com', 'mailnesia.com', 'tempinbox.com', 'burnermail.io', 'moakt.com']);
export const isDisposable = (email) => DISPOSABLE.has(email.split('@')[1] ?? '');
// Trata "nome+qualquercoisa@" e pontos do Gmail como o mesmo e-mail, para o teste não se repetir.
export function normalizeEmail(email) {
  let [local, domain] = email.toLowerCase().split('@');
  local = local.split('+')[0];
  if (domain === 'gmail.com' || domain === 'googlemail.com') { local = local.replaceAll('.', ''); domain = 'gmail.com'; }
  return `${local}@${domain}`;
}

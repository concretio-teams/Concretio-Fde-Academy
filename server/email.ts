// Sending email. Production sends through Resend (RESEND_API_KEY and EMAIL_FROM, a sender on a domain verified in
// Resend). Without a key, for local work, the email is written to the server log instead, so links can be copied.
// Callers never wait on the result to decide what to tell the person, so an answer never depends on whether a
// message went out.

export interface Email { to: string; subject: string; text: string; html: string }
export interface Mailer { send(m: Email): Promise<void> }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** A plain branded email: a heading, some paragraphs and one button. Text and HTML carry the same words. */
export function layout(p: { heading: string; lines: string[]; button?: { label: string; url: string }; footer?: string }): { text: string; html: string } {
  const text = [p.heading, '', ...p.lines.flatMap((l) => [l, '']), ...(p.button ? [`${p.button.label}: ${p.button.url}`, ''] : []), p.footer ?? 'Concretio Academy'].join('\n');
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#1f2328;line-height:1.5">
<p style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#8a6d1f;margin:0 0 8px">Concretio Academy</p>
<h1 style="font-size:20px;margin:0 0 16px">${esc(p.heading)}</h1>
${p.lines.map((l) => `<p style="margin:0 0 12px">${esc(l)}</p>`).join('\n')}
${p.button ? `<p style="margin:20px 0"><a href="${esc(p.button.url)}" style="background:#f0b429;color:#1f2328;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;display:inline-block">${esc(p.button.label)}</a></p>
<p style="font-size:12px;color:#6b7280;margin:0 0 12px">If the button does not work, copy this link into your browser:<br>${esc(p.button.url)}</p>` : ''}
<p style="font-size:12px;color:#6b7280;margin-top:24px">${esc(p.footer ?? 'Concretio Academy')}</p>
</div>`;
  return { text, html };
}

const resend = (key: string, from: string): Mailer => ({
  async send(m) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
    });
    if (!r.ok) throw new Error(`Resend refused the email (${r.status}): ${(await r.text()).slice(0, 300)}`);
  },
});

const logOnly: Mailer = {
  async send(m) { console.log(`[email] (not sent: RESEND_API_KEY is not set)\n  to: ${m.to}\n  subject: ${m.subject}\n${m.text.split('\n').map((l) => '  ' + l).join('\n')}`); },
};

export const emailConfigured = () => !!process.env.RESEND_API_KEY;

/** The mailer for this server: Resend when configured, else the log. */
export function defaultMailer(): Mailer {
  const key = process.env.RESEND_API_KEY;
  if (!key) return logOnly;
  return resend(key, process.env.EMAIL_FROM || 'Concretio Academy <academy@concret.io>');
}

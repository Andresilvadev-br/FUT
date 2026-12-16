// Página aberta no navegador do sistema quando o jogo (Windows/Android) pede login. O botão oficial do Google entrega o
// ID token aqui; a página repassa ao servidor junto com o ticket e manda o jogador voltar ao jogo.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function loginPage(req, env) {
  const ticket = new URL(req.url).searchParams.get('ticket') || '';
  const clientId = env.GOOGLE_CLIENT_ID_WEB || '';
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const valid = /^lnk_[A-Za-z0-9_-]{20,40}$/.test(ticket) && clientId;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Entrar no BRASFC World</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:radial-gradient(circle at 50% 0,#173a2a,#08130e 70%);font:16px/1.5 system-ui,Segoe UI,Roboto,sans-serif;color:#eaf5ee}
main{width:min(420px,92vw);padding:32px 28px;border-radius:20px;background:#0f2219e6;border:1px solid #2c5a43;box-shadow:0 20px 60px #0008;text-align:center}
h1{margin:0 0 6px;font-size:24px;letter-spacing:.02em}p{margin:0 0 22px;color:#b4cdbf}#g{display:flex;justify-content:center;min-height:44px}
.ok{color:#7be3a4;font-weight:700}.err{color:#ff9b8f}small{display:block;margin-top:20px;color:#7f9b8c}
</style></head><body><main>
<h1>BRASFC World</h1>
${valid ? `<p id="msg">Entre com sua conta Google para conectar o jogo.</p><div id="g"></div>
<small>O BRASFC recebe só a sua identificação do Google. Nenhuma senha passa pelo jogo.</small>` : `<p class="err">Link de login inválido. Volte ao jogo e toque em Entrar de novo.</p>`}
</main>
${valid ? `<script src="https://accounts.google.com/gsi/client" async defer nonce="${nonce}"></script>
<script nonce="${nonce}">
const TICKET = ${JSON.stringify(ticket)}, msg = document.getElementById('msg');
function say(text, cls) { msg.textContent = text; msg.className = cls || ''; }
async function done(response) {
  say('Conectando…');
  document.getElementById('g').hidden = true;
  try {
    const r = await fetch('/v1/auth/link/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: TICKET, idToken: response.credential }) });
    const data = await r.json();
    if (!r.ok) throw new Error(data.message || 'Falha no login.');
    say('Pronto! Volte ao BRASFC: o jogo já está conectado. Você pode fechar esta aba.', 'ok');
  } catch (e) { say(e.message, 'err'); }
}
window.onload = () => {
  google.accounts.id.initialize({ client_id: ${JSON.stringify(clientId)}, callback: done, ux_mode: 'popup', auto_select: false });
  google.accounts.id.renderButton(document.getElementById('g'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'continue_with', locale: 'pt-BR' });
};
</script>` : ''}
</body></html>`;
  return new Response(html, {
    status: valid ? 200 : 400,
    headers: {
      'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}' https://accounts.google.com/gsi/client; style-src 'unsafe-inline' https://accounts.google.com/gsi/style; frame-src https://accounts.google.com/gsi/; connect-src 'self' https://accounts.google.com/gsi/; img-src https://*.googleusercontent.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      'Referrer-Policy': 'no-referrer-when-downgrade',
    },
  });
}

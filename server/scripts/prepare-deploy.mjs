// Read only the existing production bindings; never create a database, bucket or room namespace.
// Run inside GitHub Actions using the owner's Cloudflare credentials.
import { readFile, writeFile } from 'node:fs/promises';
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!token || !/^[a-f0-9]{32}$/i.test(account || '')) throw Error('Configure CLOUDFLARE_API_TOKEN e CLOUDFLARE_ACCOUNT_ID.');
const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts/brasfc-world/settings`, {
  headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }
});
if (!response.ok) throw Error(`Não foi possível verificar o Worker de produção (HTTP ${response.status}).`);
const body = await response.json();
if (!body.success || !Array.isArray(body.result?.bindings)) throw Error('Configuração de produção não reconhecida.');
const bindings = body.result.bindings;
const byName = n => bindings.find(b => b.name === n);
const db = byName('DB'), media = byName('MEDIA'), saves = byName('SAVES'), careers = byName('CAREERS');
const id = db?.id || db?.database_id;
if (db?.type !== 'd1' || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id || '') ||
    media?.type !== 'r2_bucket' || media.bucket_name !== 'brasfc-world-media' ||
    saves?.type !== 'r2_bucket' || saves.bucket_name !== 'brasfc-world-saves' ||
    careers?.type !== 'durable_object_namespace' || careers.class_name !== 'CareerRoom' ||
    (careers.script_name && careers.script_name !== 'brasfc-world')) throw Error('Os recursos existentes não correspondem à configuração esperada. Implantação abortada.');
if (bindings.some(b => !['DB','MEDIA','SAVES','CAREERS'].includes(b.name) && !['plain_text','secret_text','json'].includes(b.type))) throw Error('Há recursos adicionais no Worker: confirme a configuração antes da implantação.');
const template = await readFile(new URL('../wrangler.toml', import.meta.url), 'utf8');
let config = template.replace(/\[vars\][\s\S]*?(?=\[\[d1_databases\]\])/, '').replace('PREENCHER_PELO_DONO', id);
const date = body.result.compatibility_date;
if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) config = config.replace(/compatibility_date = "[^"]+"/, `compatibility_date = "${date}"`);
const flags = body.result.compatibility_flags;
if (Array.isArray(flags) && flags.length) {
  if (!flags.every(f => typeof f === 'string' && /^[a-z0-9_]+$/.test(f))) throw Error('Flags de compatibilidade não reconhecidas.');
  config = config.replace('workers_dev = true', 'workers_dev = true\ncompatibility_flags = ' + JSON.stringify(flags));
}
await writeFile(new URL('../wrangler.deploy.toml', import.meta.url), config, {mode:0o600});
console.log('Bindings existentes confirmados; variáveis e secrets de produção serão preservados.');

// Add one gift family that is not part of the seeded Christmas families. Run on the operator Mac:
//   vercel env run -e production -- node tools/add-family.cjs <spec.json> <token-out-file>
// The spec stays outside Git (local-cards/ is ignored). The invite token is random, is stored only in the database
// and in <token-out-file>, and is never printed. Running it again changes nothing (existing rows are kept).
const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
const { neon } = require('@neondatabase/serverless');

const [specPath, tokenOut] = process.argv.slice(2);
if (!specPath || !tokenOut || !process.env.POSTGRES_URL) {
  console.error('Usage: vercel env run -e production -- node tools/add-family.cjs <spec.json> <token-out-file>');
  process.exit(1);
}
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const sql = neon(process.env.POSTGRES_URL);

(async () => {
  const token = randomBytes(18).toString('base64url');
  await sql`
    INSERT INTO families (id, name, join_code, join_token, default_lang)
    VALUES (${spec.id}, ${spec.name}, ${spec.joinCode}, ${token}, ${spec.defaultLang || 'pt'})
    ON CONFLICT (id) DO NOTHING
  `;
  for (const [i, lr] of spec.learners.entries()) {
    await sql`
      INSERT INTO learners (family_id, id, name, role, age, mode, avatar_url, emoji, sort_order, state)
      VALUES (${spec.id}, ${lr.id}, ${lr.name}, ${lr.role}, ${lr.age ?? null}, ${lr.mode}, ${lr.avatarUrl || null}, ${lr.emoji || '🎵'}, ${i}, ${JSON.stringify(lr.state || {})}::jsonb)
      ON CONFLICT (family_id, id) DO NOTHING
    `;
  }
  const [fam] = await sql`SELECT join_token FROM families WHERE id = ${spec.id}`;
  const people = await sql`SELECT name, mode FROM learners WHERE family_id = ${spec.id} ORDER BY sort_order`;
  fs.writeFileSync(tokenOut, fam.join_token, { mode: 0o600 });
  console.log(`Family ${spec.id}: ${people.length} learner(s) [${people.map((p) => p.mode).join(', ')}]. Invite token written to the output file (${fam.join_token.length} characters).`);
})().catch((e) => { console.error('Failed:', e.message); process.exit(1); });

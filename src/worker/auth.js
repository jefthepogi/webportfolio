// Bearer-token check. Both sides are hashed first so the comparison takes
// the same time no matter how many characters match.
const enc = new TextEncoder();
const sha = (s) => crypto.subtle.digest("SHA-256", enc.encode(s)).then((b) => new Uint8Array(b));

export async function isAdmin(request, env) {
  const header = request.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!env.ADMIN_TOKEN || !token) return false;
  const [a, b] = await Promise.all([sha(token), sha(env.ADMIN_TOKEN)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

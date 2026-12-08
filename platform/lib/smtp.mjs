import net from 'node:net';
import tls from 'node:tls';
import { randomUUID } from 'node:crypto';

// Envoi de courriel par SMTP (consigne du propriétaire, 7 décembre 2026 : « courriel = SMTP seulement »).
// Aucun module externe : node:net et node:tls. Le chiffrement est obligatoire : port 465 en TLS direct, sinon STARTTLS
// exigé avant l'authentification; un serveur qui n'offre pas STARTTLS est refusé (le mot de passe ne part jamais en clair).
// Le mot de passe ne figure dans aucun journal ni message d'erreur.
const LINE_LIMIT = 4096;

function envelopeAddress(from) {
  const match = /<([^<>\s]+@[^<>\s]+)>/u.exec(from);
  return (match ? match[1] : from).trim();
}
function encodeHeader(value) {
  return /^[\x20-\x7e]*$/u.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, 'utf8').toString('base64')}?=`;
}
function encodeFrom(from) {
  const match = /^\s*(.*?)\s*<([^<>]+)>\s*$/u.exec(from);
  if (!match || !match[1]) return from;
  const name = match[1].replace(/^"|"$/gu, '');
  return `${encodeHeader(name)} <${match[2]}>`;
}
function wrap(base64) { return base64.replace(/.{1,76}/gu, line => `${line}\r\n`); }

// Message RFC 5322 en texte brut UTF-8, corps en base64 (aucune ligne ne commence par un point : pas d'échappement).
export function buildMessage({ from, to, subject, text, headers = {}, date = new Date(), messageId }) {
  const domain = envelopeAddress(from).split('@')[1] || 'localhost';
  const lines = [
    `From: ${encodeFrom(from)}`,
    `To: <${to}>`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${date.toUTCString().replace('GMT', '+0000')}`,
    `Message-ID: <${messageId || randomUUID()}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: base64',
    ...Object.entries(headers).filter(([key, value]) => /^[A-Za-z][A-Za-z0-9-]{0,60}$/u.test(key) && typeof value === 'string' && !/[\r\n]/u.test(value)).map(([key, value]) => `${key}: ${value}`),
  ];
  return `${lines.join('\r\n')}\r\n\r\n${wrap(Buffer.from(text, 'utf8').toString('base64'))}`;
}

function defaultOpen({ host, port, secure, timeoutMs }) {
  return secure ? tls.connect({ host, port, servername: host, timeout: timeoutMs }) : net.connect({ host, port, timeout: timeoutMs });
}
function defaultUpgrade(socket, { host }) {
  return tls.connect({ socket, servername: host });
}

// Lecteur de réponses SMTP (« 250-… » continue, « 250 … » termine).
function replies(socket) {
  let buffer = '', waiting = null, failure = null;
  const queue = [];
  let lines = [];
  const push = reply => { if (waiting) { const w = waiting; waiting = null; w.resolve(reply); } else queue.push(reply); };
  const fail = error => { failure = failure || error; if (waiting) { const w = waiting; waiting = null; w.reject(failure); } };
  const onData = chunk => {
    buffer += chunk.toString('utf8');
    if (buffer.length > LINE_LIMIT * 8) { fail(new Error('smtp reply too long')); return; }
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).replace(/\r$/u, ''); buffer = buffer.slice(index + 1);
      const match = /^(\d{3})([ -])(.*)$/u.exec(line);
      if (!match) { fail(new Error('smtp malformed reply')); return; }
      lines.push(match[3]);
      if (match[2] === ' ') { push({ code: Number(match[1]), lines }); lines = []; }
    }
  };
  socket.on('data', onData);
  socket.on('error', error => fail(error));
  socket.on('timeout', () => { fail(new Error('smtp timeout')); socket.destroy(); });
  socket.on('close', () => fail(new Error('smtp closed')));
  return {
    next: () => queue.length ? Promise.resolve(queue.shift()) : failure ? Promise.reject(failure) : new Promise((resolve, reject) => { waiting = { resolve, reject }; }),
    detach: () => socket.removeListener('data', onData),
  };
}

export async function sendSmtp({ host, port, secure, user, password, from, to, subject, text, headers, heloName = 'localhost', timeoutMs = 15000, open = defaultOpen, upgrade = defaultUpgrade }) {
  let socket = open({ host, port, secure, timeoutMs });
  let reader = replies(socket);
  const command = async (line, expected) => {
    if (line !== null) socket.write(`${line}\r\n`);
    const reply = await reader.next();
    if (!expected.includes(reply.code)) {
      const error = new Error(`smtp ${reply.code}`); error.code = reply.code; throw error;
    }
    return reply;
  };
  try {
    await command(null, [220]);
    let hello = await command(`EHLO ${heloName}`, [250]);
    if (!secure) {
      if (!hello.lines.some(l => /^STARTTLS\b/iu.test(l))) throw new Error('smtp starttls unavailable');
      await command('STARTTLS', [220]);
      reader.detach();
      socket = upgrade(socket, { host });
      reader = replies(socket);
      hello = await command(`EHLO ${heloName}`, [250]);
    }
    const auth = hello.lines.find(l => /^AUTH\b/iu.test(l)) || '';
    if (/\bPLAIN\b/iu.test(auth) || !/\bLOGIN\b/iu.test(auth)) {
      await command(`AUTH PLAIN ${Buffer.from(`\u0000${user}\u0000${password}`, 'utf8').toString('base64')}`, [235]);
    } else {
      await command('AUTH LOGIN', [334]);
      await command(Buffer.from(user, 'utf8').toString('base64'), [334]);
      await command(Buffer.from(password, 'utf8').toString('base64'), [235]);
    }
    await command(`MAIL FROM:<${envelopeAddress(from)}>`, [250]);
    await command(`RCPT TO:<${to}>`, [250, 251]);
    await command('DATA', [354]);
    const accepted = await command(`${buildMessage({ from, to, subject, text, headers })}.`, [250]);
    try { socket.write('QUIT\r\n'); } catch { /* fermeture de toute façon */ }
    socket.end();
    // « 250 2.0.0 Ok: queued as ABC123 » : on garde seulement l'identifiant de file du serveur, pour le journal d'envoi.
    return { ok: true, detail: (/\bas\s+([A-Za-z0-9._-]{4,80})/u.exec(accepted.lines.join(' '))?.[1] || '') };
  } catch (error) {
    socket.destroy();
    return { ok: false, detail: typeof error?.code === 'number' ? `smtp ${error.code}` : 'smtp unreachable' };
  }
}

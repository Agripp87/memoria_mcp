// A mail server for tests on your own machine. It holds no mail and prints who logs in, with the password it was sent.
//   node fake-mail-server.mjs <port> <name>
import net from 'node:net';
const [port, name = 'mail'] = process.argv.slice(2), got = (user, pass) => console.log(`${name} got a login: user ${user}, password ${pass}`);
net.createServer((s) => {
  let waiting = null, rest = ''; s.on('error', () => {}); const say = (l) => s.write(l + '\r\n'); say('* OK [CAPABILITY IMAP4rev1 AUTH=PLAIN] ready');
  const plain = (b, tag) => { const [, u, p] = Buffer.from(b, 'base64').toString().split('\0'); got(u, p); say(`${tag} OK logged in`); };
  s.on('data', (d) => { rest += d; let i; while ((i = rest.indexOf('\r\n')) >= 0) { const l = rest.slice(0, i); rest = rest.slice(i + 2);
    if (waiting) { plain(l, waiting); waiting = null; continue; }
    const [tag, cmd = '', ...a] = l.split(' '), what = cmd.toUpperCase();
    if (what === 'CAPABILITY') { say('* CAPABILITY IMAP4rev1 AUTH=PLAIN'); say(`${tag} OK`); }
    else if (what === 'AUTHENTICATE') { if (a[1]) plain(a[1], tag); else { waiting = tag; say('+ '); } }
    else if (what === 'LOGIN') { const [u, p] = l.slice(l.indexOf(a[0])).match(/"(?:[^"\\]|\\.)*"|\S+/g).map((x) => x.replace(/^"|"$/g, '')); got(u, p); say(`${tag} OK logged in`); }
    else if (what === 'LIST' || what === 'LSUB') { say('* LIST (\\HasNoChildren) "/" "INBOX"'); say(`${tag} OK`); }
    else if (what === 'SELECT' || what === 'EXAMINE') { say('* 0 EXISTS'); say('* OK [UIDVALIDITY 1] ok'); say('* OK [UIDNEXT 1] ok'); say(`${tag} OK [READ-WRITE] done`); }
    else if (what === 'LOGOUT') { say('* BYE'); say(`${tag} OK`); s.end(); } else say(`${tag} OK`); } });
}).listen(+port, '127.0.0.1');

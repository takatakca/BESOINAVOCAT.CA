import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { iceConfiguration, createIceServers } from '../lib/video-room.mjs';

const compose = readFileSync(new URL('../deploy/coturn/docker-compose.yml', import.meta.url), 'utf8');

test('coturn compose uses the REST secret from the environment, never a literal', () => {
  assert.match(compose, /--use-auth-secret/);
  assert.match(compose, /--static-auth-secret=\$\{TURN_SECRET\}/);
  assert.doesNotMatch(compose, /static-auth-secret=[^$]/);
  assert.match(compose, /image: coturn\/coturn:\d+\.\d+\.\d+/);
});

test('coturn refuses to relay toward private, loopback and metadata addresses', () => {
  for (const range of ['10.0.0.0-10.255.255.255', '127.0.0.0-127.255.255.255', '169.254.0.0-169.254.255.255', '172.16.0.0-172.31.255.255', '192.168.0.0-192.168.255.255']) {
    assert.ok(compose.includes(`--denied-peer-ip=${range}`), range);
  }
  assert.doesNotMatch(compose, /--no-loopback-peers/); // coturn 4.6 refuse cette option et refuse déjà la boucle locale par défaut
  assert.match(compose, /--no-cli/);
});

test('the URLs named in the compose header are accepted by the portal', async () => {
  const urls = compose.match(/BESOINAVOCAT_TURN_URLS=(\S+)/)[1];
  const config = iceConfiguration({ BESOINAVOCAT_TURN_URLS: urls, BESOINAVOCAT_TURN_SECRET: 'x'.repeat(32) });
  assert.equal(config.turn.length, 2);
  const servers = await createIceServers(config, () => 0)('room');
  assert.equal(servers.relay, true);
  assert.deepEqual(servers.iceServers.at(-1).urls, urls.split(','));
});

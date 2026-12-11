const assert = require('assert');
const { io } = require('socket.io-client');
const { createServer } = require('../server');

function once(socket, event) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 2000);
    socket.once(event, (data) => { clearTimeout(timer); resolve(data); });
  });
}

function emitWithReply(socket, event, data) {
  return new Promise((resolve) => socket.emit(event, data, resolve));
}

(async () => {
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const url = `http://localhost:${server.address().port}`;
  const clients = [];
  async function connect() {
    const socket = io(url, { transports: ['websocket'], forceNew: true });
    clients.push(socket);
    await once(socket, 'connect');
    return socket;
  }
  try {
    const response = await fetchPage(url);
    assert.strictEqual(response.status, 200);
    assert.match(response.body, /Good conversations/);

    const alice = await connect();
    const bob = await connect();
    assert.strictEqual((await emitWithReply(alice, 'join', 'Alice')).ok, true);
    assert.strictEqual((await emitWithReply(bob, 'join', 'Bob')).ok, true);
    assert.strictEqual((await emitWithReply(bob, 'join', '  ')).ok, false);

    const offer = { type: 'offer', sdp: 'test-offer' };
    const incoming = once(bob, 'call:incoming');
    assert.strictEqual((await emitWithReply(alice, 'call:offer', { to: bob.id, description: offer })).ok, true);
    assert.deepStrictEqual((await incoming).description, offer);
    assert.strictEqual((await emitWithReply(alice, 'call:offer', { to: bob.id, description: offer })).ok, false);

    const answerEvent = once(alice, 'call:answer');
    bob.emit('call:answer', { to: alice.id, description: { type: 'answer', sdp: 'test-answer' } });
    assert.strictEqual((await answerEvent).description.sdp, 'test-answer');
    const iceEvent = once(bob, 'call:ice');
    alice.emit('call:ice', { to: bob.id, candidate: { candidate: 'test-candidate' } });
    assert.strictEqual((await iceEvent).candidate.candidate, 'test-candidate');

    const ended = once(alice, 'call:ended');
    bob.emit('call:reject', { to: alice.id });
    assert.strictEqual((await ended).reason, 'declined');
    const incomingAgain = once(bob, 'call:incoming');
    assert.strictEqual((await emitWithReply(alice, 'call:offer', { to: bob.id, description: offer })).ok, true);
    await incomingAgain;
    const disconnected = once(alice, 'call:ended');
    const users = once(alice, 'users');
    bob.disconnect();
    assert.strictEqual((await disconnected).reason, 'disconnected');
    assert.deepStrictEqual((await users).map((user) => user.name), ['Alice']);
    console.log('Signaling, disconnect cleanup, and page delivery passed.');
  } finally {
    clients.forEach((client) => client.disconnect());
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });

function fetchPage(url) {
  const http = require('http');
  return new Promise((resolve, reject) => {
    http.get(url, (response) => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', (chunk) => { body += chunk; });
      response.on('end', () => resolve({ status: response.statusCode, body }));
    }).on('error', reject);
  });
}

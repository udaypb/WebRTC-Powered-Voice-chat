const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

function createServer() {
  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);
  const users = new Map();
  const calls = new Map();

  app.use(express.static(path.join(__dirname, 'public')));

  function publishUsers() {
    io.emit('users', Array.from(users, ([id, name]) => ({ id, name })));
  }

  function endCall(id, reason = 'ended') {
    const other = calls.get(id);
    if (!other) return;
    calls.delete(id);
    calls.delete(other);
    io.to(other).emit('call:ended', { reason });
  }

  io.on('connection', (socket) => {
    socket.emit('users', Array.from(users, ([id, name]) => ({ id, name })));

    socket.on('join', (name, reply = () => {}) => {
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 40) {
        return reply({ ok: false, error: 'Choose a name of 1–40 characters.' });
      }
      users.set(socket.id, name.trim());
      reply({ ok: true, id: socket.id });
      publishUsers();
    });

    socket.on('call:offer', ({ to, description } = {}, reply = () => {}) => {
      if (!users.has(socket.id) || !users.has(to) || to === socket.id ||
          calls.has(socket.id) || calls.has(to) || description?.type !== 'offer') {
        return reply({ ok: false, error: 'That person is unavailable.' });
      }
      calls.set(socket.id, to);
      calls.set(to, socket.id);
      io.to(to).emit('call:incoming', { from: socket.id, name: users.get(socket.id), description });
      reply({ ok: true });
    });

    socket.on('call:answer', ({ to, description } = {}) => {
      if (calls.get(socket.id) === to && description?.type === 'answer') {
        io.to(to).emit('call:answer', { description });
      }
    });

    socket.on('call:ice', ({ to, candidate } = {}) => {
      if (calls.get(socket.id) === to && candidate && typeof candidate === 'object') {
        io.to(to).emit('call:ice', { candidate });
      }
    });

    socket.on('call:reject', ({ to } = {}) => {
      if (calls.get(socket.id) === to) endCall(socket.id, 'declined');
    });

    socket.on('call:hangup', () => endCall(socket.id));
    socket.on('disconnect', () => {
      users.delete(socket.id);
      endCall(socket.id, 'disconnected');
      publishUsers();
    });
  });

  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createServer().listen(port, () => console.log(`WebRT is ready at http://localhost:${port}`));
}

module.exports = { createServer };

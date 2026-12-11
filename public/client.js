(() => {
  const $ = (id) => document.getElementById(id);
  const joinView = $('join-view');
  const roomView = $('room-view');
  const panel = $('call-panel');
  const audio = $('remote-audio');
  let socket;
  let myName = '';
  let myId = '';
  let users = [];
  let call = null;

  const show = (element, visible) => element.classList.toggle('hidden', !visible);
  const message = (text = '') => { $('message').textContent = text; };

  function renderUsers() {
    const others = users.filter((user) => user.id !== myId);
    $('count').textContent = String(others.length);
    $('people').replaceChildren();
    if (!others.length) {
      const empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'No one else is here yet. Open this page in another tab or share the link.';
      $('people').append(empty);
    }
    for (const user of others) {
      const row = document.createElement('div');
      row.className = 'person';
      const avatar = document.createElement('span');
      avatar.className = 'avatar';
      avatar.textContent = user.name.slice(0, 1).toUpperCase();
      const name = document.createElement('strong');
      name.textContent = user.name;
      const button = document.createElement('button');
      button.className = 'primary';
      button.textContent = 'Call';
      button.disabled = Boolean(call);
      button.addEventListener('click', () => startCall(user));
      row.append(avatar, name, button);
      $('people').append(row);
    }
  }

  function renderCall() {
    show(panel, Boolean(call));
    show($('accept'), call?.phase === 'incoming');
    show($('decline'), call?.phase === 'incoming');
    show($('mute'), Boolean(call && call.phase !== 'incoming'));
    show($('hangup'), Boolean(call && call.phase !== 'incoming'));
    if (call) {
      $('call-title').textContent = call.name;
      $('call-status').textContent = {
        incoming: 'Incoming voice call', connecting: 'Connecting…', ringing: 'Ringing…',
        active: 'Connected · private audio',
      }[call.phase];
      $('mute').textContent = call.muted ? 'Unmute' : 'Mute';
    }
    renderUsers();
  }

  function resetCall() {
    if (!call) return;
    const old = call;
    call = null;
    old.pc?.close();
    old.stream?.getTracks().forEach((track) => track.stop());
    audio.srcObject = null;
    renderCall();
  }

  function makePeer(current) {
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    current.pc = pc;
    current.stream.getTracks().forEach((track) => pc.addTrack(track, current.stream));
    pc.ontrack = (event) => { audio.srcObject = event.streams[0]; audio.play().catch(() => message('Tap the page to allow audio playback.')); };
    pc.onicecandidate = (event) => {
      if (!event.candidate || call !== current) return;
      if (current.phase === 'connecting' && current.outgoing) current.pendingLocalCandidates.push(event.candidate);
      else socket.emit('call:ice', { to: current.id, candidate: event.candidate });
    };
    pc.onconnectionstatechange = () => {
      if (call !== current) return;
      if (pc.connectionState === 'connected') {
        current.phase = 'active';
        renderCall();
      } else if (pc.connectionState === 'failed') {
        socket.emit('call:hangup');
        resetCall();
        message('Connection failed. Try again, or use a network with TURN support.');
      }
    };
    return pc;
  }

  async function addIce(candidate) {
    if (!call) return;
    if (!call.pc?.remoteDescription) {
      call.pendingCandidates.push(candidate);
      return;
    }
    try { await call.pc.addIceCandidate(candidate); }
    catch (error) { console.error('Could not add ICE candidate', error); }
  }

  async function flushIce(current) {
    for (const candidate of current.pendingCandidates.splice(0)) {
      if (call !== current) return;
      await addIce(candidate);
    }
  }

  async function startCall(user) {
    if (call || !navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
      message('Calling requires microphone access in a supported, secure browser.');
      return;
    }
    const current = { id: user.id, name: user.name, phase: 'connecting', outgoing: true,
      pendingCandidates: [], pendingLocalCandidates: [], muted: false };
    call = current;
    message();
    renderCall();
    try {
      current.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (call !== current) { current.stream.getTracks().forEach((track) => track.stop()); return; }
      const pc = makePeer(current);
      await pc.setLocalDescription(await pc.createOffer());
      if (call !== current) return;
      socket.emit('call:offer', { to: current.id, description: pc.localDescription }, (reply) => {
        if (call !== current) return;
        if (!reply?.ok) { resetCall(); message(reply?.error || 'Could not place the call.'); }
        else {
          current.phase = 'ringing';
          current.pendingLocalCandidates.splice(0).forEach((candidate) => socket.emit('call:ice', { to: current.id, candidate }));
          renderCall();
        }
      });
    } catch (error) {
      console.error(error);
      if (call === current) { resetCall(); message('Microphone access or call setup failed. Check your browser permissions.'); }
    }
  }

  async function acceptCall() {
    const current = call;
    if (!current || current.phase !== 'incoming') return;
    current.phase = 'connecting';
    renderCall();
    try {
      current.stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      if (call !== current) { current.stream.getTracks().forEach((track) => track.stop()); return; }
      const pc = makePeer(current);
      await pc.setRemoteDescription(current.offer);
      await flushIce(current);
      await pc.setLocalDescription(await pc.createAnswer());
      if (call === current) socket.emit('call:answer', { to: current.id, description: pc.localDescription });
    } catch (error) {
      console.error(error);
      if (call === current) { socket.emit('call:reject', { to: current.id }); resetCall(); message('Microphone access or call setup failed.'); }
    }
  }

  $('join-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = $('name').value.trim();
    if (!name) return;
    myName = name;
    message();
    if (socket) { if (socket.connected) join(); return; }
    socket = io();
    socket.on('connect', join);
    socket.on('disconnect', () => { resetCall(); message('Connection lost. Reconnecting…'); });
    socket.on('users', (list) => { users = list; renderUsers(); });
    socket.on('call:incoming', ({ from, name, description }) => {
      if (call) { socket.emit('call:reject', { to: from }); return; }
      call = { id: from, name, offer: description, phase: 'incoming', pendingCandidates: [], muted: false };
      message();
      renderCall();
    });
    socket.on('call:answer', async ({ description }) => {
      const current = call;
      if (!current?.pc) return;
      try { await current.pc.setRemoteDescription(description); await flushIce(current); }
      catch (error) { console.error(error); socket.emit('call:hangup'); resetCall(); message('Could not establish the call.'); }
    });
    socket.on('call:ice', ({ candidate }) => addIce(candidate));
    socket.on('call:ended', ({ reason }) => { resetCall(); message(reason === 'declined' ? 'Call declined.' : reason === 'disconnected' ? 'The other person disconnected.' : 'Call ended.'); });
  });

  function join() {
    socket.emit('join', myName, (reply) => {
      if (!reply?.ok) { message(reply?.error || 'Could not join the room.'); return; }
      myId = reply.id;
      $('my-name').textContent = myName;
      $('avatar').textContent = myName.slice(0, 1).toUpperCase();
      show(joinView, false);
      show(roomView, true);
      message();
      renderUsers();
    });
  }

  $('accept').addEventListener('click', acceptCall);
  $('decline').addEventListener('click', () => { if (call) socket.emit('call:reject', { to: call.id }); resetCall(); });
  $('hangup').addEventListener('click', () => { if (call) socket.emit('call:hangup'); resetCall(); message('Call ended.'); });
  $('mute').addEventListener('click', () => {
    if (!call?.stream) return;
    call.muted = !call.muted;
    call.stream.getAudioTracks().forEach((track) => { track.enabled = !call.muted; });
    renderCall();
  });
})();

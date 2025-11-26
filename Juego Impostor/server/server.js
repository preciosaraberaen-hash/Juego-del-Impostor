const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

// In-memory rooms data (for demo). For production use a DB.
const rooms = {};

io.on('connection', (socket) => {
  console.log('socket connected', socket.id);

  socket.on('create-room', (roomId) => {
    if (!rooms[roomId]) {
      rooms[roomId] = {
        players: [],
        host: socket.id,
        word: null,
        impostorCount: 1,
        hintForImpostor: false,
        votes: {},
        wordList: []
      };
    }
    socket.join(roomId);
    io.to(roomId).emit('players-update', rooms[roomId].players);
  });

  socket.on('join-room', ({ roomId, name }) => {
    if (!rooms[roomId]) {
      socket.emit('error-msg', 'Room does not exist');
      return;
    }
    rooms[roomId].players.push({ id: socket.id, name });
    socket.join(roomId);
    io.to(roomId).emit('players-update', rooms[roomId].players.map(p => p.name));
  });

  socket.on('add-words', ({ roomId, newWords }) => {
    if (!rooms[roomId]) return;
    rooms[roomId].wordList = Array.from(new Set([...(rooms[roomId].wordList||[]), ...newWords]));
    socket.emit('wordlist-update', rooms[roomId].wordList);
  });

  socket.on('start-game', ({ roomId, impostorCount, hintForImpostor }) => {
    const room = rooms[roomId];
    if (!room) return;
    room.impostorCount = Math.max(1, Math.min(99, impostorCount || 1));
    room.hintForImpostor = !!hintForImpostor;

    // choose a random word from wordList (fallback to default built-in list)
    const defaultWords = ["Cuchara","Pelota","Café","Mesa","Ventana","Batman","Harry Potter","Titanic","Queen","Radiohead","Guitarra","Auriculares","Nevera","Llave","Coche","Avión","Mario Bros","Pokémon","Shakira","Star Wars","Libro","Teléfono","Silla","Ordenador","Zapato","Camisa","Sombrero","Playa","Montaña","Reloj","Bolígrafo","Pluma","Bicicleta","Televisión","Cámara","Microondas","Helado","Pastel","Pizza","Chocolate","Guitarra","Piano","Violín","Batería","Netflix","Spotify","Radio","Cine","Museo","Teatro","Concierto","Canción","Álbum","Director","Actor","Actriz","Guion","Mapa","Lámpara","Puerta","Jarrón","Cuchillo","Tenis","Fútbol","Baloncesto","Lego","Drone","Cámara","Móvil","Tablet","Monitor","Ratón","Teclado","Altavoz","Maleta","Cafetera","Taza","Plato","Toalla","Jabón","Cepillo","Dentífrico","Reloj","Pulsera","Anillo","Llave","Candado","Bicicleta","Patinete","Coche","Autobús","Tren","Metro"];
    const pool = (room.wordList && room.wordList.length > 0) ? room.wordList : defaultWords;
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    room.word = chosen;

    // assign impostors
    const players = room.players;
    const total = players.length;
    const impostorCountClamped = Math.min(room.impostorCount, total - 1 >= 1 ? total - 1 : 1);
    const indices = [];
    while (indices.length < impostorCountClamped) {
      const r = Math.floor(Math.random() * total);
      if (!indices.includes(r)) indices.push(r);
    }

    // assign roles and send to each socket privately
    players.forEach((p, idx) => {
      const isImp = indices.includes(idx);
      const payload = {
        role: isImp ? 'IMPOSTOR' : 'PLAYER',
        word: isImp ? (room.hintForImpostor ? generateHint(room.word) : null) : room.word
      };
      io.to(p.id).emit('role-assigned', payload);
    });

    // clear votes
    room.votes = {};
    io.to(roomId).emit('game-started');
  });

  socket.on('vote', ({ roomId, voterId, votedName }) => {
    const room = rooms[roomId];
    if (!room) return;
    // record anonymous vote (we store by socket id but emit only counts)
    room.votes[socket.id] = votedName;
    // compute tally
    const tally = {};
    Object.values(room.votes).forEach(name => {
      tally[name] = (tally[name] || 0) + 1;
    });
    io.to(roomId).emit('votes-update', { tally, totalVotes: Object.keys(room.votes).length, needed: room.players.length });
  });

  socket.on('disconnect', () => {
    // remove from rooms
    for (const rId in rooms) {
      const room = rooms[rId];
      const idx = room.players.findIndex(p => p.id === socket.id);
      if (idx !== -1) {
        room.players.splice(idx, 1);
        io.to(rId).emit('players-update', room.players.map(p => p.name));
      }
    }
    console.log('socket disconnected', socket.id);
  });
});

function generateHint(word) {
  // simple hint: show first letter and word length, e.g. "C____ (6)"
  if (!word) return null;
  const clean = word.toString();
  const first = clean[0] || '?';
  return `${first}${'_'.repeat(Math.max(0, clean.length-1))} (${clean.length})`;
}

// Serve client build if exists (production)
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Server listening on', PORT));
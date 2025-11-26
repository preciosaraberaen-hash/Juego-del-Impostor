import React, { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000');

export default function App(){
  const [roomId, setRoomId] = useState('');
  const [name, setName] = useState('');
  const [joined, setJoined] = useState(false);
  const [players, setPlayers] = useState([]);
  const [impostorCount, setImpostorCount] = useState(1);
  const [hintForImpostor, setHintForImpostor] = useState(false);
  const [roleInfo, setRoleInfo] = useState(null);
  const [voted, setVoted] = useState(false);
  const [wordInput, setWordInput] = useState('');
  const [customWords, setCustomWords] = useState([]);

  useEffect(()=>{
    socket.on('players-update', setPlayers);
    socket.on('role-assigned', (payload) => {
      setRoleInfo(payload);
    });
    socket.on('votes-update', (data) => {
      // show tally but keep votes anonymous
      alert('Votos actualizados: ' + JSON.stringify(data.tally));
    });
    socket.on('wordlist-update', (wl) => {
      alert('Lista de palabras actualizada (nueva longitud: ' + wl.length + ')');
    });
    return () => {
      socket.off('players-update');
      socket.off('role-assigned');
      socket.off('votes-update');
      socket.off('wordlist-update');
    };
  },[]);

  const createRoom = () => {
    const r = Math.random().toString(36).substring(2,8);
    setRoomId(r);
    socket.emit('create-room', r);
  };

  const joinRoom = () => {
    if(!name || !roomId) return alert('Introduce nombre y sala');
    socket.emit('join-room', {roomId, name});
    setJoined(true);
  };

  const startGame = () => {
    socket.emit('start-game', { roomId, impostorCount, hintForImpostor });
  };

  const vote = (playerName) => {
    if(voted) return alert('Ya has votado');
    socket.emit('vote', { roomId, voterId: socket.id, votedName: playerName });
    setVoted(true);
  };

  const addWords = () => {
    const list = customWords.filter(w => w.trim()).map(w => w.trim());
    if(list.length===0) return alert('Añade palabras válidas');
    socket.emit('add-words', { roomId, newWords: list });
    setCustomWords([]);
  };

  return (
    <div className="app">
      <header><h1>Juego del Impostor</h1></header>
      {!joined ? (
        <div className="card">
          <input placeholder="Tu nombre" value={name} onChange={e=>setName(e.target.value)} />
          <div className="row">
            <input placeholder="ID de sala" value={roomId} onChange={e=>setRoomId(e.target.value)} />
            <button onClick={createRoom}>Crear sala</button>
            <button onClick={joinRoom}>Unirse</button>
          </div>
          <p>O crea una sala y compártela con amigos.</p>
        </div>
      ) : (
        <div className="card">
          <h2>Sala: {roomId}</h2>
          <div>
            <strong>Jugadores:</strong>
            <ul>
              {players.map((p,i)=>(<li key={i}>{p}</li>))}
            </ul>
          </div>

          {!roleInfo ? (
            <>
              <div className="control">
                <label>Impostores:</label>
                <input type="number" min="1" max="99" value={impostorCount} onChange={e=>setImpostorCount(Number(e.target.value))} />
              </div>
              <div className="control">
                <label><input type="checkbox" checked={hintForImpostor} onChange={e=>setHintForImpostor(e.target.checked)} /> Dar pista al impostor</label>
              </div>

              <div className="control">
                <label>Añadir palabras (separadas por coma):</label>
                <input value={wordInput} onChange={e=>setWordInput(e.target.value)} placeholder="manzana,zapato,peli..." />
                <button onClick={()=>{
                  const list = wordInput.split(',').map(s=>s.trim()).filter(Boolean);
                  setCustomWords(list);
                  setWordInput('');
                }}>Añadir</button>
                <div>
                  {customWords.length>0 && <div>Lista local: {customWords.join(', ')}</div>}
                  <button onClick={addWords} disabled={customWords.length===0}>Enviar palabras a sala</button>
                </div>
              </div>

              <button onClick={startGame} className="big">Empezar partida</button>
            </>
          ) : (
            <div className="roleBox">
              <h3>Tu rol</h3>
              <p>{roleInfo.role === 'IMPOSTOR' ? 'IMPOSTOR' : roleInfo.word}</p>
              {roleInfo.role === 'IMPOSTOR' && roleInfo.word && <p className="hint">Pista: {roleInfo.word}</p>}
              <div>
                <h4>Vota quién crees que es el impostor</h4>
                {players.map((p,i)=>(<button key={i} onClick={()=>vote(p)} disabled={voted}>{p}</button>))}
              </div>
            </div>
          )}
        </div>
      )}
      <footer>Servidor por defecto en http://localhost:3000 — Puedes cambiar la URL en src/main.jsx</footer>
    </div>
  );
}
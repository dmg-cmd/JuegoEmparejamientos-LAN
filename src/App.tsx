import React, { useState, useEffect, useMemo } from "react";
import { io, Socket } from "socket.io-client";
import { QRCodeSVG } from "qrcode.react";
import { 
  School, 
  Users, 
  Play, 
  Wifi, 
  Timer as TimerIcon, 
  CheckCircle2, 
  Trophy,
  ArrowRight,
  Puzzle,
  Gamepad2,
  Check,
  X,
  Target
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
interface Student {
  id: string;
  name: string;
  connected: boolean;
  points: number;
  matchesFound: number;
  finished: boolean;
  timeTaken?: number;
}

interface MatchingPair {
  id: number;
  term: string;
  definition: string;
}

interface GameState {
  courses: { id: string; name: string }[];
  games: { id: string; title: string }[];
  selectedCourseId: string | null;
  selectedGameId: string | null;
  students: Student[];
  connectedStudents: Student[];
  currentPairs: MatchingPair[];
  status: "setup" | "lobby" | "playing" | "results" | "review";
  timer: number;
  maxTime: number;
  ranking: Student[];
  availableIps: string[];
  selectedIp: string | null;
}

interface Card {
  id: string; 
  pairId: number;
  content: string;
  type: "term" | "definition";
}

// --- Layout ---
const Layout = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-[#0b0e14] text-[#e2e8f0] font-sans selection:bg-blue-500/30 overflow-x-hidden">
    {children}
  </div>
);

// --- Main App ---
export default function App() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [view, setView] = useState<"student" | "teacher" | "projection">("student");
  const [myStudentId, setMyStudentId] = useState<string | null>(localStorage.getItem("studentId"));

  useEffect(() => {
    const newSocket = io(window.location.origin);
    setSocket(newSocket);
    newSocket.on("state-update", setGameState);
    newSocket.on("timer-tick", (time) => setGameState(prev => prev ? { ...prev, timer: time } : null));

    const params = new URLSearchParams(window.location.search);
    const role = params.get("role");
    if (role === "teacher") setView("teacher");
    else if (role === "projection") setView("projection");

    return () => { newSocket.disconnect(); };
  }, []);

  if (!gameState) return <div className="flex items-center justify-center h-screen text-blue-400 animate-pulse text-2xl font-black">INICIANDO PUENTE DE MANDO...</div>;

  if (view === "teacher") return <TeacherView socket={socket!} gameState={gameState} />;
  if (view === "projection") return <ProjectionView gameState={gameState} />;
  return <StudentView socket={socket!} gameState={gameState} myId={myStudentId} onSetId={(id) => { setMyStudentId(id); localStorage.setItem("studentId", id); }} />;
}

// --- Teacher View ---
function TeacherView({ socket, gameState }: { socket: Socket, gameState: GameState }) {
  const [selCourse, setSelCourse] = useState(gameState.selectedCourseId || "");
  const [selGame, setSelGame] = useState(gameState.selectedGameId || "");
  const [timeLim, setTimeLim] = useState(60);

  if (gameState.status === "setup") {
    return (
      <Layout>
        <div className="max-w-3xl mx-auto pt-10 px-6 space-y-6">
          <div className="text-center space-y-2">
            <h1 className="text-4xl font-black text-blue-500 tracking-tighter uppercase">Configuración de Misión</h1>
            <p className="text-slate-500 text-sm">Prepara los parámetros de salto para la flota.</p>
          </div>
          
          <div className="grid md:grid-cols-2 gap-4">
            {/* Sector Curso */}
            <div className="bg-slate-900/50 p-5 rounded-2xl border border-blue-500/20">
              <label className="text-xs font-black mb-3 flex items-center gap-2 text-blue-400 uppercase tracking-widest"><Users size={14} /> Unidad Académica</label>
              <select 
                value={selCourse} 
                onChange={(e) => setSelCourse(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 p-3 rounded-xl text-white outline-none focus:border-blue-500 transition-all appearance-none cursor-pointer"
              >
                <option value="">Seleccionar Curso...</option>
                {gameState.courses.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            {/* Sector Juego */}
            <div className="bg-slate-900/50 p-5 rounded-2xl border border-purple-500/20">
              <label className="text-xs font-black mb-3 flex items-center gap-2 text-purple-400 uppercase tracking-widest"><Puzzle size={14} /> Banco de Datos</label>
              <select 
                value={selGame} 
                onChange={(e) => setSelGame(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 p-3 rounded-xl text-white outline-none focus:border-purple-500 transition-all appearance-none cursor-pointer"
              >
                <option value="">Seleccionar Misión...</option>
                {gameState.games.map(g => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-slate-900/50 p-5 rounded-2xl border border-yellow-500/20">
            <label className="text-xs font-black mb-3 flex items-center gap-2 text-yellow-500 uppercase tracking-widest"><Wifi size={14} /> Frecuencia de Red (IP)</label>
            <div className="flex flex-wrap gap-2">
              {gameState.availableIps.map(ip => (
                <button 
                  key={ip} 
                  onClick={() => socket.emit("select-ip", ip)} 
                  className={cn("px-3 py-1.5 rounded-lg border text-xs font-bold transition-all", 
                    gameState.selectedIp === ip ? "bg-yellow-600 border-yellow-400 text-black shadow-lg shadow-yellow-500/20" : "bg-slate-800 border-slate-700 text-slate-400 hover:border-yellow-500/50")
                  }
                >
                  {ip}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center gap-6 pt-2">
            <div className="flex items-center gap-4 bg-slate-800/30 px-6 py-2 rounded-full border border-white/5">
              <span className="text-slate-400 text-xs font-bold uppercase">Duración:</span>
              <input type="range" min="30" max="300" step="30" value={timeLim} onChange={e => setTimeLim(Number(e.target.value))} className="w-40 accent-blue-500" />
              <span className="text-blue-400 font-black tabular-nums">{timeLim}s</span>
            </div>
            
            <button 
              disabled={!selCourse || !selGame || !gameState.selectedIp} 
              onClick={() => socket.emit("select-setup", { courseId: selCourse, gameId: selGame })} 
              className="w-full py-4 bg-blue-600 hover:bg-blue-500 text-white font-black text-xl rounded-2xl shadow-xl shadow-blue-500/20 transition-all disabled:opacity-30 disabled:grayscale uppercase tracking-tighter"
            >
              Confirmar y Abrir Sala
            </button>
          </div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-8 max-w-6xl mx-auto space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-3xl font-black text-blue-400">Mando Central del Docente</h2>
            <p className="text-slate-500">Estado de Operación: <span className="text-blue-300 uppercase tracking-widest font-bold">{gameState.status}</span></p>
          </div>
          <div className="bg-blue-500/10 px-6 py-4 rounded-2xl border border-blue-500/20 text-center">
            <span className="text-3xl font-black block text-blue-400">{gameState.connectedStudents.length}</span>
            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-tighter">Cadetes en Red</span>
          </div>
        </div>

        {gameState.status === "lobby" && (
          <div className="grid md:grid-cols-2 gap-8">
            <div className="bg-slate-900/80 p-10 rounded-[2.5rem] border border-blue-500/20 flex flex-col items-center justify-center space-y-6">
              <h3 className="text-2xl font-bold">Frecuencia de Enlace</h3>
              <QRCodeSVG value={`http://${gameState.selectedIp}:3001?role=student`} size={256} bgColor="transparent" fgColor="#3b82f6" />
              <p className="text-sm font-mono text-blue-400">http://{gameState.selectedIp}:3001</p>
              <button onClick={() => socket.emit("start-session", { time: timeLim })} className="w-full py-4 bg-blue-600 rounded-2xl font-bold text-xl hover:scale-105 active:scale-95 transition-all">COMENZAR MISIÓN</button>
            </div>
            <div className="bg-slate-900/80 p-10 rounded-[2.5rem] border border-slate-800 space-y-4 overflow-y-auto max-h-[500px]">
              <h3 className="text-xl font-bold border-b border-slate-800 pb-4">Personal Reportado</h3>
              {gameState.connectedStudents.map(s => (
                <div key={s.id} className="flex items-center justify-between p-3 bg-slate-800/50 rounded-xl border border-slate-700">
                  <span className="font-bold">{s.name}</span>
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse shadow-[0_0_8px_#22c55e]" />
                </div>
              ))}
            </div>
          </div>
        )}

        {gameState.status === "playing" && (
          <div className="bg-slate-900/80 p-10 rounded-[2.5rem] border border-blue-500/20">
             <div className="flex justify-between items-center mb-10">
                <div className="flex items-center gap-4 text-3xl font-black text-blue-400">
                   <TimerIcon className="animate-spin-slow" /> {gameState.timer}s
                </div>
                <h3 className="text-2xl font-bold tracking-tighter uppercase">Telemetría de la Flota</h3>
             </div>
             <div className="space-y-4">
                {gameState.connectedStudents.map(s => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex justify-between text-xs font-bold px-2">
                       <span className="uppercase text-slate-400">{s.name}</span>
                       <span className="text-blue-300">{s.matchesFound} / {gameState.currentPairs.length}</span>
                    </div>
                    <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                       <motion.div animate={{ width: `${(s.matchesFound / gameState.currentPairs.length) * 100}%` }} className={cn("h-full", s.finished ? "bg-green-500 shadow-[0_0_15px_#22c55e]" : "bg-blue-500 shadow-[0_0_10px_#3b82f6]")} />
                    </div>
                  </div>
                ))}
             </div>
          </div>
        )}

        {gameState.status === "review" && (
          <div className="bg-slate-900/80 p-10 rounded-[2.5rem] border border-yellow-500/20 space-y-8 animate-in fade-in slide-in-from-bottom-5">
             <div className="text-center">
                <h3 className="text-3xl font-black text-yellow-500 uppercase">Debriefing de Misión</h3>
                <p className="text-slate-400">Analiza los conceptos antes de revelar el rendimiento final.</p>
             </div>
             <div className="grid grid-cols-1 gap-4 max-w-2xl mx-auto">
                {gameState.currentPairs.slice(0, 4).map(p => (
                   <div key={p.id} className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700 flex justify-between items-center transition-hover hover:border-yellow-500/30">
                      <span className="font-bold text-blue-300">{p.term}</span>
                      <ArrowRight className="text-slate-600" />
                      <span className="text-sm italic text-slate-400 max-w-[50%] text-right line-clamp-1">{p.definition}</span>
                   </div>
                ))}
             </div>
             <div className="flex justify-center">
                <button onClick={() => socket.emit("finish-review")} className="px-12 py-4 bg-yellow-600 hover:bg-yellow-500 text-black font-black text-xl rounded-2xl shadow-xl shadow-yellow-500/20 transition-all">
                  MOSTRAR RENDIMIENTO FINAL
                </button>
             </div>
          </div>
        )}

        {gameState.status === "results" && (
          <div className="space-y-8 animate-in fade-in zoom-in">
             <div className="text-center pt-10">
                <Trophy className="w-24 h-24 text-yellow-500 mx-auto mb-4 drop-shadow-[0_0_20px_rgba(234,179,8,0.4)]" />
                <h2 className="text-4xl font-black text-white uppercase tracking-tighter">Resultados de Misión</h2>
             </div>
             <div className="max-w-xl mx-auto space-y-4">
                {gameState.ranking.map((s, i) => (
                  <div key={s.id} className="flex items-center gap-4 p-4 bg-slate-900 border border-blue-500/20 rounded-2xl relative overflow-hidden group">
                    <div className="absolute inset-y-0 left-0 w-1 bg-blue-500 group-hover:w-2 transition-all" />
                    <span className={cn("text-2xl font-black w-10 h-10 flex items-center justify-center rounded-full z-10", i === 0 ? "bg-yellow-500 text-black shadow-[0_0_20px_rgba(234,179,8,0.6)]" : "bg-slate-800")}>{i + 1}</span>
                    <div className="flex-1 z-10">
                      <p className="text-xl font-bold">{s.name}</p>
                      <p className="text-[10px] uppercase text-slate-500 font-bold tracking-widest">{s.timeTaken || 0}s de tiempo de respuesta</p>
                    </div>
                    <div className="text-right z-10">
                      <span className="text-2xl font-black text-blue-400">{Math.round(s.points)}</span>
                      <p className="text-[8px] uppercase font-bold text-slate-500">Energía Acumulada</p>
                    </div>
                  </div>
                ))}
             </div>
             <div className="flex justify-center pt-6">
                <button onClick={() => socket.emit("reset-to-setup")} className="px-10 py-4 border-2 border-blue-500 text-blue-400 font-bold rounded-2xl hover:bg-blue-500/10 transition-all uppercase tracking-widest">Nueva Secuencia</button>
             </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

// --- Projection View ---
function ProjectionView({ gameState }: { gameState: GameState }) {
  return (
    <Layout>
      <div className="h-screen flex flex-col items-center justify-center p-12 text-center space-y-12 relative overflow-hidden">
        {/* Background Grid Decoration */}
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20 pointer-events-none" />
        
        <header className="fixed top-0 w-full p-8 flex justify-between items-center z-10">
           <div className="flex items-center gap-4">
              <Gamepad2 className="text-blue-500 w-12 h-12" />
              <h1 className="text-5xl font-black tracking-tighter text-blue-400 italic">ODISEA ESPACIAL</h1>
           </div>
           <div className="text-right">
              <p className="text-slate-500 font-bold uppercase tracking-[0.3em] text-[10px] mb-1">Estado de Sistemas</p>
              <p className="text-3xl font-black text-white uppercase tracking-widest">{gameState.status}</p>
           </div>
        </header>

        {gameState.status === "lobby" && (
           <div className="space-y-10 animate-in fade-in zoom-in duration-700">
              <h2 className="text-7xl font-black leading-tight uppercase tracking-tighter">Enlace de Telemetría</h2>
              <div className="bg-white p-12 rounded-[4rem] shadow-[0_0_80px_rgba(59,130,246,0.2)]">
                 <QRCodeSVG value={`http://${gameState.selectedIp}:3001?role=student`} size={400} />
              </div>
              <p className="text-4xl font-black text-blue-500 font-mono tracking-[0.2em]">{gameState.selectedIp}:3001</p>
              <div className="flex gap-10 justify-center">
                 <div className="flex items-center gap-3 bg-blue-500/10 pl-6 pr-8 py-3 rounded-full border border-blue-500/20">
                    <Wifi className="text-blue-500" /> <span className="text-2xl font-bold uppercase">LAN ACTIVE</span>
                 </div>
                 <div className="flex items-center gap-3 bg-blue-500/10 pl-6 pr-8 py-3 rounded-full border border-blue-500/20">
                    <Users className="text-blue-500" /> <span className="text-2xl font-bold uppercase">{gameState.connectedStudents.length} CADETES</span>
                 </div>
              </div>
           </div>
        )}

        {gameState.status === "playing" && (
           <div className="w-full max-w-7xl space-y-20 z-10">
              <div className="flex justify-between items-end">
                 <div className="text-left space-y-2">
                    <h2 className="text-7xl font-black uppercase text-blue-400">{gameState.selectedGameId?.replace(".xlsx", "").replace(/_/g, " ")}</h2>
                    <p className="text-3xl text-slate-500 font-medium">Asincronización de Coordenadas Pedagógicas</p>
                 </div>
                 <div className="bg-slate-900/80 backdrop-blur-md border-2 border-blue-500/30 p-10 rounded-[3rem] text-center min-w-[300px] shadow-[0_0_30px_rgba(59,130,246,0.1)]">
                    <span className="text-xs font-black uppercase text-blue-400 tracking-[0.4em] mb-3 block">Tiempo Transcurrido</span>
                    <span className="text-8xl font-black text-white tabular-nums">{gameState.timer}</span>
                 </div>
              </div>

              <div className="grid grid-cols-1 gap-6 bg-slate-900/40 p-10 rounded-[4rem] border border-blue-500/10">
                 {gameState.connectedStudents.sort((a,b) => b.matchesFound - a.matchesFound).slice(0, 5).map((s, i) => (
                    <div key={s.id} className="flex items-center gap-8">
                       <span className={cn("w-14 text-3xl font-black", i === 0 ? "text-yellow-500" : "text-slate-600")}>#{i+1}</span>
                       <span className="w-72 text-3xl font-black text-left truncate uppercase tracking-tighter">{s.name}</span>
                       <div className="flex-1 h-8 bg-slate-900 rounded-full p-1.5 border border-slate-700 shadow-inner">
                          <motion.div 
                            animate={{ width: `${(s.matchesFound / gameState.currentPairs.length) * 100}%` }} 
                            className={cn("h-full rounded-full transition-all duration-500", 
                              s.finished ? "bg-green-500 shadow-[0_0_25px_#22c55e]" : "bg-blue-600 shadow-[0_0_20px_#3b82f6]"
                            )} 
                          />
                       </div>
                       <span className="w-32 text-3xl font-black text-right tabular-nums text-blue-400">{s.matchesFound}/{gameState.currentPairs.length}</span>
                    </div>
                 ))}
              </div>
           </div>
        )}

        {gameState.status === "review" && (
           <div className="w-full max-w-6xl space-y-16 animate-in fade-in zoom-in border-4 border-yellow-500/20 p-20 rounded-[5rem] bg-slate-900/50 backdrop-blur-2xl">
              <div className="text-center space-y-6">
                 <h2 className="text-8xl font-black text-yellow-500 tracking-tighter uppercase">Análisis Magistral</h2>
                 <p className="text-4xl text-slate-400 font-medium tracking-tight">Consolidando conocimientos en el puente de mando</p>
              </div>
              <div className="grid grid-cols-1 gap-8 max-h-[550px] overflow-y-auto pr-6 custom-scrollbar">
                 {gameState.currentPairs.map((p, i) => (
                    <motion.div 
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      key={p.id} 
                      className="p-10 bg-slate-900/80 border-2 border-slate-800 rounded-[3rem] flex items-center gap-12"
                    >
                       <div className="w-20 h-20 bg-blue-500/20 rounded-3xl flex items-center justify-center border border-blue-500/30">
                          <CheckCircle2 className="text-blue-400 w-10 h-10" />
                       </div>
                       <div className="flex-1 text-left space-y-2">
                          <h4 className="text-4xl font-black text-white tracking-tighter uppercase">{p.term}</h4>
                          <p className="text-2xl text-slate-500 italic font-medium tracking-tight line-clamp-2">{p.definition}</p>
                       </div>
                    </motion.div>
                 ))}
              </div>
           </div>
        )}

        {gameState.status === "results" && (
           <div className="grid grid-cols-3 gap-16 w-full max-w-7xl items-end pb-24 pt-24 z-10">
              {/* Silver */}
              <div className="flex flex-col items-center">
                 <div className="w-40 h-40 rounded-[2.5rem] bg-slate-300 flex items-center justify-center mb-8 shadow-2xl relative">
                    <span className="text-6xl font-black text-slate-800">2</span>
                    <div className="absolute -bottom-2 -right-2 w-12 h-12 bg-white rounded-full border-4 border-slate-300" />
                 </div>
                 <p className="text-4xl font-black mb-2 uppercase tracking-tighter">{gameState.ranking[1]?.name || "---"}</p>
                 <div className="w-full bg-slate-700/60 h-64 rounded-t-[3rem] border-t-8 border-slate-300 shadow-2xl" />
              </div>
              {/* Gold */}
              <div className="flex flex-col items-center">
                 <div className="w-56 h-56 rounded-[3rem] bg-yellow-500 flex items-center justify-center mb-10 shadow-[0_0_80px_rgba(234,179,8,0.5)] animate-bounce-slow">
                    <Trophy className="w-28 h-28 text-yellow-900" />
                 </div>
                 <p className="text-5xl font-black mb-3 uppercase tracking-tighter text-yellow-500">{gameState.ranking[0]?.name || "ESPERANDO..."}</p>
                 <div className="w-full bg-slate-800/80 h-96 rounded-t-[4rem] border-t-8 border-yellow-500 shadow-[0_0_50px_rgba(0,0,0,0.5)]" />
              </div>
              {/* Bronze */}
              <div className="flex flex-col items-center">
                 <div className="w-40 h-40 rounded-[2.5rem] bg-orange-400 flex items-center justify-center mb-8 shadow-2xl">
                    <span className="text-6xl font-black text-orange-900">3</span>
                 </div>
                 <p className="text-4xl font-black mb-2 uppercase tracking-tighter">{gameState.ranking[2]?.name || "---"}</p>
                 <div className="w-full bg-slate-900/60 h-44 rounded-t-[3rem] border-t-8 border-orange-400 shadow-2xl" />
              </div>
           </div>
        )}
      </div>
    </Layout>
  );
}

// --- Student View ---
function StudentView({ socket, gameState, myId, onSetId }: { socket: Socket, gameState: GameState, myId: string | null, onSetId: (id: string) => void }) {
  const [selectedCards, setSelectedCards] = useState<{id: string, pairId: number}[]>([]);
  const [localMatchedIds, setLocalMatchedIds] = useState<string[]>([]);
  const [totalFails, setTotalFails] = useState(0);
  const [failedPairs, setFailedPairs] = useState<{term: string, definition: string}[]>([]);
  const [wrongFeedback, setWrongFeedback] = useState(false);

  const board = useMemo(() => {
    if (gameState.status !== "playing") return [];
    const cards: Card[] = [];
    gameState.currentPairs.forEach(p => {
      cards.push({ id: `t-${p.id}`, pairId: p.id, content: p.term, type: "term" });
      cards.push({ id: `d-${p.id}`, pairId: p.id, content: p.definition, type: "definition" });
    });
    return [...cards].sort(() => Math.random() - 0.5).sort(() => Math.random() - 0.5);
  }, [gameState.status, gameState.timer === 0]);

  useEffect(() => {
    if (gameState.status === "setup" || gameState.status === "lobby") {
       setLocalMatchedIds([]);
       setSelectedCards([]);
       setTotalFails(0);
       setFailedPairs([]);
    }
  }, [gameState.status]);

  const handleCardClick = (card: {id: string, pairId: number}) => {
    if (gameState.status !== "playing") return;
    if (localMatchedIds.includes(card.id)) return;
    if (selectedCards.find(c => c.id === card.id)) return;
    if (selectedCards.length >= 2) return;

    const newSelected = [...selectedCards, card];
    setSelectedCards(newSelected);

    if (newSelected.length === 2) {
      if (newSelected[0].pairId === newSelected[1].pairId) {
        const matched = [...localMatchedIds, newSelected[0].id, newSelected[1].id];
        setLocalMatchedIds(matched);
        setSelectedCards([]);
        socket.emit("submit-match", { studentId: myId, matches: matched.length / 2, fails: totalFails });
      } else {
        setWrongFeedback(true);
        setTotalFails(prev => prev + 1);
        const p1 = gameState.currentPairs.find(p => p.id === newSelected[0].pairId);
        if (p1 && !failedPairs.find(f => f.term === p1.term)) {
           setFailedPairs(prev => [...prev, { term: p1.term, definition: p1.definition }]);
        }
        setTimeout(() => {
          setSelectedCards([]);
          setWrongFeedback(false);
        }, 800);
      }
    }
  };

  if (!myId) {
    return (
      <Layout>
        <div className="h-screen flex flex-col items-center justify-center p-6 space-y-10">
           <Target className="w-20 h-20 text-blue-500 animate-pulse" />
           <div className="text-center space-y-4">
              <h2 className="text-4xl font-black uppercase tracking-tighter">Identificación de Cadete</h2>
              <p className="text-slate-400">Selecciona tu identidad para abordar la estación.</p>
           </div>
           <div className="grid grid-cols-1 w-full gap-3 overflow-y-auto max-h-[400px]">
              {gameState.students.map(s => (
                <button key={s.id} onClick={() => onSetId(s.id)} className="p-5 bg-slate-900 border border-slate-800 rounded-3xl font-bold text-lg active:bg-blue-600 transition-all uppercase tracking-tight">
                  {s.name}
                </button>
              ))}
           </div>
        </div>
      </Layout>
    );
  }

  const myStudent = gameState.students.find(s => s.id === myId);
  if (!myStudent?.connected) {
    return (
      <Layout>
         <div className="h-screen flex flex-col items-center justify-center p-6 space-y-8">
            <Rocket className="w-24 h-24 text-blue-500 animate-bounce" />
            <button onClick={() => socket.emit("student-join", myId)} className="px-12 py-6 bg-blue-600 rounded-[2rem] font-black text-3xl shadow-[0_0_30px_rgba(59,130,246,0.4)] uppercase tracking-widest">CONECTAR A LA LAN</button>
         </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <header className="fixed top-0 w-full p-4 flex justify-between items-center bg-[#0b0e14]/90 backdrop-blur-xl z-50 border-b border-white/5">
         <span className="font-black text-blue-400 uppercase tracking-tighter truncate max-w-[150px]">{myStudent.name}</span>
         {gameState.status === "playing" && (
            <div className="flex items-center gap-2 bg-blue-500/10 px-3 py-1.5 rounded-full border border-blue-500/20">
               <TimerIcon className="w-4 h-4 text-blue-400" />
               <span className="font-black text-white tabular-nums">{gameState.timer}s</span>
            </div>
         )}
         <div className="px-3 py-1 bg-blue-500/20 rounded-lg border border-blue-500/30">
            <span className="text-xs font-black text-blue-300 tabular-nums uppercase">{myStudent.matchesFound}/{gameState.currentPairs.length}</span>
         </div>
      </header>

      <main className="pt-24 pb-8 p-4">
         {gameState.status === "review" && (
            <div className="h-[70vh] flex flex-col items-center justify-center space-y-10 text-center px-6 animate-in fade-in zoom-in">
               <div className="relative">
                  <div className="absolute inset-0 bg-yellow-500 rounded-full blur-3xl opacity-20 animate-pulse" />
                  <Users className="w-32 h-32 text-yellow-500 relative z-10" />
               </div>
               <div className="space-y-4">
                  <h2 className="text-5xl font-black text-white uppercase tracking-tighter">ANÁLISIS MAGISTRAL</h2>
                  <p className="text-xl text-slate-400 font-medium">Presta atención a la explicación en el puente de mando.</p>
               </div>
               <div className="p-6 bg-yellow-500/10 border-2 border-yellow-500/20 rounded-[2rem] shadow-xl">
                  <p className="text-lg font-black text-yellow-500 uppercase tracking-widest">✋ Escucha al Comandante</p>
               </div>
            </div>
         )}

         {gameState.status === "playing" && (
            <div className="grid grid-cols-2 gap-3">
               {board.map((card) => {
                 const isSelected = selectedCards.find(c => c.id === card.id);
                 const isMatched = localMatchedIds.includes(card.id);
                 
                 return (
                   <motion.button 
                     key={card.id}
                     whileTap={{ scale: 0.95 }}
                     onClick={() => handleCardClick(card)}
                     className={cn(
                       "h-32 p-3 rounded-[1.5rem] border-2 flex items-center justify-center text-center font-bold text-[11px] leading-tight transition-all",
                       isMatched ? "bg-green-500/10 border-green-500 text-green-400 scale-95 opacity-80" :
                       isSelected ? (wrongFeedback ? "bg-red-500/20 border-red-500 scale-95" : "bg-blue-600 border-white scale-105 shadow-xl") :
                       "bg-slate-900 border-slate-700/50 active:border-blue-500"
                     )}
                   >
                     {card.content}
                     {isMatched && <Check className="absolute top-2 right-2 w-4 h-4" />}
                     {isSelected && wrongFeedback && <X className="absolute top-2 right-2 w-4 h-4" />}
                   </motion.button>
                 );
               })}
            </div>
         )}

         {(gameState.status === "results" || (gameState.status === "playing" && myStudent.finished)) && gameState.status !== "review" && (
            <div className="h-[60vh] flex flex-col items-center justify-center space-y-8 text-center px-4 animate-in fade-in zoom-in">
               <div className="w-28 h-28 bg-green-500/10 rounded-full flex items-center justify-center border-4 border-green-500 shadow-[0_0_30px_rgba(34,197,94,0.3)]">
                  <CheckCircle2 className="w-16 h-16 text-green-500" />
               </div>
               <div className="space-y-2">
                  <h2 className="text-4xl font-black uppercase tracking-tighter">{myStudent.finished ? "¡MISIÓN CUMPLIDA!" : "TIEMPO AGOTADO"}</h2>
                  <p className="text-slate-400 font-medium tracking-tight px-6 text-sm">Has procesado las coordenadas estelares con éxito.</p>
               </div>
               <div className="bg-slate-900/80 p-6 rounded-3xl border border-blue-500/20 w-full">
                  <p className="text-[10px] uppercase font-bold text-slate-500 mb-1 tracking-widest text-center">Rendimiento de Salto</p>
                  <p className="text-4xl font-black text-blue-400 tabular-nums text-center">{myStudent.timeTaken || gameState.maxTime}s</p>
               </div>

               {failedPairs.length > 0 && (
                 <div className="w-full space-y-4 mt-4">
                    <p className="text-xs font-black text-red-400 uppercase tracking-widest">Coordenadas a recalibrar:</p>
                    <div className="max-h-[220px] overflow-y-auto space-y-2 custom-scrollbar pr-1">
                       {failedPairs.map((f, i) => (
                         <div key={i} className="p-4 bg-red-500/5 border border-red-500/10 rounded-2xl text-left">
                            <p className="text-sm font-black text-red-300 uppercase leading-none mb-1">{f.term}</p>
                            <p className="text-[10px] text-slate-400 italic leading-tight">{f.definition}</p>
                         </div>
                       ))}
                    </div>
                 </div>
               )}
            </div>
         )}
      </main>
    </Layout>
  );
}

const Rocket = (props: any) => (
  <svg {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" />
    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" />
    <path d="M9 12H4s.55-3.03 2-5c1.62-2.2 5-3 5-3" />
    <path d="M12 15v5c2.2 1.62 3 5 3 5s3.03-.55 5-2c1.97-1.45 2-5 2-5" />
  </svg>
);

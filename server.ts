import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
import { execSync } from "child_process";
import fs from "fs";
import * as XLSX from "xlsx";
import open from "open";

// --- Helpers ---

const parseExcelCourse = (filePath: string): Course | null => {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data: any[] = XLSX.utils.sheet_to_json(worksheet);
    
    const name = path.basename(filePath, path.extname(filePath));
    const students: Student[] = data.map((row, i) => {
      const studentName = row.Nombre || row.Name || row.Alumno || Object.values(row)[0];
      return {
        id: `s-${i}`,
        name: String(studentName),
        connected: false,
        points: 0,
        matchesFound: 0,
        finished: false
      };
    });
    
    return { id: name, name, students };
  } catch (err) {
    console.error(`Error al analizar excel ${filePath}:`, err);
    return null;
  }
};

const parseMatchingExcel = (filePath: string): MatchingGame | null => {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    const data: any[] = XLSX.utils.sheet_to_json(worksheet);
    
    const title = path.basename(filePath, path.extname(filePath));
    const pairs: MatchingPair[] = data.map((row, i) => ({
      id: i,
      term: String(row.Termino || row.Término || row.Term),
      definition: String(row.Definicion || row.Definición || row.Definition)
    }));
    
    return { id: title, title, pairs };
  } catch (err) {
    console.error(`Error al analizar excel de emparejamiento ${filePath}:`, err);
    return null;
  }
};

// --- Types ---
interface Student {
  id: string;
  name: string;
  connected: boolean;
  points: number;
  matchesFound: number;
  finished: boolean;
  timeTaken?: number;
  socketId?: string;
}

interface MatchingPair {
  id: number;
  term: string;
  definition: string;
}

interface MatchingGame {
  id: string;
  title: string;
  pairs: MatchingPair[];
}

interface Course {
  id: string;
  name: string;
  students: Student[];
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
  responses: { studentId: string; matches: number; fails: number; time: number }[];
  ranking: Student[];
  availableIps: string[];
  selectedIp: string | null;
}

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"]
    }
  });
  const PORT = 3001;

  // Detectar todas las IPs locales disponibles
  const { networkInterfaces } = await import("os");
  const nets = networkInterfaces();
  const availableIps: string[] = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]!) {
      if (net.family === "IPv4" && !net.internal) {
        availableIps.push(net.address);
      }
    }
  }
  let localIp = availableIps[0] || "localhost";

  const COURSES_DIR = path.join(process.cwd(), "data", "courses");
  const MATCHING_DIR = path.join(process.cwd(), "data", "matching");
  const HISTORY_DIR = path.join(process.cwd(), "data", "history");

  if (!fs.existsSync(path.join(process.cwd(), "data"))) fs.mkdirSync(path.join(process.cwd(), "data"));
  if (!fs.existsSync(COURSES_DIR)) fs.mkdirSync(COURSES_DIR);
  if (!fs.existsSync(MATCHING_DIR)) fs.mkdirSync(MATCHING_DIR);
  if (!fs.existsSync(HISTORY_DIR)) fs.mkdirSync(HISTORY_DIR);

  let gameState: GameState = {
    courses: [],
    games: [],
    selectedCourseId: null,
    selectedGameId: null,
    students: [],
    connectedStudents: [],
    currentPairs: [],
    status: "setup",
    timer: 0,
    maxTime: 60,
    ranking: [],
    availableIps: availableIps,
    selectedIp: localIp
  };

  const saveSessionToExcel = () => {
    if (!gameState.selectedCourseId || !gameState.selectedGameId) return;
    
    const coursePath = path.join(COURSES_DIR, gameState.selectedCourseId);
    try {
      const workbook = XLSX.readFile(coursePath);
      const gameTitle = gameState.selectedGameId.replace(".xlsx", "").substring(0, 20); // Max sheet name length
      const sheetName = `${gameTitle}_${Date.now()}`;
      
      const sessionData = gameState.students.map(s => ({
        Nombre: s.name,
        Puntos_Acumulados: s.points,
        Ultimo_Tiempo: s.timeTaken || "N/A",
        Parejas_Encontradas: s.matchesFound
      }));
      
      const newWs = XLSX.utils.json_to_sheet(sessionData);
      XLSX.utils.book_append_sheet(workbook, newWs, sheetName);
      XLSX.writeFile(workbook, coursePath);
      console.log(`📊 Resultados guardados en nueva hoja: ${sheetName}`);
    } catch (err) {
      console.error("❌ Error al guardar en Excel:", err);
    }
  };

  const loadMetadata = () => {
    const courseFiles = fs.readdirSync(COURSES_DIR).filter(f => f.endsWith(".xlsx") || f.endsWith(".csv"));
    gameState.courses = courseFiles.map(f => ({ id: f, name: path.basename(f, path.extname(f)) }));

    const gameFiles = fs.readdirSync(MATCHING_DIR).filter(f => f.endsWith(".xlsx") || f.endsWith(".csv"));
    gameState.games = gameFiles.map(f => ({ id: f, title: path.basename(f, path.extname(f)) }));
  };

  loadMetadata();

  let activeGame: MatchingGame | null = null;
  let timerInterval: NodeJS.Timeout | null = null;

  const broadcastState = () => {
    io.emit("state-update", gameState);
  };

  io.on("connection", (socket) => {
    socket.emit("state-update", gameState);

    socket.on("select-ip", (ip: string) => {
      gameState.selectedIp = ip;
      broadcastState();
      console.log(`📢 IP seleccionada para alumnos: ${ip}`);
    });

    socket.on("select-setup", ({ courseId, gameId }: { courseId: string, gameId: string }) => {
      gameState.selectedCourseId = courseId;
      gameState.selectedGameId = gameId;
      
      const course = parseExcelCourse(path.join(COURSES_DIR, courseId));
      if (course) gameState.students = course.students;
      
      const game = parseMatchingExcel(path.join(MATCHING_DIR, gameId));
      if (game) {
        activeGame = game;
        gameState.currentPairs = game.pairs;
      }
      
      gameState.status = "lobby";
      gameState.connectedStudents = [];
      broadcastState();
    });

    socket.on("student-join", (studentId: string) => {
      const student = gameState.students.find(s => s.id === studentId);
      if (student) {
        student.connected = true;
        student.socketId = socket.id;
        if (!gameState.connectedStudents.find(s => s.id === studentId)) {
          gameState.connectedStudents.push(student);
        }
        broadcastState();
      }
    });

    socket.on("start-session", ({ time }: { time: number }) => {
      if (!activeGame) return;
      gameState.maxTime = time;
      gameState.timer = 0;
      gameState.status = "playing";
      gameState.responses = []; // Limpiamos respuestas de la ronda
      gameState.students.forEach(s => { 
        s.matchesFound = 0; 
        s.finished = false; 
      });
      broadcastState();

      if (timerInterval) clearInterval(timerInterval);
      timerInterval = setInterval(() => {
        gameState.timer++;
        io.emit("timer-tick", gameState.timer);
        if (gameState.timer >= gameState.maxTime) {
          gameState.status = "review"; // Forzamos revisión al agotarse el tiempo
          clearInterval(timerInterval!);
          saveSessionToExcel();
          broadcastState();
        }
      }, 1000);
    });

    socket.on("submit-match", ({ studentId, matches, fails }: { studentId: string, matches: number, fails: number }) => {
      const student = gameState.students.find(s => s.id === studentId);
      if (student && !student.finished) {
        student.matchesFound = matches;
        if (matches === gameState.currentPairs.length) {
          student.finished = true;
          student.timeTaken = gameState.timer;
          const pointsThisRound = Math.max(100, 1000 - (gameState.timer * 10) - (fails * 20)); // Penalizamos fallos
          student.points += pointsThisRound;
          
          gameState.ranking = [...gameState.connectedStudents]
            .sort((a, b) => b.points - a.points || (a.timeTaken || 0) - (b.timeTaken || 0));
        }
        broadcastState();

        const allFinished = gameState.connectedStudents.every(s => s.finished);
        if (allFinished) {
          gameState.status = "review"; // Pasamos a revisión antes de resultados definitivos
          if (timerInterval) clearInterval(timerInterval);
          saveSessionToExcel();
          broadcastState();
        }
      }
    });

    socket.on("finish-review", () => {
      gameState.status = "results";
      broadcastState();
    });

    socket.on("reset-to-setup", () => {
      // Limpiamos solo el estado de la ronda, pero mantenemos estudiantes y sus puntos
      gameState.status = "setup";
      // No reseteamos ranking ni puntos para permitir "varias oportunidades"
      loadMetadata();
      broadcastState();
    });

    socket.on("disconnect", () => {
      const student = gameState.students.find(s => s.socketId === socket.id);
      if (student) {
        student.connected = false;
        broadcastState();
      }
    });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => res.sendFile(path.join(distPath, "index.html")));
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    const localUrl = `http://localhost:${PORT}?role=teacher`;
    const lanUrl = `http://${localIp}:${PORT}?role=student`;
    console.log(`\n🚀 SERVIDOR ACTIVO`);
    console.log(`💻 Docente: ${localUrl}`);
    console.log(`📱 Alumnos (LAN): ${lanUrl}\n`);
    open(localUrl);
  });
}

startServer();

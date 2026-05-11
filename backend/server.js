const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const { db, seedChecklistForUser, seedProsConsForUser } = require('./db');

const JWT_SECRET = process.env.JWT_SECRET || 'materdei-crusaders-jwt-secret-2026';

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] }
});

app.use(cors());
app.use(express.json());

// Static uploads
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOADS_DIR));

// Multer for photo upload
const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => cb(null, `profile-${Date.now()}${path.extname(file.originalname)}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// --- AUTH MIDDLEWARE ---
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'No token provided' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function coachOnly(req, res, next) {
  if (req.user.role !== 'coach') return res.status(403).json({ error: 'Coach access only' });
  next();
}

// --- SEED DEFAULT COACH ---
const coachEmail = 'coach@materdei.com';
const existingCoach = db.prepare('SELECT id FROM users WHERE email = ?').get(coachEmail);
if (!existingCoach) {
  const hash = bcrypt.hashSync('Crusaders2026!', 10);
  db.prepare(`INSERT INTO users (email, password_hash, name, role) VALUES (?, ?, ?, ?)`).run(
    coachEmail, hash, 'Head Coach', 'coach'
  );
  console.log('🏈 Default coach account created: coach@materdei.com / Crusaders2026!');
}

// ==============================
// AUTH ROUTES
// ==============================

// Register (players only — coach seeded)
app.post('/api/auth/register', async (req, res) => {
  const { email, password, name, position, grad_year } = req.body;
  if (!email || !password || !name) return res.status(400).json({ error: 'email, password, name required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
  if (existing) return res.status(409).json({ error: 'Email already registered' });

  try {
    const hash = await bcrypt.hash(password, 10);
    const result = db.prepare(
      `INSERT INTO users (email, password_hash, name, role, position, grad_year) VALUES (?, ?, ?, 'player', ?, ?)`
    ).run(email.toLowerCase(), hash, name, position || '', parseInt(grad_year) || 0);

    const userId = result.lastInsertRowid;

    // Seed profile, checklist, and pros/cons for new player
    db.prepare(`INSERT INTO profile (user_id, name, high_school, city, state, position, grad_year)
      VALUES (?, ?, 'Mater Dei Catholic', 'Chula Vista', 'CA', ?, ?)`
    ).run(userId, name, position || '', parseInt(grad_year) || 0);

    seedChecklistForUser(userId);
    seedProsConsForUser(userId);

    const token = jwt.sign({ id: userId, email: email.toLowerCase(), name, role: 'player' }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token, user: { id: userId, email: email.toLowerCase(), name, role: 'player' } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
  if (!user) return res.status(401).json({ error: 'Invalid email or password' });

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

  const token = jwt.sign(
    { id: user.id, email: user.email, name: user.name, role: user.role },
    JWT_SECRET,
    { expiresIn: '30d' }
  );
  res.json({ token, user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});

// Get current user
app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT id, email, name, role, position, grad_year, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// ==============================
// PLAYER ROUTES (scoped to req.user.id)
// ==============================

// --- PROFILE ---
app.get('/api/profile', authMiddleware, (req, res) => {
  const profile = db.prepare('SELECT * FROM profile WHERE user_id = ?').get(req.user.id);
  if (profile) {
    try { profile.highlight_urls = JSON.parse(profile.highlight_urls); } catch { profile.highlight_urls = []; }
  }
  res.json(profile || {});
});

app.put('/api/profile', authMiddleware, (req, res) => {
  const body = req.body;
  const urls = JSON.stringify(Array.isArray(body.highlight_urls) ? body.highlight_urls : []);
  db.prepare(`
    UPDATE profile SET
      name=?, high_school=?, grad_year=?, city=?, state=?, gpa=?, act_score=?, sat_score=?,
      class_rank=?, class_size=?, position=?, height_ft=?, height_in=?, weight=?,
      forty_yard=?, shuttle=?, bench_press=?, vertical=?, broad_jump=?,
      highlight_urls=?, core_courses_completed=?,
      twitter_url=?, instagram_url=?, hudl_url=?,
      updated_at=datetime('now')
    WHERE user_id=?
  `).run(
    body.name || '', body.high_school || 'Mater Dei Catholic', body.grad_year || 0,
    body.city || 'Chula Vista', body.state || 'CA', body.gpa || 0,
    body.act_score || 0, body.sat_score || 0,
    body.class_rank || 0, body.class_size || 0, body.position || '',
    body.height_ft || 0, body.height_in || 0, body.weight || 0,
    body.forty_yard || 0, body.shuttle || 0, body.bench_press || 0,
    body.vertical || 0, body.broad_jump || 0,
    urls, body.core_courses_completed || 0,
    body.twitter_url || '', body.instagram_url || '', body.hudl_url || '',
    req.user.id
  );
  const updated = db.prepare('SELECT * FROM profile WHERE user_id=?').get(req.user.id);
  try { updated.highlight_urls = JSON.parse(updated.highlight_urls); } catch { updated.highlight_urls = []; }
  io.to(`user:${req.user.id}`).emit('profile:updated', updated);
  res.json(updated);
});

app.post('/api/profile/photo', authMiddleware, upload.single('photo'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  const photoPath = `/uploads/${req.file.filename}`;
  db.prepare('UPDATE profile SET photo_path=? WHERE user_id=?').run(photoPath, req.user.id);
  io.to(`user:${req.user.id}`).emit('profile:updated', { photo_path: photoPath });
  res.json({ photo_path: photoPath });
});

// --- SCHOOLS ---
app.get('/api/schools', authMiddleware, (req, res) => {
  const { state, conference, division, search, saved } = req.query;
  const userId = req.user.id;
  let query = `
    SELECT s.*, CASE WHEN ss.school_id IS NOT NULL THEN 1 ELSE 0 END as is_saved
    FROM schools s
    LEFT JOIN saved_schools ss ON s.id = ss.school_id AND ss.user_id = ${userId}
    WHERE 1=1
  `;
  const params = [];
  if (state) { query += ` AND s.state = ?`; params.push(state); }
  if (conference) { query += ` AND s.conference = ?`; params.push(conference); }
  if (division) { query += ` AND s.division = ?`; params.push(division); }
  if (search) { query += ` AND (s.name LIKE ? OR s.majors LIKE ?)`; params.push(`%${search}%`, `%${search}%`); }
  if (saved === 'true') { query += ` AND ss.school_id IS NOT NULL`; }
  if (req.query.major) { query += ` AND s.majors LIKE ?`; params.push(`%${req.query.major}%`); }
  query += ` ORDER BY s.division, s.name`;
  res.json(db.prepare(query).all(...params));
});

app.get('/api/schools/meta/filters', authMiddleware, (req, res) => {
  const states = db.prepare('SELECT DISTINCT state FROM schools ORDER BY state').all().map(r => r.state);
  const conferences = db.prepare('SELECT DISTINCT conference FROM schools ORDER BY conference').all().map(r => r.conference);
  const divisions = db.prepare("SELECT DISTINCT division FROM schools ORDER BY CASE division WHEN 'NAIA' THEN 1 WHEN 'D1-FBS' THEN 2 WHEN 'D1-FCS' THEN 3 WHEN 'D2' THEN 4 WHEN 'D3' THEN 5 ELSE 6 END").all().map(r => r.division);
  const allMajors = new Set();
  db.prepare("SELECT majors FROM schools WHERE majors IS NOT NULL AND majors != '[]'").all().forEach(r => {
    try { JSON.parse(r.majors).forEach(m => allMajors.add(m)); } catch {}
  });
  res.json({ states, conferences, divisions, majors: [...allMajors].sort() });
});

app.get('/api/schools/:id', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const school = db.prepare(`
    SELECT s.*, CASE WHEN ss.school_id IS NOT NULL THEN 1 ELSE 0 END as is_saved
    FROM schools s
    LEFT JOIN saved_schools ss ON s.id = ss.school_id AND ss.user_id = ?
    WHERE s.id = ?
  `).get(userId, req.params.id);
  if (!school) return res.status(404).json({ error: 'Not found' });
  res.json(school);
});

app.post('/api/schools/:id/save', authMiddleware, (req, res) => {
  const schoolId = parseInt(req.params.id);
  const userId = req.user.id;
  const existing = db.prepare('SELECT * FROM saved_schools WHERE user_id = ? AND school_id = ?').get(userId, schoolId);
  if (existing) {
    db.prepare('DELETE FROM saved_schools WHERE user_id = ? AND school_id = ?').run(userId, schoolId);
    io.to(`user:${userId}`).emit('school:unsaved', { id: schoolId });
    res.json({ saved: false });
  } else {
    db.prepare('INSERT INTO saved_schools (user_id, school_id) VALUES (?, ?)').run(userId, schoolId);
    io.to(`user:${userId}`).emit('school:saved', { id: schoolId });
    res.json({ saved: true });
  }
});

// --- ASSESSMENT ---
app.get('/api/assessment', authMiddleware, (req, res) => {
  const profile = db.prepare('SELECT * FROM profile WHERE user_id = ?').get(req.user.id);
  if (!profile) return res.status(404).json({ error: 'Profile not found' });
  res.json(generateMultiDivisionAssessment(profile));
});

function generateAssessment(p) {
  const result = {
    name: p.name || 'Player',
    position: p.position || 'Unknown',
    academic: { grade: null, score: 0, details: [], eligible: false, criteria_met: 0 },
    physical: { grade: null, score: 0, details: [], missing_data: [] },
    overall: { grade: null, summary: '', recommendations: [] },
    profile_readiness: 0,
  };

  const gpa = p.gpa || 0;
  const act = p.act_score || 0;
  const sat = p.sat_score || 0;
  const classRank = p.class_rank || 0;
  const classSize = p.class_size || 0;
  const rankPct = classSize > 0 ? ((classSize - classRank + 1) / classSize) * 100 : 0;

  let acadScore = 0;
  let criteriaMet = 0;

  if (gpa >= 2.0) criteriaMet++;
  if (gpa >= 3.75) { acadScore += 35; result.academic.details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A+', note: 'Excellent — qualifies for academic exemption (3.75+)', positive: true }); }
  else if (gpa >= 3.5) { acadScore += 30; result.academic.details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A', note: 'Very strong academic profile', positive: true }); }
  else if (gpa >= 3.0) { acadScore += 25; result.academic.details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B', note: 'Solid — above NAIA minimum (2.0)', positive: true }); }
  else if (gpa >= 2.5) { acadScore += 18; result.academic.details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C+', note: 'Meets NAIA minimum but room to improve', positive: true }); }
  else if (gpa >= 2.0) { acadScore += 12; result.academic.details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C', note: 'Barely meets NAIA 2.0 minimum — any drop puts eligibility at risk', positive: false }); }
  else if (gpa > 0) { acadScore += 5; result.academic.details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'F', note: 'Below NAIA minimum (2.0) — must improve to be eligible', positive: false }); }
  else { result.academic.details.push({ label: 'GPA', value: 'Not provided', grade: '?', note: 'Enter your GPA in your profile', positive: false }); }

  if (act >= 18 || sat >= 970) criteriaMet++;
  if (act > 0 || sat > 0) {
    const testLabel = act > 0 ? `ACT: ${act}` : `SAT: ${sat}`;
    if (act >= 27 || sat >= 1280) { acadScore += 35; result.academic.details.push({ label: 'Test Score', value: testLabel, grade: 'A+', note: "Qualifies for academic exemption — scholarship won't count against team's 24 cap", positive: true }); }
    else if (act >= 24 || sat >= 1160) { acadScore += 28; result.academic.details.push({ label: 'Test Score', value: testLabel, grade: 'A', note: 'Well above NAIA minimum — opens academic scholarship opportunities', positive: true }); }
    else if (act >= 21 || sat >= 1060) { acadScore += 22; result.academic.details.push({ label: 'Test Score', value: testLabel, grade: 'B', note: 'Solid — above minimum', positive: true }); }
    else if (act >= 18 || sat >= 970) { acadScore += 15; result.academic.details.push({ label: 'Test Score', value: testLabel, grade: 'C', note: 'Meets NAIA minimum (18 ACT / 970 SAT)', positive: true }); }
    else { acadScore += 5; result.academic.details.push({ label: 'Test Score', value: testLabel, grade: 'F', note: 'Below NAIA minimum — need 18 ACT or 970 SAT', positive: false }); }
  } else { result.academic.details.push({ label: 'Test Score', value: 'Not provided', grade: '?', note: 'Enter ACT or SAT score in your profile', positive: false }); }

  if (rankPct >= 50) criteriaMet++;
  if (classRank > 0 && classSize > 0) {
    const pctAbove = (100 - rankPct).toFixed(0);
    if (rankPct >= 90) { acadScore += 30; result.academic.details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'A+', note: 'Top 10% — outstanding', positive: true }); }
    else if (rankPct >= 75) { acadScore += 25; result.academic.details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'A', note: 'Top 25% — very strong', positive: true }); }
    else if (rankPct >= 50) { acadScore += 18; result.academic.details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'B', note: 'Top 50% — meets NAIA requirement', positive: true }); }
    else { acadScore += 8; result.academic.details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'D', note: 'Below top 50% — does not meet this NAIA criterion', positive: false }); }
  } else { result.academic.details.push({ label: 'Class Rank', value: 'Not provided', grade: '?', note: 'Enter class rank and class size in your profile', positive: false }); }

  result.academic.criteria_met = criteriaMet;
  result.academic.eligible = criteriaMet >= 2;
  result.academic.score = Math.min(100, acadScore);
  result.academic.grade = acadScore >= 90 ? 'A+' : acadScore >= 80 ? 'A' : acadScore >= 70 ? 'B+' : acadScore >= 60 ? 'B' : acadScore >= 45 ? 'C+' : acadScore >= 30 ? 'C' : acadScore >= 15 ? 'D' : 'F';

  const pos = (p.position || '').toUpperCase();
  const heightInches = ((p.height_ft || 0) * 12) + (p.height_in || 0);
  const weight = p.weight || 0;
  const forty = p.forty_yard || 0;
  const shuttle = p.shuttle || 0;
  const bench = p.bench_press || 0;
  const vert = p.vertical || 0;
  const broad = p.broad_jump || 0;

  const benchmarks = {
    'C':   { height: [70,75], weight: [250,300], forty: [5.5,5.2], shuttle: [5.0,4.7], bench: [15,25], vert: [24,28], broad: [90,102], label: 'Center' },
    'G':   { height: [73,76], weight: [260,310], forty: [5.5,5.2], shuttle: [5.0,4.7], bench: [18,28], vert: [24,28], broad: [90,102], label: 'Guard' },
    'OT':  { height: [75,78], weight: [270,320], forty: [5.4,5.1], shuttle: [5.0,4.7], bench: [18,28], vert: [24,28], broad: [90,102], label: 'Offensive Tackle' },
    'OL':  { height: [73,78], weight: [260,320], forty: [5.5,5.2], shuttle: [5.0,4.7], bench: [18,28], vert: [24,28], broad: [90,102], label: 'Offensive Line' },
    'DE':  { height: [73,76], weight: [230,270], forty: [5.1,4.8], shuttle: [4.5,4.2], bench: [18,25], vert: [28,34], broad: [96,108], label: 'Defensive End' },
    'DT':  { height: [72,75], weight: [270,310], forty: [5.3,5.0], shuttle: [4.8,4.5], bench: [20,28], vert: [24,28], broad: [90,102], label: 'Defensive Tackle' },
    'DL':  { height: [72,76], weight: [250,310], forty: [5.3,4.8], shuttle: [4.8,4.3], bench: [18,28], vert: [24,32], broad: [90,108], label: 'Defensive Line' },
    'ILB': { height: [71,74], weight: [215,245], forty: [4.9,4.7], shuttle: [4.5,4.2], bench: [15,22], vert: [28,34], broad: [96,108], label: 'Inside Linebacker' },
    'MLB': { height: [71,74], weight: [215,245], forty: [4.9,4.7], shuttle: [4.5,4.2], bench: [15,22], vert: [28,34], broad: [96,108], label: 'Middle Linebacker' },
    'OLB': { height: [72,75], weight: [210,240], forty: [4.8,4.6], shuttle: [4.4,4.1], bench: [14,20], vert: [30,36], broad: [96,112], label: 'Outside Linebacker' },
    'LB':  { height: [71,75], weight: [210,245], forty: [4.9,4.6], shuttle: [4.5,4.1], bench: [14,22], vert: [28,36], broad: [96,112], label: 'Linebacker' },
    'CB':  { height: [69,73], weight: [170,195], forty: [4.6,4.4], shuttle: [4.3,4.0], bench: [10,16], vert: [32,38], broad: [102,116], label: 'Cornerback' },
    'S':   { height: [70,74], weight: [185,210], forty: [4.7,4.5], shuttle: [4.4,4.1], bench: [12,18], vert: [30,36], broad: [100,112], label: 'Safety' },
    'FS':  { height: [70,74], weight: [185,210], forty: [4.7,4.5], shuttle: [4.4,4.1], bench: [12,18], vert: [30,36], broad: [100,112], label: 'Free Safety' },
    'SS':  { height: [70,74], weight: [190,215], forty: [4.7,4.5], shuttle: [4.4,4.1], bench: [13,19], vert: [30,36], broad: [100,112], label: 'Strong Safety' },
    'DB':  { height: [69,74], weight: [170,210], forty: [4.7,4.4], shuttle: [4.4,4.0], bench: [10,18], vert: [30,38], broad: [100,116], label: 'Defensive Back' },
    'QB':  { height: [72,76], weight: [195,225], forty: [5.0,4.7], shuttle: [4.5,4.2], bench: [10,18], vert: [28,34], broad: [96,108], label: 'Quarterback' },
    'RB':  { height: [68,72], weight: [185,220], forty: [4.7,4.4], shuttle: [4.4,4.1], bench: [15,22], vert: [30,36], broad: [102,116], label: 'Running Back' },
    'WR':  { height: [70,75], weight: [170,205], forty: [4.6,4.4], shuttle: [4.3,4.0], bench: [10,16], vert: [32,38], broad: [102,116], label: 'Wide Receiver' },
    'TE':  { height: [74,77], weight: [230,260], forty: [5.0,4.7], shuttle: [4.5,4.2], bench: [15,22], vert: [28,34], broad: [96,108], label: 'Tight End' },
    'K':   { height: [70,74], weight: [170,200], forty: [5.0,4.8], shuttle: [4.5,4.3], bench: [8,14], vert: [26,32], broad: [94,106], label: 'Kicker' },
    'P':   { height: [72,76], weight: [185,215], forty: [5.0,4.8], shuttle: [4.5,4.3], bench: [8,14], vert: [26,32], broad: [94,106], label: 'Punter' },
    'ATH': { height: [70,75], weight: [185,220], forty: [4.7,4.4], shuttle: [4.3,4.0], bench: [14,22], vert: [30,36], broad: [100,112], label: 'Athlete' },
  };

  const bm = benchmarks[pos] || benchmarks['ATH'];
  let physScore = 0;
  let physCount = 0;

  function gradeMetric(value, range, name, unit, inverse) {
    if (!value) { result.physical.missing_data.push(name); return null; }
    const [min, max] = range;
    let pct;
    if (inverse) {
      if (value <= max) pct = 100;
      else if (value <= min) pct = 50 + ((min - value) / (min - max)) * 50;
      else pct = Math.max(0, 50 - ((value - min) / min) * 50);
    } else {
      if (value >= max) pct = 100;
      else if (value >= min) pct = 50 + ((value - min) / (max - min)) * 50;
      else pct = Math.max(0, (value / min) * 50);
    }
    const grade = pct >= 90 ? 'A+' : pct >= 80 ? 'A' : pct >= 70 ? 'B+' : pct >= 60 ? 'B' : pct >= 50 ? 'C+' : pct >= 40 ? 'C' : pct >= 30 ? 'D' : 'F';
    const note = pct >= 80 ? 'Elite for NAIA ' + bm.label : pct >= 60 ? 'Solid for NAIA ' + bm.label : pct >= 40 ? 'Below average for NAIA ' + bm.label : 'Needs significant improvement';
    physScore += pct;
    physCount++;
    return { label: name, value: `${value}${unit}`, grade, pct: Math.round(pct), note, positive: pct >= 50, benchmark: `NAIA ${bm.label}: ${min}-${max}${unit}` };
  }

  const metrics = [
    gradeMetric(heightInches, bm.height, 'Height', '"', false),
    gradeMetric(weight, bm.weight, 'Weight', ' lbs', false),
    gradeMetric(forty, bm.forty, '40-Yard Dash', 's', true),
    gradeMetric(shuttle, bm.shuttle, 'Shuttle', 's', true),
    gradeMetric(bench, bm.bench, 'Bench Press (225)', ' reps', false),
    gradeMetric(vert, bm.vert, 'Vertical Jump', '"', false),
    gradeMetric(broad, bm.broad, 'Broad Jump', '"', false),
  ];
  metrics.forEach(g => { if (g) result.physical.details.push(g); });

  result.physical.score = physCount > 0 ? Math.round(physScore / physCount) : 0;
  result.physical.grade = result.physical.score >= 90 ? 'A+' : result.physical.score >= 80 ? 'A' : result.physical.score >= 70 ? 'B+' : result.physical.score >= 60 ? 'B' : result.physical.score >= 45 ? 'C+' : result.physical.score >= 30 ? 'C' : result.physical.score >= 15 ? 'D' : physCount === 0 ? '?' : 'F';

  const hasAcad = gpa > 0 || act > 0 || sat > 0;
  const hasPhys = physCount > 0;
  if (hasAcad && hasPhys) {
    const overall = Math.round(result.academic.score * 0.4 + result.physical.score * 0.6);
    result.overall.grade = overall >= 90 ? 'A+' : overall >= 80 ? 'A' : overall >= 70 ? 'B+' : overall >= 60 ? 'B' : overall >= 45 ? 'C+' : overall >= 30 ? 'C' : overall >= 15 ? 'D' : 'F';
    result.overall.summary = `Based on available data, ${p.name || 'this player'} grades as a ${result.overall.grade} prospect for ${bm.label}. Academic: ${result.academic.grade}, Physical: ${result.physical.grade}.`;
  } else if (hasAcad) {
    result.overall.grade = result.academic.grade;
    result.overall.summary = 'Academic assessment only — physical measurables needed for full evaluation.';
  } else if (hasPhys) {
    result.overall.grade = result.physical.grade;
    result.overall.summary = 'Physical assessment only — academic data needed for full evaluation.';
  } else {
    result.overall.grade = '?';
    result.overall.summary = 'Fill out your profile to receive a full AI assessment.';
  }

  if (gpa > 0 && gpa < 2.0) result.overall.recommendations.push('Critical: Raise GPA above 2.0 to meet NAIA eligibility');
  if (gpa > 0 && gpa < 3.0) result.overall.recommendations.push('Improve GPA to strengthen academic scholarship opportunities');
  if ((act > 0 && act < 18) || (sat > 0 && sat < 970)) result.overall.recommendations.push('Retake SAT/ACT to meet NAIA minimum (18 ACT / 970 SAT)');
  if ((act > 0 && act < 27) && (sat === 0 || sat < 1280) && gpa < 3.75) result.overall.recommendations.push('Target 27+ ACT, 1280+ SAT, or 3.75+ GPA for academic exemption');
  if (criteriaMet < 2 && (gpa > 0 || act > 0 || sat > 0)) result.overall.recommendations.push('You currently meet ' + criteriaMet + ' of 3 NAIA criteria — need at least 2');
  if (result.physical.missing_data.length > 0) result.overall.recommendations.push('Complete your physical profile: ' + result.physical.missing_data.join(', '));
  const urls = p.highlight_urls;
  if (!urls || (Array.isArray(urls) ? urls.length === 0 : urls === '[]')) result.overall.recommendations.push('Upload a highlight film — essential for recruiting at all levels');

  let ready = 0;
  if (p.name) ready += 10;
  if (p.high_school) ready += 10;
  if (gpa > 0) ready += 15;
  if (act > 0 || sat > 0) ready += 15;
  if (heightInches > 0) ready += 10;
  if (weight > 0) ready += 10;
  if (p.position) ready += 10;
  if (forty > 0) ready += 5;
  if (bench > 0) ready += 5;
  if (urls && ((Array.isArray(urls) && urls.length > 0) || (typeof urls === 'string' && urls !== '[]'))) ready += 10;
  result.profile_readiness = Math.min(100, ready);

  return result;
}

// =============================================
// MULTI-DIVISION ASSESSMENT
// =============================================
function generateMultiDivisionAssessment(p) {
  const gpa = p.gpa || 0;
  const act = p.act_score || 0;
  const sat = p.sat_score || 0;
  const classRank = p.class_rank || 0;
  const classSize = p.class_size || 0;
  const rankPct = classSize > 0 ? ((classSize - classRank + 1) / classSize) * 100 : 0;
  const coreCourses = p.core_courses_completed || 0;

  const pos = (p.position || '').toUpperCase();
  const heightInches = ((p.height_ft || 0) * 12) + (p.height_in || 0);
  const weight = p.weight || 0;
  const forty = p.forty_yard || 0;
  const shuttle = p.shuttle || 0;
  const bench = p.bench_press || 0;
  const vert = p.vertical || 0;
  const broad = p.broad_jump || 0;

  // NAIA base benchmarks (23 positions)
  const NAIA_BENCHMARKS = {
    'C':   { height: [70,75], weight: [250,300], forty: [5.5,5.2], shuttle: [5.0,4.7], bench: [15,25], vert: [24,28], broad: [90,102],  label: 'Center' },
    'G':   { height: [73,76], weight: [260,310], forty: [5.5,5.2], shuttle: [5.0,4.7], bench: [18,28], vert: [24,28], broad: [90,102],  label: 'Guard' },
    'OT':  { height: [75,78], weight: [270,320], forty: [5.4,5.1], shuttle: [5.0,4.7], bench: [18,28], vert: [24,28], broad: [90,102],  label: 'Offensive Tackle' },
    'OL':  { height: [73,78], weight: [260,320], forty: [5.5,5.2], shuttle: [5.0,4.7], bench: [18,28], vert: [24,28], broad: [90,102],  label: 'Offensive Line' },
    'DE':  { height: [73,76], weight: [230,270], forty: [5.1,4.8], shuttle: [4.5,4.2], bench: [18,25], vert: [28,34], broad: [96,108],  label: 'Defensive End' },
    'DT':  { height: [72,75], weight: [270,310], forty: [5.3,5.0], shuttle: [4.8,4.5], bench: [20,28], vert: [24,28], broad: [90,102],  label: 'Defensive Tackle' },
    'DL':  { height: [72,76], weight: [250,310], forty: [5.3,4.8], shuttle: [4.8,4.3], bench: [18,28], vert: [24,32], broad: [90,108],  label: 'Defensive Line' },
    'ILB': { height: [71,74], weight: [215,245], forty: [4.9,4.7], shuttle: [4.5,4.2], bench: [15,22], vert: [28,34], broad: [96,108],  label: 'Inside Linebacker' },
    'MLB': { height: [71,74], weight: [215,245], forty: [4.9,4.7], shuttle: [4.5,4.2], bench: [15,22], vert: [28,34], broad: [96,108],  label: 'Middle Linebacker' },
    'OLB': { height: [72,75], weight: [210,240], forty: [4.8,4.6], shuttle: [4.4,4.1], bench: [14,20], vert: [30,36], broad: [96,112],  label: 'Outside Linebacker' },
    'LB':  { height: [71,75], weight: [210,245], forty: [4.9,4.6], shuttle: [4.5,4.1], bench: [14,22], vert: [28,36], broad: [96,112],  label: 'Linebacker' },
    'CB':  { height: [69,73], weight: [170,195], forty: [4.6,4.4], shuttle: [4.3,4.0], bench: [10,16], vert: [32,38], broad: [102,116], label: 'Cornerback' },
    'S':   { height: [70,74], weight: [185,210], forty: [4.7,4.5], shuttle: [4.4,4.1], bench: [12,18], vert: [30,36], broad: [100,112], label: 'Safety' },
    'FS':  { height: [70,74], weight: [185,210], forty: [4.7,4.5], shuttle: [4.4,4.1], bench: [12,18], vert: [30,36], broad: [100,112], label: 'Free Safety' },
    'SS':  { height: [70,74], weight: [190,215], forty: [4.7,4.5], shuttle: [4.4,4.1], bench: [13,19], vert: [30,36], broad: [100,112], label: 'Strong Safety' },
    'DB':  { height: [69,74], weight: [170,210], forty: [4.7,4.4], shuttle: [4.4,4.0], bench: [10,18], vert: [30,38], broad: [100,116], label: 'Defensive Back' },
    'QB':  { height: [72,76], weight: [195,225], forty: [5.0,4.7], shuttle: [4.5,4.2], bench: [10,18], vert: [28,34], broad: [96,108],  label: 'Quarterback' },
    'RB':  { height: [68,72], weight: [185,220], forty: [4.7,4.4], shuttle: [4.4,4.1], bench: [15,22], vert: [30,36], broad: [102,116], label: 'Running Back' },
    'WR':  { height: [70,75], weight: [170,205], forty: [4.6,4.4], shuttle: [4.3,4.0], bench: [10,16], vert: [32,38], broad: [102,116], label: 'Wide Receiver' },
    'TE':  { height: [74,77], weight: [230,260], forty: [5.0,4.7], shuttle: [4.5,4.2], bench: [15,22], vert: [28,34], broad: [96,108],  label: 'Tight End' },
    'K':   { height: [70,74], weight: [170,200], forty: [5.0,4.8], shuttle: [4.5,4.3], bench: [8,14],  vert: [26,32], broad: [94,106],  label: 'Kicker' },
    'P':   { height: [72,76], weight: [185,215], forty: [5.0,4.8], shuttle: [4.5,4.3], bench: [8,14],  vert: [26,32], broad: [94,106],  label: 'Punter' },
    'ATH': { height: [70,75], weight: [185,220], forty: [4.7,4.4], shuttle: [4.3,4.0], bench: [14,22], vert: [30,36], broad: [100,112], label: 'Athlete' },
  };

  const baseBm = NAIA_BENCHMARKS[pos] || NAIA_BENCHMARKS['ATH'];

  // Division scaling factors applied to NAIA base
  const DIV_SCALES = {
    'D1-FBS': { height: 2,  weight: 25,  forty: -0.15, shuttle: -0.15, bench: 5,  vert: 4,  broad: 6  },
    'D1-FCS': { height: 1,  weight: 12,  forty: -0.08, shuttle: -0.08, bench: 3,  vert: 2,  broad: 3  },
    'D2':     { height: 0,  weight: 5,   forty: -0.03, shuttle: -0.03, bench: 1,  vert: 1,  broad: 2  },
    'D3':     { height: -1, weight: -10, forty:  0.10, shuttle:  0.08, bench: -3, vert: -2, broad: -4 },
    'NAIA':   { height: 0,  weight: 0,   forty:  0,    shuttle:  0,    bench: 0,  vert: 0,  broad: 0  },
  };

  function scaleBm(base, scale) {
    return {
      label:   base.label,
      height:  [base.height[0]  + scale.height,                              base.height[1]  + scale.height],
      weight:  [base.weight[0]  + scale.weight,                              base.weight[1]  + scale.weight],
      forty:   [+((base.forty[0]   + scale.forty).toFixed(2)),               +((base.forty[1]   + scale.forty).toFixed(2))],
      shuttle: [+((base.shuttle[0] + scale.shuttle).toFixed(2)),             +((base.shuttle[1] + scale.shuttle).toFixed(2))],
      bench:   [base.bench[0]  + scale.bench,                                base.bench[1]  + scale.bench],
      vert:    [base.vert[0]   + scale.vert,                                 base.vert[1]   + scale.vert],
      broad:   [base.broad[0]  + scale.broad,                                base.broad[1]  + scale.broad],
    };
  }

  function scoreToGrade(s) {
    return s >= 90 ? 'A+' : s >= 80 ? 'A' : s >= 70 ? 'B+' : s >= 60 ? 'B' : s >= 45 ? 'C+' : s >= 30 ? 'C' : s >= 15 ? 'D' : 'F';
  }

  // --- Physical Assessment for a given division ---
  function genPhysical(divKey) {
    const bm = scaleBm(baseBm, DIV_SCALES[divKey]);
    const details = [];
    const missing = [];
    let totalPct = 0;
    let count = 0;

    const divShort = divKey.replace('-', ' ');

    function gradeMetric(value, range, name, unit, inverse) {
      if (!value) { missing.push(name); return; }
      const [min, max] = range;
      let pct;
      if (inverse) {
        if (value <= max) pct = 100;
        else if (value <= min) pct = 50 + ((min - value) / (min - max)) * 50;
        else pct = Math.max(0, 50 - ((value - min) / min) * 50);
      } else {
        if (value >= max) pct = 100;
        else if (value >= min) pct = 50 + ((value - min) / (max - min)) * 50;
        else pct = Math.max(0, (value / min) * 50);
      }
      const grade = scoreToGrade(pct);
      const note = pct >= 80 ? `Elite for ${divShort} ${bm.label}` : pct >= 60 ? `Solid for ${divShort} ${bm.label}` : pct >= 40 ? `Below avg for ${divShort} ${bm.label}` : 'Needs significant improvement';
      totalPct += pct;
      count++;
      details.push({ label: name, value: `${value}${unit}`, grade, pct: Math.round(pct), note, positive: pct >= 50, benchmark: `${divKey} ${bm.label}: ${min}–${max}${unit}` });
    }

    gradeMetric(heightInches, bm.height, 'Height',             '"',    false);
    gradeMetric(weight,       bm.weight, 'Weight',             ' lbs', false);
    gradeMetric(forty,        bm.forty,  '40-Yard Dash',       's',    true);
    gradeMetric(shuttle,      bm.shuttle,'Shuttle',            's',    true);
    gradeMetric(bench,        bm.bench,  'Bench Press (225)',  ' reps',false);
    gradeMetric(vert,         bm.vert,   'Vertical Jump',      '"',    false);
    gradeMetric(broad,        bm.broad,  'Broad Jump',         '"',    false);

    const score = count > 0 ? Math.round(totalPct / count) : 0;
    const grade = count === 0 ? '?' : scoreToGrade(score);
    return { grade, score, details, missing_data: missing };
  }

  // --- Academic Assessment for a given division ---
  function genAcademic(divKey) {
    const details = [];
    let score = 0;
    let eligible = false;
    let eligibilityNote = '';

    if (divKey === 'D1-FBS' || divKey === 'D1-FCS') {
      // GPA (D1 min: 2.3)
      if      (gpa >= 3.75) { score += 35; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A+', note: 'Exceptional — academic scholarship candidate' }); }
      else if (gpa >= 3.5)  { score += 30; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A',  note: 'Strong academic profile for D1' }); }
      else if (gpa >= 3.0)  { score += 24; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B+', note: 'Solid GPA — above D1 minimum' }); }
      else if (gpa >= 2.7)  { score += 18; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B',  note: 'Meets D1 eligibility with test score support' }); }
      else if (gpa >= 2.3)  { score += 12; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C+', note: 'Meets D1 minimum (2.3 GPA required)' }); }
      else if (gpa >= 2.0)  { score += 6;  details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C',  note: 'Below D1 minimum — academic redshirt possible (2.0–2.299)' }); }
      else if (gpa > 0)     { score += 2;  details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'F',  note: 'Below D1 eligibility minimum (2.3 GPA required)' }); }
      else                  {              details.push({ label: 'GPA', value: 'Not provided',  grade: '?', note: 'Enter GPA in your profile' }); }

      // Test Score (D1 sliding scale min: 21 ACT / 1010 SAT)
      if (act > 0 || sat > 0) {
        const tLabel = act > 0 ? `ACT: ${act}` : `SAT: ${sat}`;
        if      (act >= 32 || sat >= 1480) { score += 35; details.push({ label: 'Test Score', value: tLabel, grade: 'A+', note: 'Elite test score for D1 — opens premium scholarship options' }); }
        else if (act >= 28 || sat >= 1310) { score += 28; details.push({ label: 'Test Score', value: tLabel, grade: 'A',  note: 'Excellent — well above D1 requirements' }); }
        else if (act >= 24 || sat >= 1160) { score += 22; details.push({ label: 'Test Score', value: tLabel, grade: 'B',  note: 'Good — meets D1 with standard GPA' }); }
        else if (act >= 21 || sat >= 1010) { score += 15; details.push({ label: 'Test Score', value: tLabel, grade: 'C+', note: 'Meets D1 sliding scale minimum (21 ACT / 1010 SAT)' }); }
        else if (act >= 18 || sat >= 860)  { score += 8;  details.push({ label: 'Test Score', value: tLabel, grade: 'C',  note: 'Below D1 minimum — need 21 ACT / 1010 SAT for eligibility' }); }
        else                               { score += 2;  details.push({ label: 'Test Score', value: tLabel, grade: 'F',  note: 'Below D1 test score requirements' }); }
      } else {
        details.push({ label: 'Test Score', value: 'Not provided', grade: '?', note: 'ACT/SAT required for D1 — target 21 ACT / 1010 SAT' });
      }

      // Core courses (D1 requires 16)
      if (coreCourses > 0) {
        if      (coreCourses >= 16) { score += 20; details.push({ label: 'Core Courses', value: `${coreCourses}/16`, grade: 'A+', note: 'Meets NCAA D1 16-core requirement ✅' }); }
        else if (coreCourses >= 12) { score += 12; details.push({ label: 'Core Courses', value: `${coreCourses}/16`, grade: 'C',  note: 'On track — need 16 total for D1 eligibility' }); }
        else if (coreCourses >= 8)  { score += 6;  details.push({ label: 'Core Courses', value: `${coreCourses}/16`, grade: 'D',  note: `Need ${16 - coreCourses} more core courses for D1 eligibility` }); }
        else                        { score += 2;  details.push({ label: 'Core Courses', value: `${coreCourses}/16`, grade: 'F',  note: 'Well below the 16 NCAA core course requirement' }); }
      } else {
        details.push({ label: 'Core Courses', value: 'Not provided', grade: '?', note: 'Track your completed NCAA core courses — 16 required for D1' });
      }

      eligible = gpa >= 2.3 && (act >= 21 || sat >= 1010) && coreCourses >= 16;
      const redshirt = !eligible && gpa >= 2.0 && gpa < 2.3 && (act >= 21 || sat >= 1010);
      eligibilityNote = eligible ? 'NCAA D1 Full Qualifier ✅' : redshirt ? 'Academic Redshirt Candidate' : 'Does Not Currently Meet D1 Standards';

    } else if (divKey === 'D2') {
      // GPA (D2 min: 2.2)
      if      (gpa >= 3.75) { score += 35; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A+', note: 'Exceptional academic profile for D2' }); }
      else if (gpa >= 3.5)  { score += 30; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A',  note: 'Strong GPA — well above D2 minimum' }); }
      else if (gpa >= 3.0)  { score += 25; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B+', note: 'Solid — strong for D2 eligibility' }); }
      else if (gpa >= 2.5)  { score += 20; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B',  note: 'Good — above D2 minimum (2.2)' }); }
      else if (gpa >= 2.2)  { score += 14; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C+', note: 'Meets D2 GPA minimum (2.2 required)' }); }
      else if (gpa >= 2.0)  { score += 8;  details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C',  note: 'Below D2 minimum — need 2.2 GPA' }); }
      else if (gpa > 0)     { score += 2;  details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'F',  note: 'Below D2 eligibility minimum (2.2 GPA required)' }); }
      else                  {              details.push({ label: 'GPA', value: 'Not provided',  grade: '?', note: 'Enter GPA in your profile' }); }

      // Test Score (D2 min: 19 ACT / 900 SAT)
      if (act > 0 || sat > 0) {
        const tLabel = act > 0 ? `ACT: ${act}` : `SAT: ${sat}`;
        if      (act >= 28 || sat >= 1310) { score += 35; details.push({ label: 'Test Score', value: tLabel, grade: 'A+', note: 'Excellent score for D2' }); }
        else if (act >= 24 || sat >= 1160) { score += 28; details.push({ label: 'Test Score', value: tLabel, grade: 'A',  note: 'Strong test score for D2' }); }
        else if (act >= 21 || sat >= 1010) { score += 22; details.push({ label: 'Test Score', value: tLabel, grade: 'B',  note: 'Solid — above D2 minimum' }); }
        else if (act >= 19 || sat >= 900)  { score += 15; details.push({ label: 'Test Score', value: tLabel, grade: 'C+', note: 'Meets D2 minimum (19 ACT / 900 SAT)' }); }
        else if (act >= 18 || sat >= 860)  { score += 8;  details.push({ label: 'Test Score', value: tLabel, grade: 'C',  note: 'Just below D2 minimum — need 19 ACT / 900 SAT' }); }
        else                               { score += 2;  details.push({ label: 'Test Score', value: tLabel, grade: 'F',  note: 'Below D2 test score minimum' }); }
      } else {
        details.push({ label: 'Test Score', value: 'Not provided', grade: '?', note: 'Enter ACT or SAT — 19 ACT / 900 SAT required for D2' });
      }

      // Core courses (D2 requires 16)
      if (coreCourses > 0) {
        if      (coreCourses >= 16) { score += 20; details.push({ label: 'Core Courses', value: `${coreCourses}/16`, grade: 'A+', note: 'Meets NCAA D2 16-core requirement ✅' }); }
        else if (coreCourses >= 12) { score += 12; details.push({ label: 'Core Courses', value: `${coreCourses}/16`, grade: 'C',  note: 'On track — need 16 total for D2 eligibility' }); }
        else                        { score += 4;  details.push({ label: 'Core Courses', value: `${coreCourses}/16`, grade: 'D',  note: `Need ${16 - coreCourses} more core courses for D2 eligibility` }); }
      } else {
        details.push({ label: 'Core Courses', value: 'Not provided', grade: '?', note: 'Track your completed NCAA core courses — 16 required for D2' });
      }

      eligible = gpa >= 2.2 && (act >= 19 || sat >= 900) && coreCourses >= 16;
      eligibilityNote = eligible ? 'NCAA D2 Eligible ✅' : 'Does Not Currently Meet D2 Standards';

    } else if (divKey === 'D3') {
      // D3: no test score requirement for athletics, GPA is primary weight
      if      (gpa >= 3.75) { score += 60; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A+', note: 'Exceptional — strong academic admission candidate for D3' }); }
      else if (gpa >= 3.5)  { score += 52; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A',  note: 'Very strong — opens academic merit aid at D3 schools' }); }
      else if (gpa >= 3.0)  { score += 42; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B+', note: 'Solid academic profile for D3 admission' }); }
      else if (gpa >= 2.5)  { score += 30; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B',  note: 'Good — meets most D3 admission requirements' }); }
      else if (gpa >= 2.0)  { score += 18; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C',  note: 'Meets basic D3 admission (2.0+ GPA typically required)' }); }
      else if (gpa > 0)     { score += 6;  details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'F',  note: 'Below typical D3 admission requirements (2.0+ GPA needed)' }); }
      else                  {              details.push({ label: 'GPA', value: 'Not provided',  grade: '?', note: 'Enter GPA in your profile' }); }

      // Class rank (helpful for D3 admission)
      if (classRank > 0 && classSize > 0) {
        const pctAbove = (100 - rankPct).toFixed(0);
        if      (rankPct >= 90) { score += 25; details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize}`, grade: 'A+', note: `Top ${pctAbove}% — outstanding for D3 admission` }); }
        else if (rankPct >= 75) { score += 20; details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize}`, grade: 'A',  note: `Top ${pctAbove}% — strong for D3 admission` }); }
        else if (rankPct >= 50) { score += 15; details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize}`, grade: 'B',  note: 'Top half — meets typical D3 admission expectations' }); }
        else                    { score += 5;  details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize}`, grade: 'D',  note: 'Below top half — some D3 schools may require higher standing' }); }
      } else {
        details.push({ label: 'Class Rank', value: 'Not provided', grade: '?', note: 'Enter class rank to strengthen your D3 admission profile' });
      }

      // Test scores: optional for D3 but noted if present
      if (act > 0 || sat > 0) {
        const tLabel = act > 0 ? `ACT: ${act}` : `SAT: ${sat}`;
        if      (act >= 28 || sat >= 1310) { score += 15; details.push({ label: 'Test Score', value: tLabel, grade: 'A',  note: 'Strong test score — not required for D3 but helps admission' }); }
        else if (act >= 24 || sat >= 1160) { score += 12; details.push({ label: 'Test Score', value: tLabel, grade: 'B',  note: 'Good score — strengthens D3 admission' }); }
        else if (act >= 18 || sat >= 860)  { score += 8;  details.push({ label: 'Test Score', value: tLabel, grade: 'C',  note: 'Test score optional for D3 — meets general admission standards' }); }
        else                               { score += 3;  details.push({ label: 'Test Score', value: tLabel, grade: 'D',  note: 'Low test score — retake recommended for D3 admission' }); }
      } else {
        details.push({ label: 'Test Score', value: 'Not provided', grade: '?', note: 'Optional for D3 — check individual school policies' });
      }

      eligible = gpa >= 2.0;
      eligibilityNote = 'D3: No NCAA Eligibility Center required. Meet individual school admission standards.';

    } else {
      // NAIA — 2-of-3 criteria
      let criteriaMet = 0;

      if (gpa >= 2.0) criteriaMet++;
      if      (gpa >= 3.75) { score += 35; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A+', note: 'Qualifies for academic exemption (3.75+)' }); }
      else if (gpa >= 3.5)  { score += 30; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'A',  note: 'Very strong academic profile' }); }
      else if (gpa >= 3.0)  { score += 25; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'B',  note: 'Solid — above NAIA minimum (2.0)' }); }
      else if (gpa >= 2.5)  { score += 18; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C+', note: 'Meets NAIA minimum but room to improve' }); }
      else if (gpa >= 2.0)  { score += 12; details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'C',  note: 'Barely meets NAIA 2.0 minimum' }); }
      else if (gpa > 0)     { score += 5;  details.push({ label: 'GPA', value: gpa.toFixed(2), grade: 'F',  note: 'Below NAIA minimum (2.0) — must improve' }); }
      else                  {              details.push({ label: 'GPA', value: 'Not provided',  grade: '?', note: 'Enter your GPA in your profile' }); }

      if (act >= 18 || sat >= 970) criteriaMet++;
      if (act > 0 || sat > 0) {
        const tLabel = act > 0 ? `ACT: ${act}` : `SAT: ${sat}`;
        if      (act >= 27 || sat >= 1280) { score += 35; details.push({ label: 'Test Score', value: tLabel, grade: 'A+', note: 'Qualifies for academic exemption — counts against team cap' }); }
        else if (act >= 24 || sat >= 1160) { score += 28; details.push({ label: 'Test Score', value: tLabel, grade: 'A',  note: 'Well above NAIA minimum' }); }
        else if (act >= 21 || sat >= 1060) { score += 22; details.push({ label: 'Test Score', value: tLabel, grade: 'B',  note: 'Solid — above minimum' }); }
        else if (act >= 18 || sat >= 970)  { score += 15; details.push({ label: 'Test Score', value: tLabel, grade: 'C',  note: 'Meets NAIA minimum (18 ACT / 970 SAT)' }); }
        else                               { score += 5;  details.push({ label: 'Test Score', value: tLabel, grade: 'F',  note: 'Below NAIA minimum — need 18 ACT or 970 SAT' }); }
      } else {
        details.push({ label: 'Test Score', value: 'Not provided', grade: '?', note: 'Enter ACT or SAT score in your profile' });
      }

      if (rankPct >= 50) criteriaMet++;
      if (classRank > 0 && classSize > 0) {
        const pctAbove = (100 - rankPct).toFixed(0);
        if      (rankPct >= 90) { score += 30; details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'A+', note: 'Top 10% — outstanding' }); }
        else if (rankPct >= 75) { score += 25; details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'A',  note: 'Top 25% — very strong' }); }
        else if (rankPct >= 50) { score += 18; details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'B',  note: 'Top 50% — meets NAIA requirement' }); }
        else                    { score += 8;  details.push({ label: 'Class Rank', value: `#${classRank} of ${classSize} (top ${pctAbove}%)`, grade: 'D',  note: 'Below top 50% — does not meet this NAIA criterion' }); }
      } else {
        details.push({ label: 'Class Rank', value: 'Not provided', grade: '?', note: 'Enter class rank and class size in your profile' });
      }

      eligible = criteriaMet >= 2;
      eligibilityNote = eligible
        ? `NAIA Eligible ✅ (${criteriaMet}/3 criteria met)`
        : `Not Eligible (${criteriaMet}/3 criteria met — need 2 of 3)`;
    }

    score = Math.min(100, score);
    return { grade: scoreToGrade(score), score, details, eligible, eligibilityNote };
  }

  // --- Compute all divisions ---
  const DIVISIONS = ['D1-FBS', 'D1-FCS', 'D2', 'D3', 'NAIA'];
  const divisionsResult = {};
  const hasAcad = gpa > 0 || act > 0 || sat > 0;

  for (const div of DIVISIONS) {
    const academic = genAcademic(div);
    const physical = genPhysical(div);
    const hasPhys = physical.details.length > 0;
    let overallScore;
    if (hasAcad && hasPhys)  overallScore = Math.round(academic.score * 0.4 + physical.score * 0.6);
    else if (hasAcad)        overallScore = academic.score;
    else if (hasPhys)        overallScore = physical.score;
    else                     overallScore = 0;

    const overallGrade = overallScore === 0 ? '?' : scoreToGrade(overallScore);
    const overallSummary = `${p.name || 'Player'} grades as a ${overallGrade} prospect at the ${div} level. Academic: ${academic.grade}, Physical: ${physical.grade || '?'}.`;
    divisionsResult[div] = { academic, physical, overall: { grade: overallGrade, score: overallScore, summary: overallSummary } };
  }

  // --- Best Fit Logic ---
  // Competitive order: D1-FBS (highest) → D1-FCS → D2 → D3 → NAIA
  // Best fit = highest division where overall score >= 60 (B or better)
  const COMPETITIVE_ORDER = ['D1-FBS', 'D1-FCS', 'D2', 'D3', 'NAIA'];
  let bestFitDiv = null;
  for (const div of COMPETITIVE_ORDER) {
    if (divisionsResult[div].overall.score >= 60) { bestFitDiv = div; break; }
  }
  if (!bestFitDiv) {
    for (const div of COMPETITIVE_ORDER) {
      if (divisionsResult[div].overall.score >= 45) { bestFitDiv = div; break; }
    }
  }
  if (!bestFitDiv) bestFitDiv = 'NAIA';

  const rankings = DIVISIONS
    .map(div => ({ division: div, score: divisionsResult[div].overall.score, grade: divisionsResult[div].overall.grade }))
    .sort((a, b) => b.score - a.score);

  const bfData = divisionsResult[bestFitDiv];
  const bestFitReason = `Your academic and physical profile best matches ${bestFitDiv} competition level. You scored a ${bfData.overall.grade} (${bfData.overall.score}/100) at this level — the highest division where you are a realistic competitive fit.`;

  // --- Profile Readiness ---
  const urls = p.highlight_urls;
  let ready = 0;
  if (p.name)      ready += 10;
  if (p.high_school) ready += 10;
  if (gpa > 0)     ready += 15;
  if (act > 0 || sat > 0) ready += 15;
  if (heightInches > 0) ready += 10;
  if (weight > 0)  ready += 10;
  if (p.position)  ready += 10;
  if (forty > 0)   ready += 5;
  if (bench > 0)   ready += 5;
  if (urls && ((Array.isArray(urls) && urls.length > 0) || (typeof urls === 'string' && urls !== '[]'))) ready += 10;
  const profileReadiness = Math.min(100, ready);

  // --- Recommendations ---
  const recommendations = [];
  if (gpa > 0 && gpa < 2.0) recommendations.push('Critical: Raise GPA above 2.0 — required for eligibility at any level');
  if (gpa > 0 && gpa < 2.3 && bestFitDiv !== 'NAIA' && bestFitDiv !== 'D3') recommendations.push('Raise GPA to 2.3+ to meet NCAA D1 minimum requirements');
  if ((act > 0 && act < 18) || (sat > 0 && sat < 860)) recommendations.push('Retake SAT/ACT to meet minimum eligibility requirements');
  if (coreCourses === 0) recommendations.push('Track your NCAA core courses completed — 16 required for D1 and D2 eligibility');
  const physMissing = divisionsResult['NAIA'].physical.missing_data;
  if (physMissing.length > 0) recommendations.push('Complete your physical profile: ' + physMissing.join(', '));
  if (!urls || (Array.isArray(urls) ? urls.length === 0 : urls === '[]')) recommendations.push('Upload a highlight film — essential for recruiting at all levels');

  return {
    name: p.name || 'Player',
    position: p.position || 'Unknown',
    profile_readiness: profileReadiness,
    divisions: divisionsResult,
    bestFit: {
      division: bestFitDiv,
      score: bfData.overall.score,
      grade: bfData.overall.grade,
      reason: bestFitReason,
      rankings,
    },
    recommendations,
  };
}

// --- CHECKLIST ---
app.get('/api/checklist', authMiddleware, (req, res) => {
  res.json(db.prepare('SELECT * FROM checklist WHERE user_id = ? ORDER BY sort_order').all(req.user.id));
});

app.put('/api/checklist/:id', authMiddleware, (req, res) => {
  const { completed, due_date, title, description } = req.body;
  // Verify ownership
  const item = db.prepare('SELECT * FROM checklist WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  db.prepare(`
    UPDATE checklist SET
      completed=COALESCE(?,completed),
      due_date=COALESCE(?,due_date),
      title=COALESCE(?,title),
      description=COALESCE(?,description)
    WHERE id=? AND user_id=?
  `).run(
    completed !== undefined ? (completed ? 1 : 0) : null,
    due_date !== undefined ? due_date : null,
    title !== undefined ? title : null,
    description !== undefined ? description : null,
    req.params.id, req.user.id
  );
  const updated = db.prepare('SELECT * FROM checklist WHERE id=?').get(req.params.id);
  io.to(`user:${req.user.id}`).emit('checklist:updated', updated);
  res.json(updated);
});

// --- CONTACTS ---
app.get('/api/contacts', authMiddleware, (req, res) => {
  res.json(db.prepare('SELECT * FROM contacts WHERE user_id = ? ORDER BY date_contacted DESC, created_at DESC').all(req.user.id));
});

app.post('/api/contacts', authMiddleware, (req, res) => {
  const { school_id, school_name, coach_name, coach_title, date_contacted, method, status, notes } = req.body;
  if (!school_name || !coach_name) return res.status(400).json({ error: 'school_name and coach_name required' });
  const result = db.prepare(`
    INSERT INTO contacts (user_id, school_id, school_name, coach_name, coach_title, date_contacted, method, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, school_id || null, school_name, coach_name, coach_title || '', date_contacted || '', method || 'email', status || 'sent', notes || '');
  const contact = db.prepare('SELECT * FROM contacts WHERE id=?').get(result.lastInsertRowid);
  io.to(`user:${req.user.id}`).emit('contact:created', contact);
  res.json(contact);
});

app.put('/api/contacts/:id', authMiddleware, (req, res) => {
  const contact = db.prepare('SELECT * FROM contacts WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!contact) return res.status(404).json({ error: 'Not found' });
  const { school_name, coach_name, coach_title, date_contacted, method, status, notes } = req.body;
  db.prepare(`
    UPDATE contacts SET
      school_name=COALESCE(?,school_name), coach_name=COALESCE(?,coach_name),
      coach_title=COALESCE(?,coach_title), date_contacted=COALESCE(?,date_contacted),
      method=COALESCE(?,method), status=COALESCE(?,status), notes=COALESCE(?,notes),
      updated_at=datetime('now')
    WHERE id=? AND user_id=?
  `).run(school_name, coach_name, coach_title, date_contacted, method, status, notes, req.params.id, req.user.id);
  const updated = db.prepare('SELECT * FROM contacts WHERE id=?').get(req.params.id);
  io.to(`user:${req.user.id}`).emit('contact:updated', updated);
  res.json(updated);
});

app.delete('/api/contacts/:id', authMiddleware, (req, res) => {
  const contact = db.prepare('SELECT * FROM contacts WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!contact) return res.status(404).json({ error: 'Not found' });
  db.prepare('DELETE FROM contacts WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  io.to(`user:${req.user.id}`).emit('contact:deleted', { id: parseInt(req.params.id) });
  res.json({ deleted: true });
});

// --- ELIGIBILITY ---
app.post('/api/eligibility', authMiddleware, (req, res) => {
  const { gpa, act_score, sat_score, class_rank, class_size } = req.body;
  const g = parseFloat(gpa) || 0;
  const act = parseInt(act_score) || 0;
  const sat = parseInt(sat_score) || 0;
  const rank = parseInt(class_rank) || 0;
  const size = parseInt(class_size) || 0;

  const meetsGPA = g >= 2.0;
  const meetsACT = act >= 18;
  const meetsSAT = sat >= 860;
  const classRankPct = size > 0 ? ((size - rank) / size) * 100 : 0;
  const meetsRank = classRankPct >= 50;
  const meetsTest = meetsACT || meetsSAT;

  const criteria = [
    { name: 'GPA (2.0+)', met: meetsGPA, value: g.toFixed(2), threshold: '2.0' },
    { name: 'ACT (18+)', met: meetsACT, value: act || 'Not set', threshold: '18' },
    { name: 'SAT (860+)', met: meetsSAT, value: sat || 'Not set', threshold: '860' },
    { name: 'Class Rank (Top 50%)', met: meetsRank, value: size > 0 ? `${classRankPct.toFixed(1)}%ile` : 'Not set', threshold: 'Top 50%' },
  ];

  const bucketsMet = [meetsGPA, meetsTest, meetsRank].filter(Boolean).length;
  const eligible = bucketsMet >= 2;
  const academicExemption = act >= 27 || sat >= 1280 || g >= 3.75;

  let scholarshipRange = 'Walk-on Likely';
  if (eligible && (act >= 24 || sat >= 1160 || g >= 3.0)) scholarshipRange = 'Partial Scholarship';
  if (eligible && (act >= 27 || sat >= 1280 || g >= 3.5)) scholarshipRange = 'Full Scholarship Possible';
  if (!eligible) scholarshipRange = 'Not Currently Eligible';

  const recommendations = [];
  if (!meetsGPA) recommendations.push('Bring GPA above 2.0 to meet academic eligibility threshold');
  if (!meetsTest) {
    if (act < 18) recommendations.push(`Raise ACT score by ${18 - act} points (currently ${act || 'not taken'})`);
    if (sat < 860) recommendations.push(`Raise SAT score by ${860 - sat} points (currently ${sat || 'not taken'})`);
  }
  if (!meetsRank && size > 0) recommendations.push(`Class rank currently in ${classRankPct.toFixed(1)}th percentile — needs to be top 50%`);
  if (eligible && !academicExemption) recommendations.push('Score 27+ ACT or 1280+ SAT or 3.75 GPA to earn academic exemption');
  if (eligible && recommendations.length === 0) recommendations.push("You're on track! Keep grades up and prepare your highlight film.");

  res.json({ eligible, bucketsMet, criteria, academicExemption, scholarshipRange, classRankPercentile: classRankPct, recommendations });
});

// --- DASHBOARD (player) ---
app.get('/api/dashboard', authMiddleware, (req, res) => {
  const userId = req.user.id;
  const profile = db.prepare('SELECT * FROM profile WHERE user_id = ?').get(userId);
  const savedCount = db.prepare('SELECT COUNT(*) as c FROM saved_schools WHERE user_id = ?').get(userId).c;
  const contactedCount = db.prepare('SELECT COUNT(*) as c FROM contacts WHERE user_id = ?').get(userId).c;
  const checklistItems = db.prepare('SELECT * FROM checklist WHERE user_id = ? ORDER BY sort_order').all(userId);
  const completedCount = checklistItems.filter(i => i.completed).length;
  const totalItems = checklistItems.length;

  const fields = ['high_school', 'grad_year', 'city', 'state', 'gpa', 'position', 'height_ft', 'weight', 'forty_yard', 'act_score'];
  let filledCount = 0;
  if (profile) {
    fields.forEach(f => {
      const v = profile[f];
      if (v && v !== 0 && v !== '0' && v !== '') filledCount++;
    });
  }
  const profileCompletion = Math.round((filledCount / fields.length) * 100);

  const pros = db.prepare("SELECT * FROM pros_cons WHERE user_id = ? AND side='pro' ORDER BY sort_order").all(userId);
  const cons = db.prepare("SELECT * FROM pros_cons WHERE user_id = ? AND side='con' ORDER BY sort_order").all(userId);

  res.json({
    profileCompletion,
    profileName: profile ? profile.name : req.user.name,
    profilePosition: profile ? profile.position : '',
    savedSchools: savedCount,
    schoolsContacted: contactedCount,
    checklistProgress: { completed: completedCount, total: totalItems },
    recentChecklist: checklistItems.slice(0, 5),
    pros,
    cons
  });
});

// --- PROS/CONS ---
app.get('/api/pros-cons', authMiddleware, (req, res) => {
  const pros = db.prepare("SELECT * FROM pros_cons WHERE user_id = ? AND side='pro' ORDER BY sort_order").all(req.user.id);
  const cons = db.prepare("SELECT * FROM pros_cons WHERE user_id = ? AND side='con' ORDER BY sort_order").all(req.user.id);
  res.json({ pros, cons });
});

app.post('/api/pros-cons', authMiddleware, (req, res) => {
  const { side, text } = req.body;
  if (!['pro', 'con'].includes(side) || !text) return res.status(400).json({ error: 'Invalid' });
  const maxOrder = db.prepare("SELECT MAX(sort_order) as m FROM pros_cons WHERE user_id = ? AND side=?").get(req.user.id, side).m || 0;
  const result = db.prepare('INSERT INTO pros_cons (user_id, side, text, sort_order) VALUES (?,?,?,?)').run(req.user.id, side, text, maxOrder + 1);
  res.json(db.prepare('SELECT * FROM pros_cons WHERE id=?').get(result.lastInsertRowid));
});

app.delete('/api/pros-cons/:id', authMiddleware, (req, res) => {
  const item = db.prepare('SELECT * FROM pros_cons WHERE id=? AND user_id=?').get(req.params.id, req.user.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  db.prepare('DELETE FROM pros_cons WHERE id=? AND user_id=?').run(req.params.id, req.user.id);
  res.json({ deleted: true });
});

// ==============================
// COACH ROUTES
// ==============================

// Team Dashboard — all players overview
app.get('/api/coach/team', authMiddleware, coachOnly, (req, res) => {
  const players = db.prepare("SELECT id, email, name, position, grad_year, created_at FROM users WHERE role = 'player' ORDER BY name").all();

  const result = players.map(player => {
    const profile = db.prepare('SELECT * FROM profile WHERE user_id = ?').get(player.id);
    const savedCount = db.prepare('SELECT COUNT(*) as c FROM saved_schools WHERE user_id = ?').get(player.id).c;
    const contactsCount = db.prepare('SELECT COUNT(*) as c FROM contacts WHERE user_id = ?').get(player.id).c;
    const checklistItems = db.prepare('SELECT * FROM checklist WHERE user_id = ?').all(player.id);
    const completedCount = checklistItems.filter(i => i.completed).length;

    // Profile completion
    const fields = ['high_school', 'grad_year', 'city', 'state', 'gpa', 'position', 'height_ft', 'weight', 'forty_yard', 'act_score'];
    let filledCount = 0;
    if (profile) {
      fields.forEach(f => {
        const v = profile[f];
        if (v && v !== 0 && v !== '0' && v !== '') filledCount++;
      });
    }
    const profileCompletion = Math.round((filledCount / fields.length) * 100);

    // Eligibility check
    let eligible = false;
    if (profile) {
      const g = profile.gpa || 0;
      const act = profile.act_score || 0;
      const sat = profile.sat_score || 0;
      const rank = profile.class_rank || 0;
      const size = profile.class_size || 0;
      const meetsGPA = g >= 2.0;
      const meetsTest = act >= 18 || sat >= 860;
      const classRankPct = size > 0 ? ((size - rank) / size) * 100 : 0;
      const meetsRank = classRankPct >= 50;
      eligible = [meetsGPA, meetsTest, meetsRank].filter(Boolean).length >= 2;
    }

    return {
      id: player.id,
      email: player.email,
      name: player.name,
      position: profile?.position || player.position || '—',
      grad_year: profile?.grad_year || player.grad_year || '—',
      gpa: profile?.gpa || 0,
      profileCompletion,
      savedSchools: savedCount,
      contactsMade: contactsCount,
      checklistProgress: { completed: completedCount, total: checklistItems.length },
      eligible,
    };
  });

  res.json({ players: result, total: result.length });
});

// Coach — full player detail view
app.get('/api/coach/player/:id', authMiddleware, coachOnly, (req, res) => {
  const playerId = parseInt(req.params.id);
  const user = db.prepare("SELECT id, email, name, role, position, grad_year, created_at FROM users WHERE id = ? AND role = 'player'").get(playerId);
  if (!user) return res.status(404).json({ error: 'Player not found' });

  const profile = db.prepare('SELECT * FROM profile WHERE user_id = ?').get(playerId);
  if (profile) {
    try { profile.highlight_urls = JSON.parse(profile.highlight_urls); } catch { profile.highlight_urls = []; }
  }

  const savedSchools = db.prepare(`
    SELECT s.*, ss.saved_at FROM saved_schools ss
    JOIN schools s ON ss.school_id = s.id
    WHERE ss.user_id = ? ORDER BY ss.saved_at DESC
  `).all(playerId);

  const contacts = db.prepare('SELECT * FROM contacts WHERE user_id = ? ORDER BY date_contacted DESC, created_at DESC').all(playerId);
  const checklist = db.prepare('SELECT * FROM checklist WHERE user_id = ? ORDER BY sort_order').all(playerId);
  const assessment = profile ? generateAssessment(profile) : null;
  const multiAssessment = profile ? generateMultiDivisionAssessment(profile) : null;

  const fields = ['high_school', 'grad_year', 'city', 'state', 'gpa', 'position', 'height_ft', 'weight', 'forty_yard', 'act_score'];
  let filledCount = 0;
  if (profile) fields.forEach(f => { const v = profile[f]; if (v && v !== 0 && v !== '0' && v !== '') filledCount++; });
  const profileCompletion = Math.round((filledCount / fields.length) * 100);

  res.json({ user, profile, savedSchools, contacts, checklist, assessment, multiAssessment, profileCompletion });
});

// Coach — team stats
app.get('/api/coach/stats', authMiddleware, coachOnly, (req, res) => {
  const players = db.prepare("SELECT id FROM users WHERE role = 'player'").all();
  const playerIds = players.map(p => p.id);

  if (playerIds.length === 0) {
    return res.json({
      totalPlayers: 0, avgGpa: 0, positionBreakdown: {},
      eligibilityBreakdown: { eligible: 0, notEligible: 0, unknown: 0 },
      topSavedSchools: [], gradYearBreakdown: {}
    });
  }

  const profiles = db.prepare(`SELECT * FROM profile WHERE user_id IN (${playerIds.join(',')})`).all();
  const gpas = profiles.filter(p => p.gpa > 0).map(p => p.gpa);
  const avgGpa = gpas.length > 0 ? (gpas.reduce((a, b) => a + b, 0) / gpas.length).toFixed(2) : 0;

  const positionBreakdown = {};
  profiles.forEach(p => {
    const pos = p.position || 'Unknown';
    positionBreakdown[pos] = (positionBreakdown[pos] || 0) + 1;
  });

  const eligibilityBreakdown = { eligible: 0, notEligible: 0, unknown: 0 };
  profiles.forEach(p => {
    const g = p.gpa || 0;
    const act = p.act_score || 0;
    const sat = p.sat_score || 0;
    const rank = p.class_rank || 0;
    const size = p.class_size || 0;
    if (g === 0 && act === 0 && sat === 0) { eligibilityBreakdown.unknown++; return; }
    const meetsGPA = g >= 2.0;
    const meetsTest = act >= 18 || sat >= 860;
    const classRankPct = size > 0 ? ((size - rank) / size) * 100 : 0;
    const meetsRank = classRankPct >= 50;
    const elig = [meetsGPA, meetsTest, meetsRank].filter(Boolean).length >= 2;
    if (elig) eligibilityBreakdown.eligible++;
    else eligibilityBreakdown.notEligible++;
  });

  // Top saved schools across all players
  const savedRows = db.prepare(`
    SELECT school_id, COUNT(*) as save_count FROM saved_schools
    WHERE user_id IN (${playerIds.join(',')})
    GROUP BY school_id ORDER BY save_count DESC LIMIT 10
  `).all();
  const topSavedSchools = savedRows.map(row => {
    const school = db.prepare('SELECT name, division, conference FROM schools WHERE id = ?').get(row.school_id);
    return { ...school, save_count: row.save_count };
  });

  // Grad year breakdown
  const gradYearBreakdown = {};
  profiles.forEach(p => {
    const yr = p.grad_year || 'Unknown';
    gradYearBreakdown[yr] = (gradYearBreakdown[yr] || 0) + 1;
  });

  res.json({
    totalPlayers: playerIds.length,
    avgGpa: parseFloat(avgGpa),
    positionBreakdown,
    eligibilityBreakdown,
    topSavedSchools,
    gradYearBreakdown
  });
});

// ==============================
// SOCKET.IO
// ==============================
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join', (userId) => {
    socket.join(`user:${userId}`);
    console.log(`Socket ${socket.id} joined user:${userId}`);
  });

  socket.on('join:coach', () => {
    socket.join('coaches');
    console.log(`Coach socket ${socket.id} joined coaches room`);
  });

  socket.on('disconnect', () => console.log('Client disconnected:', socket.id));
});

const PORT = process.env.PORT || 3025;
server.listen(PORT, () => {
  console.log(`🏈 Mater Dei Catholic Crusaders — Recruiting Hub backend running on port ${PORT}`);
});

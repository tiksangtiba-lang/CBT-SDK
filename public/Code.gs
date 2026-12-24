/**
 * ============================================================================
 * CBT SUMATIF SD — Google Apps Script Backend (Code.gs)
 * ============================================================================
 * Cara Pasang di Spreadsheet yang Sudah Anda Miliki:
 * 1. Buka Google Spreadsheet Anda → menu Extensions → Apps Script.
 * 2. Hapus isi editor, tempel seluruh kode file ini, lalu klik Save.
 * 3. (Opsional) Jika tidak ingin memakai spreadsheet aktif, isi Script Property
 *    SPREADSHEET_ID di Project Settings → Script Properties.
 * 4. (Opsional keamanan ekstra) Tambahkan Script Property SHARED_SECRET yang
 *    nilainya sama dengan GAS_SHARED_SECRET di aplikasi / Vercel.
 * 5. Pilih fungsi `setupSheets` di toolbar atas lalu klik Run (beri izin sekali).
 *    Tab yang belum ada akan dibuat otomatis tanpa menghapus tab lama Anda!
 * 6. Klik Deploy → New deployment → pilih Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 7. Salin Web app URL (berakhiran /exec) ke GAS_WEB_APP_URL di .env / Secrets.
 * ============================================================================
 */

var SCHEMAS = {
  schools: ['id', 'name', 'tagline', 'npsn', 'address', 'city', 'principalName', 'logoUrl', 'academicYear', 'semester', 'maintenanceMode', 'updatedAt'],
  classes: ['id', 'name', 'gradeLevel', 'homeroomTeacher', 'academicYear', 'capacity', 'updatedAt'],
  subjects: ['id', 'code', 'name', 'description', 'color'],
  users: ['id', 'fullName', 'nip', 'email', 'role', 'subjectNamesJson', 'classNamesJson', 'active', 'passwordHash', 'passwordSalt', 'createdAt', 'updatedAt'],
  students: ['id', 'nis', 'nisn', 'fullName', 'classId', 'className', 'absen', 'gender', 'academicYear', 'active', 'passwordHash', 'passwordSalt', 'createdAt', 'updatedAt'],
  questions: ['id', 'subjectId', 'subjectName', 'classLevel', 'semester', 'academicYear', 'chapter', 'type', 'prompt', 'imageUrl', 'optionsJson', 'matchingLeftJson', 'matchingRightJson', 'weight', 'difficulty', 'status', 'createdByUid', 'createdByName', 'updatedAt'],
  question_keys: ['questionId', 'correctAnswer', 'correctAnswersJson', 'matchingMapJson', 'explanation', 'updatedByUid', 'updatedAt'],
  exams: ['id', 'title', 'assessmentType', 'subjectId', 'subjectName', 'classIdsJson', 'classNamesJson', 'semester', 'academicYear', 'examDate', 'startTime', 'endTime', 'durationMinutes', 'questionCount', 'kkm', 'instructions', 'status', 'shuffleQuestions', 'shuffleOptions', 'showScoreImmediately', 'showExplanation', 'maxAttempts', 'hasEssay', 'tokenRequired', 'createdByUid', 'createdByName', 'updatedAt'],
  exam_secrets: ['examId', 'tokenCode', 'updatedAt'],
  exam_items: ['id', 'examId', 'questionId', 'orderIndex', 'type', 'prompt', 'imageUrl', 'optionsJson', 'matchingLeftJson', 'matchingRightJson', 'weight', 'difficulty'],
  exam_attempts: ['id', 'examId', 'examTitle', 'studentId', 'studentNis', 'studentName', 'classId', 'className', 'ownerUid', 'status', 'startedAt', 'endsAt', 'submittedAt', 'extraMinutes', 'answeredCount', 'totalQuestions', 'lastActivityAt', 'questionOrderJson'],
  student_answers: ['id', 'attemptId', 'questionId', 'value', 'doubtful', 'manualScore', 'manualFeedback', 'gradedByUid', 'updatedAt'],
  exam_results: ['id', 'examId', 'examTitle', 'attemptId', 'studentId', 'studentNis', 'studentName', 'classId', 'className', 'subjectId', 'subjectName', 'semester', 'academicYear', 'ownerUid', 'correctCount', 'wrongCount', 'unansweredCount', 'rawScore', 'maxScore', 'finalScore', 'kkm', 'isPassed', 'isFinal', 'published', 'essayPending', 'gradedAt'],
  announcements: ['id', 'title', 'content', 'targetRole', 'createdByName', 'createdAt'],
  audit_logs: ['id', 'actorUid', 'actorName', 'actorRole', 'action', 'target', 'details', 'createdAt'],
};

var TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var customId = props.getProperty('SPREADSHEET_ID');
  if (customId && customId.trim() !== '') {
    return SpreadsheetApp.openById(customId.trim());
  }
  return SpreadsheetApp.getActiveSpreadsheet();
}

/**
 * Jalankan fungsi ini sekali secara manual untuk membuat tab & header yang belum ada.
 * AMAN: Tidak menghapus atau menimpa tab maupun data lama yang sudah ada.
 */
function setupSheets() {
  var ss = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    var sh = ss.getSheetByName(sheetName);
    var headers = SCHEMAS[sheetName];
    if (!sh) {
      sh = ss.insertSheet(sheetName);
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#1D4ED8').setFontColor('#FFFFFF');
      sh.setFrozenRows(1);
    } else if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
      sh.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
  });
  return { ok: true, message: 'Semua sheet CBT berhasil disiapkan.' };
}

function getSheet_(name) {
  var ss = getSpreadsheet_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    setupSheets();
    sh = ss.getSheetByName(name);
  }
  return sh;
}

function readAll_(name) {
  var sh = getSheet_(name);
  var lastRow = sh.getLastRow();
  var headers = SCHEMAS[name];
  if (lastRow <= 1) return [];
  var values = sh.getRange(2, 1, lastRow - 1, headers.length).getValues();
  return values.map(function (row) {
    var obj = {};
    for (var i = 0; i < headers.length; i++) {
      var val = row[i];
      obj[headers[i]] = val === undefined || val === null ? '' : val;
    }
    return obj;
  });
}

function upsertRow_(name, keyCol, obj) {
  var sh = getSheet_(name);
  var headers = SCHEMAS[name];
  var keyVal = String(obj[keyCol] || '');
  var lastRow = sh.getLastRow();
  var keyIdx = headers.indexOf(keyCol);
  var targetRow = -1;
  if (lastRow > 1 && keyIdx >= 0) {
    var keys = sh.getRange(2, keyIdx + 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < keys.length; i++) {
      if (String(keys[i][0]) === keyVal) {
        targetRow = i + 2;
        break;
      }
    }
  }
  var rowData = headers.map(function (h) {
    var v = obj[h];
    if (v === undefined || v === null) return '';
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v;
    return String(v);
  });
  if (targetRow > 0) {
    sh.getRange(targetRow, 1, 1, headers.length).setValues([rowData]);
  } else {
    sh.appendRow(rowData);
  }
  invalidateCache_(name);
}

function deleteRowByKey_(name, keyCol, keyVal) {
  var sh = getSheet_(name);
  var headers = SCHEMAS[name];
  var keyIdx = headers.indexOf(keyCol);
  var lastRow = sh.getLastRow();
  if (lastRow <= 1 || keyIdx < 0) return false;
  var keys = sh.getRange(2, keyIdx + 1, lastRow - 1, 1).getValues();
  for (var i = keys.length - 1; i >= 0; i--) {
    if (String(keys[i][0]) === String(keyVal)) {
      sh.deleteRow(i + 2);
      invalidateCache_(name);
      return true;
    }
  }
  return false;
}

function invalidateCache_(name) {
  try {
    var cache = CacheService.getScriptCache();
    cache.remove('tbl_' + name);
  } catch (e) {}
}

function readCached_(name, ttlSec) {
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get('tbl_' + name);
    if (cached) return JSON.parse(cached);
    var rows = readAll_(name);
    var raw = JSON.stringify(rows);
    if (raw.length < 95000) {
      cache.put('tbl_' + name, raw, ttlSec || 60);
    }
    return rows;
  } catch (e) {
    return readAll_(name);
  }
}

function parseJsonSafe_(val, fallback) {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try { return JSON.parse(String(val)); } catch (e) { return fallback; }
}

function toBool_(v) {
  return v === true || v === 'true' || v === 'TRUE' || v === 1 || v === '1';
}

function genId_(prefix) {
  return prefix + '_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
}

function genSalt_() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 16);
}

function hashPassword_(plain, salt) {
  var raw = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + ':' + String(plain) + ':cbt_sumatif_sd_gas_v1',
    Utilities.Charset.UTF_8
  );
  return raw.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function timingSafeEq_(a, b) {
  a = String(a || '');
  b = String(b || '');
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function getSigningSecret_() {
  var props = PropertiesService.getScriptProperties();
  var secret = props.getProperty('SESSION_SIGNING_SECRET');
  if (!secret) {
    secret = Utilities.getUuid() + Utilities.getUuid();
    props.setProperty('SESSION_SIGNING_SECRET', secret);
  }
  return secret;
}

function signToken_(payloadObj) {
  payloadObj.exp = Date.now() + TOKEN_TTL_MS;
  var b64 = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  var sigBytes = Utilities.computeHmacSha256Signature(b64, getSigningSecret_());
  var sig = Utilities.base64EncodeWebSafe(sigBytes);
  return b64 + '.' + sig;
}

function verifyToken_(token) {
  if (!token || typeof token !== 'string') return null;
  var parts = token.split('.');
  if (parts.length !== 2) return null;
  var expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[0], getSigningSecret_())
  );
  if (!timingSafeEq_(parts[1], expectedSig)) return null;
  try {
    var payload = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
    if (!payload.exp || Date.now() > Number(payload.exp)) return null;
    return payload;
  } catch (e) {
    return null;
  }
}

function logAudit_(actorName, actorRole, actorUid, action, target, details) {
  upsertRow_('audit_logs', 'id', {
    id: genId_('log'),
    actorUid: actorUid || 'system',
    actorName: String(actorName || 'System').slice(0, 120),
    actorRole: String(actorRole || 'admin'),
    action: String(action).slice(0, 80),
    target: String(target || '').slice(0, 160),
    details: String(details || '').slice(0, 400),
    createdAt: new Date().toISOString(),
  });
}

function mapSchool_(row) {
  if (!row) {
    return {
      name: 'SDK Sang Timur Batu',
      tagline: 'Sistem Penilaian Digital Sekolah Dasar',
      npsn: '20539422',
      address: 'Jl. Panglima Sudirman No. 59 A, Ngaglik, Kota Batu',
      city: 'Kota Batu',
      principalName: 'Caecilia Winarni S.Pd., M.M.',
      logoUrl: '',
      academicYear: '2026/2027',
      semester: 'Genap',
      maintenanceMode: false,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    name: String(row.name || 'SDK Sang Timur Batu'),
    tagline: String(row.tagline || 'Sistem Penilaian Digital Sekolah Dasar'),
    npsn: String(row.npsn || '20539422'),
    address: String(row.address || 'Jl. Panglima Sudirman No. 59 A, Ngaglik, Kota Batu'),
    city: String(row.city || 'Kota Batu'),
    principalName: String(row.principalName || 'Caecilia Winarni S.Pd., M.M.'),
    logoUrl: String(row.logoUrl || ''),
    academicYear: String(row.academicYear || '2026/2027'),
    semester: row.semester === 'Genap' ? 'Genap' : 'Ganjil',
    maintenanceMode: toBool_(row.maintenanceMode),
    updatedAt: String(row.updatedAt || new Date().toISOString()),
  };
}

function sanitizeStudent_(s) {
  return {
    id: String(s.id),
    nis: String(s.nis),
    nisn: String(s.nisn || ''),
    fullName: String(s.fullName),
    classId: String(s.classId),
    className: String(s.className),
    absen: Number(s.absen || 1),
    gender: String(s.gender || ''),
    academicYear: String(s.academicYear || '2026/2027'),
    active: toBool_(s.active),
    createdAt: String(s.createdAt || ''),
    updatedAt: String(s.updatedAt || ''),
  };
}

function sanitizeUser_(u) {
  return {
    id: String(u.id),
    fullName: String(u.fullName),
    nip: String(u.nip || ''),
    email: String(u.email),
    role: u.role === 'admin' ? 'admin' : 'guru',
    subjectNames: parseJsonSafe_(u.subjectNamesJson, []),
    classNames: parseJsonSafe_(u.classNamesJson, []),
    active: toBool_(u.active),
    createdAt: String(u.createdAt || ''),
    updatedAt: String(u.updatedAt || ''),
  };
}

function mapQuestion_(q) {
  return {
    id: String(q.id),
    subjectId: String(q.subjectId),
    subjectName: String(q.subjectName),
    classLevel: Number(q.classLevel || 5),
    semester: q.semester === 'Genap' ? 'Genap' : 'Ganjil',
    academicYear: String(q.academicYear || '2026/2027'),
    chapter: String(q.chapter || ''),
    type: String(q.type || 'pg'),
    prompt: String(q.prompt || ''),
    imageUrl: String(q.imageUrl || ''),
    options: parseJsonSafe_(q.optionsJson, []),
    matchingLeft: parseJsonSafe_(q.matchingLeftJson, []),
    matchingRight: parseJsonSafe_(q.matchingRightJson, []),
    weight: Number(q.weight || 10),
    difficulty: String(q.difficulty || 'Sedang'),
    status: q.status === 'draft' ? 'draft' : 'published',
    createdByUid: String(q.createdByUid || ''),
    createdByName: String(q.createdByName || ''),
    updatedAt: String(q.updatedAt || ''),
  };
}

function formatSheetDate_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  var d = new Date(s);
  if (!isNaN(d.getTime())) {
    return Utilities.formatDate(d, Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  return s;
}

function formatSheetTime_(val, fallback) {
  if (!val) return fallback || '08:00';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, Session.getScriptTimeZone() || 'Asia/Jakarta', 'HH:mm');
  }
  var s = String(val).trim();
  var m = s.match(/(\d{1,2}):(\d{2})/);
  if (m) return ('0' + m[1]).slice(-2) + ':' + m[2];
  return fallback || '08:00';
}

function mapExam_(e) {
  return {
    id: String(e.id),
    title: String(e.title),
    assessmentType: String(e.assessmentType || 'Sumatif Tengah Semester'),
    subjectId: String(e.subjectId),
    subjectName: String(e.subjectName),
    classIds: parseJsonSafe_(e.classIdsJson, []),
    classNames: parseJsonSafe_(e.classNamesJson, []),
    semester: e.semester === 'Genap' ? 'Genap' : 'Ganjil',
    academicYear: String(e.academicYear || '2026/2027'),
    examDate: formatSheetDate_(e.examDate),
    startTime: formatSheetTime_(e.startTime, '08:00'),
    endTime: formatSheetTime_(e.endTime, '10:00'),
    durationMinutes: Number(e.durationMinutes || 60),
    questionCount: Number(e.questionCount || 0),
    kkm: Number(e.kkm || 75),
    instructions: String(e.instructions || ''),
    status: String(e.status || 'draft'),
    shuffleQuestions: toBool_(e.shuffleQuestions),
    shuffleOptions: toBool_(e.shuffleOptions),
    showScoreImmediately: toBool_(e.showScoreImmediately),
    showExplanation: toBool_(e.showExplanation),
    maxAttempts: Number(e.maxAttempts || 1),
    hasEssay: toBool_(e.hasEssay),
    tokenRequired: toBool_(e.tokenRequired),
    createdByUid: String(e.createdByUid || ''),
    createdByName: String(e.createdByName || ''),
    updatedAt: String(e.updatedAt || ''),
  };
}

function mapAttempt_(a) {
  return {
    id: String(a.id),
    examId: String(a.examId),
    examTitle: String(a.examTitle || ''),
    studentId: String(a.studentId),
    studentNis: String(a.studentNis || ''),
    studentName: String(a.studentName || ''),
    classId: String(a.classId || ''),
    className: String(a.className || ''),
    ownerUid: String(a.ownerUid || ''),
    status: String(a.status || 'berlangsung'),
    startedAt: String(a.startedAt || ''),
    endsAt: String(a.endsAt || ''),
    submittedAt: String(a.submittedAt || ''),
    extraMinutes: Number(a.extraMinutes || 0),
    answeredCount: Number(a.answeredCount || 0),
    totalQuestions: Number(a.totalQuestions || 0),
    lastActivityAt: String(a.lastActivityAt || ''),
    questionOrder: parseJsonSafe_(a.questionOrderJson, []),
  };
}

function mapResult_(r) {
  return {
    id: String(r.id),
    examId: String(r.examId),
    examTitle: String(r.examTitle || ''),
    attemptId: String(r.attemptId || ''),
    studentId: String(r.studentId || ''),
    studentNis: String(r.studentNis || ''),
    studentName: String(r.studentName || ''),
    classId: String(r.classId || ''),
    className: String(r.className || ''),
    subjectId: String(r.subjectId || ''),
    subjectName: String(r.subjectName || ''),
    semester: r.semester === 'Genap' ? 'Genap' : 'Ganjil',
    academicYear: String(r.academicYear || '2026/2027'),
    ownerUid: String(r.ownerUid || ''),
    correctCount: Number(r.correctCount || 0),
    wrongCount: Number(r.wrongCount || 0),
    unansweredCount: Number(r.unansweredCount || 0),
    rawScore: Number(r.rawScore || 0),
    maxScore: Number(r.maxScore || 100),
    finalScore: Number(r.finalScore || 0),
    kkm: Number(r.kkm || 75),
    isPassed: toBool_(r.isPassed),
    isFinal: toBool_(r.isFinal),
    published: toBool_(r.published),
    essayPending: toBool_(r.essayPending),
    gradedAt: String(r.gradedAt || ''),
  };
}

function scoreObjective_(item, key, answerVal) {
  if (!answerVal || !String(answerVal).trim()) return { earned: 0, isCorrect: false };
  if (item.type === 'uraian') return { earned: 0, isCorrect: null };
  if (!key) return { earned: 0, isCorrect: false };
  var val = String(answerVal).trim();
  if (item.type === 'pg' || item.type === 'benar_salah') {
    var ok = val.toUpperCase() === String(key.correctAnswer || '').trim().toUpperCase();
    return { earned: ok ? item.weight : 0, isCorrect: ok };
  }
  if (item.type === 'isian') {
    var accepted = String(key.correctAnswer || '').split('|').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
    var okIsian = accepted.indexOf(val.toLowerCase()) >= 0;
    return { earned: okIsian ? item.weight : 0, isCorrect: okIsian };
  }
  if (item.type === 'pg_kompleks') {
    var expected = parseJsonSafe_(key.correctAnswersJson, []).map(function (x) { return String(x).trim().toUpperCase(); }).sort();
    var got = val.split(',').map(function (x) { return x.trim().toUpperCase(); }).filter(Boolean).sort();
    var okPgK = expected.length > 0 && JSON.stringify(expected) === JSON.stringify(got);
    return { earned: okPgK ? item.weight : 0, isCorrect: okPgK };
  }
  if (item.type === 'menjodohkan') {
    var gotMap = parseJsonSafe_(val, {});
    var expMap = parseJsonSafe_(key.matchingMapJson, {});
    var keys = Object.keys(expMap);
    if (keys.length === 0) return { earned: 0, isCorrect: false };
    var matched = 0;
    keys.forEach(function (k) { if (gotMap[k] && gotMap[k] === expMap[k]) matched++; });
    return { earned: Number((item.weight * (matched / keys.length)).toFixed(2)), isCorrect: matched === keys.length };
  }
  return { earned: 0, isCorrect: false };
}

function gradeAttemptInternal_(attemptRow, statusOverride) {
  var examRow = readAll_('exams').filter(function (e) { return String(e.id) === String(attemptRow.examId); })[0];
  if (!examRow) throw new Error('Paket ujian tidak ditemukan.');
  var exam = mapExam_(examRow);
  var items = readAll_('exam_items').filter(function (i) { return String(i.examId) === exam.id; });
  var allKeys = readAll_('question_keys');
  var keyMap = {};
  allKeys.forEach(function (k) { keyMap[String(k.questionId)] = k; });
  var ansRows = readAll_('student_answers').filter(function (a) { return String(a.attemptId) === String(attemptRow.id); });
  var ansMap = {};
  ansRows.forEach(function (a) { ansMap[String(a.questionId)] = a; });

  var rawScore = 0;
  var maxScore = 0;
  var correctCount = 0;
  var wrongCount = 0;
  var unansweredCount = 0;
  var essayPending = false;

  items.forEach(function (it) {
    var w = Number(it.weight || 10);
    maxScore += w;
    var ans = ansMap[String(it.questionId)];
    var val = ans ? String(ans.value || '') : '';
    if (!val.trim()) {
      unansweredCount++;
      if (it.type === 'uraian' && (!ans || ans.manualScore === '' || ans.manualScore === undefined)) {
        essayPending = true;
      }
      return;
    }
    if (it.type === 'uraian') {
      if (ans && ans.manualScore !== '' && ans.manualScore !== undefined) {
        var ms = Number(ans.manualScore);
        rawScore += ms;
        if (ms >= w * 0.6) correctCount++; else wrongCount++;
      } else {
        essayPending = true;
      }
    } else {
      var res = scoreObjective_({ type: String(it.type), weight: w }, keyMap[String(it.questionId)], val);
      rawScore += res.earned;
      if (res.isCorrect) correctCount++; else wrongCount++;
    }
  });

  var finalScore = maxScore > 0 ? Number(((rawScore / maxScore) * 100).toFixed(1)) : 0;
  var isFinal = !essayPending;
  var now = new Date().toISOString();

  attemptRow.status = statusOverride || attemptRow.status || 'selesai';
  attemptRow.submittedAt = now;
  attemptRow.answeredCount = items.length - unansweredCount;
  attemptRow.lastActivityAt = now;
  upsertRow_('exam_attempts', 'id', attemptRow);

  var resultObj = {
    id: String(attemptRow.id),
    examId: exam.id,
    examTitle: exam.title,
    attemptId: String(attemptRow.id),
    studentId: String(attemptRow.studentId),
    studentNis: String(attemptRow.studentNis || ''),
    studentName: String(attemptRow.studentName),
    classId: String(attemptRow.classId),
    className: String(attemptRow.className || ''),
    subjectId: exam.subjectId,
    subjectName: exam.subjectName,
    semester: exam.semester,
    academicYear: exam.academicYear,
    ownerUid: String(attemptRow.ownerUid || ''),
    correctCount: correctCount,
    wrongCount: wrongCount,
    unansweredCount: unansweredCount,
    rawScore: Number(rawScore.toFixed(2)),
    maxScore: Number(maxScore.toFixed(2)),
    finalScore: finalScore,
    kkm: exam.kkm,
    isPassed: finalScore >= exam.kkm,
    isFinal: isFinal,
    published: Boolean(exam.showScoreImmediately && isFinal),
    essayPending: essayPending,
    gradedAt: now,
  };
  upsertRow_('exam_results', 'id', resultObj);
  return resultObj;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  return jsonOut_({
    ok: true,
    service: 'CBT SUMATIF SD — Google Apps Script API',
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents || '{}');
  } catch (err) {
    return jsonOut_({ ok: false, error: 'Format JSON tidak valid.' });
  }

  // Optional shared secret check
  var expectedSecret = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
  if (expectedSecret && expectedSecret.trim() !== '') {
    if (!timingSafeEq_(body.sharedSecret || '', expectedSecret.trim())) {
      return jsonOut_({ ok: false, error: 'Akses ditolak: shared secret tidak cocok.' });
    }
  }

  var action = String(body.action || '');
  var payload = body.payload || {};
  var token = body.token || '';
  var session = token ? verifyToken_(token) : null;

  var needsLock = [
    'bootstrap_admin', 'save_school', 'save_class', 'delete_class', 'save_subject', 'delete_subject',
    'save_teacher', 'delete_teacher', 'save_student', 'delete_student', 'reset_student_password',
    'import_students', 'save_question', 'delete_question', 'import_questions', 'save_exam',
    'delete_exam', 'start_attempt', 'save_answer', 'submit_attempt', 'add_extra_time',
    'reset_attempt', 'grade_essay', 'toggle_publish_result', 'save_announcement', 'delete_announcement',
    'seed_demo',
  ].indexOf(action) >= 0;

  var lock = null;
  if (needsLock) {
    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return jsonOut_({ ok: false, error: 'Server sibuk memproses banyak siswa. Silakan coba lagi.' });
    }
  }

  try {
    // Public actions
    if (action === 'ping') {
      return jsonOut_({ ok: true, data: { status: 'connected', serverTime: new Date().toISOString(), spreadsheetName: getSpreadsheet_().getName() } });
    }
    if (action === 'get_public_school') {
      var schools = readCached_('schools', 120);
      var users = readAll_('users');
      return jsonOut_({
        ok: true,
        data: {
          school: mapSchool_(schools[0]),
          needsBootstrap: users.length === 0,
        },
      });
    }
    if (action === 'bootstrap_admin') {
      var existingUsers = readAll_('users');
      if (existingUsers.length > 0) {
        return jsonOut_({ ok: false, error: 'Akun Admin sudah pernah dibuat. Silakan login.' });
      }
      if (!payload.email || !payload.password || String(payload.password).length < 6) {
        return jsonOut_({ ok: false, error: 'Email dan password minimal 6 karakter wajib diisi.' });
      }
      var salt = genSalt_();
      var adminId = genId_('usr');
      var nowB = new Date().toISOString();
      var adminRec = {
        id: adminId,
        fullName: String(payload.fullName || 'Administrator Sekolah').slice(0, 120),
        nip: '',
        email: String(payload.email).trim().toLowerCase(),
        role: 'admin',
        subjectNamesJson: '[]',
        classNamesJson: '[]',
        active: true,
        passwordHash: hashPassword_(payload.password, salt),
        passwordSalt: salt,
        createdAt: nowB,
        updatedAt: nowB,
      };
      upsertRow_('users', 'id', adminRec);
      logAudit_(adminRec.fullName, 'admin', adminId, 'BOOTSTRAP_ADMIN', adminRec.email, 'Akun admin pertama dibuat');
      var tokB = signToken_({ uid: adminId, role: 'admin', email: adminRec.email, fullName: adminRec.fullName });
      return jsonOut_({ ok: true, data: { token: tokB, user: sanitizeUser_(adminRec) } });
    }
    if (action === 'login_admin' || action === 'login_teacher') {
      var emailIn = String(payload.email || '').trim().toLowerCase();
      var passIn = String(payload.password || '');
      var uRows = readAll_('users');
      var foundU = uRows.filter(function (u) { return String(u.email).toLowerCase() === emailIn && toBool_(u.active); })[0];
      if (!foundU) return jsonOut_({ ok: false, error: 'Email tidak ditemukan atau akun tidak aktif.' });
      if (action === 'login_admin' && foundU.role !== 'admin') {
        return jsonOut_({ ok: false, error: 'Akun ini bukan akun Administrator.' });
      }
      if (!timingSafeEq_(hashPassword_(passIn, foundU.passwordSalt), foundU.passwordHash)) {
        return jsonOut_({ ok: false, error: 'Password salah.' });
      }
      var tokU = signToken_({ uid: foundU.id, role: foundU.role, email: foundU.email, fullName: foundU.fullName });
      logAudit_(foundU.fullName, foundU.role, foundU.id, 'LOGIN_BERHASIL', foundU.email, '');
      return jsonOut_({ ok: true, data: { token: tokU, user: sanitizeUser_(foundU) } });
    }
    if (action === 'login_student') {
      var nisIn = String(payload.nis || '').trim();
      var passS = String(payload.password || '');
      var sRows = readAll_('students');
      var foundS = sRows.filter(function (s) { return String(s.nis).trim() === nisIn && toBool_(s.active); })[0];
      if (!foundS || !timingSafeEq_(hashPassword_(passS, foundS.passwordSalt), foundS.passwordHash)) {
        return jsonOut_({ ok: false, error: 'NIS atau password salah, atau akun siswa tidak aktif.' });
      }
      var tokS = signToken_({ uid: foundS.id, role: 'siswa', nis: foundS.nis, fullName: foundS.fullName, classId: foundS.classId });
      return jsonOut_({ ok: true, data: { token: tokS, student: sanitizeStudent_(foundS) } });
    }

    // Authenticated gate
    if (!session) {
      return jsonOut_({ ok: false, error: 'Sesi tidak valid atau sudah berakhir. Silakan masuk kembali.' });
    }

    var isAdmin = session.role === 'admin';
    var isStaff = isAdmin || session.role === 'guru';

    // Student actions
    if (action === 'student_dashboard') {
      var stId = session.role === 'siswa' ? session.uid : String(payload.studentId || '');
      var studentRow = readAll_('students').filter(function (s) { return String(s.id) === stId; })[0];
      if (!studentRow) return jsonOut_({ ok: false, error: 'Data siswa tidak ditemukan.' });
      var exList = readAll_('exams').map(mapExam_).filter(function (e) {
        return (e.status === 'aktif' || e.status === 'terjadwal') && e.classIds.indexOf(String(studentRow.classId)) >= 0;
      });
      var atList = readAll_('exam_attempts').filter(function (a) { return String(a.studentId) === stId; }).map(mapAttempt_);
      var rsList = readAll_('exam_results').filter(function (r) { return String(r.studentId) === stId && toBool_(r.published); }).map(mapResult_);
      var anList = readAll_('announcements').filter(function (a) { return a.targetRole === 'semua' || a.targetRole === 'siswa'; });
      return jsonOut_({
        ok: true,
        data: {
          school: mapSchool_(readCached_('schools', 120)[0]),
          student: sanitizeStudent_(studentRow),
          exams: exList,
          attempts: atList,
          results: rsList,
          announcements: anList,
        },
      });
    }
    if (action === 'start_attempt') {
      var examIdS = String(payload.examId || '');
      var targetStudentId = session.role === 'siswa' ? session.uid : String(payload.studentId || '');
      var stRow = readAll_('students').filter(function (s) { return String(s.id) === targetStudentId; })[0];
      var exRow = readAll_('exams').filter(function (e) { return String(e.id) === examIdS; })[0];
      if (!stRow || !exRow) return jsonOut_({ ok: false, error: 'Ujian atau siswa tidak ditemukan.' });
      var exObj = mapExam_(exRow);
      var existingAtt = readAll_('exam_attempts').filter(function (a) {
        return String(a.examId) === examIdS && String(a.studentId) === targetStudentId && String(a.status) === 'berlangsung';
      })[0];
      var itemsS = readAll_('exam_items').filter(function (i) { return String(i.examId) === examIdS; })
        .sort(function (a, b) { return Number(a.orderIndex) - Number(b.orderIndex); })
        .map(function (i) {
          return {
            id: String(i.id),
            questionId: String(i.questionId),
            orderIndex: Number(i.orderIndex),
            type: String(i.type),
            prompt: String(i.prompt),
            imageUrl: String(i.imageUrl || ''),
            options: parseJsonSafe_(i.optionsJson, []),
            matchingLeft: parseJsonSafe_(i.matchingLeftJson, []),
            matchingRight: parseJsonSafe_(i.matchingRightJson, []),
            weight: Number(i.weight || 10),
            difficulty: String(i.difficulty || ''),
          };
        });
      if (!existingAtt) {
        if (exObj.tokenRequired && session.role === 'siswa') {
          var sec = readAll_('exam_secrets').filter(function (s) { return String(s.examId) === examIdS; })[0];
          var expectedTok = sec ? String(sec.tokenCode || '').trim().toUpperCase() : '';
          if (String(payload.tokenCode || '').trim().toUpperCase() !== expectedTok) {
            return jsonOut_({ ok: false, error: 'Token ujian tidak sesuai. Silakan cek kepada pengawas ruang.' });
          }
        }
        var nowMs = Date.now();
        var endsMs = nowMs + exObj.durationMinutes * 60 * 1000;
        var qOrder = itemsS.map(function (i) { return i.questionId; });
        if (exObj.shuffleQuestions) qOrder.sort(function () { return Math.random() - 0.5; });
        existingAtt = {
          id: genId_('att'),
          examId: examIdS,
          examTitle: exObj.title,
          studentId: targetStudentId,
          studentNis: String(stRow.nis),
          studentName: String(stRow.fullName),
          classId: String(stRow.classId),
          className: String(stRow.className),
          ownerUid: session.uid,
          status: 'berlangsung',
          startedAt: new Date(nowMs).toISOString(),
          endsAt: new Date(endsMs).toISOString(),
          submittedAt: '',
          extraMinutes: 0,
          answeredCount: 0,
          totalQuestions: itemsS.length,
          lastActivityAt: new Date(nowMs).toISOString(),
          questionOrderJson: JSON.stringify(qOrder),
        };
        upsertRow_('exam_attempts', 'id', existingAtt);
      }
      var ansRowsS = readAll_('student_answers').filter(function (a) { return String(a.attemptId) === String(existingAtt.id); });
      var ansMapS = {};
      ansRowsS.forEach(function (a) {
        ansMapS[String(a.questionId)] = { questionId: String(a.questionId), value: String(a.value || ''), doubtful: toBool_(a.doubtful) };
      });
      return jsonOut_({ ok: true, data: { attempt: mapAttempt_(existingAtt), items: itemsS, answers: ansMapS, exam: exObj } });
    }
    if (action === 'save_answer') {
      var attIdA = String(payload.attemptId || '');
      var qIdA = String(payload.questionId || '');
      var attRow = readAll_('exam_attempts').filter(function (a) { return String(a.id) === attIdA; })[0];
      if (!attRow) return jsonOut_({ ok: false, error: 'Sesi ujian tidak ditemukan.' });
      if (!isStaff && String(attRow.ownerUid) !== String(session.uid) && String(attRow.studentId) !== String(session.uid)) {
        return jsonOut_({ ok: false, error: 'Tidak memiliki akses ke sesi ini.' });
      }
      if (String(attRow.status) !== 'berlangsung') {
        return jsonOut_({ ok: false, error: 'Ujian sudah berakhir.' });
      }
      if (Date.now() > new Date(String(attRow.endsAt)).getTime() + 15000) {
        gradeAttemptInternal_(attRow, 'waktu_habis');
        return jsonOut_({ ok: false, error: 'Waktu ujian telah habis. Jawaban otomatis dikumpulkan.' });
      }
      var ansId = attIdA + '__' + qIdA;
      upsertRow_('student_answers', 'id', {
        id: ansId,
        attemptId: attIdA,
        questionId: qIdA,
        value: String(payload.value || '').slice(0, 4000),
        doubtful: Boolean(payload.doubtful),
        manualScore: '',
        manualFeedback: '',
        gradedByUid: '',
        updatedAt: new Date().toISOString(),
      });
      attRow.answeredCount = Number(payload.answeredCount || attRow.answeredCount || 0);
      attRow.lastActivityAt = new Date().toISOString();
      upsertRow_('exam_attempts', 'id', attRow);
      return jsonOut_({ ok: true, data: { savedAt: new Date().toISOString() } });
    }
    if (action === 'submit_attempt') {
      var attIdSub = String(payload.attemptId || '');
      var attRowSub = readAll_('exam_attempts').filter(function (a) { return String(a.id) === attIdSub; })[0];
      if (!attRowSub) return jsonOut_({ ok: false, error: 'Sesi ujian tidak ditemukan.' });
      if (!isStaff && String(attRowSub.ownerUid) !== String(session.uid) && String(attRowSub.studentId) !== String(session.uid)) {
        return jsonOut_({ ok: false, error: 'Tidak memiliki akses ke sesi ini.' });
      }
      if (String(attRowSub.status) === 'selesai' || String(attRowSub.status) === 'waktu_habis') {
        return jsonOut_({ ok: true, data: { alreadySubmitted: true } });
      }
      var gradedRes = gradeAttemptInternal_(attRowSub, payload.reason === 'waktu_habis' ? 'waktu_habis' : 'selesai');
      return jsonOut_({ ok: true, data: { result: gradedRes } });
    }

    // Staff-only gate
    if (!isStaff) {
      return jsonOut_({ ok: false, error: 'Akses terbatas untuk Admin dan Guru.' });
    }

    if (action === 'staff_dashboard') {
      var qKeysMap = {};
      readAll_('question_keys').forEach(function (k) {
        qKeysMap[String(k.questionId)] = {
          questionId: String(k.questionId),
          correctAnswer: String(k.correctAnswer || ''),
          correctAnswers: parseJsonSafe_(k.correctAnswersJson, []),
          matchingMap: parseJsonSafe_(k.matchingMapJson, {}),
          explanation: String(k.explanation || ''),
          updatedByUid: String(k.updatedByUid || ''),
        };
      });
      var exSecMap = {};
      readAll_('exam_secrets').forEach(function (s) {
        exSecMap[String(s.examId)] = { examId: String(s.examId), tokenCode: String(s.tokenCode || ''), updatedAt: String(s.updatedAt || '') };
      });
      return jsonOut_({
        ok: true,
        data: {
          school: mapSchool_(readCached_('schools', 60)[0]),
          classes: readCached_('classes', 60),
          subjects: readCached_('subjects', 60),
          teachers: readAll_('users').map(sanitizeUser_),
          students: readAll_('students').map(sanitizeStudent_),
          questions: readAll_('questions').map(mapQuestion_),
          questionKeys: qKeysMap,
          exams: readAll_('exams').map(mapExam_),
          examSecrets: exSecMap,
          attempts: readAll_('exam_attempts').map(mapAttempt_),
          results: readAll_('exam_results').map(mapResult_),
          announcements: readAll_('announcements'),
        },
      });
    }

    if (action === 'save_question') {
      var qId = payload.id || genId_('q');
      var nowQ = new Date().toISOString();
      upsertRow_('questions', 'id', {
        id: qId,
        subjectId: String(payload.subjectId),
        subjectName: String(payload.subjectName),
        classLevel: Number(payload.classLevel || 5),
        semester: payload.semester === 'Genap' ? 'Genap' : 'Ganjil',
        academicYear: String(payload.academicYear || '2026/2027'),
        chapter: String(payload.chapter || ''),
        type: String(payload.type || 'pg'),
        prompt: String(payload.prompt || '').slice(0, 3000),
        imageUrl: String(payload.imageUrl || ''),
        optionsJson: JSON.stringify(payload.options || []),
        matchingLeftJson: JSON.stringify(payload.matchingLeft || []),
        matchingRightJson: JSON.stringify(payload.matchingRight || []),
        weight: Number(payload.weight || 10),
        difficulty: String(payload.difficulty || 'Sedang'),
        status: payload.status === 'draft' ? 'draft' : 'published',
        createdByUid: payload.createdByUid || session.uid,
        createdByName: payload.createdByName || session.fullName,
        updatedAt: nowQ,
      });
      upsertRow_('question_keys', 'questionId', {
        questionId: qId,
        correctAnswer: String((payload.key && payload.key.correctAnswer) || ''),
        correctAnswersJson: JSON.stringify((payload.key && payload.key.correctAnswers) || []),
        matchingMapJson: JSON.stringify((payload.key && payload.key.matchingMap) || {}),
        explanation: String((payload.key && payload.key.explanation) || ''),
        updatedByUid: session.uid,
        updatedAt: nowQ,
      });
      logAudit_(session.fullName, session.role, session.uid, 'SIMPAN_SOAL', String(payload.subjectName), qId);
      return jsonOut_({ ok: true, data: { id: qId } });
    }
    if (action === 'delete_question') {
      deleteRowByKey_('questions', 'id', payload.id);
      deleteRowByKey_('question_keys', 'questionId', payload.id);
      logAudit_(session.fullName, session.role, session.uid, 'HAPUS_SOAL', String(payload.id), '');
      return jsonOut_({ ok: true });
    }
    if (action === 'save_exam') {
      var exId = payload.id || genId_('exm');
      var nowE = new Date().toISOString();
      var qIdsSel = payload.selectedQuestionIds || [];
      var allQs = readAll_('questions').map(mapQuestion_);
      var chosen = allQs.filter(function (q) { return qIdsSel.indexOf(q.id) >= 0; });
      upsertRow_('exams', 'id', {
        id: exId,
        title: String(payload.title || '').slice(0, 160),
        assessmentType: String(payload.assessmentType || 'Sumatif Tengah Semester'),
        subjectId: String(payload.subjectId || ''),
        subjectName: String(payload.subjectName || ''),
        classIdsJson: JSON.stringify(payload.classIds || []),
        classNamesJson: JSON.stringify(payload.classNames || []),
        semester: payload.semester === 'Genap' ? 'Genap' : 'Ganjil',
        academicYear: String(payload.academicYear || '2026/2027'),
        examDate: String(payload.examDate || ''),
        startTime: String(payload.startTime || '08:00'),
        endTime: String(payload.endTime || '10:00'),
        durationMinutes: Number(payload.durationMinutes || 60),
        questionCount: chosen.length,
        kkm: Number(payload.kkm || 75),
        instructions: String(payload.instructions || ''),
        status: String(payload.status || 'draft'),
        shuffleQuestions: Boolean(payload.shuffleQuestions),
        shuffleOptions: Boolean(payload.shuffleOptions),
        showScoreImmediately: Boolean(payload.showScoreImmediately),
        showExplanation: Boolean(payload.showExplanation),
        maxAttempts: Number(payload.maxAttempts || 1),
        hasEssay: chosen.some(function (q) { return q.type === 'uraian'; }),
        tokenRequired: Boolean(payload.tokenRequired),
        createdByUid: payload.createdByUid || session.uid,
        createdByName: payload.createdByName || session.fullName,
        updatedAt: nowE,
      });
      upsertRow_('exam_secrets', 'examId', {
        examId: exId,
        tokenCode: String(payload.tokenCode || 'SUMATIF').trim().toUpperCase(),
        updatedAt: nowE,
      });
      // Snapshot items (clear old for this exam first)
      if (chosen.length > 0) {
        var oldItems = readAll_('exam_items').filter(function (i) { return String(i.examId) === exId; });
        oldItems.forEach(function (i) { deleteRowByKey_('exam_items', 'id', i.id); });
        chosen.forEach(function (q, idx) {
          upsertRow_('exam_items', 'id', {
            id: exId + '__' + q.id,
            examId: exId,
            questionId: q.id,
            orderIndex: idx,
            type: q.type,
            prompt: q.prompt,
            imageUrl: q.imageUrl || '',
            optionsJson: JSON.stringify(q.options || []),
            matchingLeftJson: JSON.stringify(q.matchingLeft || []),
            matchingRightJson: JSON.stringify(q.matchingRight || []),
            weight: q.weight,
            difficulty: q.difficulty,
          });
        });
      }
      logAudit_(session.fullName, session.role, session.uid, 'SIMPAN_UJIAN', String(payload.title), chosen.length + ' soal');
      return jsonOut_({ ok: true, data: { id: exId } });
    }
    if (action === 'delete_exam') {
      var delItems = readAll_('exam_items').filter(function (i) { return String(i.examId) === String(payload.id); });
      delItems.forEach(function (i) { deleteRowByKey_('exam_items', 'id', i.id); });
      deleteRowByKey_('exam_secrets', 'examId', payload.id);
      deleteRowByKey_('exams', 'id', payload.id);
      logAudit_(session.fullName, session.role, session.uid, 'HAPUS_UJIAN', String(payload.id), '');
      return jsonOut_({ ok: true });
    }
    if (action === 'list_exam_items') {
      var itemsEx = readAll_('exam_items').filter(function (i) { return String(i.examId) === String(payload.examId); })
        .sort(function (a, b) { return Number(a.orderIndex) - Number(b.orderIndex); })
        .map(function (i) {
          return {
            id: String(i.id),
            questionId: String(i.questionId),
            orderIndex: Number(i.orderIndex),
            type: String(i.type),
            prompt: String(i.prompt),
            imageUrl: String(i.imageUrl || ''),
            options: parseJsonSafe_(i.optionsJson, []),
            matchingLeft: parseJsonSafe_(i.matchingLeftJson, []),
            matchingRight: parseJsonSafe_(i.matchingRightJson, []),
            weight: Number(i.weight || 10),
            difficulty: String(i.difficulty || ''),
          };
        });
      return jsonOut_({ ok: true, data: itemsEx });
    }
    if (action === 'list_attempts') {
      var atts = readAll_('exam_attempts').map(mapAttempt_);
      if (payload.examId && payload.examId !== 'all') {
        atts = atts.filter(function (a) { return a.examId === payload.examId; });
      }
      return jsonOut_({ ok: true, data: atts });
    }
    if (action === 'add_extra_time') {
      var attEt = readAll_('exam_attempts').filter(function (a) { return String(a.id) === String(payload.attemptId); })[0];
      if (!attEt) return jsonOut_({ ok: false, error: 'Sesi tidak ditemukan.' });
      var mins = Number(payload.minutes || 10);
      var baseMs = Math.max(new Date(String(attEt.endsAt)).getTime(), Date.now());
      attEt.endsAt = new Date(baseMs + mins * 60 * 1000).toISOString();
      attEt.extraMinutes = Number(attEt.extraMinutes || 0) + mins;
      attEt.status = 'berlangsung';
      attEt.lastActivityAt = new Date().toISOString();
      upsertRow_('exam_attempts', 'id', attEt);
      logAudit_(session.fullName, session.role, session.uid, 'TAMBAH_WAKTU', attEt.studentName, '+' + mins + ' menit');
      return jsonOut_({ ok: true });
    }
    if (action === 'reset_attempt') {
      var attRs = readAll_('exam_attempts').filter(function (a) { return String(a.id) === String(payload.attemptId); })[0];
      if (!attRs) return jsonOut_({ ok: false, error: 'Sesi tidak ditemukan.' });
      attRs.status = 'direset';
      attRs.lastActivityAt = new Date().toISOString();
      upsertRow_('exam_attempts', 'id', attRs);
      logAudit_(session.fullName, session.role, session.uid, 'RESET_UJIAN', attRs.studentName, attRs.examTitle);
      return jsonOut_({ ok: true });
    }
    if (action === 'get_essay_grading_data') {
      var exItemsG = readAll_('exam_items').filter(function (i) { return String(i.examId) === String(payload.examId); })
        .sort(function (a, b) { return Number(a.orderIndex) - Number(b.orderIndex); })
        .map(function (i) {
          return {
            id: String(i.id), questionId: String(i.questionId), orderIndex: Number(i.orderIndex),
            type: String(i.type), prompt: String(i.prompt), weight: Number(i.weight || 10),
          };
        });
      var ansMapG = {};
      readAll_('student_answers').filter(function (a) { return String(a.attemptId) === String(payload.attemptId); }).forEach(function (a) {
        ansMapG[String(a.questionId)] = {
          questionId: String(a.questionId),
          value: String(a.value || ''),
          doubtful: toBool_(a.doubtful),
          manualScore: a.manualScore === '' ? undefined : Number(a.manualScore),
          manualFeedback: String(a.manualFeedback || ''),
        };
      });
      return jsonOut_({ ok: true, data: { items: exItemsG, answers: ansMapG } });
    }
    if (action === 'grade_essay') {
      var ansIdG = String(payload.attemptId) + '__' + String(payload.questionId);
      var existingAns = readAll_('student_answers').filter(function (a) { return String(a.id) === ansIdG; })[0];
      upsertRow_('student_answers', 'id', {
        id: ansIdG,
        attemptId: String(payload.attemptId),
        questionId: String(payload.questionId),
        value: existingAns ? String(existingAns.value || '') : '',
        doubtful: false,
        manualScore: Number(payload.manualScore || 0),
        manualFeedback: String(payload.manualFeedback || '').slice(0, 500),
        gradedByUid: session.uid,
        updatedAt: new Date().toISOString(),
      });
      var attG = readAll_('exam_attempts').filter(function (a) { return String(a.id) === String(payload.attemptId); })[0];
      var updatedRes = attG ? gradeAttemptInternal_(attG, attG.status) : null;
      logAudit_(session.fullName, session.role, session.uid, 'KOREKSI_ESAI', String(payload.attemptId), 'Skor ' + payload.manualScore);
      return jsonOut_({ ok: true, data: { result: updatedRes } });
    }
    if (action === 'toggle_publish_result') {
      var resRow = readAll_('exam_results').filter(function (r) { return String(r.id) === String(payload.resultId); })[0];
      if (!resRow) return jsonOut_({ ok: false, error: 'Hasil tidak ditemukan.' });
      resRow.published = Boolean(payload.published);
      upsertRow_('exam_results', 'id', resRow);
      return jsonOut_({ ok: true });
    }
    if (action === 'save_announcement') {
      var annId = payload.id || genId_('ann');
      upsertRow_('announcements', 'id', {
        id: annId,
        title: String(payload.title || '').slice(0, 140),
        content: String(payload.content || '').slice(0, 1000),
        targetRole: String(payload.targetRole || 'semua'),
        createdByName: session.fullName,
        createdAt: new Date().toISOString(),
      });
      return jsonOut_({ ok: true, data: { id: annId } });
    }
    if (action === 'delete_announcement') {
      deleteRowByKey_('announcements', 'id', payload.id);
      return jsonOut_({ ok: true });
    }

    // Admin-only gate
    if (!isAdmin) {
      return jsonOut_({ ok: false, error: 'Akses khusus Administrator.' });
    }

    if (action === 'save_school') {
      upsertRow_('schools', 'id', {
        id: 'default',
        name: String(payload.name || 'SDK Sang Timur Batu'),
        tagline: String(payload.tagline || 'Sistem Penilaian Digital Sekolah Dasar'),
        npsn: String(payload.npsn || ''),
        address: String(payload.address || ''),
        city: String(payload.city || ''),
        principalName: String(payload.principalName || ''),
        logoUrl: String(payload.logoUrl || ''),
        academicYear: String(payload.academicYear || '2026/2027'),
        semester: payload.semester === 'Genap' ? 'Genap' : 'Ganjil',
        maintenanceMode: Boolean(payload.maintenanceMode),
        updatedAt: new Date().toISOString(),
      });
      logAudit_(session.fullName, session.role, session.uid, 'UPDATE_SEKOLAH', String(payload.name), '');
      return jsonOut_({ ok: true });
    }
    if (action === 'save_class') {
      var clsId = payload.id || genId_('cls');
      upsertRow_('classes', 'id', {
        id: clsId,
        name: String(payload.name || ''),
        gradeLevel: Number(payload.gradeLevel || 1),
        homeroomTeacher: String(payload.homeroomTeacher || ''),
        academicYear: String(payload.academicYear || '2026/2027'),
        capacity: Number(payload.capacity || 30),
        updatedAt: new Date().toISOString(),
      });
      return jsonOut_({ ok: true, data: { id: clsId } });
    }
    if (action === 'delete_class') {
      deleteRowByKey_('classes', 'id', payload.id);
      return jsonOut_({ ok: true });
    }
    if (action === 'save_subject') {
      var sbjId = payload.id || genId_('sbj');
      upsertRow_('subjects', 'id', {
        id: sbjId,
        code: String(payload.code || '').toUpperCase(),
        name: String(payload.name || ''),
        description: String(payload.description || ''),
        color: String(payload.color || '#1D4ED8'),
      });
      return jsonOut_({ ok: true, data: { id: sbjId } });
    }
    if (action === 'delete_subject') {
      deleteRowByKey_('subjects', 'id', payload.id);
      return jsonOut_({ ok: true });
    }
    if (action === 'save_teacher') {
      var tchId = payload.id || genId_('usr');
      var existingTch = readAll_('users').filter(function (u) { return String(u.id) === tchId; })[0];
      var saltT = existingTch ? existingTch.passwordSalt : genSalt_();
      var hashT = existingTch ? existingTch.passwordHash : '';
      if (payload.plainPassword || !hashT) {
        saltT = genSalt_();
        hashT = hashPassword_(payload.plainPassword || 'guru123', saltT);
      }
      var nowT = new Date().toISOString();
      upsertRow_('users', 'id', {
        id: tchId,
        fullName: String(payload.fullName || ''),
        nip: String(payload.nip || ''),
        email: String(payload.email || '').trim().toLowerCase(),
        role: payload.role === 'admin' ? 'admin' : 'guru',
        subjectNamesJson: JSON.stringify(payload.subjectNames || []),
        classNamesJson: JSON.stringify(payload.classNames || []),
        active: payload.active !== false,
        passwordHash: hashT,
        passwordSalt: saltT,
        createdAt: existingTch ? existingTch.createdAt : nowT,
        updatedAt: nowT,
      });
      logAudit_(session.fullName, session.role, session.uid, 'SIMPAN_GURU', String(payload.email), '');
      return jsonOut_({ ok: true, data: { id: tchId } });
    }
    if (action === 'delete_teacher') {
      deleteRowByKey_('users', 'id', payload.id);
      return jsonOut_({ ok: true });
    }
    if (action === 'save_student') {
      var stIdSave = payload.id || genId_('std');
      var existingSt = readAll_('students').filter(function (s) { return String(s.id) === stIdSave; })[0];
      var dupNis = readAll_('students').filter(function (s) {
        return String(s.nis).trim().toLowerCase() === String(payload.nis || '').trim().toLowerCase() && String(s.id) !== stIdSave;
      })[0];
      if (dupNis) return jsonOut_({ ok: false, error: 'NIS ' + payload.nis + ' sudah terdaftar.' });
      var saltS = existingSt ? existingSt.passwordSalt : genSalt_();
      var hashS = existingSt ? existingSt.passwordHash : '';
      if (payload.plainPassword || !hashS) {
        saltS = genSalt_();
        hashS = hashPassword_(payload.plainPassword || 'siswa123', saltS);
      }
      var nowS = new Date().toISOString();
      upsertRow_('students', 'id', {
        id: stIdSave,
        nis: String(payload.nis || '').trim(),
        nisn: String(payload.nisn || '').trim(),
        fullName: String(payload.fullName || '').trim(),
        classId: String(payload.classId || ''),
        className: String(payload.className || ''),
        absen: Number(payload.absen || 1),
        gender: String(payload.gender || ''),
        academicYear: String(payload.academicYear || '2026/2027'),
        active: payload.active !== false,
        passwordHash: hashS,
        passwordSalt: saltS,
        createdAt: existingSt ? existingSt.createdAt : nowS,
        updatedAt: nowS,
      });
      logAudit_(session.fullName, session.role, session.uid, 'SIMPAN_SISWA', String(payload.nis), String(payload.fullName));
      return jsonOut_({ ok: true, data: { id: stIdSave } });
    }
    if (action === 'delete_student') {
      deleteRowByKey_('students', 'id', payload.id);
      return jsonOut_({ ok: true });
    }
    if (action === 'reset_student_password') {
      var stRp = readAll_('students').filter(function (s) { return String(s.id) === String(payload.studentId); })[0];
      if (!stRp) return jsonOut_({ ok: false, error: 'Siswa tidak ditemukan.' });
      var saltRp = genSalt_();
      stRp.passwordSalt = saltRp;
      stRp.passwordHash = hashPassword_(payload.newPassword || 'siswa123', saltRp);
      stRp.updatedAt = new Date().toISOString();
      upsertRow_('students', 'id', stRp);
      logAudit_(session.fullName, session.role, session.uid, 'RESET_PASSWORD_SISWA', stRp.nis, stRp.fullName);
      return jsonOut_({ ok: true });
    }
    if (action === 'list_audit_logs') {
      var logs = readAll_('audit_logs').sort(function (a, b) {
        return String(b.createdAt).localeCompare(String(a.createdAt));
      }).slice(0, 80);
      return jsonOut_({ ok: true, data: logs });
    }
    if (action === 'seed_demo') {
      seedDemoData_(session.uid, session.fullName);
      return jsonOut_({ ok: true });
    }

    return jsonOut_({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return jsonOut_({ ok: false, error: err && err.message ? err.message : String(err) });
  } finally {
    if (lock) lock.releaseLock();
  }
}

function seedDemoData_(actorUid, actorName) {
  setupSheets();
  var now = new Date().toISOString();
  upsertRow_('schools', 'id', {
    id: 'default', name: 'SDN Nusantara 01', tagline: 'Sistem Penilaian Digital Sekolah Dasar',
    npsn: '20104512', address: 'Jl. Pendidikan No. 12, Kecamatan Harapan', city: 'Bandung',
    principalName: 'Drs. Hendra Wijaya, M.Pd.', logoUrl: '', academicYear: '2026/2027',
    semester: 'Ganjil', maintenanceMode: false, updatedAt: now,
  });
  var classes = [
    { id: 'cls_1a', name: '1A', gradeLevel: 1, homeroomTeacher: 'Bu Rina Kartika, S.Pd.' },
    { id: 'cls_2a', name: '2A', gradeLevel: 2, homeroomTeacher: 'Bu Sari Melati, S.Pd.' },
    { id: 'cls_3a', name: '3A', gradeLevel: 3, homeroomTeacher: 'Pak Joko Santoso, S.Pd.' },
    { id: 'cls_4a', name: '4A', gradeLevel: 4, homeroomTeacher: 'Bu Dewi Lestari, S.Pd.' },
    { id: 'cls_5a', name: '5A', gradeLevel: 5, homeroomTeacher: 'Pak Budi Santoso, S.Pd.' },
    { id: 'cls_6a', name: '6A', gradeLevel: 6, homeroomTeacher: 'Bu Siti Rahmawati, S.Pd.' },
  ];
  classes.forEach(function (c) {
    upsertRow_('classes', 'id', { id: c.id, name: c.name, gradeLevel: c.gradeLevel, homeroomTeacher: c.homeroomTeacher, academicYear: '2026/2027', capacity: 30, updatedAt: now });
  });
  var subjects = [
    { id: 'sbj_mtk', code: 'MTK', name: 'Matematika', description: 'Bilangan, pecahan, geometri', color: '#1D4ED8' },
    { id: 'sbj_bindo', code: 'BIN', name: 'Bahasa Indonesia', description: 'Membaca dan menulis', color: '#0369A1' },
    { id: 'sbj_ipas', code: 'IPAS', name: 'IPAS', description: 'Ilmu Pengetahuan Alam dan Sosial', color: '#15803D' },
    { id: 'sbj_ppkn', code: 'PPKN', name: 'PPKn', description: 'Pancasila dan kewarganegaraan', color: '#B45309' },
  ];
  subjects.forEach(function (s) { upsertRow_('subjects', 'id', s); });

  var names = ['Ahmad Fajar Pratama', 'Aisyah Putri Rahmadani', 'Bintang Ramadhan', 'Citra Kirana Dewi', 'Daffa Alfarezi', 'Eka Saputra', 'Farel Mahendra', 'Gita Permata Sari', 'Hafiz Nur Hidayat', 'Intan Ayu Lestari', 'Jihan Nabila Putri', 'Keysha Aurelia'];
  for (var i = 0; i < names.length; i++) {
    var cls = classes[Math.floor(i / 2)];
    var saltS = genSalt_();
    upsertRow_('students', 'id', {
      id: 'std_' + (i + 1), nis: '2026' + ('00' + (i + 1)).slice(-3), nisn: '012345610' + i,
      fullName: names[i], classId: cls.id, className: cls.name, absen: (i % 2) + 1,
      gender: i % 2 === 0 ? 'L' : 'P', academicYear: '2026/2027', active: true,
      passwordHash: hashPassword_('siswa123', saltS), passwordSalt: saltS, createdAt: now, updatedAt: now,
    });
  }

  var sampleQs = [
    { id: 'q_mtk_1', subjectId: 'sbj_mtk', subjectName: 'Matematika', classLevel: 5, type: 'pg', prompt: 'Hasil dari 3/4 + 1/4 adalah ...', options: [{ key: 'A', text: '1/2' }, { key: 'B', text: '1' }, { key: 'C', text: '4/8' }, { key: 'D', text: '2' }], key: { correctAnswer: 'B' }, weight: 25, diff: 'Mudah' },
    { id: 'q_mtk_2', subjectId: 'sbj_mtk', subjectName: 'Matematika', classLevel: 5, type: 'benar_salah', prompt: 'Nilai desimal dari pecahan 1/2 adalah 0,5.', options: [{ key: 'Benar', text: 'Benar' }, { key: 'Salah', text: 'Salah' }], key: { correctAnswer: 'Benar' }, weight: 25, diff: 'Mudah' },
    { id: 'q_mtk_3', subjectId: 'sbj_mtk', subjectName: 'Matematika', classLevel: 5, type: 'isian', prompt: '2 kilometer sama dengan berapa meter? (Tuliskan angkanya saja)', options: [], key: { correctAnswer: '2000|2.000' }, weight: 25, diff: 'Sedang' },
    { id: 'q_mtk_4', subjectId: 'sbj_mtk', subjectName: 'Matematika', classLevel: 5, type: 'uraian', prompt: 'Jelaskan langkah menghitung keliling persegi yang panjang sisinya 12 cm!', options: [], key: { correctAnswer: '4 x 12 = 48 cm' }, weight: 25, diff: 'Sedang' },
  ];
  sampleQs.forEach(function (q) {
    upsertRow_('questions', 'id', {
      id: q.id, subjectId: q.subjectId, subjectName: q.subjectName, classLevel: q.classLevel,
      semester: 'Ganjil', academicYear: '2026/2027', chapter: 'Sumatif', type: q.type,
      prompt: q.prompt, imageUrl: '', optionsJson: JSON.stringify(q.options),
      matchingLeftJson: '[]', matchingRightJson: '[]', weight: q.weight, difficulty: q.diff,
      status: 'published', createdByUid: actorUid, createdByName: actorName, updatedAt: now,
    });
    upsertRow_('question_keys', 'questionId', {
      questionId: q.id, correctAnswer: q.key.correctAnswer || '', correctAnswersJson: '[]',
      matchingMapJson: '{}', explanation: '', updatedByUid: actorUid, updatedAt: now,
    });
  });

  upsertRow_('exams', 'id', {
    id: 'exm_mtk_5a', title: 'Sumatif Tengah Semester Matematika Kelas 5',
    assessmentType: 'Sumatif Tengah Semester', subjectId: 'sbj_mtk', subjectName: 'Matematika',
    classIdsJson: '["cls_5a"]', classNamesJson: '["5A"]', semester: 'Ganjil', academicYear: '2026/2027',
    examDate: new Date().toISOString().slice(0, 10), startTime: '08:00', endTime: '10:00',
    durationMinutes: 60, questionCount: 4, kkm: 75,
    instructions: 'Kerjakan dengan jujur dan teliti. Jawaban tersimpan otomatis ke Google Spreadsheet.',
    status: 'aktif', shuffleQuestions: false, shuffleOptions: false, showScoreImmediately: true,
    showExplanation: false, maxAttempts: 1, hasEssay: true, tokenRequired: true,
    createdByUid: actorUid, createdByName: actorName, updatedAt: now,
  });
  upsertRow_('exam_secrets', 'examId', { examId: 'exm_mtk_5a', tokenCode: 'SUMATIF1', updatedAt: now });
  sampleQs.forEach(function (q, idx) {
    upsertRow_('exam_items', 'id', {
      id: 'exm_mtk_5a__' + q.id, examId: 'exm_mtk_5a', questionId: q.id, orderIndex: idx,
      type: q.type, prompt: q.prompt, imageUrl: '', optionsJson: JSON.stringify(q.options),
      matchingLeftJson: '[]', matchingRightJson: '[]', weight: q.weight, difficulty: q.diff,
    });
  });

  upsertRow_('announcements', 'id', {
    id: 'ann_demo_1', title: 'Selamat Datang di CBT SUMATIF SD',
    content: 'Database telah terhubung dengan Google Spreadsheet. Password awal siswa demo adalah siswa123.',
    targetRole: 'semua', createdByName: actorName, createdAt: now,
  });
  logAudit_(actorName, 'admin', actorUid, 'MUAT_DATA_DEMO', 'Spreadsheet', 'Data contoh siap diuji');
}

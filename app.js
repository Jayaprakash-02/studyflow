/* ===== StudyFlow - Student Productivity App ===== */

// --- Storage keys
const STORAGE_KEYS = {
  TODAY_TASKS: 'studyflow_today_tasks',
  WEEK_TASKS: 'studyflow_week_tasks',
  CLASSES: 'studyflow_classes',
  STREAK: 'studyflow_streak',
  STUDY_SUBJECTS: 'studyflow_study_subjects',
  NOTES: 'studyflow_notes',
  LAST_COMPLETION_DATE: 'studyflow_last_completion_date',
};

// --- Motivational quotes
const QUOTES = [
  { text: 'The only way to do great work is to love what you do.', author: 'Steve Jobs' },
  { text: 'It does not matter how slowly you go as long as you do not stop.', author: 'Confucius' },
  { text: 'Success is not final, failure is not fatal: it is the courage to continue that counts.', author: 'Winston Churchill' },
  { text: 'The future belongs to those who believe in the beauty of their dreams.', author: 'Eleanor Roosevelt' },
  { text: 'Don\'t watch the clock; do what it does. Keep going.', author: 'Sam Levenson' },
  { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
  { text: 'You are never too old to set another goal or to dream a new dream.', author: 'C.S. Lewis' },
  { text: 'Believe you can and you\'re halfway there.', author: 'Theodore Roosevelt' },
  { text: 'Quality is not an act, it is a habit.', author: 'Aristotle' },
  { text: 'The best time to plant a tree was 20 years ago. The second best time is now.', author: 'Chinese Proverb' },
  { text: 'Your limitation—it\'s only your imagination.', author: 'Unknown' },
  { text: 'Great things never come from comfort zones.', author: 'Unknown' },
  { text: 'Dream it. Wish it. Do it.', author: 'Unknown' },
  { text: 'Success doesn\'t come to you, you go to it.', author: 'Marva Collins' },
  { text: 'The harder you work for something, the greater you\'ll feel when you achieve it.', author: 'Unknown' },
];

// --- State
let todayTasks = [];
let weekTasks = [];
let classes = [];
let streakData = { current: 0, best: 0, lastCompletionDate: null };
let studySubjects = {};
let notes = {};
let quoteIndex = 0;
let quoteInterval = null;

// Pomodoro state
const FOCUS_MINUTES = 25;
const BREAK_MINUTES = 5;
let pomodoroSeconds = FOCUS_MINUTES * 60;
let pomodoroMode = 'focus';
let pomodoroInterval = null;
let pomodoroRunning = false;

// Focus mode timer (shared logic with main Pomodoro when in focus mode)
let focusModeTimerSeconds = FOCUS_MINUTES * 60;
let focusModeInterval = null;
let focusModeRunning = false;

// --- Helpers
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function startOfWeek(date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isSameDay(key1, key2) {
  return key1 === key2;
}

function daysBetween(key1, key2) {
  const d1 = new Date(key1);
  const d2 = new Date(key2);
  return Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
}

function loadFromStorage() {
  try {
    const rawToday = localStorage.getItem(STORAGE_KEYS.TODAY_TASKS);
    const rawWeek = localStorage.getItem(STORAGE_KEYS.WEEK_TASKS);
    const rawClasses = localStorage.getItem(STORAGE_KEYS.CLASSES);
    const rawStreak = localStorage.getItem(STORAGE_KEYS.STREAK);
    const rawStudy = localStorage.getItem(STORAGE_KEYS.STUDY_SUBJECTS);
    const rawNotes = localStorage.getItem(STORAGE_KEYS.NOTES);

    if (rawToday) todayTasks = JSON.parse(rawToday);
    else todayTasks = [];

    if (rawWeek) weekTasks = JSON.parse(rawWeek);
    else weekTasks = [];

    if (rawClasses) classes = JSON.parse(rawClasses);
    else classes = [];

    if (rawStreak) streakData = JSON.parse(rawStreak);
    else streakData = { current: 0, best: 0, lastCompletionDate: null };

    if (rawStudy) studySubjects = JSON.parse(rawStudy);
    else studySubjects = {};

    if (rawNotes) notes = JSON.parse(rawNotes);
    else notes = {};
  } catch (e) {
    console.warn('Storage load error', e);
  }
}

function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEYS.TODAY_TASKS, JSON.stringify(todayTasks));
    localStorage.setItem(STORAGE_KEYS.WEEK_TASKS, JSON.stringify(weekTasks));
    localStorage.setItem(STORAGE_KEYS.CLASSES, JSON.stringify(classes));
    localStorage.setItem(STORAGE_KEYS.STREAK, JSON.stringify(streakData));
    localStorage.setItem(STORAGE_KEYS.STUDY_SUBJECTS, JSON.stringify(studySubjects));
    localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
  } catch (e) {
    console.warn('Storage save error', e);
  }
}

// --- Streak logic
function recalculateStreak() {
  const today = todayKey();
  const last = streakData.lastCompletionDate;
  const completedToday = todayTasks.filter(t => t.completed).length;
  const totalToday = todayTasks.length;
  const allDoneToday = totalToday > 0 && completedToday >= totalToday;
  const hasNoTasksToday = totalToday === 0;

  if (!last) {
    if (allDoneToday && !hasNoTasksToday) {
      streakData.current = 1;
      streakData.best = Math.max(streakData.best || 0, 1);
      streakData.lastCompletionDate = today;
    }
    return;
  }

  const daysDiff = daysBetween(last, today);

  if (isSameDay(last, today)) {
    if (allDoneToday) {
      streakData.current = Math.max(streakData.current, 1);
      streakData.best = Math.max(streakData.best || 0, streakData.current);
    }
    return;
  }

  if (daysDiff === 1) {
    if (allDoneToday && !hasNoTasksToday) {
      streakData.current = (streakData.current || 0) + 1;
      streakData.best = Math.max(streakData.best || 0, streakData.current);
      streakData.lastCompletionDate = today;
    }
    return;
  }

  if (daysDiff > 1) {
    streakData.current = 0;
    if (allDoneToday && !hasNoTasksToday) {
      streakData.current = 1;
      streakData.lastCompletionDate = today;
    }
  }
}

function updateStreakDisplay() {
  recalculateStreak();
  saveToStorage();

  document.getElementById('current-streak').textContent = streakData.current || 0;
  document.getElementById('best-streak').textContent = streakData.best || 0;
  const circle = document.getElementById('streak-circle');
  if (circle) {
    circle.classList.toggle('has-streak', (streakData.current || 0) > 0);
  }
}

// --- Navigation
function initNavigation() {
  const links = document.querySelectorAll('.nav-link[data-section]');
  const sections = document.querySelectorAll('.section');

  links.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const id = link.getAttribute('data-section');
      links.forEach(l => l.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));
      link.classList.add('active');
      const section = document.getElementById(id);
      if (section) section.classList.add('active');
    });
  });

  const hash = window.location.hash.slice(1);
  if (hash) {
    const link = document.querySelector(`.nav-link[data-section="${hash}"]`);
    const section = document.getElementById(hash);
    if (link && section) {
      links.forEach(l => l.classList.remove('active'));
      sections.forEach(s => s.classList.remove('active'));
      link.classList.add('active');
      section.classList.add('active');
    }
  }
}

// --- Tasks
function addTask(listId, text, isToday = false) {
  const task = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    text: text.trim(),
    completed: false,
  };
  if (isToday) {
    todayTasks.push(task);
  } else {
    weekTasks.push(task);
  }
  saveToStorage();
  renderTasks();
  updateDashboardProgress();
  updateStreakDisplay();
}

function toggleTask(listId, taskId) {
  const list = listId === 'today' ? todayTasks : weekTasks;
  const task = list.find(t => t.id === taskId);
  if (task) {
    task.completed = !task.completed;
    saveToStorage();
    renderTasks();
    updateDashboardProgress();
    updateStreakDisplay();
  }
}

function deleteTask(listId, taskId) {
  if (listId === 'today') {
    todayTasks = todayTasks.filter(t => t.id !== taskId);
  } else {
    weekTasks = weekTasks.filter(t => t.id !== taskId);
  }
  saveToStorage();
  renderTasks();
  updateDashboardProgress();
  updateStreakDisplay();
}

function renameTask(listId, taskId, newText) {
  const list = listId === 'today' ? todayTasks : weekTasks;
  const task = list.find(t => t.id === taskId);
  if (task && newText.trim()) {
    task.text = newText.trim();
    saveToStorage();
    renderTasks();
  }
}

function renderTaskItem(task, listId, listEl) {
  const li = document.createElement('li');
  li.className = 'task-item' + (task.completed ? ' completed' : '');
  li.dataset.id = task.id;

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.className = 'task-checkbox';
  checkbox.checked = task.completed;
  checkbox.addEventListener('change', () => toggleTask(listId, task.id));

  const span = document.createElement('span');
  span.className = 'task-text';
  span.textContent = task.text;
  span.contentEditable = task.completed ? 'false' : 'true';
  span.addEventListener('blur', () => {
    const t = span.textContent.trim();
    if (t !== task.text) renameTask(listId, task.id, t);
  });
  span.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      span.blur();
    }
  });

  const actions = document.createElement('div');
  actions.className = 'task-item-actions';
  const delBtn = document.createElement('button');
  delBtn.type = 'button';
  delBtn.className = 'delete-btn';
  delBtn.textContent = 'Delete';
  delBtn.addEventListener('click', () => deleteTask(listId, task.id));
  actions.appendChild(delBtn);

  li.appendChild(checkbox);
  li.appendChild(span);
  li.appendChild(actions);
  listEl.appendChild(li);
}

function renderTasks() {
  const todayList = document.getElementById('today-tasks-list');
  const weekList = document.getElementById('week-tasks-list');
  todayList.innerHTML = '';
  weekList.innerHTML = '';

  if (todayTasks.length === 0) {
    todayList.innerHTML = '<li class="task-list-empty">No tasks for today. Add one above!</li>';
  } else {
    todayTasks.forEach(t => renderTaskItem(t, 'today', todayList));
  }

  if (weekTasks.length === 0) {
    weekList.innerHTML = '<li class="task-list-empty">No tasks for this week. Add one above!</li>';
  } else {
    weekTasks.forEach(t => renderTaskItem(t, 'week', weekList));
  }
}

function updateDashboardProgress() {
  const todayDone = todayTasks.filter(t => t.completed).length;
  const todayTotal = todayTasks.length;
  const weekDone = weekTasks.filter(t => t.completed).length;
  const weekTotal = weekTasks.length;

  const dailyBar = document.getElementById('daily-progress-bar');
  const dailyText = document.getElementById('daily-progress-text');
  const weekBar = document.getElementById('week-progress-bar');
  const weekText = document.getElementById('week-progress-text');

  const dailyPct = todayTotal ? (todayDone / todayTotal) * 100 : 0;
  const weekPct = weekTotal ? (weekDone / weekTotal) * 100 : 0;

  if (dailyBar) dailyBar.style.width = dailyPct + '%';
  if (dailyText) dailyText.textContent = `${todayDone} / ${todayTotal} tasks completed`;
  if (weekBar) weekBar.style.width = weekPct + '%';
  if (weekText) weekText.textContent = `${weekDone} / ${weekTotal} tasks`;
}

// --- Timetable
function renderTimetable() {
  const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  days.forEach(day => {
    const container = document.getElementById(`slots-${day}`);
    if (!container) return;
    container.innerHTML = '';
    const dayClasses = classes.filter(c => c.day === day);
    dayClasses.sort((a, b) => a.start.localeCompare(b.start));
    dayClasses.forEach(c => {
      const div = document.createElement('div');
      div.className = 'class-slot';
      div.dataset.id = c.id;
      div.innerHTML = `
        <div>
          <div class="class-slot-subject">${escapeHtml(c.subject)}</div>
          <div class="class-slot-time">${c.start} – ${c.end}</div>
        </div>
        <div class="class-slot-actions">
          <button type="button" class="edit-class-btn" aria-label="Edit">✎</button>
          <button type="button" class="delete-btn delete-class-btn" aria-label="Delete">🗑</button>
        </div>
      `;
      div.querySelector('.edit-class-btn').addEventListener('click', () => openClassModal(c));
      div.querySelector('.delete-class-btn').addEventListener('click', () => deleteClass(c.id));
      container.appendChild(div);
    });
  });
}

function escapeHtml(s) {
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

function openClassModal(editClass = null) {
  const modal = document.getElementById('class-modal');
  const title = document.getElementById('class-modal-title');
  const form = document.getElementById('class-form');
  const idInput = document.getElementById('class-edit-id');
  const subjectInput = document.getElementById('class-subject');
  const dayInput = document.getElementById('class-day');
  const startInput = document.getElementById('class-start');
  const endInput = document.getElementById('class-end');

  if (editClass) {
    title.textContent = 'Edit Class';
    idInput.value = editClass.id;
    subjectInput.value = editClass.subject;
    dayInput.value = editClass.day;
    startInput.value = editClass.start;
    endInput.value = editClass.end;
  } else {
    title.textContent = 'Add Class';
    idInput.value = '';
    form.reset();
    idInput.value = '';
  }
  modal.classList.remove('hidden');
}

function closeClassModal() {
  document.getElementById('class-modal').classList.add('hidden');
}

function saveClass(e) {
  e.preventDefault();
  const idInput = document.getElementById('class-edit-id');
  const subject = document.getElementById('class-subject').value.trim();
  const day = document.getElementById('class-day').value;
  const start = document.getElementById('class-start').value;
  const end = document.getElementById('class-end').value;

  if (!subject || !start || !end) return;

  const existing = classes.find(c => c.id === idInput.value);
  if (existing) {
    existing.subject = subject;
    existing.day = day;
    existing.start = start;
    existing.end = end;
  } else {
    classes.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      subject,
      day,
      start,
      end,
    });
  }
  saveToStorage();
  renderTimetable();
  closeClassModal();
}

function deleteClass(id) {
  classes = classes.filter(c => c.id !== id);
  saveToStorage();
  renderTimetable();
}

// --- Pomodoro
function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function startPomodoro() {
  if (pomodoroInterval) return;
  pomodoroRunning = true;
  document.getElementById('pomodoro-start').disabled = true;
  document.getElementById('pomodoro-pause').disabled = false;

  pomodoroInterval = setInterval(() => {
    pomodoroSeconds--;
    document.getElementById('pomodoro-display').textContent = formatTime(pomodoroSeconds);
    document.getElementById('pomodoro-label').textContent = pomodoroMode === 'focus' ? 'Focus Time' : 'Break Time';
    if (pomodoroSeconds <= 0) {
      clearInterval(pomodoroInterval);
      pomodoroInterval = null;
      pomodoroRunning = false;
      document.getElementById('pomodoro-start').disabled = false;
      document.getElementById('pomodoro-pause').disabled = true;
      if (pomodoroMode === 'focus') {
        pomodoroMode = 'break';
        pomodoroSeconds = BREAK_MINUTES * 60;
      } else {
        pomodoroMode = 'focus';
        pomodoroSeconds = FOCUS_MINUTES * 60;
      }
      document.querySelector('.mode-tab.active').classList.remove('active');
      document.querySelector(`.mode-tab[data-mode="${pomodoroMode}"]`).classList.add('active');
      document.getElementById('pomodoro-display').textContent = formatTime(pomodoroSeconds);
      document.getElementById('pomodoro-label').textContent = pomodoroMode === 'focus' ? 'Focus Time' : 'Break Time';
    }
  }, 1000);
}

function pausePomodoro() {
  if (!pomodoroInterval) return;
  clearInterval(pomodoroInterval);
  pomodoroInterval = null;
  pomodoroRunning = false;
  document.getElementById('pomodoro-start').disabled = false;
  document.getElementById('pomodoro-pause').disabled = true;
}

function resetPomodoro() {
  pausePomodoro();
  pomodoroSeconds = (pomodoroMode === 'focus' ? FOCUS_MINUTES : BREAK_MINUTES) * 60;
  document.getElementById('pomodoro-display').textContent = formatTime(pomodoroSeconds);
  document.getElementById('pomodoro-label').textContent = pomodoroMode === 'focus' ? 'Focus Time' : 'Break Time';
}

function initPomodoro() {
  document.getElementById('pomodoro-display').textContent = formatTime(pomodoroSeconds);
  document.querySelectorAll('.mode-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      if (pomodoroRunning) return;
      pomodoroMode = tab.getAttribute('data-mode');
      pomodoroSeconds = (pomodoroMode === 'focus' ? FOCUS_MINUTES : BREAK_MINUTES) * 60;
      document.getElementById('pomodoro-display').textContent = formatTime(pomodoroSeconds);
      document.getElementById('pomodoro-label').textContent = pomodoroMode === 'focus' ? 'Focus Time' : 'Break Time';
      document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });
  document.getElementById('pomodoro-start').addEventListener('click', startPomodoro);
  document.getElementById('pomodoro-pause').addEventListener('click', pausePomodoro);
  document.getElementById('pomodoro-reset').addEventListener('click', resetPomodoro);
}

// --- Study Tracker
function addSubject(name) {
  const id = name.trim().toLowerCase().replace(/\s+/g, '-');
  if (!id || studySubjects[id]) return;
  studySubjects[id] = { name: name.trim(), items: [], completed: {} };
  saveToStorage();
  renderStudyCards();
}

function removeSubject(id) {
  delete studySubjects[id];
  saveToStorage();
  renderStudyCards();
}

function addStudyItem(subjectId, text) {
  if (!studySubjects[subjectId]) return;
  const itemId = Date.now().toString(36);
  studySubjects[subjectId].items.push({ id: itemId, text: text.trim() });
  saveToStorage();
  renderStudyCards();
}

function toggleStudyItem(subjectId, itemId) {
  const sub = studySubjects[subjectId];
  if (!sub) return;
  sub.completed[itemId] = !sub.completed[itemId];
  saveToStorage();
  renderStudyCards();
}

function renderStudyCards() {
  const container = document.getElementById('study-cards');
  container.innerHTML = '';
  if (Object.keys(studySubjects).length === 0) {
    container.innerHTML = '<p class="task-list-empty" style="grid-column: 1/-1;">No subjects yet. Add a subject above to track progress.</p>';
    return;
  }
  Object.entries(studySubjects).forEach(([id, sub]) => {
    const total = sub.items.length;
    const done = sub.items.filter(i => sub.completed[i.id]).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    const card = document.createElement('div');
    card.className = 'study-card';
    card.innerHTML = `
      <div class="study-card-header">
        <h4>${escapeHtml(sub.name)}</h4>
        <button type="button" class="delete-subject-btn" aria-label="Delete subject">🗑</button>
      </div>
      <div class="study-progress-bar">
        <div class="study-progress-fill" style="width: ${pct}%"></div>
      </div>
      <div class="study-progress-text">${done} / ${total} completed (${pct}%)</div>
      <ul class="study-checklist" data-subject="${id}"></ul>
      <div class="study-add-item">
        <input type="text" placeholder="Add topic or task..." class="study-item-input" data-subject="${id}">
        <button type="button" class="btn btn-small add-study-item-btn" data-subject="${id}">Add</button>
      </div>
    `;

    const list = card.querySelector('.study-checklist');
    sub.items.forEach(item => {
      const li = document.createElement('li');
      li.className = sub.completed[item.id] ? 'checked' : '';
      li.innerHTML = `
        <input type="checkbox" ${sub.completed[item.id] ? 'checked' : ''} data-item="${item.id}">
        <span>${escapeHtml(item.text)}</span>
      `;
      li.querySelector('input').addEventListener('change', () => toggleStudyItem(id, item.id));
      list.appendChild(li);
    });

    card.querySelector('.delete-subject-btn').addEventListener('click', () => removeSubject(id));
    const addInput = card.querySelector('.study-item-input');
    card.querySelector('.add-study-item-btn').addEventListener('click', () => {
      const t = addInput.value.trim();
      if (t) {
        addStudyItem(id, t);
        addInput.value = '';
      }
    });
    addInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const t = addInput.value.trim();
        if (t) {
          addStudyItem(id, t);
          addInput.value = '';
        }
      }
    });

    container.appendChild(card);
  });
}

// --- Notes
function addNoteCard(subject) {
  const id = subject.trim().toLowerCase().replace(/\s+/g, '-');
  if (!id || notes[id]) return;
  notes[id] = { subject: subject.trim(), content: '' };
  saveToStorage();
  renderNotes();
}

function removeNoteCard(id) {
  delete notes[id];
  saveToStorage();
  renderNotes();
}

function updateNoteContent(id, content) {
  if (notes[id]) {
    notes[id].content = content;
    saveToStorage();
  }
}

function renderNotes() {
  const grid = document.getElementById('notes-grid');
  grid.innerHTML = '';
  if (Object.keys(notes).length === 0) {
    grid.innerHTML = '<p class="task-list-empty" style="grid-column: 1/-1;">No note cards yet. Add a subject above to create one.</p>';
    return;
  }
  Object.entries(notes).forEach(([id, data]) => {
    const card = document.createElement('div');
    card.className = 'note-card';
    card.innerHTML = `
      <div class="note-card-header">
        <h4>${escapeHtml(data.subject)}</h4>
        <button type="button" class="delete-note-card-btn" data-id="${id}" aria-label="Delete">🗑</button>
      </div>
      <textarea class="note-content" data-id="${id}" placeholder="Write your notes here...">${escapeHtml(data.content || '')}</textarea>
    `;
    const textarea = card.querySelector('.note-content');
    textarea.addEventListener('input', () => updateNoteContent(id, textarea.value));
    card.querySelector('.delete-note-card-btn').addEventListener('click', () => removeNoteCard(id));
    grid.appendChild(card);
  });
}

// --- Quotes
function showQuote(index) {
  quoteIndex = index % QUOTES.length;
  const q = QUOTES[quoteIndex];
  const textEl = document.getElementById('quote-text');
  const authorEl = document.getElementById('quote-author');
  if (textEl) textEl.style.opacity = '0';
  if (authorEl) authorEl.style.opacity = '0';
  setTimeout(() => {
    if (textEl) {
      textEl.textContent = `"${q.text}"`;
      textEl.style.opacity = '1';
    }
    if (authorEl) {
      authorEl.textContent = `— ${q.author}`;
      authorEl.style.opacity = '1';
    }
  }, 400);
}

function nextQuote() {
  showQuote(quoteIndex + 1);
}

function initQuotes() {
  showQuote(quoteIndex);
  document.getElementById('next-quote').addEventListener('click', nextQuote);
  quoteInterval = setInterval(() => showQuote(quoteIndex + 1), 12000);
}

// --- Focus Mode
function openFocusMode() {
  document.getElementById('focus-mode').classList.remove('hidden');
  focusModeTimerSeconds = FOCUS_MINUTES * 60;
  document.getElementById('focus-mode-timer').textContent = formatTime(focusModeTimerSeconds);
}

function closeFocusMode() {
  document.getElementById('focus-mode').classList.add('hidden');
  if (focusModeInterval) {
    clearInterval(focusModeInterval);
    focusModeInterval = null;
    focusModeRunning = false;
  }
}

function startFocusModeTimer() {
  if (focusModeInterval) return;
  focusModeRunning = true;
  document.getElementById('focus-start').disabled = true;
  document.getElementById('focus-pause').disabled = false;

  focusModeInterval = setInterval(() => {
    focusModeTimerSeconds--;
    document.getElementById('focus-mode-timer').textContent = formatTime(focusModeTimerSeconds);
    if (focusModeTimerSeconds <= 0) {
      clearInterval(focusModeInterval);
      focusModeInterval = null;
      focusModeRunning = false;
      document.getElementById('focus-start').disabled = false;
      document.getElementById('focus-pause').disabled = true;
      focusModeTimerSeconds = FOCUS_MINUTES * 60;
      document.getElementById('focus-mode-timer').textContent = formatTime(focusModeTimerSeconds);
    }
  }, 1000);
}

function pauseFocusModeTimer() {
  if (!focusModeInterval) return;
  clearInterval(focusModeInterval);
  focusModeInterval = null;
  focusModeRunning = false;
  document.getElementById('focus-start').disabled = false;
  document.getElementById('focus-pause').disabled = true;
}

function resetFocusModeTimer() {
  pauseFocusModeTimer();
  focusModeTimerSeconds = FOCUS_MINUTES * 60;
  document.getElementById('focus-mode-timer').textContent = formatTime(focusModeTimerSeconds);
}

function initFocusMode() {
  document.getElementById('focus-mode-btn').addEventListener('click', openFocusMode);
  document.getElementById('exit-focus').addEventListener('click', closeFocusMode);
  document.getElementById('focus-start').addEventListener('click', startFocusModeTimer);
  document.getElementById('focus-pause').addEventListener('click', pauseFocusModeTimer);
  document.getElementById('focus-reset').addEventListener('click', resetFocusModeTimer);
}

// --- Task input handlers
function initTaskInputs() {
  const todayInput = document.getElementById('today-task-input');
  const weekInput = document.getElementById('week-task-input');

  document.getElementById('add-today-task').addEventListener('click', () => {
    const t = todayInput.value.trim();
    if (t) {
      addTask('today', t, true);
      todayInput.value = '';
    }
  });
  todayInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const t = todayInput.value.trim();
      if (t) {
        addTask('today', t, true);
        todayInput.value = '';
      }
    }
  });

  document.getElementById('add-week-task').addEventListener('click', () => {
    const t = weekInput.value.trim();
    if (t) {
      addTask('week', t, false);
      weekInput.value = '';
    }
  });
  weekInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const t = weekInput.value.trim();
      if (t) {
        addTask('week', t, false);
        weekInput.value = '';
      }
    }
  });
}

// --- Class modal
function initClassModal() {
  document.getElementById('add-class-btn').addEventListener('click', () => openClassModal());
  document.getElementById('class-form').addEventListener('submit', saveClass);
  document.getElementById('class-modal-cancel').addEventListener('click', closeClassModal);
  document.querySelector('.modal-backdrop').addEventListener('click', closeClassModal);
}

// --- Study & Notes add
function initStudyAndNotes() {
  const newSubjectInput = document.getElementById('new-subject-input');
  document.getElementById('add-subject-btn').addEventListener('click', () => {
    const name = newSubjectInput.value.trim();
    if (name) {
      addSubject(name);
      newSubjectInput.value = '';
    }
  });
  newSubjectInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const name = newSubjectInput.value.trim();
      if (name) {
        addSubject(name);
        newSubjectInput.value = '';
      }
    }
  });

  const newNoteSubject = document.getElementById('new-note-subject');
  document.getElementById('add-note-card-btn').addEventListener('click', () => {
    const name = newNoteSubject.value.trim();
    if (name) {
      addNoteCard(name);
      newNoteSubject.value = '';
    }
  });
  newNoteSubject.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const name = newNoteSubject.value.trim();
      if (name) {
        addNoteCard(name);
        newNoteSubject.value = '';
      }
    }
  });
}

// --- Init
function init() {
  loadFromStorage();
  initNavigation();
  initTaskInputs();
  initClassModal();
  initPomodoro();
  initQuotes();
  initFocusMode();
  initStudyAndNotes();

  renderTasks();
  renderTimetable();
  renderStudyCards();
  renderNotes();
  updateDashboardProgress();
  updateStreakDisplay();
}

document.addEventListener('DOMContentLoaded', init);

/* Show Up - Application Logic */

document.addEventListener('DOMContentLoaded', async () => {
  let modules = [];
  let sessions = [];
  let currentSessionId = 's01';
  
  // LocalStorage state structure:
  // {
  //   completed: { "s01": true, ... },
  //   steps: { "s01_0": true, "s01_1": false, ... },
  //   streak: 0,
  //   lastActiveDate: "YYYY-MM-DD"
  // }
  let state = loadState();

  try {
    const [modRes, sessRes] = await Promise.all([
      fetch('content/modules.json'),
      fetch('content/sessions.json')
    ]);
    modules = await modRes.json();
    sessions = await sessRes.json();
  } catch (err) {
    console.error('Failed to load content JSON:', err);
    alert('Failed to load session content. Please ensure you are running on a local server or static host.');
    return;
  }

  // Populate session dropdown selector
  const sessionSelect = document.getElementById('session-select');
  sessionSelect.innerHTML = '';
  
  modules.forEach(mod => {
    const optgroup = document.createElement('optgroup');
    optgroup.label = `Module ${mod.id}: ${mod.title}`;
    
    const modSessions = sessions.filter(s => s.module === mod.id);
    modSessions.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      const isDone = state.completed[s.id] ? '✓ ' : '';
      opt.textContent = `${isDone}Session ${s.sessionNumber}: ${s.title}`;
      optgroup.appendChild(opt);
    });
    sessionSelect.appendChild(optgroup);
  });

  // Determine Today's Session (first uncompleted session)
  function getTodaysSessionId() {
    for (let s of sessions) {
      if (!state.completed[s.id]) {
        return s.id;
      }
    }
    return sessions[sessions.length - 1].id; // default to last if all done
  }

  currentSessionId = getTodaysSessionId();
  renderSession(currentSessionId);
  updateProgressUI();

  // Event Listeners
  sessionSelect.addEventListener('change', (e) => {
    currentSessionId = e.target.value;
    renderSession(currentSessionId);
  });

  document.getElementById('prev-btn').addEventListener('click', () => {
    navigateSession(-1);
  });

  document.getElementById('next-btn').addEventListener('click', () => {
    navigateSession(1);
  });

  document.getElementById('today-btn').addEventListener('click', () => {
    currentSessionId = getTodaysSessionId();
    renderSession(currentSessionId);
  });

  document.getElementById('random-session-btn').addEventListener('click', () => {
    const randomIdx = Math.floor(Math.random() * sessions.length);
    currentSessionId = sessions[randomIdx].id;
    renderSession(currentSessionId);
  });

  document.getElementById('mark-complete-btn').addEventListener('click', () => {
    toggleSessionComplete(currentSessionId);
  });

  // Hints toggle
  const hintsHeader = document.getElementById('hints-header');
  const hintsContent = document.getElementById('hints-content');
  const hintsToggleIcon = document.getElementById('hints-toggle-icon');
  
  hintsHeader.addEventListener('click', () => {
    hintsContent.classList.toggle('open');
    hintsToggleIcon.textContent = hintsContent.classList.contains('open') ? '▲' : '▼';
  });

  // Export / Import Modal Listeners
  const modalOverlay = document.getElementById('modal-overlay');
  const syncBtn = document.getElementById('export-import-btn');
  const closeModalBtn = document.getElementById('close-modal-btn');
  const importBtn = document.getElementById('import-btn');
  const syncTextarea = document.getElementById('sync-textarea');

  syncBtn.addEventListener('click', () => {
    syncTextarea.value = JSON.stringify(state, null, 2);
    modalOverlay.classList.add('open');
  });

  closeModalBtn.addEventListener('click', () => {
    modalOverlay.classList.remove('open');
  });

  importBtn.addEventListener('click', () => {
    try {
      const parsed = JSON.parse(syncTextarea.value);
      if (parsed && parsed.completed) {
        state = parsed;
        saveState(state);
        modalOverlay.classList.remove('open');
        renderSession(currentSessionId);
        updateProgressUI();
        alert('Progress successfully restored!');
      } else {
        alert('Invalid JSON structure. Missing "completed" object.');
      }
    } catch (e) {
      alert('Invalid JSON format. Please check your text.');
    }
  });

  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) {
      modalOverlay.classList.remove('open');
    }
  });

  function renderSession(id) {
    const session = sessions.find(s => s.id === id);
    if (!session) return;

    currentSessionId = id;
    sessionSelect.value = id;

    // Module & Title
    const modObj = modules.find(m => m.id === session.module);
    document.getElementById('session-module-tag').textContent = `Module ${session.module}: ${modObj ? modObj.title : ''} • Session ${session.sessionNumber} of 10`;
    document.getElementById('session-title').textContent = session.title;

    // Why
    document.getElementById('session-why').textContent = session.why;

    // Learn
    document.getElementById('learn-title').textContent = session.learn.title;
    const learnLink = document.getElementById('learn-link');
    let targetUrl = session.learn.url;
    if (session.learn.verify && !targetUrl.startsWith('http')) {
      targetUrl = `https://www.google.com/search?q=${encodeURIComponent(session.learn.title)}`;
    }
    learnLink.href = targetUrl;
    learnLink.textContent = session.learn.verify ? `Search & Read: "${session.learn.title}" →` : `Open Resource: ${session.learn.title} →`;

    // Steps (Do)
    const stepsList = document.getElementById('steps-list');
    stepsList.innerHTML = '';
    session.do.forEach((stepText, idx) => {
      const stepKey = `${session.id}_step_${idx}`;
      const isChecked = !!state.steps[stepKey];

      const li = document.createElement('li');
      li.className = `step-item ${isChecked ? 'completed' : ''}`;
      
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'step-checkbox';
      checkbox.checked = isChecked;
      checkbox.addEventListener('change', () => {
        state.steps[stepKey] = checkbox.checked;
        saveState(state);
        li.classList.toggle('completed', checkbox.checked);
      });

      const span = document.createElement('span');
      span.className = 'step-text';
      span.textContent = stepText;

      li.appendChild(checkbox);
      li.appendChild(span);
      stepsList.appendChild(li);
    });

    // Done
    document.getElementById('session-done').textContent = session.done;

    // Hints
    document.getElementById('hint-1').innerHTML = `<strong>Step 1:</strong> ${session.hints[0] || 'Break down the task into smaller sub-tasks.'}`;
    document.getElementById('hint-2').innerHTML = `<strong>Step 2:</strong> ${session.hints[1] || 'Check the documentation link provided in the Learn section.'}`;
    document.getElementById('hint-3').innerHTML = `<strong>Step 3:</strong> ${session.hints[2] || 'Ask AI or check sample SQL/Python snippets in standard guides.'}`;
    
    // Close hints by default on session change
    hintsContent.classList.remove('open');
    hintsToggleIcon.textContent = '▼';

    // Ship
    document.getElementById('ship-desc').textContent = session.ship;

    // Complete Button state
    const completeBtn = document.getElementById('mark-complete-btn');
    const isCompleted = !!state.completed[session.id];
    completeBtn.textContent = isCompleted ? '✓ Session Completed (Click to Undo)' : 'Mark Session Complete 🎉';
    completeBtn.style.background = isCompleted ? 'var(--success)' : 'var(--accent)';

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateSession(direction) {
    const currentIndex = sessions.findIndex(s => s.id === currentSessionId);
    const newIndex = currentIndex + direction;
    if (newIndex >= 0 && newIndex < sessions.length) {
      currentSessionId = sessions[newIndex].id;
      renderSession(currentSessionId);
    }
  }

  function toggleSessionComplete(id) {
    const isCompleted = !!state.completed[id];
    state.completed[id] = !isCompleted;

    if (!isCompleted) {
      // Update streak
      const today = new Date().toISOString().split('T')[0];
      if (state.lastActiveDate !== today) {
        state.streak = (state.streak || 0) + 1;
        state.lastActiveDate = today;
      }
    }

    saveState(state);
    updateProgressUI();
    renderSession(id);

    // If marked complete, auto advance to next session after a brief pause
    if (!isCompleted) {
      setTimeout(() => {
        const currentIndex = sessions.findIndex(s => s.id === id);
        if (currentIndex < sessions.length - 1) {
          currentSessionId = sessions[currentIndex + 1].id;
          renderSession(currentSessionId);
        }
      }, 400);
    }
  }

  function updateProgressUI() {
    const completedCount = Object.values(state.completed).filter(Boolean).length;
    const totalCount = sessions.length;
    const percent = Math.round((completedCount / totalCount) * 100);

    document.getElementById('progress-text').textContent = `Progress: ${completedCount}/${totalCount} Sessions (${percent}%)`;
    document.getElementById('streak-text').textContent = `🔥 ${state.streak || 0} Streak`;
    document.getElementById('progress-fill').style.width = `${percent}%`;

    // Update dropdown option prefixes
    const options = sessionSelect.querySelectorAll('option');
    options.forEach(opt => {
      const sId = opt.value;
      const sObj = sessions.find(s => s.id === sId);
      if (sObj) {
        const isDone = state.completed[sId] ? '✓ ' : '';
        opt.textContent = `${isDone}Session ${sObj.sessionNumber}: ${sObj.title}`;
      }
    });
  }

  function loadState() {
    try {
      const saved = localStorage.getItem('showup_analytics_state');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error loading localStorage:', e);
    }
    return {
      completed: {},
      steps: {},
      streak: 0,
      lastActiveDate: null
    };
  }

  function saveState(st) {
    try {
      localStorage.setItem('showup_analytics_state', JSON.stringify(st));
    } catch (e) {
      console.error('Error saving localStorage:', e);
    }
  }
});

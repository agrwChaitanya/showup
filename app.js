/* Show Up - Application Logic */

document.addEventListener('DOMContentLoaded', async () => {
  let modules = [];
  let sessions = [];
  let currentSessionId = 1;

  // Access Code Constant (defined in one constant per constraint)
  const ACCESS_CODE = "SHOWUP99";

  let state = loadState();

  // Check Access Gate
  const accessGateOverlay = document.getElementById('access-gate-overlay');
  const accessInput = document.getElementById('access-input');
  const accessSubmitBtn = document.getElementById('access-submit-btn');
  const accessError = document.getElementById('access-error');

  function checkAccess() {
    if (localStorage.getItem('showup_access_unlocked') === 'true') {
      accessGateOverlay.style.display = 'none';
    } else {
      accessGateOverlay.style.display = 'flex';
    }
  }

  accessSubmitBtn.addEventListener('click', () => {
    if (accessInput.value.trim().toUpperCase() === ACCESS_CODE) {
      localStorage.setItem('showup_access_unlocked', 'true');
      accessGateOverlay.style.display = 'none';
    } else {
      accessError.textContent = 'Invalid access code. Check your purchase email.';
    }
  });

  accessInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      accessSubmitBtn.click();
    }
  });

  checkAccess();

  let templates = [];
  try {
    const [modRes, sessRes, tempRes] = await Promise.all([
      fetch('content/modules.json'),
      fetch('content/sessions.json'),
      fetch('content/templates.json')
    ]);
    modules = await modRes.json();
    sessions = await sessRes.json();
    templates = await tempRes.json();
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
      opt.textContent = `${isDone}Session ${s.id}: ${s.title}`;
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
    return sessions[sessions.length - 1].id;
  }

  currentSessionId = getTodaysSessionId();
  renderSession(currentSessionId);
  updateProgressUI();
  renderRoadmap();

  // Navigation Tabs
  const tabToday = document.getElementById('tab-today');
  const tabRoadmap = document.getElementById('tab-roadmap');
  const tabTemplates = document.getElementById('tab-templates');
  const tabHelp = document.getElementById('tab-help');
  const viewToday = document.getElementById('view-today');
  const viewRoadmap = document.getElementById('view-roadmap');
  const viewTemplates = document.getElementById('view-templates');
  const viewHelp = document.getElementById('view-help');

  tabToday.addEventListener('click', () => {
    setActiveTab('today');
  });

  tabRoadmap.addEventListener('click', () => {
    setActiveTab('roadmap');
    renderRoadmap();
  });

  tabTemplates.addEventListener('click', () => {
    setActiveTab('templates');
    renderTemplates();
  });

  tabHelp.addEventListener('click', () => {
    setActiveTab('help');
  });

  function setActiveTab(tabName) {
    [tabToday, tabRoadmap, tabTemplates, tabHelp].forEach(t => t.classList.remove('active'));
    viewToday.classList.remove('active', 'hidden');
    viewRoadmap.classList.remove('active');
    viewTemplates.classList.remove('active');
    viewHelp.classList.remove('active');

    if (tabName === 'today') {
      tabToday.classList.add('active');
      viewToday.classList.add('active');
      viewToday.classList.remove('hidden');
    } else if (tabName === 'roadmap') {
      tabRoadmap.classList.add('active');
      viewRoadmap.classList.add('active');
      viewToday.classList.add('hidden');
    } else if (tabName === 'templates') {
      tabTemplates.classList.add('active');
      viewTemplates.classList.add('active');
      viewToday.classList.add('hidden');
    } else if (tabName === 'help') {
      tabHelp.classList.add('active');
      viewHelp.classList.add('active');
      viewToday.classList.add('hidden');
    }
  }

  function renderTemplates() {
    const container = document.getElementById('templates-list');
    container.innerHTML = '';

    templates.forEach(t => {
      const card = document.createElement('div');
      card.className = 'card template-card';

      const headerDiv = document.createElement('div');
      headerDiv.className = 'template-header';

      const h3 = document.createElement('h3');
      h3.className = 'template-title';
      h3.textContent = t.title;

      const copyBtn = document.createElement('button');
      copyBtn.className = 'primary';
      copyBtn.textContent = '📋 Copy Template';
      copyBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(t.body).then(() => {
          copyBtn.textContent = '✓ Copied!';
          copyBtn.style.background = 'var(--success)';
          setTimeout(() => {
            copyBtn.textContent = '📋 Copy Template';
            copyBtn.style.background = 'var(--accent)';
          }, 2000);
        }).catch(err => {
          console.error('Failed to copy text: ', err);
          alert('Failed to copy to clipboard.');
        });
      });

      headerDiv.appendChild(h3);
      headerDiv.appendChild(copyBtn);

      const whenP = document.createElement('p');
      whenP.className = 'template-when';
      whenP.innerHTML = `<strong>When to use:</strong> ${t.whenToUse}`;

      const pre = document.createElement('pre');
      pre.className = 'template-body';
      pre.textContent = t.body;

      card.appendChild(headerDiv);
      card.appendChild(whenP);
      card.appendChild(pre);
      container.appendChild(card);
    });
  }

  // Event Listeners for Session navigation
  sessionSelect.addEventListener('change', (e) => {
    currentSessionId = parseInt(e.target.value);
    renderSession(currentSessionId);
    setActiveTab('today');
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
    setActiveTab('today');
  });

  document.getElementById('random-session-btn').addEventListener('click', () => {
    const randomIdx = Math.floor(Math.random() * sessions.length);
    currentSessionId = sessions[randomIdx].id;
    renderSession(currentSessionId);
    setActiveTab('today');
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

  // Timer logic (35 minutes default)
  let timerInterval = null;
  let timeLeft = 35 * 60;
  let timerRunning = false;

  const timerDisplay = document.getElementById('timer-display');
  const timerToggleBtn = document.getElementById('timer-toggle-btn');
  const timerResetBtn = document.getElementById('timer-reset-btn');

  function updateTimerDisplay() {
    const mins = Math.floor(timeLeft / 60);
    const secs = timeLeft % 60;
    timerDisplay.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  timerToggleBtn.addEventListener('click', () => {
    if (timerRunning) {
      clearInterval(timerInterval);
      timerRunning = false;
      timerToggleBtn.textContent = 'Start Timer';
    } else {
      timerRunning = true;
      timerToggleBtn.textContent = 'Pause';
      timerInterval = setInterval(() => {
        if (timeLeft > 0) {
          timeLeft--;
          updateTimerDisplay();
        } else {
          clearInterval(timerInterval);
          timerRunning = false;
          timerToggleBtn.textContent = 'Start Timer';
          alert('⏱️ 35-minute session work block completed!');
        }
      }, 1000);
    }
  });

  timerResetBtn.addEventListener('click', () => {
    clearInterval(timerInterval);
    timerRunning = false;
    timeLeft = 35 * 60;
    timerToggleBtn.textContent = 'Start Timer';
    updateTimerDisplay();
  });

  updateTimerDisplay();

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
        renderRoadmap();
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
    document.getElementById('session-module-tag').textContent = `Module ${session.module}: ${modObj ? modObj.title : ''} • Session ${session.id} of 60`;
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

    // Notebook link
    const notebookSection = document.getElementById('notebook-section');
    const notebookLink = document.getElementById('notebook-link');
    if (session.notebook) {
      notebookLink.href = session.notebook;
      notebookSection.style.display = 'flex';
    } else {
      notebookSection.style.display = 'none';
    }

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
    document.getElementById('hint-1').innerHTML = `<strong>Hint 1:</strong> ${session.hints[0] || 'Break down the task into smaller sub-tasks.'}`;
    document.getElementById('hint-2').innerHTML = `<strong>Hint 2:</strong> ${session.hints[1] || 'Check the documentation link provided in the Learn section.'}`;
    document.getElementById('hint-3').innerHTML = `<strong>Full Answer / Guide:</strong> ${session.hints[2] || 'Ask AI or check sample SQL/Python snippets in standard guides.'}`;
    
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
      const today = new Date().toISOString().split('T')[0];
      if (state.lastActiveDate !== today) {
        state.streak = (state.streak || 0) + 1;
        state.lastActiveDate = today;
      }
    }

    saveState(state);
    updateProgressUI();
    renderSession(id);
    renderRoadmap();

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

    const options = sessionSelect.querySelectorAll('option');
    options.forEach(opt => {
      const sId = parseInt(opt.value);
      const sObj = sessions.find(s => s.id === sId);
      if (sObj) {
        const isDone = state.completed[sId] ? '✓ ' : '';
        opt.textContent = `${isDone}Session ${sObj.id}: ${sObj.title}`;
      }
    });
  }

  function renderRoadmap() {
    const roadmapContainer = document.getElementById('roadmap-modules');
    roadmapContainer.innerHTML = '';

    modules.forEach(mod => {
      const modDiv = document.createElement('div');
      modDiv.className = 'module-group';

      const h3 = document.createElement('h3');
      h3.className = 'module-title';
      h3.textContent = `Module ${mod.id}: ${mod.title}`;

      const p = document.createElement('p');
      p.className = 'module-subtitle';
      p.textContent = mod.subtitle || '';

      const grid = document.createElement('div');
      grid.className = 'roadmap-sessions-grid';

      const modSessions = sessions.filter(s => s.module === mod.id);
      modSessions.forEach(s => {
        const card = document.createElement('div');
        const isDone = !!state.completed[s.id];
        card.className = `roadmap-session-card ${isDone ? 'completed' : ''}`;

        const num = document.createElement('div');
        num.className = 'roadmap-session-num';
        num.textContent = `${isDone ? '✓ ' : ''}Session ${s.id}`;

        const name = document.createElement('div');
        name.className = 'roadmap-session-name';
        name.textContent = s.title;

        card.appendChild(num);
        card.appendChild(name);

        card.addEventListener('click', () => {
          currentSessionId = s.id;
          renderSession(currentSessionId);
          setActiveTab('today');
        });

        grid.appendChild(card);
      });

      modDiv.appendChild(h3);
      modDiv.appendChild(p);
      modDiv.appendChild(grid);
      roadmapContainer.appendChild(modDiv);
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

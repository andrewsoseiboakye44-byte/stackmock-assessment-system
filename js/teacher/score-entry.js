/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Score Entry Controller
 * Version: 1.0
 * ============================================================
 * Handles inline score inputs, instant float validations, live
 * statistics recalculation, and bulk data upserts to Supabase.
 * ============================================================
 */

let activeExams = [];
let assignedSubjects = [];
let studentsList = [];
let existingScores = [];
let gradingRules = [];

document.addEventListener('DOMContentLoaded', function() {
  requireTeacher().then(() => {
    initFilters();
    updateHeader();

    // Attach load button listener (or handle automatic loading)
    document.getElementById('examSelect').addEventListener('change', checkFiltersAndLoad);
    document.getElementById('subjectSelect').addEventListener('change', checkFiltersAndLoad);

    // Save button
    const saveBtn = document.getElementById('saveScoresBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', handleSaveScores);
    }
  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/**
 * Fetch filter lists (exams, subjects) on load
 */
async function initFilters() {
  const userId = getCurrentUserId();
  if (!userId || !window.supabaseClient) return;

  try {
    // 1. Fetch active exams
    const { data: exams, error: examError } = await supabaseClient
      .from('exams')
      .select('*')
      .eq('is_active', true)
      .order('exam_date', { ascending: false });

    if (examError) throw examError;
    activeExams = exams || [];

    const examSelect = document.getElementById('examSelect');
    if (examSelect) {
      examSelect.innerHTML = '<option value="">-- Select Exam Period --</option>' + 
        activeExams.map(ex => `<option value="${ex.id}">${ex.name} (Term: ${ex.term})</option>`).join('');
    }

    // 2. Fetch assigned subjects
    const { data: assignments, error: assignError } = await supabaseClient
      .from('teacher_subjects')
      .select(`
        subject_id,
        subjects:subject_id (id, name)
      `)
      .eq('teacher_id', userId);

    if (assignError) throw assignError;
    assignedSubjects = assignments?.map(a => a.subjects).filter(Boolean) || [];

    const subjectSelect = document.getElementById('subjectSelect');
    if (subjectSelect) {
      subjectSelect.innerHTML = '<option value="">-- Select Subject --</option>' + 
        assignedSubjects.map(sub => `<option value="${sub.id}">${sub.name}</option>`).join('');
    }

    // 3. Fetch active grading rules for live computations
    const { data: rules, error: rulesError } = await supabaseClient
      .from('grading_system')
      .select('*')
      .eq('grade_type', 'subject')
      .eq('is_active', true)
      .order('lower_bound', { ascending: false });

    if (rulesError) throw rulesError;
    gradingRules = rules || [];

  } catch (error) {
    console.error('❌ Error initializing filters:', error.message);
    showToast('Error loading filters: ' + error.message, 'danger');
  }
}

/**
 * Automate student list rendering once filter dropdowns are chosen
 */
function checkFiltersAndLoad() {
  const examId = document.getElementById('examSelect').value;
  const subjectId = document.getElementById('subjectSelect').value;

  if (examId && subjectId) {
    loadStudentsAndScores(examId, subjectId);
  } else {
    // Reset table
    const tbody = document.getElementById('scoresTableBody');
    if (tbody) tbody.innerHTML = `<tr><td colspan="5" class="empty-state-cell"><span class="empty-icon"><i class="fas fa-filter"></i></span><p>Select an exam and subject above to enter scores.</p></td></tr>`;
    resetStatsUI();
  }
}

/**
 * Load student roster and existing scores for chosen filters
 */
async function loadStudentsAndScores(examId, subjectId) {
  const tbody = document.getElementById('scoresTableBody');
  const loadingEl = document.getElementById('loadingOverlay');

  if (loadingEl) loadingEl.style.display = 'flex';

  try {
    // 1. Load active students only (archived students belong to past exams)
    const { data: students, error: studentError } = await supabaseClient
      .from('students')
      .select('*')
      .eq('is_archived', false)
      .order('full_name', { ascending: true });

    if (studentError) throw studentError;
    studentsList = students || [];

    // 2. Load existing scores
    const { data: scores, error: scoresError } = await supabaseClient
      .from('scores')
      .select('*')
      .eq('exam_id', examId)
      .eq('subject_id', subjectId);

    if (scoresError) throw scoresError;
    existingScores = scores || [];

    // 3. Render table
    renderScoresTable();
    
    // 4. Calculate live metrics from existing scores
    recalculateLiveStats();

  } catch (error) {
    console.error('❌ Error loading score sheet:', error.message);
    showToast('Error loading scores: ' + error.message, 'danger');
  } finally {
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

/**
 * Renders the score sheet table rows
 */
function renderScoresTable() {
  const tbody = document.getElementById('scoresTableBody');
  if (!tbody) return;

  if (studentsList.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-4">No enrolled students found in database.</td></tr>`;
    return;
  }

  const hasIndex = studentsList.some(s => s.index_number && s.index_number.trim() !== '');
  const indexHeader = document.getElementById('scoreEntryIndexHeader');
  if (indexHeader) {
    indexHeader.style.display = hasIndex ? '' : 'none';
  }

  tbody.innerHTML = studentsList.map((student, index) => {
    // Find matching score
    const match = existingScores.find(s => s.student_id === student.id);
    const scoreVal = match ? formatScore(match.score) : '';
    
    // Compute grade
    const gradeObj = scoreVal !== '' ? calculateGradeWithRules(scoreVal, gradingRules) : { grade: '-', remark: '-' };
    const gradeKey = gradeObj.grade.toLowerCase().replace(/[^a-z0-9]/g, '');
    const gradeClass = ['a1','b2','b3','c4','c5','c6','d7','e8','f9'].includes(gradeKey) ? gradeKey : '';

    return `
      <tr data-student-id="${student.id}" data-score-id="${match ? match.id : ''}">
        <td data-label="#">${index + 1}</td>
        <td data-label="Index No" class="score-index-cell" style="${hasIndex ? '' : 'display: none;'}"><code>${student.index_number || '<span class="text-muted">N/A</span>'}</code></td>
        <td data-label="Student Name"><strong>${student.full_name}</strong></td>
        <td data-label="Score (0-100)">
          <input type="number" inputmode="decimal"
                 class="form-control form-control-sm score-input text-center mx-auto" 
                 style="max-width: 100px;" value="${scoreVal}" min="0" max="100" step="0.1" 
                 placeholder="0.0" oninput="handleInlineInput(this)">
        </td>
        <td data-label="Grade">
          <span class="grade-badge ${gradeClass} grade-display">${gradeObj.grade}</span>
          <span class="text-muted small ms-2 remark-display">${gradeObj.remark}</span>
        </td>
      </tr>
    `;
  }).join('');
}

/**
 * Handles instant grade and dashboard stats recalculation on key stroke
 */
function handleInlineInput(inputEl) {
  const val = inputEl.value.trim();
  const tr = inputEl.closest('tr');
  const gradeDisplay = tr.querySelector('.grade-display');
  const remarkDisplay = tr.querySelector('.remark-display');

  // Helper: Apply grade color class
  function applyGradeClass(gradeDisplay, grade) {
    const allGradeClasses = ['a1','b2','b3','c4','c5','c6','d7','e8','f9'];
    allGradeClasses.forEach(c => gradeDisplay.classList.remove(c));
    const key = (grade || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (allGradeClasses.includes(key)) gradeDisplay.classList.add(key);
  }

  if (val === '') {
    inputEl.classList.remove('is-invalid');
    gradeDisplay.textContent = '-';
    applyGradeClass(gradeDisplay, '');
    remarkDisplay.textContent = '-';
    recalculateLiveStats();
    return;
  }

  // Float validation check
  const num = parseFloat(val);
  const isValid = !isNaN(num) && num >= 0 && num <= 100 && 
                  (!val.includes('.') || val.split('.')[1].length <= 1);

  if (!isValid) {
    inputEl.classList.add('is-invalid');
    gradeDisplay.textContent = 'Err';
    applyGradeClass(gradeDisplay, '');
    remarkDisplay.textContent = 'Invalid Score';
  } else {
    inputEl.classList.remove('is-invalid');
    const gradeObj = calculateGradeWithRules(num, gradingRules);
    gradeDisplay.textContent = gradeObj.grade;
    applyGradeClass(gradeDisplay, gradeObj.grade);
    remarkDisplay.textContent = gradeObj.remark;
  }

  // Recalculate stats dashboard instantly
  recalculateLiveStats();
}

/**
 * Compute average, pass rates, highest, lowest dynamically from UI inputs
 */
function recalculateLiveStats() {
  const inputs = document.querySelectorAll('.score-input');
  const examId = document.getElementById('examSelect').value;
  const currentExam = activeExams.find(ex => ex.id === examId);
  const passMark = currentExam ? currentExam.pass_mark : 40;

  let totalScores = 0;
  let sum = 0;
  let highest = -1;
  let lowest = 101;
  let passes = 0;

  inputs.forEach(input => {
    const val = input.value.trim();
    if (val !== '' && !input.classList.contains('is-invalid')) {
      const num = parseFloat(val);
      totalScores++;
      sum += num;
      if (num > highest) highest = num;
      if (num < lowest) lowest = num;
      if (num >= passMark) passes++;
    }
  });

  const avgEl = document.getElementById('liveClassAverage');
  const passEl = document.getElementById('livePassRate');
  const highestEl = document.getElementById('liveHighestScore');
  const lowestEl = document.getElementById('liveLowestScore');

  if (totalScores > 0) {
    const avg = sum / totalScores;
    const passRate = (passes / totalScores) * 100;

    if (avgEl) avgEl.textContent = formatScore(avg) + '%';
    if (passEl) passEl.textContent = formatScore(passRate) + '%';
    if (highestEl) highestEl.textContent = formatScore(highest);
    if (lowestEl) lowestEl.textContent = formatScore(lowest);
  } else {
    resetStatsUI();
  }
}

/**
 * Resets stats back to defaults
 */
function resetStatsUI() {
  const avgEl = document.getElementById('liveClassAverage');
  const passEl = document.getElementById('livePassRate');
  const highestEl = document.getElementById('liveHighestScore');
  const lowestEl = document.getElementById('liveLowestScore');

  if (avgEl) avgEl.textContent = '-';
  if (passEl) passEl.textContent = '-';
  if (highestEl) highestEl.textContent = '-';
  if (lowestEl) lowestEl.textContent = '-';
}

/**
 * Perform bulk scores upsert to database
 */
async function handleSaveScores() {
  const examId = document.getElementById('examSelect').value;
  const subjectId = document.getElementById('subjectSelect').value;
  const userId = getCurrentUserId();

  if (!examId || !subjectId) {
    showToast('Please select exam and subject first.', 'warning');
    return;
  }

  // Check if any inputs have errors
  const invalidInputs = document.querySelectorAll('.score-input.is-invalid');
  if (invalidInputs.length > 0) {
    showToast('Please fix invalid scores before saving.', 'danger');
    return;
  }

  const saveBtn = document.getElementById('saveScoresBtn');
  saveBtn.disabled = true;
  saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Saving...';

  const upsertData = [];
  const rows = document.querySelectorAll('#scoresTableBody tr');

  rows.forEach(row => {
    const studentId = row.dataset.studentId;
    const input = row.querySelector('.score-input');
    const val = input.value.trim();

    if (val !== '') {
      upsertData.push({
        student_id: studentId,
        subject_id: subjectId,
        exam_id: examId,
        score: parseFloat(val),
        entered_by: userId,
        entered_at: new Date().toISOString()
      });
    }
  });

  try {
    if (upsertData.length === 0) {
      showToast('No scores to save.', 'info');
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i class="fas fa-save me-1"></i> Save Scores';
      return;
    }

    // Perform Supabase upsert (combines insert and update on unique index conflict)
    const { error } = await supabaseClient
      .from('scores')
      .upsert(upsertData, { onConflict: 'student_id,subject_id,exam_id' });

    if (error) throw error;

    showToast(`Saved ${upsertData.length} scores successfully!`, 'success');
    
    // Reload student score list
    loadStudentsAndScores(examId, subjectId);

  } catch (error) {
    console.error('❌ Error saving scores:', error.message);
    showToast('Error saving scores: ' + error.message, 'danger');
  } finally {
    saveBtn.disabled = false;
    saveBtn.innerHTML = '<i class="fas fa-save me-1"></i> Save Scores';
  }
}

// Expose handlers globally
window.handleInlineInput = handleInlineInput;

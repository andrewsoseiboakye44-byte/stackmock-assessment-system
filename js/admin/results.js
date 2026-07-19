/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Reports & Results Controller
 * Version: 1.0
 * ============================================================
 * Generates class broadsheets (mastersheets) with print-friendly triggers.
 * ============================================================
 */

let examsList = [];
let subjectsList = [];
let gradingSystemRules = [];
let broadsheetSubscription = null;

// Debounce timer — prevents the broadsheet from re-rendering on every
// individual keystroke/save when multiple teachers write simultaneously.
// Groups rapid-fire Realtime events into a single reload after 1.2 s of quiet.
let _realtimeDebounceTimer = null;
let _pendingEventCount      = 0;


document.addEventListener('DOMContentLoaded', function() {
  requireAdmin().then(() => {
    initReportFilters();
    updateHeader();

    // Bind change/input listeners
    const sheetExamSelect = document.getElementById('sheetExamSelect');
    if (sheetExamSelect) {
      sheetExamSelect.addEventListener('change', function() {
        handleLoadBroadsheet(false);
        setupRealtimeSubscription(sheetExamSelect.value);
      });
    }
  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/**
 * Initialize filters (exams list) and fetch grading rules
 */
async function initReportFilters() {
  if (!window.supabaseClient) return;

  try {
    // Run all fetches in parallel for maximum performance
    const [examsRes, subjectsRes, rulesRes] = await Promise.all([
      supabaseClient.from('exams').select('*').order('exam_date', { ascending: false }),
      supabaseClient.from('subjects').select('*').order('name', { ascending: true }),
      supabaseClient.from('grading_system').select('*').order('lower_bound', { ascending: false })
    ]);

    if (examsRes.error) throw examsRes.error;
    if (subjectsRes.error) throw subjectsRes.error;
    if (rulesRes.error) throw rulesRes.error;

    examsList = examsRes.data || [];
    subjectsList = subjectsRes.data || [];
    gradingSystemRules = rulesRes.data || [];

    // Populate dropdowns only AFTER all lists are loaded!
    const el = document.getElementById('sheetExamSelect');
    if (el) {
      el.innerHTML = '<option value="">-- Select Exam Period --</option>' + 
        examsList.map(ex => `<option value="${ex.id}">${ex.name}</option>`).join('');

      // Auto-select the active exam or the latest exam on load
      if (examsList.length > 0) {
        const activeExam = examsList.find(ex => ex.is_active) || examsList[0];
        el.value = activeExam.id;
        // Load broadsheet and setup realtime subscription
        handleLoadBroadsheet(false);
        setupRealtimeSubscription(activeExam.id);
      }
    }

  } catch (error) {
    console.error('❌ Error initializing report filters:', error.message);
    showToast('Error initializing reports: ' + error.message, 'danger');
  }
}

/**
 * Extract numerical digit from grade prefix (e.g. A1 -> 1, F9 -> 9)
 */
function getGradeDigit(gradeStr) {
  const match = gradeStr.match(/\d+$/);
  return match ? parseInt(match[0], 10) : 9; // Default to 9 (Fail)
}

/**
 * Format positions ordinal suffix (e.g. 1st, 2nd, 3rd)
 */
function getOrdinalSuffix(num) {
  if (!num || isNaN(num)) return '-';
  const j = num % 10, k = num % 100;
  if (j === 1 && k !== 11) return num + "st";
  if (j === 2 && k !== 12) return num + "nd";
  if (j === 3 && k !== 13) return num + "rd";
  return num + "th";
}

/**
 * Standard compiler function for student performance matrices.
 * Treat missing subjects as 0.0 with F9 (9) grade.
 */
function compileStudentMetrics(students, scores, gradingSystemRules, subjectsList) {
  const gradingSubjectRules = gradingSystemRules.filter(r => r.grade_type === 'subject');
  const gradingAverageRules = gradingSystemRules.filter(r => r.grade_type === 'average');

  const summaries = students.map(student => {
    let totalScore = 0.0;
    const subjectCellsData = {};

    subjectsList.forEach(sub => {
      const match = scores.find(s => s.student_id === student.id && s.subject_id === sub.id);
      let scoreVal = 0.0;
      if (match) {
        scoreVal = parseFloat(match.score);
      }
      totalScore += scoreVal;

      const gradeObj = calculateGradeWithRules(scoreVal, gradingSubjectRules);
      const gradeStr = gradeObj.grade || 'F9';
      const numericGrade = getGradeDigit(gradeStr);

      subjectCellsData[sub.id] = {
        score: scoreVal,
        grade: gradeStr,
        numericGrade: numericGrade,
        remark: gradeObj.remark || 'Fail'
      };
    });

    const averageScore = subjectsList.length > 0 ? (totalScore / subjectsList.length) : 0.0;

    // Aggregate calculation: Best 4 Core + Best 2 Elective
    const coreGrades = [];
    const electiveGrades = [];

    subjectsList.forEach(sub => {
      const cell = subjectCellsData[sub.id];
      if (sub.subject_type === 'core') {
        coreGrades.push(cell.numericGrade);
      } else {
        electiveGrades.push(cell.numericGrade);
      }
    });

    coreGrades.sort((a, b) => a - b);
    electiveGrades.sort((a, b) => a - b);

    let coreSum = 0;
    for (let i = 0; i < 4; i++) {
      coreSum += (i < coreGrades.length) ? coreGrades[i] : 9;
    }

    let electiveSum = 0;
    for (let i = 0; i < 2; i++) {
      electiveSum += (i < electiveGrades.length) ? electiveGrades[i] : 9;
    }

    const aggregate = coreSum + electiveSum;
    const remarkObj = calculateGradeWithRules(averageScore, gradingAverageRules);

    return {
      studentId: student.id,
      studentName: student.full_name,
      studentIndex: student.index_number,
      totalScore,
      averageScore,
      aggregate,
      remark: remarkObj.grade || 'Fail',
      remarkDesc: remarkObj.remark || '',
      subjectCellsData
    };
  });

  // Sort by averageScore descending for ranking (preventing ties and bias with precise float)
  const ranked = [...summaries].sort((a, b) => b.averageScore - a.averageScore);

  let currentRank = 1;
  ranked.forEach((item, idx) => {
    if (idx > 0 && item.averageScore < ranked[idx - 1].averageScore) {
      currentRank = idx + 1;
    }
    item.rank = currentRank;
  });

  return { summaries, ranked };
}

/**
 * Compile and render the class broadsheet
 * @param {boolean} isSilent - If true, skips showing the full-page table block loader.
 */
async function handleLoadBroadsheet(isSilent = false) {
  const examId = document.getElementById('sheetExamSelect').value;
  const tbody = document.getElementById('broadsheetTableBody');
  const thead = document.getElementById('broadsheetTableHead');
  const loader = document.getElementById('loadingBroadsheet');

  if (!examId) {
    if (tbody) {
      const colSpan = subjectsList.length + 7;
      tbody.innerHTML = `<tr><td colspan="${colSpan}" class="empty-state-cell"><span class="empty-icon"><i class="fas fa-chart-line"></i></span><p>Select an exam period above to compile the broadsheet.</p></td></tr>`;
    }
    const badge = document.getElementById('liveSyncBadge');
    if (badge) badge.style.display = 'none';
    return;
  }

  if (loader && !isSilent) loader.style.display = 'flex';
  if (tbody && !isSilent) tbody.innerHTML = '';

  try {
    // 1. Load scores for this exam
    const { data: scores, error: scoresErr } = await supabaseClient
      .from('scores')
      .select('*')
      .eq('exam_id', examId);

    if (scoresErr) throw scoresErr;

    // 2. Always load ALL active students — they appear on the broadsheet
    //    regardless of whether scores have been entered yet.
    const { data: activeStudents, error: activeErr } = await supabaseClient
      .from('students')
      .select('*')
      .eq('is_archived', false)
      .order('full_name', { ascending: true });

    if (activeErr) throw activeErr;

    // 3. Also pull in any ARCHIVED students who have scores in this exam.
    //    This handles old mocks: after a class is archived, their exam data
    //    is still retrievable when selecting that past exam period.
    const activeIds       = new Set((activeStudents || []).map(s => s.id));
    const scoredIds       = [...new Set((scores || []).map(s => s.student_id))];
    const archivedScoredIds = scoredIds.filter(id => !activeIds.has(id));

    let archivedStudents = [];
    if (archivedScoredIds.length > 0) {
      const { data: archData } = await supabaseClient
        .from('students')
        .select('*')
        .in('id', archivedScoredIds);
      archivedStudents = archData || [];
    }

    // 4. Merge: active first, then archived who have scores in this exam.
    //    Sort the full list alphabetically.
    const students = [...(activeStudents || []), ...archivedStudents]
      .sort((a, b) => a.full_name.localeCompare(b.full_name));


    // 5. Fetch school settings safely
    let school = null;
    try {
      const { data: schoolData } = await supabaseClient
        .from('school_settings')
        .select('*')
        .limit(1);
      if (schoolData && schoolData.length > 0) {
        school = schoolData[0];
      }
    } catch (e) {
      console.warn('Could not load school settings for print header:', e.message);
    }

    // 5. Update Print Header Details
    const exam = examsList.find(ex => ex.id === examId);
    const printSchoolName = document.getElementById('printSchoolName');
    if (printSchoolName) {
      printSchoolName.textContent = (school && school.school_name) || 'Stack Assessment School';
    }
    const printExamPeriod = document.getElementById('printExamPeriod');
    if (printExamPeriod && exam) {
      printExamPeriod.textContent = `Exam Period: ${exam.name || '-'} (${exam.term || '-'})`;
    }
    const printDate = document.getElementById('printDate');
    if (printDate) {
      printDate.textContent = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }

    // hasIndex: only show index column when any student has a REAL index number
    const hasIndex = students.some(s => s.index_number && !s.index_number.startsWith('NOIDX-'));

    // Group subjects
    const coreSubjects = subjectsList.filter(s => s.subject_type === 'core');
    const electiveSubjects = subjectsList.filter(s => s.subject_type === 'elective');

    // Setup table headers: dynamic double-row subject groups columns
    if (thead) {
      let row1 = `
        <tr>
          <th rowspan="2" style="vertical-align: middle; width: 60px;">#</th>
          ${hasIndex ? '<th rowspan="2" style="vertical-align: middle;">Index Number</th>' : ''}
          <th rowspan="2" style="vertical-align: middle;">Student Name</th>
      `;
      if (coreSubjects.length > 0) {
        row1 += `<th colspan="${coreSubjects.length}" class="text-center table-primary" style="vertical-align: middle; background-color: hsl(var(--primary) / 0.15) !important;">Core Subjects</th>`;
      }
      if (electiveSubjects.length > 0) {
        row1 += `<th colspan="${electiveSubjects.length}" class="text-center table-success" style="vertical-align: middle; background-color: hsl(var(--success) / 0.15) !important;">Elective Subjects</th>`;
      }
      row1 += `
          <th colspan="5" class="text-center bg-dark bg-opacity-10" style="vertical-align: middle;">Academic Performance</th>
        </tr>
      `;

      let row2 = '<tr>';
      coreSubjects.forEach(s => {
        row2 += `<th>${s.name}</th>`;
      });
      electiveSubjects.forEach(s => {
        row2 += `<th>${s.name}</th>`;
      });
      row2 += `
          <th class="table-primary">Total</th>
          <th class="table-primary">Aggregate</th>
          <th class="table-primary">Average</th>
          <th class="table-primary">Rank</th>
          <th class="table-primary">Remark</th>
        </tr>
      `;

      thead.innerHTML = row1 + row2;
    }

    if (tbody) {
      if (!students || students.length === 0) {
        const colSpan = subjectsList.length + 8;
        tbody.innerHTML = `<tr><td colspan="${colSpan}" class="empty-state-cell"><span class="empty-icon"><i class="fas fa-users"></i></span><p>No students enrolled yet.<br><span class="text-muted">Go to the Students page and enroll students first.</span></p></td></tr>`;
        return;
      }

      // Compile summaries safely passing scores
      const { ranked } = compileStudentMetrics(students, scores || [], gradingSystemRules, subjectsList);

      tbody.innerHTML = ranked.map((summary, idx) => {
        const subjectCells = [
          ...coreSubjects.map(sub => {
            const cell = summary.subjectCellsData[sub.id];
            const gradeKey = (cell.grade || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const gradeClass = ['a1','b2','b3','c4','c5','c6','d7','e8','f9'].includes(gradeKey) ? gradeKey : '';
            return `<td class="text-center">
              <div class="fw-semibold">${formatScore(cell.score)}</div>
              <span class="grade-badge ${gradeClass}" style="font-size:0.7rem; padding: 2px 6px;">${cell.grade}</span>
            </td>`;
          }),
          ...electiveSubjects.map(sub => {
            const cell = summary.subjectCellsData[sub.id];
            const gradeKey = (cell.grade || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const gradeClass = ['a1','b2','b3','c4','c5','c6','d7','e8','f9'].includes(gradeKey) ? gradeKey : '';
            return `<td class="text-center">
              <div class="fw-semibold">${formatScore(cell.score)}</div>
              <span class="grade-badge ${gradeClass}" style="font-size:0.7rem; padding: 2px 6px;">${cell.grade}</span>
            </td>`;
          })
        ].join('');

        return `
          <tr>
            <td>${idx + 1}</td>
            ${hasIndex ? `<td><code>${(summary.studentIndex && !summary.studentIndex.startsWith('NOIDX-')) ? summary.studentIndex : '<span class="text-muted">N/A</span>'}</code></td>` : ''}
            <td><strong>${summary.studentName}</strong></td>
            ${subjectCells}
            <td class="font-monospace text-center col-summary">${formatScore(summary.totalScore)}</td>
            <td class="font-monospace text-center col-summary fw-bold">${summary.aggregate}</td>
            <td class="font-monospace text-center col-summary">${formatScore(summary.averageScore)}%</td>
            <td class="font-monospace text-center col-summary fw-bold">${getOrdinalSuffix(summary.rank)}</td>
            <td class="fw-semibold col-summary">${summary.remark}</td>
          </tr>
        `;
      }).join('');
    }

  } catch (error) {
    console.error('❌ Error compiling broadsheet:', error.message);
    showToast('Error compiling broadsheet: ' + error.message, 'danger');
  } finally {
    if (loader) loader.style.display = 'none';
  }
}

/**
 * Setup Realtime score synchronized database channel listener
 */
function setupRealtimeSubscription(examId) {
  if (broadsheetSubscription) {
    supabaseClient.removeChannel(broadsheetSubscription);
    broadsheetSubscription = null;
  }

  if (!examId) {
    const badge = document.getElementById('liveSyncBadge');
    if (badge) badge.style.display = 'none';
    return;
  }

  console.log(`📡 SAS: Subscribing to realtime scores for exam ID: ${examId}`);

  broadsheetSubscription = supabaseClient
    .channel('broadsheet-live-sync')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'scores',
        filter: `exam_id=eq.${examId}`
      },
      (payload) => {
        _pendingEventCount++;
        clearTimeout(_realtimeDebounceTimer);
        _realtimeDebounceTimer = setTimeout(() => {
          console.log(`⚡ SAS: Realtime sync — batched ${_pendingEventCount} score change(s). Reloading broadsheet...`);
          _pendingEventCount = 0;
          handleLoadBroadsheet(true); // silent reload — no flash
        }, 1200); // wait 1.2 s after the last event before reloading
      }
    )
    .subscribe((status) => {
      const badge = document.getElementById('liveSyncBadge');
      if (badge) {
        if (status === 'SUBSCRIBED') {
          badge.style.display = 'inline-flex';
        } else {
          badge.style.display = 'none';
        }
      }
    });
}

/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Teacher Dashboard Statistics
 * Version: 1.0
 * ============================================================
 * Calculates and displays dashboard metrics for the teacher dashboard.
 * ============================================================
 */

document.addEventListener('DOMContentLoaded', function() {
  requireTeacher().then(() => {
    loadTeacherStats();
    updateHeader();
  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/**
 * Load stats for the currently authenticated teacher
 */
async function loadTeacherStats() {
  const userId = getCurrentUserId();
  if (!userId || !window.supabaseClient) return;

  const assignedListEl = document.getElementById('assignedSubjectsList');
  const countEl = document.getElementById('totalScoresCount');
  const avgEl = document.getElementById('teacherClassAverage');
  const passEl = document.getElementById('teacherPassRate');

  try {
    // 1. Fetch assigned subjects
    const { data: assignments, error: assignError } = await supabaseClient
      .from('teacher_subjects')
      .select(`
        subject_id,
        subjects:subject_id (id, name, subject_type)
      `)
      .eq('teacher_id', userId);

    if (assignError) throw assignError;

    const subjects = assignments?.map(a => a.subjects).filter(Boolean) || [];

    if (assignedListEl) {
      if (subjects.length === 0) {
        assignedListEl.innerHTML = '<li class="list-group-item text-muted bg-transparent border-0 px-0">No subjects assigned yet.</li>';
      } else {
        assignedListEl.innerHTML = subjects.map(sub => `
          <li class="d-flex justify-content-between align-items-center mb-2">
            <span><i class="fas fa-book me-2 text-primary"></i>${sub.name}</span>
            <span class="badge ${sub.subject_type === 'core' ? 'badge-primary-custom' : 'badge-secondary-custom'}">${sub.subject_type}</span>
          </li>
        `).join('');
      }
    }

    // Store assigned subjects globally for other pages if needed
    window.teacherSubjects = subjects;

    // 2. Fetch scores entered by this teacher
    const { data: scores, error: scoresError } = await supabaseClient
      .from('scores')
      .select('score, exam_id, exams:exam_id(pass_mark)')
      .eq('entered_by', userId);

    if (scoresError) throw scoresError;

    if (scores && scores.length > 0) {
      const totalCount = scores.length;
      if (countEl) countEl.textContent = totalCount;

      // Class average
      const sum = scores.reduce((acc, curr) => acc + parseFloat(curr.score), 0);
      const avg = sum / totalCount;
      if (avgEl) avgEl.textContent = formatScore(avg) + '%';

      // Pass rate
      let passes = 0;
      scores.forEach(s => {
        const passMark = s.exams?.pass_mark ?? 40;
        if (parseFloat(s.score) >= passMark) {
          passes++;
        }
      });
      const passRate = (passes / totalCount) * 100;
      if (passEl) passEl.textContent = formatScore(passRate) + '%';
    } else {
      if (countEl) countEl.textContent = '0';
      if (avgEl) avgEl.textContent = 'N/A';
      if (passEl) passEl.textContent = 'N/A';
    }

  } catch (error) {
    console.error('❌ Error loading teacher stats:', error.message);
    showToast('Error loading stats: ' + error.message, 'danger');
  }
}

/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Exam Management
 * Version: 1.0
 * ============================================================
 * Coordinates mock exams CRUD and status triggers.
 * ============================================================
 */

document.addEventListener('DOMContentLoaded', function() {
  requireAdmin().then(() => {
    loadExams();
    updateHeader();

    // Attach form submit listeners
    const addExamForm = document.getElementById('addExamForm');
    if (addExamForm) {
      addExamForm.addEventListener('submit', handleAddExam);
    }

    const editExamForm = document.getElementById('editExamForm');
    if (editExamForm) {
      editExamForm.addEventListener('submit', handleEditExam);
    }
  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/**
 * Load all exams from database
 */
async function loadExams() {
  const loadingEl = document.getElementById('loadingExams');
  const tableBody = document.getElementById('examsTableBody');
  const countEl = document.getElementById('examCount');

  try {
    if (loadingEl) loadingEl.style.display = 'block';
    if (tableBody) tableBody.innerHTML = '';

    const { data: exams, error } = await supabaseClient
      .from('exams')
      .select('*')
      .order('exam_date', { ascending: false });

    if (error) throw error;

    if (countEl) countEl.textContent = exams?.length || 0;

    if (tableBody) {
      if (!exams || exams.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="7" class="empty-state-cell">
              <span class="empty-icon"><i class="fas fa-file-invoice"></i></span>
              <p>No exam periods created yet.<br><span class="text-muted">Click "Add Exam" to get started.</span></p>
            </td>
          </tr>
        `;
      } else {
        tableBody.innerHTML = exams.map((exam, index) => {
          const activeToggleIcon = exam.is_active ? 'fa-toggle-on text-success' : 'fa-toggle-off text-muted';
          return `
            <tr data-search-name="${exam.name.toLowerCase()}" data-search-term="${(exam.term || '').toLowerCase()}">
              <td data-label="#">${index + 1}</td>
              <td data-label="Exam Name"><strong>${exam.name}</strong></td>
              <td data-label="Term">${exam.term}</td>
              <td data-label="Date"><code>${formatDate(exam.exam_date)}</code></td>
              <td data-label="Pass Mark"><code>${exam.pass_mark}%</code></td>
              <td data-label="Status">
                <button class="btn btn-sm btn-link fs-4 p-0 border-0 me-2 align-middle" onclick="toggleExamActive('${exam.id}', ${exam.is_active})" title="Toggle Active Status" aria-label="Toggle exam status">
                  <i class="fas ${activeToggleIcon}"></i>
                </button>
                <span class="badge ${exam.is_active ? 'badge-success' : 'badge-light'} align-middle">
                  ${exam.is_active ? 'Active' : 'Inactive'}
                </span>
              </td>
              <td class="actions-cell">
                <div class="table-actions">
                  <button class="btn btn-sm btn-outline-secondary" title="Edit Exam" onclick="openEditModal('${exam.id}', '${exam.name.replace(/'/g, "\\'") }', '${exam.term}', '${exam.exam_date}', ${exam.pass_mark}, ${exam.is_active})">
                    <i class="fas fa-edit"></i>
                  </button>
                  <button class="btn btn-sm btn-outline-danger" title="Delete Exam" onclick="deleteExam('${exam.id}', '${exam.name.replace(/'/g, "\\'") }')">
                    <i class="fas fa-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }
    }
  } catch (error) {
    console.error('❌ Error loading exams:', error.message);
    showToast('Error loading exams: ' + error.message, 'danger');
  } finally {
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

/**
 * Add new exam
 */
async function handleAddExam(e) {
  e.preventDefault();
  const name = document.getElementById('examName').value.trim();
  const term = document.getElementById('examTerm').value.trim();
  const date = document.getElementById('examDate').value;
  const passMark = parseInt(document.getElementById('examPassMark').value);
  const isActive = document.getElementById('examIsActive').checked;

  const validName = validateName(name);
  if (!validName.isValid) {
    showToast(validName.message, 'danger');
    return;
  }

  const validDate = validateDate(date);
  if (!validDate.isValid) {
    showToast(validDate.message, 'danger');
    return;
  }

  try {
    const uniqueCheck = await checkUnique('exams', 'name', name);
    if (!uniqueCheck.isValid) {
      showToast(uniqueCheck.message, 'danger');
      return;
    }

    const { error } = await supabaseClient
      .from('exams')
      .insert({
        name,
        term,
        exam_date: date,
        pass_mark: passMark,
        is_active: isActive
      });

    if (error) throw error;

    document.getElementById('addExamForm').reset();
    document.getElementById('examPassMark').value = 40; // reset to default
    const modal = bootstrap.Modal.getInstance(document.getElementById('addExamModal'));
    if (modal) modal.hide();

    showToast(`Exam "${name}" created successfully!`, 'success');
    loadExams();

  } catch (error) {
    console.error('❌ Error creating exam:', error.message);
    showToast('Error creating exam: ' + error.message, 'danger');
  }
}

/**
 * Open edit modal
 */
function openEditModal(id, name, term, date, passMark, isActive) {
  document.getElementById('editExamId').value = id;
  document.getElementById('editExamName').value = name;
  document.getElementById('editExamTerm').value = term;
  document.getElementById('editExamDate').value = date;
  document.getElementById('editExamPassMark').value = passMark;
  document.getElementById('editExamIsActive').checked = isActive;

  const modal = new bootstrap.Modal(document.getElementById('editExamModal'));
  modal.show();
}

/**
 * Edit exam parameters
 */
async function handleEditExam(e) {
  e.preventDefault();
  const id = document.getElementById('editExamId').value;
  const name = document.getElementById('editExamName').value.trim();
  const term = document.getElementById('editExamTerm').value.trim();
  const date = document.getElementById('editExamDate').value;
  const passMark = parseInt(document.getElementById('editExamPassMark').value);
  const isActive = document.getElementById('editExamIsActive').checked;

  const validName = validateName(name);
  if (!validName.isValid) {
    showToast(validName.message, 'danger');
    return;
  }

  const validDate = validateDate(date);
  if (!validDate.isValid) {
    showToast(validDate.message, 'danger');
    return;
  }

  try {
    const uniqueCheck = await checkUnique('exams', 'name', name, id);
    if (!uniqueCheck.isValid) {
      showToast(uniqueCheck.message, 'danger');
      return;
    }

    const { error } = await supabaseClient
      .from('exams')
      .update({
        name,
        term,
        exam_date: date,
        pass_mark: passMark,
        is_active: isActive
      })
      .eq('id', id);

    if (error) throw error;

    const modal = bootstrap.Modal.getInstance(document.getElementById('editExamModal'));
    if (modal) modal.hide();

    showToast(`Exam parameters updated successfully!`, 'success');
    loadExams();

  } catch (error) {
    console.error('❌ Error updating exam:', error.message);
    showToast('Error updating exam: ' + error.message, 'danger');
  }
}

/**
 * Toggle active toggle on exams table
 */
async function toggleExamActive(id, currentStatus) {
  try {
    const { error } = await supabaseClient
      .from('exams')
      .update({ is_active: !currentStatus })
      .eq('id', id);

    if (error) throw error;

    showToast(`Exam status changed successfully!`, 'success');
    loadExams();

  } catch (error) {
    console.error('❌ Error toggling exam status:', error.message);
    showToast('Error toggling exam status: ' + error.message, 'danger');
  }
}

/**
 * Delete exam record
 */
async function deleteExam(id, name) {
  if (!confirm(`Are you sure you want to delete "${name}"? Warning: Deleting an exam period will cascadingly delete ALL student scores submitted for this exam!`)) {
    return;
  }

  try {
    const { error } = await supabaseClient
      .from('exams')
      .delete()
      .eq('id', id);

    if (error) throw error;

    showToast(`Exam period "${name}" deleted successfully.`, 'success');
    loadExams();

  } catch (error) {
    console.error('❌ Error deleting exam:', error.message);
    showToast('Error deleting exam: ' + error.message, 'danger');
  }
}

// Export functions to global scope
window.openEditModal = openEditModal;
window.toggleExamActive = toggleExamActive;
window.deleteExam = deleteExam;

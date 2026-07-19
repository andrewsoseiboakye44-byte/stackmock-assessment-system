/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Subject Management
 * Version: 1.0
 * ============================================================
 * Handles CRUD operations for Core and Elective subjects.
 * ============================================================
 */

document.addEventListener('DOMContentLoaded', function() {
  requireAdmin().then(() => {
    loadSubjects();
    updateHeader();

    // Attach form submit listener
    const addSubjectForm = document.getElementById('addSubjectForm');
    if (addSubjectForm) {
      addSubjectForm.addEventListener('submit', handleAddSubject);
    }
    
    const editSubjectForm = document.getElementById('editSubjectForm');
    if (editSubjectForm) {
      editSubjectForm.addEventListener('submit', handleEditSubject);
    }
  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/**
 * Load all subjects from database
 */
async function loadSubjects() {
  const loadingEl = document.getElementById('loadingSubjects');
  const tableBody = document.getElementById('subjectsTableBody');
  const countEl = document.getElementById('subjectCount');

  try {
    if (loadingEl) loadingEl.style.display = 'block';
    if (tableBody) tableBody.innerHTML = '';

    const { data: subjects, error } = await supabaseClient
      .from('subjects')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;

    if (countEl) countEl.textContent = subjects?.length || 0;

    if (tableBody) {
      if (!subjects || subjects.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="4" class="empty-state-cell">
              <span class="empty-icon"><i class="fas fa-book-open"></i></span>
              <p>No subjects registered yet.<br><span class="text-muted">Click "Add Subject" to begin.</span></p>
            </td>
          </tr>
        `;
      } else {
        tableBody.innerHTML = subjects.map((subject, index) => `
          <tr data-search-name="${subject.name.toLowerCase()}" data-search-type="${subject.subject_type.toLowerCase()}">
            <td data-label="#">${index + 1}</td>
            <td data-label="Subject Name"><strong>${subject.name}</strong></td>
            <td data-label="Type">
              <span class="badge ${subject.subject_type === 'core' ? 'badge-primary-custom' : 'badge-secondary-custom'}">
                ${subject.subject_type.charAt(0).toUpperCase() + subject.subject_type.slice(1)}
              </span>
            </td>
            <td class="actions-cell">
              <div class="table-actions">
                <button class="btn btn-sm btn-outline-secondary" title="Edit Subject" onclick="openEditModal('${subject.id}', '${subject.name.replace(/'/g, "\\'") }', '${subject.subject_type}')">
                  <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" title="Delete Subject" onclick="deleteSubject('${subject.id}', '${subject.name.replace(/'/g, "\\'") }')">
                  <i class="fas fa-trash"></i>
                </button>
              </div>
            </td>
          </tr>
        `).join('');
      }
    }
  } catch (error) {
    console.error('❌ Error loading subjects:', error.message);
    showToast('Error loading subjects: ' + error.message, 'danger');
  } finally {
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

/**
 * Add new subject
 */
async function handleAddSubject(e) {
  e.preventDefault();
  const name = document.getElementById('subjectName').value.trim();
  const type = document.getElementById('subjectType').value;

  const validName = validateName(name);
  if (!validName.isValid) {
    showToast(validName.message, 'danger');
    return;
  }

  try {
    // Check if name is unique
    const uniqueCheck = await checkUnique('subjects', 'name', name);
    if (!uniqueCheck.isValid) {
      showToast(uniqueCheck.message, 'danger');
      return;
    }

    const { error } = await supabaseClient
      .from('subjects')
      .insert({ name: name, subject_type: type });

    if (error) throw error;

    // Reset and close
    document.getElementById('addSubjectForm').reset();
    const modal = bootstrap.Modal.getInstance(document.getElementById('addSubjectModal'));
    if (modal) modal.hide();

    showToast(`Subject "${name}" added successfully!`, 'success');
    loadSubjects();

  } catch (error) {
    console.error('❌ Error adding subject:', error.message);
    showToast('Error adding subject: ' + error.message, 'danger');
  }
}

/**
 * Open edit modal
 */
function openEditModal(id, name, type) {
  document.getElementById('editSubjectId').value = id;
  document.getElementById('editSubjectName').value = name;
  document.getElementById('editSubjectType').value = type;

  const modal = new bootstrap.Modal(document.getElementById('editSubjectModal'));
  modal.show();
}

/**
 * Save edited subject details
 */
async function handleEditSubject(e) {
  e.preventDefault();
  const id = document.getElementById('editSubjectId').value;
  const name = document.getElementById('editSubjectName').value.trim();
  const type = document.getElementById('editSubjectType').value;

  const validName = validateName(name);
  if (!validName.isValid) {
    showToast(validName.message, 'danger');
    return;
  }

  try {
    // Check uniqueness (exclude current subject ID)
    const uniqueCheck = await checkUnique('subjects', 'name', name, id);
    if (!uniqueCheck.isValid) {
      showToast(uniqueCheck.message, 'danger');
      return;
    }

    const { error } = await supabaseClient
      .from('subjects')
      .update({ name: name, subject_type: type })
      .eq('id', id);

    if (error) throw error;

    const modal = bootstrap.Modal.getInstance(document.getElementById('editSubjectModal'));
    if (modal) modal.hide();

    showToast(`Subject updated successfully!`, 'success');
    loadSubjects();

  } catch (error) {
    console.error('❌ Error editing subject:', error.message);
    showToast('Error editing subject: ' + error.message, 'danger');
  }
}

/**
 * Delete a subject
 */
async function deleteSubject(id, name) {
  if (!confirm(`Are you sure you want to delete "${name}"? Warning: Deleting a subject will cascade delete all student scores recorded for this subject!`)) {
    return;
  }

  try {
    const { error } = await supabaseClient
      .from('subjects')
      .delete()
      .eq('id', id);

    if (error) throw error;

    showToast(`Subject "${name}" deleted successfully.`, 'success');
    loadSubjects();

  } catch (error) {
    console.error('❌ Error deleting subject:', error.message);
    showToast('Error deleting subject: ' + error.message, 'danger');
  }
}

// Expose openEditModal globally
window.openEditModal = openEditModal;
window.deleteSubject = deleteSubject;

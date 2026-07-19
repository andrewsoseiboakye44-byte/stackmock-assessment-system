/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Student Management
 * Version: 2.0
 * ============================================================
 * Handles student records CRUD: Create, Read, Update, Delete.
 *
 * INDEX NUMBER CONSISTENCY RULE
 * ─────────────────────────────
 * The system enforces a uniform index-number policy:
 *   • If ANY existing student has an index number  → ALL must.
 *   • If NO existing student has an index number   → NONE should.
 *   • When the very first student is added         → admin chooses freely;
 *     that choice becomes the pattern for all future students.
 * ============================================================
 */

document.addEventListener('DOMContentLoaded', function() {
  requireAdmin().then(() => {
    loadStudents();
    updateHeader();

    const addStudentForm = document.getElementById('addStudentForm');
    if (addStudentForm) addStudentForm.addEventListener('submit', handleAddStudent);

    const editStudentForm = document.getElementById('editStudentForm');
    if (editStudentForm) editStudentForm.addEventListener('submit', handleEditStudent);

    const bulkImportForm = document.getElementById('bulkImportForm');
    if (bulkImportForm) bulkImportForm.addEventListener('submit', handleBulkImport);

    // Dynamically adapt Add Student modal when it opens
    const addModal = document.getElementById('addStudentModal');
    if (addModal) {
      addModal.addEventListener('show.bs.modal', adaptAddModalToPattern);
    }

  }).catch(err => {
    console.error('❌ Auth check failed:', err);
  });
});

/* ─────────────────────────────────────────────────────────────
   INDEX PATTERN HELPERS
   ─────────────────────────────────────────────────────────────
   'required'  → all existing students have an index number
   'forbidden' → no existing students have an index number
   'optional'  → no students yet; admin can freely choose
   ───────────────────────────────────────────────────────────── */

async function getIndexPattern() {
  if (!window.supabaseClient) return 'optional';
  const { data } = await supabaseClient
    .from('students').select('index_number')
    .eq('is_archived', false)   // only active students set the pattern
    .limit(2000);
  if (!data || data.length === 0) return 'optional';
  const withIndex = data.filter(s => !isAutoIdx(s.index_number));
  if (withIndex.length === data.length) return 'required';
  if (withIndex.length === 0)           return 'forbidden';
  return 'mixed';
}

async function getIndexPatternExcluding(excludeId) {
  if (!window.supabaseClient) return 'optional';
  const { data } = await supabaseClient
    .from('students').select('id, index_number')
    .eq('is_archived', false)   // only active students set the pattern
    .neq('id', excludeId)
    .limit(2000);
  if (!data || data.length === 0) return 'optional';
  const withIndex = data.filter(s => !isAutoIdx(s.index_number));
  if (withIndex.length === data.length) return 'required';
  if (withIndex.length === 0)           return 'forbidden';
  return 'mixed';
}

/** Update the Add Student modal's index field based on the current pattern. */
async function adaptAddModalToPattern() {
  const indexInput = document.getElementById('studentIndexNumber');
  const indexLabel = document.getElementById('studentIndexLabel');
  const indexHint  = document.getElementById('studentIndexHint');
  if (!indexInput) return;

  // Re-enable every time (reset from previous disabled state)
  indexInput.disabled = false;
  indexInput.required  = false;
  indexInput.value     = '';

  const pattern = await getIndexPattern();

  if (pattern === 'required') {
    indexInput.required     = true;
    indexInput.placeholder  = 'Required — e.g. STU/26/001';
    if (indexLabel) indexLabel.textContent = 'Index Number *';
    if (indexHint) {
      indexHint.innerHTML   = '<i class="fas fa-info-circle me-1"></i>All existing students have index numbers — this student must also have one.';
      indexHint.className   = 'form-text text-warning';
    }
  } else if (pattern === 'forbidden') {
    indexInput.disabled     = true;
    indexInput.placeholder  = 'Not used — all students have no index numbers';
    if (indexLabel) indexLabel.textContent = 'Index Number (not applicable)';
    if (indexHint) {
      indexHint.innerHTML   = '<i class="fas fa-ban me-1"></i>No students have index numbers — leave this blank to stay consistent.';
      indexHint.className   = 'form-text text-muted';
    }
  } else {
    // optional — first student ever, free choice
    indexInput.placeholder  = 'e.g. STU/26/001 (leave blank for none)';
    if (indexLabel) indexLabel.textContent = 'Index Number (Optional)';
    if (indexHint) {
      indexHint.innerHTML   = '<i class="fas fa-lightbulb me-1"></i>No students yet. Choose <strong>with</strong> or <strong>without</strong> index numbers — but be consistent for every student.';
      indexHint.className   = 'form-text text-muted';
    }
  }
}
/**
 * Generate a unique hidden placeholder for students with no real index number.
 * Stored in the DB to satisfy NOT NULL constraint but displayed as N/A in the UI.
 * Format: NOIDX-<random7chars>
 */
function generateAutoIdx() {
  return 'NOIDX-' + Math.random().toString(36).slice(2, 9).toUpperCase();
}

/**
 * Returns true if the index number is an auto-generated placeholder (not a real index).
 * @param {string|null} val
 */
function isAutoIdx(val) {
  return !val || val.trim() === '' || val.startsWith('NOIDX-');
}


/**
 * Load all students from database
 */
async function loadStudents() {
  const loadingEl = document.getElementById('loadingStudents');
  const tableBody = document.getElementById('studentsTableBody');
  const countEl   = document.getElementById('studentCount');

  try {
    if (loadingEl) loadingEl.style.display = 'block';
    if (tableBody) tableBody.innerHTML = '';

    // Only load ACTIVE students (is_archived = false)
    const { data: students, error } = await supabaseClient
      .from('students')
      .select('*')
      .eq('is_archived', false)
      .order('full_name', { ascending: true });

    if (error) throw error;

    if (countEl) countEl.textContent = students?.length || 0;

    // Also fetch archived count to show in the toggle
    const { count: archivedCount } = await supabaseClient
      .from('students')
      .select('id', { count: 'exact', head: true })
      .eq('is_archived', true);

    const archiveToggleWrap = document.getElementById('archivedStudentsWrap');
    const archiveBadge = document.getElementById('archivedCount');
    if (archiveToggleWrap) {
      archiveToggleWrap.style.display = (archivedCount && archivedCount > 0) ? '' : 'none';
    }
    if (archiveBadge) archiveBadge.textContent = archivedCount || 0;

    if (tableBody) {
      if (!students || students.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="4" class="empty-state-cell">
              <span class="empty-icon"><i class="fas fa-user-graduate"></i></span>
              <p>No active students enrolled.<br><span class="text-muted">Click “Enroll Student” to get started.</span></p>
            </td>
          </tr>
        `;
      } else {
        const hasIndex    = students.some(s => !isAutoIdx(s.index_number));
        const indexHeader = document.getElementById('studentsTableHeadIndex');
        if (indexHeader) indexHeader.style.display = hasIndex ? '' : 'none';

        tableBody.innerHTML = students.map((student, idx) => {
          const realIndex    = isAutoIdx(student.index_number) ? null : student.index_number;
          const indexDisplay = realIndex
            ? `<code>${realIndex}</code>`
            : `<span class="text-muted">N/A</span>`;
          const editIndex    = (realIndex || '').replace(/'/g, "\\'");

          return `
            <tr data-search-name="${student.full_name.toLowerCase()}" data-search-index="${(realIndex || '').toLowerCase()}">
              <td data-label="#">${idx + 1}</td>
              <td data-label="Index No" class="student-index-cell" style="${hasIndex ? '' : 'display:none;'}">${indexDisplay}</td>
              <td data-label="Full Name"><strong>${student.full_name}</strong></td>
              <td class="actions-cell">
                <div class="table-actions">
                  <button class="btn btn-sm btn-outline-secondary" title="Edit Student"
                    onclick="openEditModal('${student.id}','${editIndex}','${student.full_name.replace(/'/g, "\\'")}')"
                  ><i class="fas fa-edit"></i></button>
                  <button class="btn btn-sm btn-outline-danger" title="Remove Student"
                    onclick="deleteStudent('${student.id}','${student.full_name.replace(/'/g, "\\'")}')"
                  ><i class="fas fa-trash"></i></button>
                </div>
              </td>
            </tr>`;
        }).join('');
      }
    }
  } catch (error) {
    console.error('❌ Error loading students:', error.message);
    showToast('Error loading students: ' + error.message, 'danger');
  } finally {
    if (loadingEl) loadingEl.style.display = 'none';
  }
}

/**
 * Add new student
 */
async function handleAddStudent(e) {
  e.preventDefault();
  const indexNoRaw = document.getElementById('studentIndexNumber').value.trim();
  const indexNo    = indexNoRaw !== '' ? indexNoRaw : null;
  const name       = document.getElementById('studentFullName').value.trim();

  // ── 1. Format validation ──────────────────────────────────────
  if (indexNo !== null) {
    const validIndex = validateIndexNumber(indexNo);
    if (!validIndex.isValid) { showToast(validIndex.message, 'danger'); return; }
  }
  const validName = validateName(name);
  if (!validName.isValid) { showToast(validName.message, 'danger'); return; }

  try {
    // ── 2. Consistency check ──────────────────────────────────────
    const pattern = await getIndexPattern();

    if (pattern === 'required' && indexNo === null) {
      showToast(
        '⚠️ All existing students have index numbers. You must provide an index number for this student too.',
        'warning'
      );
      return;
    }
    if (pattern === 'forbidden' && indexNo !== null) {
      showToast(
        '⚠️ No existing students have index numbers. Remove the index number from this student to stay consistent.',
        'warning'
      );
      return;
    }

    // ── 3. Uniqueness check ───────────────────────────────────────
    if (indexNo !== null) {
      const uniqueCheck = await checkUnique('students', 'index_number', indexNo);
      if (!uniqueCheck.isValid) { showToast(uniqueCheck.message, 'danger'); return; }
    }

    // ── 4. Insert ─────────────────────────────────────────────────
    const payload = { full_name: name };
    if (indexNo !== null) payload.index_number = indexNo;

    let { error } = await supabaseClient.from('students').insert(payload);

    // ── 5. Auto-retry if DB has NOT NULL on index_number ──────────
    // If the column has NOT NULL with no DEFAULT, we transparently store
    // a unique NOIDX- placeholder that the UI treats as "no index number".
    // Permanent fix: run in Supabase SQL editor:
    //   ALTER TABLE students ALTER COLUMN index_number DROP NOT NULL;
    if (error && (error.message.includes('not-null constraint') || error.message.includes('null value in column'))) {
      const autoIdx = generateAutoIdx();
      const retryResult = await supabaseClient.from('students').insert({ full_name: name, index_number: autoIdx });
      error = retryResult.error;
    }

    if (error) {
      if (error.message.includes('duplicate key value')) {
        throw new Error('That index number is already registered. Please use a different one.');
      }
      throw error;
    }

    document.getElementById('addStudentForm').reset();
    const modal = bootstrap.Modal.getInstance(document.getElementById('addStudentModal'));
    if (modal) modal.hide();

    showToast(`Student "${name}" enrolled successfully!`, 'success');
    loadStudents();

  } catch (error) {
    console.error('❌ Error enrolling student:', error.message);
    showToast('Error enrolling student: ' + error.message, 'danger');
  }
}

/**
 * Open edit student modal
 */
function openEditModal(id, indexNo, name) {
  document.getElementById('editStudentId').value = id;
  // If indexNo is an auto-generated placeholder, show the field as empty
  document.getElementById('editStudentIndexNumber').value = isAutoIdx(indexNo) ? '' : indexNo;
  document.getElementById('editStudentFullName').value = name;
  const modal = new bootstrap.Modal(document.getElementById('editStudentModal'));
  modal.show();
}

/**
 * Edit student records
 */
async function handleEditStudent(e) {
  e.preventDefault();
  const id         = document.getElementById('editStudentId').value;
  const indexNoRaw = document.getElementById('editStudentIndexNumber').value.trim();
  const indexNo    = indexNoRaw !== '' ? indexNoRaw : null;
  const name       = document.getElementById('editStudentFullName').value.trim();

  // ── 1. Format validation ──────────────────────────────────────
  if (indexNo !== null) {
    const validIndex = validateIndexNumber(indexNo);
    if (!validIndex.isValid) { showToast(validIndex.message, 'danger'); return; }
  }
  const validName = validateName(name);
  if (!validName.isValid) { showToast(validName.message, 'danger'); return; }

  try {
    // ── 2. Consistency check (exclude this student so we check peers only) ──
    const pattern = await getIndexPatternExcluding(id);

    if (pattern === 'required' && indexNo === null) {
      showToast(
        '⚠️ All other students have index numbers. This student must keep an index number too.',
        'warning'
      );
      return;
    }
    if (pattern === 'forbidden' && indexNo !== null) {
      showToast(
        '⚠️ No other students have index numbers. Remove the index number to stay consistent.',
        'warning'
      );
      return;
    }

    // ── 3. Uniqueness check ───────────────────────────────────────
    if (indexNo !== null) {
      const uniqueCheck = await checkUnique('students', 'index_number', indexNo, id);
      if (!uniqueCheck.isValid) { showToast(uniqueCheck.message, 'danger'); return; }
    }

    // ── 4. Update ─────────────────────────────────────────────────
    const payload = { full_name: name };
    if (indexNo !== null) payload.index_number = indexNo;

    const { error } = await supabaseClient
      .from('students').update(payload).eq('id', id);

    if (error) {
      if (error.message.includes('not-null constraint') || error.message.includes('null value in column')) {
        throw new Error('Index Number is required by the database. Please provide a unique index number.');
      }
      if (error.message.includes('duplicate key value')) {
        throw new Error('That index number is already registered. Please use a different one.');
      }
      throw error;
    }

    const modal = bootstrap.Modal.getInstance(document.getElementById('editStudentModal'));
    if (modal) modal.hide();

    showToast('Student records updated successfully!', 'success');
    loadStudents();

  } catch (error) {
    console.error('❌ Error updating student:', error.message);
    showToast('Error updating student: ' + error.message, 'danger');
  }
}

/**
 * Remove or archive a student record.
 * ─ If the student has NO scores: hard-delete (safe, no data lost).
 * ─ If the student HAS scores: archive (is_archived = true) to preserve
 *   their history in past mock broadsheets.
 */
async function deleteStudent(id, name) {
  // First check if they have any scores
  const { count: scoreCount } = await supabaseClient
    .from('scores')
    .select('id', { count: 'exact', head: true })
    .eq('student_id', id);

  const hasScores = scoreCount && scoreCount > 0;
  const action    = hasScores ? 'archive' : 'permanently delete';

  const confirmed = confirm(
    `Remove "${name}" from the active student list?\n\n` +
    (hasScores
      ? `⚠️ This student has recorded scores. They will be ARCHIVED (not deleted) so their mock history is preserved. You can view archived students below.`
      : `This student has no scores recorded. They will be permanently deleted.`
    )
  );
  if (!confirmed) return;

  try {
    if (hasScores) {
      // Archive: mark as inactive, data preserved
      const { error } = await supabaseClient
        .from('students')
        .update({ is_archived: true })
        .eq('id', id);
      if (error) throw error;
      showToast(`"${name}" has been archived. Their scores are preserved in past broadsheets.`, 'info');
    } else {
      // No scores: safe hard-delete
      const { error } = await supabaseClient
        .from('students')
        .delete()
        .eq('id', id);
      if (error) throw error;
      showToast(`Student "${name}" removed successfully.`, 'success');
    }
    loadStudents();

  } catch (error) {
    console.error('❌ Error removing student:', error.message);
    showToast('Error removing student: ' + error.message, 'danger');
  }
}

/**
 * Bulk Import Students Parser & Submitter
 */
async function handleBulkImport(e) {
  e.preventDefault();
  const rawText = document.getElementById('bulkImportInput').value;
  if (!rawText.trim()) {
    showToast('Please paste or enter students data first.', 'warning');
    return;
  }

  const btn = document.getElementById('bulkImportSubmitBtn');
  btn.disabled = true;
  btn.textContent = 'Importing...';

  try {
    const lines = rawText.split('\n');
    const studentsToInsert = [];
    const skippedLines = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue; // skip empty line

      let indexNo = null;
      let name = '';

      // Check if line contains a tab (copied from Excel) or comma
      if (line.includes('\t')) {
        const parts = line.split('\t');
        if (parts.length >= 2) {
          indexNo = parts[0].trim() || null;
          name = parts[1].trim();
        } else {
          name = parts[0].trim();
        }
      } else if (line.includes(',')) {
        const parts = line.split(',');
        if (parts.length >= 2) {
          indexNo = parts[0].trim() || null;
          name = parts[1].trim();
        } else {
          name = parts[0].trim();
        }
      } else {
        name = line;
      }

      // Validations
      const validName = validateName(name);
      if (!validName.isValid) {
        skippedLines.push(`Line ${i + 1}: Name "${name}" is invalid (${validName.message})`);
        continue;
      }

      if (indexNo !== null) {
        const validIndex = validateIndexNumber(indexNo);
        if (!validIndex.isValid) {
          skippedLines.push(`Line ${i + 1}: Index "${indexNo}" is invalid (${validIndex.message})`);
          continue;
        }
      }

      // Build row payload — omit index_number when blank
      const row = { full_name: name };
      if (indexNo !== null) row.index_number = indexNo;
      studentsToInsert.push(row);
    }

    if (studentsToInsert.length === 0) {
      showToast('No valid students found in the input data.', 'danger');
      if (skippedLines.length > 0) {
        console.warn('Skipped lines:\n' + skippedLines.join('\n'));
        alert('Skipped records details:\n' + skippedLines.slice(0, 10).join('\n') + (skippedLines.length > 10 ? '\n...and more.' : ''));
      }
      btn.disabled = false;
      btn.textContent = 'Import Students';
      return;
    }

    // Insert to Supabase in bulk
    const { error } = await supabaseClient
      .from('students')
      .insert(studentsToInsert);

    if (error) {
      if (error.message.includes('duplicate key value')) {
        throw new Error('Duplicate index numbers found. Ensure all pasted index numbers are unique and not already registered.');
      }
      throw error;
    }

    // Success
    showToast(`Successfully imported ${studentsToInsert.length} students!`, 'success');
    if (skippedLines.length > 0) {
      alert(`Imported ${studentsToInsert.length} students. Skipped ${skippedLines.length} invalid rows:\n` + skippedLines.slice(0, 10).join('\n'));
    }

    document.getElementById('bulkImportForm').reset();
    const modal = bootstrap.Modal.getInstance(document.getElementById('bulkImportModal'));
    if (modal) modal.hide();
    
    loadStudents();

  } catch (error) {
    console.error('❌ Bulk Import Error:', error.message);
    showToast('Import failed: ' + error.message, 'danger');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Import Students';
  }
}

/* ─────────────────────────────────────────────────────────────
   DELETE ALL STUDENTS
   Opens the danger modal and wires the confirm-input watcher.
   ───────────────────────────────────────────────────────────── */

/**
 * Opens the Delete All Students modal and sets up the confirm-input watcher.
 */
function openDeleteAllModal() {
  const modal     = new bootstrap.Modal(document.getElementById('deleteAllStudentsModal'));
  const input     = document.getElementById('deleteAllConfirmInput');
  const confirmBtn = document.getElementById('deleteAllConfirmBtn');

  // Reset state every time it opens
  if (input)      { input.value = ''; }
  if (confirmBtn) { confirmBtn.disabled = true; }

  // Enable the button only when the admin types exactly "DELETE ALL"
  if (input) {
    // Remove any previously bound listener to avoid stacking
    input.onkeyup = null;
    input.oninput = function () {
      confirmBtn.disabled = (input.value.trim() !== 'DELETE ALL');
    };
  }

  modal.show();
}

/**
 * ARCHIVE all active students (does NOT delete scores).
 * Called when admin confirms the "Delete All Students" modal.
 */
async function handleDeleteAllStudents() {
  const confirmBtn    = document.getElementById('deleteAllConfirmBtn');
  const originalLabel = confirmBtn.innerHTML;

  confirmBtn.disabled = true;
  confirmBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Archiving...';

  try {
    // Archive all currently active students in one query
    // Scores are NOT touched — they stay linked to the student records
    const { error } = await supabaseClient
      .from('students')
      .update({ is_archived: true })
      .eq('is_archived', false);  // only archive active ones

    if (error) throw error;

    // Close modal and reset
    const modal = bootstrap.Modal.getInstance(document.getElementById('deleteAllStudentsModal'));
    if (modal) modal.hide();
    const input = document.getElementById('deleteAllConfirmInput');
    if (input) input.value = '';

    showToast('All students archived. Their mock scores are preserved. Enroll a new student list to begin the next cycle.', 'success');
    loadStudents();

  } catch (error) {
    console.error('❌ Error archiving all students:', error.message);
    showToast('Error archiving students: ' + error.message, 'danger');
    confirmBtn.disabled = false;
    confirmBtn.innerHTML = originalLabel;
  }
}

/* ──────────────────────────────────────────────────────────────────
   ARCHIVED STUDENTS VIEW
   Loads and displays archived students in a collapsible section.
   Admin can permanently delete them (if needed) or restore them.
────────────────────────────────────────────────────────────────── */

let _archivedLoaded = false;

async function toggleArchivedView() {
  const section = document.getElementById('archivedStudentsSection');
  if (!section) return;

  const isVisible = section.style.display !== 'none';
  if (isVisible) {
    section.style.display = 'none';
    return;
  }

  section.style.display = '';
  if (!_archivedLoaded) {
    await loadArchivedStudents();
  }
}

async function loadArchivedStudents() {
  const tbody  = document.getElementById('archivedTableBody');
  const loader = document.getElementById('loadingArchived');
  if (!tbody) return;
  _archivedLoaded = false;

  if (loader) loader.style.display = 'block';
  tbody.innerHTML = '';

  try {
    const { data: archived, error } = await supabaseClient
      .from('students')
      .select('*')
      .eq('is_archived', true)
      .order('full_name', { ascending: true });

    if (error) throw error;
    _archivedLoaded = true;

    if (!archived || archived.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-3">No archived students.</td></tr>`;
      return;
    }

    const hasIndex = archived.some(s => !isAutoIdx(s.index_number));
    tbody.innerHTML = archived.map((student, idx) => {
      const realIndex    = isAutoIdx(student.index_number) ? null : student.index_number;
      const indexDisplay = realIndex ? `<code>${realIndex}</code>` : `<span class="text-muted">N/A</span>`;
      return `
        <tr class="table-secondary">
          <td>${idx + 1}</td>
          ${hasIndex ? `<td>${indexDisplay}</td>` : ''}
          <td><span class="text-muted"><i class="fas fa-archive me-1"></i></span><strong>${student.full_name}</strong></td>
          <td>
            <div class="table-actions">
              <button class="btn btn-sm btn-outline-success" title="Restore to active list"
                onclick="restoreStudent('${student.id}','${student.full_name.replace(/'/g, "\\'")}')"
              ><i class="fas fa-undo me-1"></i>Restore</button>
              <button class="btn btn-sm btn-outline-danger" title="Permanently delete"
                onclick="permanentlyDeleteStudent('${student.id}','${student.full_name.replace(/'/g, "\\'")}')"
              ><i class="fas fa-times"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');

  } catch (error) {
    console.error('❌ Error loading archived students:', error.message);
    tbody.innerHTML = `<tr><td colspan="4" class="text-center text-danger py-3">Error loading archived students.</td></tr>`;
  } finally {
    if (loader) loader.style.display = 'none';
  }
}

/** Restore an archived student back to the active list */
async function restoreStudent(id, name) {
  try {
    const { error } = await supabaseClient
      .from('students').update({ is_archived: false }).eq('id', id);
    if (error) throw error;
    showToast(`"${name}" restored to the active student list.`, 'success');
    _archivedLoaded = false;
    loadStudents();
    loadArchivedStudents();
  } catch (error) {
    showToast('Error restoring student: ' + error.message, 'danger');
  }
}

/** Permanently delete an archived student (only if admin explicitly chooses) */
async function permanentlyDeleteStudent(id, name) {
  if (!confirm(`Permanently delete "${name}"?\n\nThis will also remove all their recorded scores. This CANNOT be undone.`)) return;
  try {
    // Delete scores first
    await supabaseClient.from('scores').delete().eq('student_id', id);
    // Then delete student
    const { error } = await supabaseClient.from('students').delete().eq('id', id);
    if (error) throw error;
    showToast(`"${name}" and all their data permanently deleted.`, 'success');
    _archivedLoaded = false;
    loadStudents();
    loadArchivedStudents();
  } catch (error) {
    showToast('Error permanently deleting: ' + error.message, 'danger');
  }
}

// Export functions to global scope
window.openEditModal              = openEditModal;
window.deleteStudent              = deleteStudent;
window.handleBulkImport           = handleBulkImport;
window.openDeleteAllModal         = openDeleteAllModal;
window.handleDeleteAllStudents    = handleDeleteAllStudents;
window.toggleArchivedView         = toggleArchivedView;
window.restoreStudent             = restoreStudent;
window.permanentlyDeleteStudent   = permanentlyDeleteStudent;

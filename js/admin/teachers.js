/**
 * ============================================================
 * STACK ASSESSMENT SYSTEM (SAS) - Teacher Management
 * Version: 1.0
 * ============================================================
 * Handles teacher CRUD operations: Add (auto-credentials),
 * Assign subjects, Reset password, Delete
 * ============================================================
 */

// ============================================================
// INITIALIZE TEACHER MANAGEMENT
// ============================================================

document.addEventListener('DOMContentLoaded', function () {
    requireAdmin().then(() => {
        loadTeachers();
        loadSubjectsForCheckboxes();
        updateHeader();

        // Set up form handlers
        document.getElementById('addTeacherForm').addEventListener('submit', handleAddTeacher);
        document.getElementById('assignSubjectsForm').addEventListener('submit', handleAssignSubjects);
        document.getElementById('generateNewPasswordBtn').addEventListener('click', generateNewPassword);
        document.getElementById('confirmResetPasswordBtn').addEventListener('click', confirmResetPassword);
    }).catch(err => {
        console.error('❌ Auth check failed:', err);
    });
});

// ============================================================
// GLOBAL VARIABLES
// ============================================================

let allSubjects = [];

// ============================================================
// LOAD TEACHERS
// ============================================================

/**
 * Load all teachers from database
 */
async function loadTeachers() {
    try {
        const loadingEl = document.getElementById('loadingTeachers');
        const tableBody = document.getElementById('teachersTableBody');

        if (loadingEl) loadingEl.style.display = 'block';
        if (tableBody) tableBody.innerHTML = '';

        // Fetch teachers (profiles with role='teacher')
        const { data: teachers, error } = await supabaseClient
            .from('profiles')
            .select('*')
            .eq('role', 'teacher')
            .order('full_name', { ascending: true });

        if (error) throw error;

        // Update count
        const countEl = document.getElementById('teacherCount');
        if (countEl) countEl.textContent = teachers?.length || 0;

        // Fetch subject assignments for each teacher
        const teacherData = [];
        if (teachers && teachers.length > 0) {
            for (const teacher of teachers) {
                const { data: assignments, error: assignError } = await supabaseClient
                    .from('teacher_subjects')
                    .select(`
            subject_id,
            subjects:subject_id (name)
          `)
                    .eq('teacher_id', teacher.id);

                if (assignError) throw assignError;

                teacherData.push({
                    ...teacher,
                    assignments: assignments || []
                });
            }
        }

        // Render table
        if (tableBody) {
            if (!teacherData || teacherData.length === 0) {
                tableBody.innerHTML = `
          <tr>
            <td colspan="5" class="empty-state-cell">
              <span class="empty-icon"><i class="fas fa-chalkboard-teacher"></i></span>
              <p>No teachers added yet.<br><span class="text-muted">Click "Add Teacher" to get started.</span></p>
            </td>
          </tr>
        `;
            } else {
                tableBody.innerHTML = teacherData.map((teacher, index) => {
                    const subjectNames = teacher.assignments.map(a => a.subjects?.name || 'Unknown').join(', ') || 'None';
                    const subjectBadges = teacher.assignments.length > 0
                        ? teacher.assignments.map(a =>
                            `<span class="badge badge-secondary-custom me-1">${a.subjects?.name || 'Unknown'}</span>`
                        ).join('')
                        : '<span class="badge badge-light">No subjects assigned</span>';

                    return `
            <tr data-search-name="${teacher.full_name.toLowerCase()}" data-search-username="${(teacher.username || '').toLowerCase()}">
              <td data-label="#">${index + 1}</td>
              <td data-label="Username"><strong>${teacher.username || 'N/A'}</strong></td>
              <td data-label="Full Name">${teacher.full_name}</td>
              <td data-label="Subjects">${subjectBadges}</td>
              <td class="actions-cell">
                <div class="table-actions">
                  <button class="btn btn-sm btn-outline-secondary" title="Assign Subjects" onclick="assignSubjects('${teacher.id}', '${teacher.full_name.replace(/'/g, "\\'") }')">
                    <i class="fas fa-exchange-alt"></i>
                  </button>
                  <button class="btn btn-sm btn-outline-warning" title="Reset Password" onclick="resetPassword('${teacher.id}', '${teacher.full_name.replace(/'/g, "\\'") }')">
                    <i class="fas fa-key"></i>
                  </button>
                  <button class="btn btn-sm btn-outline-danger" title="Delete Teacher" onclick="deleteTeacher('${teacher.id}', '${teacher.full_name.replace(/'/g, "\\'") }')">
                    <i class="fas fa-trash"></i>
                  </button>
                </div>
              </td>
            </tr>
          `;
                }).join('');
            }
        }

        if (loadingEl) loadingEl.style.display = 'none';

        console.log(`✅ Loaded ${teacherData?.length || 0} teachers`);

    } catch (error) {
        console.error('❌ Error loading teachers:', error.message);
        showToast('Error loading teachers: ' + error.message, 'danger');
        const loadingEl = document.getElementById('loadingTeachers');
        if (loadingEl) loadingEl.style.display = 'none';
    }
}

// ============================================================
// LOAD SUBJECTS FOR CHECKBOXES
// ============================================================

/**
 * Load subjects for checkbox lists in modals
 */
async function loadSubjectsForCheckboxes() {
    try {
        const { data, error } = await supabaseClient
            .from('subjects')
            .select('*')
            .order('name', { ascending: true });

        if (error) throw error;

        allSubjects = data || [];

        // Populate add teacher checkboxes
        const container = document.getElementById('subjectCheckboxes');
        if (container && allSubjects.length > 0) {
            container.innerHTML = allSubjects.map(subject => `
        <div class="col-md-6">
          <div class="form-check">
            <input class="form-check-input" type="checkbox" name="teacherSubjects" value="${subject.id}" id="sub_${subject.id}">
            <label class="form-check-label" for="sub_${subject.id}">
              ${subject.name}
              <span class="badge ${subject.subject_type === 'core' ? 'badge-primary-custom' : 'badge-secondary-custom'} ms-1">${subject.subject_type}</span>
            </label>
          </div>
        </div>
      `).join('');
        } else if (container) {
            container.innerHTML = '<p class="text-muted">No subjects available. Please add subjects first.</p>';
        }

        console.log(`✅ Loaded ${allSubjects.length} subjects for checkboxes`);

    } catch (error) {
        console.error('❌ Error loading subjects for checkboxes:', error.message);
    }
}

// ============================================================
// ADD TEACHER (with auto-credentials)
// ============================================================

/**
 * Handle add teacher form submission with auto-generated credentials
 */
async function handleAddTeacher(e) {
    e.preventDefault();

    const firstName = document.getElementById('teacherFirstName').value.trim();
    const lastName = document.getElementById('teacherLastName').value.trim();
    const email = document.getElementById('teacherEmail').value.trim();

    // Get selected subjects
    const selectedSubjects = [];
    document.querySelectorAll('input[name="teacherSubjects"]:checked').forEach(cb => {
        selectedSubjects.push(cb.value);
    });

    if (!firstName || !lastName) {
        showToast('Please fill in all required fields.', 'danger');
        return;
    }

    try {
        // Generate username
        const username = firstName.toLowerCase();

        // Check if username already exists
        const { data: existingUsers, error: checkError } = await supabaseClient
            .from('profiles')
            .select('id')
            .eq('username', username);

        // NOTE: Do NOT use .single() here — it throws an error when no row is found.
        // Instead, check the returned array length.
        if (checkError) throw checkError;

        if (existingUsers && existingUsers.length > 0) {
            showToast(`Username "${username}" already exists. Please use a different first name or add a suffix.`, 'danger');
            return;
        }

        // Get school prefix for password generation
        const { data: settings } = await supabaseClient
            .from('school_settings')
            .select('school_name')
            .limit(1)
            .single();

        let prefix = 'GH';
        if (settings && settings.school_name) {
            const words = settings.school_name.split(' ');
            prefix = words.map(w => w.charAt(0).toUpperCase()).join('').substring(0, 2);
        }

        // Generate password: prefix + 6 random digits
        const randomNum = Math.floor(Math.random() * 900000 + 100000);
        const password = prefix + randomNum;

        // Create user in Supabase Auth
        const userEmail = email || `${username}@sas.local`;

        const { data: authData, error: authError } = await supabaseClient.auth.signUp({
            email: userEmail,
            password: password,
            options: {
                data: {
                    full_name: `${firstName} ${lastName}`,
                    role: 'teacher',
                    username: username
                }
            }
        });

        if (authError) {
            // If email already exists, try with a different email
            if (authError.message.includes('already registered')) {
                showToast('Email already registered. Please use a different email.', 'danger');
                return;
            }
            throw authError;
        }

        const userId = authData.user.id;

        // Create profile
        const { error: profileError } = await supabaseClient
            .from('profiles')
            .insert({
                id: userId,
                full_name: `${firstName} ${lastName}`,
                username: username,
                role: 'teacher'
            });

        if (profileError) throw profileError;

        // Assign subjects
        if (selectedSubjects.length > 0) {
            const assignments = selectedSubjects.map(subjectId => ({
                teacher_id: userId,
                subject_id: subjectId
            }));

            const { error: assignError } = await supabaseClient
                .from('teacher_subjects')
                .insert(assignments);

            if (assignError) throw assignError;
        }

        // Close modal and reset form
        const modal = bootstrap.Modal.getInstance(document.getElementById('addTeacherModal'));
        if (modal) modal.hide();
        document.getElementById('addTeacherForm').reset();

        // Show credentials
        showToast(`
      <strong>Teacher added successfully!</strong><br>
      <strong>Username:</strong> ${username}<br>
      <strong>Password:</strong> <code>${password}</code><br>
      <small class="text-muted">Please save these credentials and share them with the teacher.</small>
    `, 'success');

        loadTeachers();

    } catch (error) {
        console.error('❌ Error adding teacher:', error.message);
        showToast('Error adding teacher: ' + error.message, 'danger');
    }
}

// ============================================================
// ASSIGN SUBJECTS
// ============================================================

let assignTeacherId = null;

/**
 * Open assign subjects modal
 * @param {string} teacherId - Teacher ID
 * @param {string} teacherName - Teacher name
 */
async function assignSubjects(teacherId, teacherName) {
    assignTeacherId = teacherId;

    document.getElementById('assignTeacherId').value = teacherId;
    document.getElementById('assignTeacherName').textContent = teacherName;

    try {
        // Get current assignments
        const { data: assignments, error } = await supabaseClient
            .from('teacher_subjects')
            .select('subject_id')
            .eq('teacher_id', teacherId);

        if (error) throw error;

        const assignedIds = assignments.map(a => a.subject_id);

        // Populate checkboxes
        const container = document.getElementById('assignSubjectCheckboxes');
        if (container && allSubjects.length > 0) {
            container.innerHTML = allSubjects.map(subject => `
        <div class="col-md-6">
          <div class="form-check">
            <input class="form-check-input" type="checkbox" name="assignSubjects" value="${subject.id}" 
                   id="assign_${subject.id}" ${assignedIds.includes(subject.id) ? 'checked' : ''}>
            <label class="form-check-label" for="assign_${subject.id}">
              ${subject.name}
              <span class="badge ${subject.subject_type === 'core' ? 'badge-primary-custom' : 'badge-secondary-custom'} ms-1">${subject.subject_type}</span>
            </label>
          </div>
        </div>
      `).join('');
        } else {
            container.innerHTML = '<p class="text-muted">No subjects available.</p>';
        }

        // Show modal
        const modal = new bootstrap.Modal(document.getElementById('assignSubjectsModal'));
        modal.show();

    } catch (error) {
        console.error('❌ Error loading assignments:', error.message);
        showToast('Error loading subject assignments.', 'danger');
    }
}

/**
 * Handle assign subjects form submission
 */
async function handleAssignSubjects(e) {
    e.preventDefault();

    const teacherId = document.getElementById('assignTeacherId').value;

    // Get selected subjects
    const selectedSubjects = [];
    document.querySelectorAll('input[name="assignSubjects"]:checked').forEach(cb => {
        selectedSubjects.push(cb.value);
    });

    try {
        // Delete all current assignments
        const { error: deleteError } = await supabaseClient
            .from('teacher_subjects')
            .delete()
            .eq('teacher_id', teacherId);

        if (deleteError) throw deleteError;

        // Insert new assignments
        if (selectedSubjects.length > 0) {
            const assignments = selectedSubjects.map(subjectId => ({
                teacher_id: teacherId,
                subject_id: subjectId
            }));

            const { error: insertError } = await supabaseClient
                .from('teacher_subjects')
                .insert(assignments);

            if (insertError) throw insertError;
        }

        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('assignSubjectsModal'));
        if (modal) modal.hide();

        showToast(`Subject assignments updated successfully!`, 'success');
        loadTeachers();

    } catch (error) {
        console.error('❌ Error assigning subjects:', error.message);
        showToast('Error assigning subjects: ' + error.message, 'danger');
    }
}

// ============================================================
// RESET PASSWORD
// ============================================================

let resetTeacherId = null;
let newPassword = '';

/**
 * Open reset password modal
 * @param {string} teacherId - Teacher ID
 * @param {string} teacherName - Teacher name
 */
function resetPassword(teacherId, teacherName) {
    resetTeacherId = teacherId;

    document.getElementById('resetTeacherId').value = teacherId;
    document.getElementById('resetTeacherName').textContent = teacherName;

    generateNewPassword();

    const modal = new bootstrap.Modal(document.getElementById('resetPasswordModal'));
    modal.show();
}

/**
 * Generate new password
 */
function generateNewPassword() {
    // Get school prefix
    const prefix = document.getElementById('schoolPrefix')?.value || 'GH';
    const randomNum = Math.floor(Math.random() * 900000 + 100000);
    newPassword = prefix.toUpperCase() + randomNum;
    document.getElementById('newPasswordDisplay').textContent = newPassword;
}

/**
 * Confirm password reset
 * NOTE: auth.admin.updateUserById() requires a Supabase Service Role key,
 * which is never available in the browser frontend (only Anon key is used).
 * This function shows a professional informational message to the admin
 * with the generated password that they can manually communicate to the teacher,
 * while showing what Supabase Dashboard action is needed.
 */
async function confirmResetPassword() {
    try {
        if (!resetTeacherId || !newPassword) {
            showToast('No password generated. Please regenerate.', 'danger');
            return;
        }

        // Close modal first
        const modal = bootstrap.Modal.getInstance(document.getElementById('resetPasswordModal'));
        if (modal) modal.hide();

        // Show a detailed toast explaining what the admin needs to do.
        // Direct password reset via JS frontend is not possible with the Anon key
        // because auth.admin.updateUserById() requires the Service Role key (secret).
        showToast(`
          <strong>Password Reset Instructions</strong><br>
          The generated password is: <code>${newPassword}</code><br>
          <small class="text-muted">Share this password with the teacher. To apply it in Supabase: go to <strong>Authentication → Users</strong>, find the teacher's email, and click <strong>Reset Password</strong> or use the Supabase Dashboard to set a new password directly.</small>
        `, 'info');

        console.log(`ℹ️ SAS: Password reset generated for teacher ID: ${resetTeacherId}. New password: ${newPassword}`);

    } catch (error) {
        console.error('❌ Error in reset password flow:', error.message);
        showToast('Error: ' + error.message, 'danger');
    }
}

// ============================================================
// DELETE TEACHER
// ============================================================

/**
 * Delete a teacher with confirmation
 * @param {string} id - Teacher ID
 * @param {string} name - Teacher name for confirmation
 */
async function deleteTeacher(id, name) {
    if (!confirm(`Are you sure you want to delete "${name}"? This will remove all their subject assignments and scores they entered.`)) {
        return;
    }

    try {
        // Delete teacher_subjects assignments
        const { error: deleteAssignError } = await supabaseClient
            .from('teacher_subjects')
            .delete()
            .eq('teacher_id', id);

        if (deleteAssignError) throw deleteAssignError;

        // Delete teacher profile
        const { error: deleteProfileError } = await supabaseClient
            .from('profiles')
            .delete()
            .eq('id', id);

        if (deleteProfileError) throw deleteProfileError;

        // Note: Auth user deletion requires admin API
        // We'll keep the auth user but deactivate if needed
        // For now, we just remove the profile and assignments

        showToast(`Teacher "${name}" deleted successfully.`, 'success');
        loadTeachers();

    } catch (error) {
        console.error('❌ Error deleting teacher:', error.message);
        showToast('Error deleting teacher: ' + error.message, 'danger');
    }
}

// Make functions globally available
window.assignSubjects = assignSubjects;
window.resetPassword = resetPassword;
window.deleteTeacher = deleteTeacher;
window.generateNewPassword = generateNewPassword;

console.log('✅ SAS: Teacher management loaded.');
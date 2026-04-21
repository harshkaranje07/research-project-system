const API_URL = 'http://localhost:3000/api';

// Navigation Logic
document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', (e) => {
        // Update active class on nav
        document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');

        // Show corresponding view
        const viewId = e.target.getAttribute('data-view');
        document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
        document.getElementById(`view-${viewId}`).classList.add('active');

        // Update Header Titles dynamically
        const titles = {
            'dashboard': { title: 'Research Overview', sub: 'Project management and real-time statistics' },
            'students': { title: 'Student Management', sub: 'Directory of students and enrollment portal' },
            'projects': { title: 'Project Portfolio', sub: 'Active research initiatives and status tracking' },
            'student-projects': { title: 'Project Assignments', sub: 'Student-to-project mappings with transaction tracking' },
            'login': { title: 'Faculty Access', sub: 'Researcher authentication and dashboard management' }
        };
        document.getElementById('page-title').textContent = titles[viewId].title;
        document.getElementById('page-subtitle').textContent = titles[viewId].sub;

        // Fetch Data on View Change dynamically
        if(viewId === 'dashboard') loadDashboard();
        if(viewId === 'students') fetchStudents();
        if(viewId === 'projects') fetchProjects();
        if(viewId === 'student-projects') fetchStudentProjects();
    });
});

// App Initialization State
let studentSchema = [];

// Format Headers gracefully
function formatKeyName(key) {
    return key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

// -------------------------------------------------------------
// Initialization & Schema Discovery
// -------------------------------------------------------------
async function init() {
    await checkSession();
    // loadDashboard is called inside checkSession or the nav click
    
    // Try to discover schema from db to dynamically generate the form
    try {
        const res = await fetch(`${API_URL}/schema/Student`);
        if (res.ok) {
            studentSchema = await res.json();
            buildDynamicForm(studentSchema);
        } else {
            console.warn("Schema endpoint not available. Using fallback standard form.");
            buildDynamicForm([
                {Field: 'student_id', Type: 'int'}, 
                {Field: 'first_name', Type: 'varchar'}, 
                {Field: 'last_name', Type: 'varchar'}, 
                {Field: 'dob', Type: 'date'}, 
                {Field: 'program', Type: 'varchar'}, 
                {Field: 'email', Type: 'varchar'}, 
                {Field: 'department_id', Type: 'int'}
            ]);
        }
    } catch(err) {
        console.warn("Schema endpoint disabled or failing. Using fallback standard form.");
        buildDynamicForm([
            {Field: 'student_id', Type: 'int'}, 
            {Field: 'first_name', Type: 'varchar'}, 
            {Field: 'last_name', Type: 'varchar'}, 
            {Field: 'email', Type: 'varchar'}
        ]);
    }
}

async function checkSession() {
    try {
        const res = await fetch(`${API_URL}/me`);
        const data = await res.json();
        setLoginState(data.loggedIn, data.professorName);
        loadDashboard(); // Load stats after state is set
    } catch (err) {
        console.error("Session check failed", err);
    }
}

function setLoginState(isLoggedIn, name = 'Admin') {
    const avatar = document.getElementById('header-avatar');
    const userName = document.getElementById('header-user-name');
    const logoutBtn = document.getElementById('logout-btn');
    const loginNav = document.getElementById('nav-login');
    const dashboardHeading = document.getElementById('welcome-heading');
    const pubStatCard = document.getElementById('stat-publications-container');
    
    // Global state variable for other functions to check
    window.isFacultyLoggedIn = isLoggedIn;

    if (isLoggedIn) {
        avatar.textContent = name.charAt(0).toUpperCase();
        userName.textContent = name;
        logoutBtn.style.display = 'block';
        loginNav.style.display = 'none';
        dashboardHeading.textContent = `Welcome, Prof. ${name}`;
        if (pubStatCard) pubStatCard.style.display = 'flex';
    } else {
        avatar.textContent = 'A';
        userName.textContent = 'Admin (Global View)';
        logoutBtn.style.display = 'none';
        loginNav.style.display = 'block';
        dashboardHeading.textContent = `Welcome to University ResearchSys`;
        if (pubStatCard) pubStatCard.style.display = 'none';
    }
}

// Build standard HTML Table from JSON Array
function renderTable(dataArray, headId, bodyId) {
    const thead = document.getElementById(headId);
    const tbody = document.getElementById(bodyId);
    
    if (!dataArray || dataArray.length === 0) {
        thead.innerHTML = `<tr><th>No records found.</th></tr>`;
        tbody.innerHTML = '';
        return;
    }

    // Generate Headers specifically from first object
    const keys = Object.keys(dataArray[0]);
    thead.innerHTML = `<tr>${keys.map(k => `<th>${formatKeyName(k)}</th>`).join('')}</tr>`;

    // Generate Rows dynamically
    tbody.innerHTML = dataArray.map(row => {
        return `<tr>${keys.map(k => `<td>${row[k] || '-'}</td>`).join('')}</tr>`;
    }).join('');
}

// Filter standard HTML table
function filterTable(tableId, query) {
    const q = query.toLowerCase();
    const rows = document.querySelectorAll(`#${tableId} tbody tr`);
    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        row.style.display = text.includes(q) ? '' : 'none';
    });
}

// Filter grid items
function filterGrid(gridId, cardClass, query) {
    const q = query.toLowerCase();
    const cards = document.querySelectorAll(`#${gridId} .${cardClass}`);
    cards.forEach(card => {
        const text = card.textContent.toLowerCase();
        card.style.display = text.includes(q) ? 'flex' : 'none';
    });
}

// -------------------------------------------------------------
// Fetch Functions
// -------------------------------------------------------------
async function fetchStudents(query = '') {
    try {
        const res = await fetch(`${API_URL}/students?search=${encodeURIComponent(query)}`);
        const data = await res.json();
        renderTable(data, 'students-table-head', 'students-table-body');
    } catch (err) {
        console.error("Error fetching students", err);
    }
}

async function fetchProjects(query = '') {
    try {
        const grid = document.getElementById('projects-grid');
        grid.innerHTML = `<p class="loading-msg">Searching projects...</p>`;
        
        const res = await fetch(`${API_URL}/projects?search=${encodeURIComponent(query)}`);
        const data = await res.json();
        
        if (!data || data.length === 0) {
            grid.innerHTML = `<p class="loading-msg">No projects found.</p>`;
            return;
        }

        grid.innerHTML = data.map(proj => {
            const idVal = proj.project_id;
            const titleVal = proj.project_title;
            const statusVal = proj.project_status || 'Ongoing';
            const budgetVal = proj.budget ? `$${proj.budget.toLocaleString()}` : 'N/A';

            return `
                <div class="project-card fade-in">
                    <div class="project-id-badge">PROJECT ID: ${idVal}</div>
                    <div class="project-title">${titleVal}</div>
                    <div class="project-status">
                        <span class="status-indicator"></span>
                        Status: ${statusVal}
                    </div>
                    <div class="project-meta">
                        <span class="meta-chip">Budget: ${budgetVal}</span>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (err) {
        console.error("Error fetching projects", err);
    }
}

async function fetchStudentProjects(query = '') {
    try {
        const res = await fetch(`${API_URL}/student-projects`);
        let data = await res.json();
        
        if(query) {
            const q = query.toLowerCase();
            data = data.filter(row => 
                (row.first_name && row.first_name.toLowerCase().includes(q)) || 
                (row.last_name && row.last_name.toLowerCase().includes(q)) || 
                (row.project_title && row.project_title.toLowerCase().includes(q))
            );
        }

        renderTable(data, 'student-projects-table-head', 'student-projects-table-body');
    } catch (err) {
        console.error("Error fetching project teams", err);
    }
}

// Handler for the Assign Student to Project form (Transactions)
document.getElementById('assign-project-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const dataObj = Object.fromEntries(formData.entries());
    const submitBtn = document.getElementById('submit-assign-btn');
    const msgBox = document.getElementById('assign-message');

    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing Transaction...';

    try {
        const res = await fetch(`${API_URL}/assign-project`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataObj)
        });
        const result = await res.json();
        if (res.ok) {
            msgBox.className = 'toast-message success';
            msgBox.textContent = result.message;
            e.target.reset();
            fetchStudentProjects();
            // Budget updated in backend, so refresh stats if on dashboard
            if (document.getElementById('view-dashboard').classList.contains('active')) {
                loadDashboard();
            }
        } else {
            msgBox.className = 'toast-message error';
            msgBox.textContent = result.error || 'Transaction failed.';
        }
    } catch (err) {
        msgBox.className = 'toast-message error';
        msgBox.textContent = 'Network error: Check connection.';
    } finally {
        msgBox.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Assign & Update Budget';
        setTimeout(() => msgBox.classList.add('hidden'), 4000);
    }
});


function loadDashboard() {
    if (window.isFacultyLoggedIn) {
        fetchFacultyStats();
    } else {
        fetchGlobalStats();
    }
}

async function fetchGlobalStats() {
    try {
        const res = await fetch(`${API_URL}/db-stats`);
        const data = await res.json();
        if (res.ok) {
            document.getElementById('dash-student-count').textContent = data.students;
            document.getElementById('dash-project-count').textContent = data.projects;
            document.getElementById('dash-pub-count').textContent = data.publications;
            document.getElementById('dash-dept-count').textContent = data.departments;
        }
    } catch (err) {
        console.error("Error fetching global stats", err);
    }
}

async function fetchFacultyStats() {
    try {
        const res = await fetch(`${API_URL}/faculty-stats`);
        const data = await res.json();
        if (res.ok) {
            document.getElementById('dash-student-count').textContent = data.students;
            document.getElementById('dash-project-count').textContent = data.projects;
            document.getElementById('dash-pub-count').textContent = data.publications;
            document.getElementById('dash-dept-count').textContent = data.departments;
        }
    } catch (err) {
        console.error("Error fetching faculty stats", err);
    }
}

// -------------------------------------------------------------
// Dynamic Form Generation & Submission
// -------------------------------------------------------------
function buildDynamicForm(schema) {
    const formContainer = document.getElementById('dynamic-form-fields');
    formContainer.innerHTML = '';
    
    const inputs = schema.filter(col => {
        // Only exclude fields that are handled automatically by the system (auto-increment)
        // Primary keys and IDs must be included if they aren't auto-managed (like student_id).
        const isAutoInc = col.Extra && col.Extra.toLowerCase().includes('auto_increment');
        return !isAutoInc;
    }).map(col => {
        let inputType = 'text';
        const fieldName = (col.Field || '').toLowerCase();
        const fieldType = (col.Type || '').toLowerCase();

        if (fieldName.includes('email')) {
            inputType = 'email';
        } else if (fieldName.includes('date') || fieldType.includes('date')) {
            inputType = 'date';
        } else if (fieldType.includes('int') || fieldType.includes('decimal') || fieldType.includes('float')) {
            inputType = 'number';
        }
        
        return `
            <div class="input-group">
                <label for="input_${col.Field}">${formatKeyName(col.Field)}</label>
                <input type="${inputType}" id="input_${col.Field}" name="${col.Field}" required placeholder="Enter ${formatKeyName(col.Field)}">
            </div>
        `;
    });

    formContainer.innerHTML = inputs.join('');
    document.getElementById('submit-student-btn').disabled = false;
}

document.getElementById('add-student-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(e.target);
    const dataObj = Object.fromEntries(formData.entries());
    const submitBtn = document.getElementById('submit-student-btn');
    const msgBox = document.getElementById('form-message');
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Enrolling...';
    
    try {
        const res = await fetch(`${API_URL}/students`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(dataObj)
        });
        const result = await res.json();
        if (res.ok) {
            msgBox.className = 'toast-message success';
            msgBox.textContent = 'Student enrolled successfully!';
            e.target.reset();
            fetchStudents();
            loadDashboard();
        } else {
            msgBox.className = 'toast-message error';
            msgBox.textContent = result.error || 'Error enrolling student.';
        }
    } catch(err) {
        msgBox.className = 'toast-message error';
        msgBox.textContent = 'Network error.';
    } finally {
        msgBox.classList.remove('hidden');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Enroll Student';
        setTimeout(() => msgBox.classList.add('hidden'), 4000);
    }
});

// Auth Handlers
document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const submitBtn = document.getElementById('login-submit-btn');
    const msgBox = document.getElementById('login-message');
    
    submitBtn.disabled = true;
    submitBtn.textContent = 'Authenticating...';
    
    try {
        const res = await fetch(`${API_URL}/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        const result = await res.json();
        if (res.ok) {
            msgBox.className = 'toast-message success';
            msgBox.textContent = `Welcome Prof. ${result.professorName}!`;
            setLoginState(true, result.professorName);
            setTimeout(() => { document.getElementById('nav-dashboard').click(); }, 1000);
        } else {
            msgBox.className = 'toast-message error';
            msgBox.textContent = result.error || 'Login Failed';
            msgBox.classList.remove('hidden');
        }
    } catch(err) {
        msgBox.className = 'toast-message error';
        msgBox.textContent = 'Network Error';
        msgBox.classList.remove('hidden');
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Login';
    }
});

window.logout = async function() {
    try {
        await fetch(`${API_URL}/logout`, { method: 'POST' });
        setLoginState(false);
        document.getElementById('nav-dashboard').click();
    } catch(err) {
        console.error(err);
    }
}

// Hook up Search Inputs for Backend Integration
document.getElementById('search-students')?.addEventListener('input', (e) => {
    fetchStudents(e.target.value);
});

document.getElementById('search-projects')?.addEventListener('input', (e) => {
    fetchProjects(e.target.value);
});

init();

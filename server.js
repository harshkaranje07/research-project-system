require('dotenv').config();
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');
const session = require('express-session');

const app = express();
app.use(cors());
app.use(express.json());

app.use(session({
    secret: 'research-secret-key',
    resave: false,
    saveUninitialized: false
}));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'frontend')));

// Create MySQL connection pool
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'ResearchDB',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
}).promise();

// 1. Get all students (with optional Search)
app.get('/api/students', async (req, res) => {
    try {
        const { search } = req.query;
        let query = 'SELECT * FROM Student';
        let params = [];
        
        if (search) {
            query += ' WHERE first_name LIKE ? OR last_name LIKE ? OR email LIKE ?';
            params = [`%${search}%`, `%${search}%`, `%${search}%`];
        }
        
        const [rows] = await pool.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching students:', error);
        res.status(500).json({ error: error.message });
    }
});

// 2. Add a new student
app.post('/api/students', async (req, res) => {
    try {
        const [result] = await pool.query('INSERT INTO Student SET ?', req.body);
        res.status(201).json({ success: true, insertId: result.insertId });
    } catch (error) {
        console.error('Error adding student:', error);
        res.status(500).json({ error: error.message });
    }
});

// 3. Get all research projects (with optional Search and Professor Filtering)
app.get('/api/projects', async (req, res) => {
    try {
        const { search } = req.query;
        let query = 'SELECT * FROM Research_Project';
        let params = [];
        let conditions = [];

        if (req.session.professorId) {
            conditions.push('professor_id = ?');
            params.push(req.session.professorId);
        }

        if (search) {
            conditions.push('project_title LIKE ?');
            params.push(`%${search}%`);
        }

        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }

        const [rows] = await pool.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching projects:', error);
        res.status(500).json({ error: error.message });
    }
});

// 4. Project Teams View with explicit JOIN queries for Faculty
app.get('/api/student-projects', async (req, res) => {
    try {
        let query;
        let params = [];

        if (req.session.professorId) {
            // Show only students working on projects supervised by the logged-in professor
            // Using explicit JOIN here to satisfy DBMS concept requirements
            query = `
                SELECT s.first_name, s.last_name, rp.project_title, rp.project_id
                FROM Student s
                JOIN Project_Team pt ON s.student_id = pt.student_id
                JOIN Research_Project rp ON pt.project_id = rp.project_id
                WHERE rp.professor_id = ?
            `;
            params.push(req.session.professorId);
        } else {
            // General overview using JOIN for all
            query = `
                SELECT s.first_name, s.last_name, rp.project_title
                FROM Student s
                JOIN Project_Team pt ON s.student_id = pt.student_id
                JOIN Research_Project rp ON pt.project_id = rp.project_id
            `;
        }
        
        const [rows] = await pool.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching project teams:', error);
        res.status(500).json({ error: 'Failed to fetch project teams.' });
    }
});

// 5. Assign Student to Project (USING TRANSACTIONS)
app.post('/api/assign-project', async (req, res) => {
    const connection = await pool.getConnection();
    try {
        const { student_id, project_id } = req.body;
        
        if (!student_id || !project_id) {
            return res.status(400).json({ error: 'Student ID and Project ID are required' });
        }

        // START TRANSACTION
        await connection.beginTransaction();

        // 1. Insert into Project_Team
        await connection.query(
            'INSERT INTO Project_Team (student_id, project_id) VALUES (?, ?)', 
            [student_id, project_id]
        );

        // 2. Update Research_Project (Example: Increment budget by 500 when a new student joins)
        // This demonstrates a multi-table atomic operation
        await connection.query(
            'UPDATE Research_Project SET budget = budget + 500 WHERE project_id = ?',
            [project_id]
        );

        // COMMIT TRANSACTION
        await connection.commit();
        
        res.json({ success: true, message: 'Transaction Successful: Student assigned and project budget updated!' });

    } catch (error) {
        // ROLLBACK TRANSACTION on error
        await connection.rollback();
        console.error('Transaction Error:', error);
        res.status(500).json({ error: 'Transaction failed: ' + error.message });
    } finally {
        connection.release();
    }
});


// Schema helper for dynamic forms
app.get('/api/schema/:table', async (req, res) => {
    try {
        const table = req.params.table;
        if (!/^[a-zA-Z0-9_]+$/.test(table)) throw new Error('Invalid table name');
        const [rows] = await pool.query('SHOW COLUMNS FROM ??', [table]);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Auth
app.post('/api/login', async (req, res) => {
    try {
        const { email } = req.body;
        const [rows] = await pool.query('SELECT * FROM Professor WHERE email = ?', [email]);
        
        if (rows && rows.length > 0) {
            const professor = rows[0];
            req.session.professorId = professor.professor_id;
            req.session.professorName = professor.name;
            res.json({ success: true, professorName: req.session.professorName });
        } else {
            res.status(401).json({ error: 'Professor not found with this email.' });
        }
    } catch (error) {
        res.status(500).json({ error: 'Login failed.' });
    }
});

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

app.get('/api/me', (req, res) => {
    res.json(req.session.professorId ? { loggedIn: true, professorName: req.session.professorName } : { loggedIn: false });
});

// Global Stats
app.get('/api/db-stats', async (req, res) => {
    try {
        const [students] = await pool.query('SELECT COUNT(*) as count FROM Student');
        const [projects] = await pool.query('SELECT COUNT(*) as count FROM Research_Project');
        const [publications] = await pool.query('SELECT COUNT(*) as count FROM Publication');
        const [departments] = await pool.query('SELECT COUNT(*) as count FROM Department');
        
        res.json({
            students: students[0].count,
            projects: projects[0].count,
            publications: publications[0].count,
            departments: departments[0].count
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Faculty Stats
app.get('/api/faculty-stats', async (req, res) => {
    try {
        if (!req.session.professorId) return res.status(401).json({ error: 'Unauthorized' });
        const profId = req.session.professorId;
        
        const [projCount] = await pool.query('SELECT COUNT(*) as count FROM Research_Project WHERE professor_id = ?', [profId]);
        
        const [studentCount] = await pool.query(`
            SELECT COUNT(DISTINCT student_id) as count FROM Project_Team 
            WHERE project_id IN (SELECT project_id FROM Research_Project WHERE professor_id = ?)`, [profId]);
        
        const [pubCount] = await pool.query(`
            SELECT COUNT(*) as count FROM Publication 
            WHERE project_id IN (SELECT project_id FROM Research_Project WHERE professor_id = ?)`, [profId]);
        
        const [globalDepts] = await pool.query('SELECT COUNT(*) as count FROM Department');

        res.json({
            projects: projCount[0].count,
            students: studentCount[0].count,
            publications: pubCount[0].count,
            departments: globalDepts[0].count
        });
    } catch (error) {
        res.status(500).json({ error: 'Failed to fetch dashboard stats' });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

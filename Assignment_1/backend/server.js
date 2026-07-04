const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cron = require('node-cron');
const nodemailer = require('nodemailer');
require('dotenv').config();

const getDbConnection = require('./db');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

// Memory storage to grab the raw file buffer
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });


// --- NODEMAILER TRANSPORTER SETUP ---

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD
    }
});

// Verify Gmail connection on startup
transporter.verify((error, success) => {
    if (error) {
        console.error('❌ Gmail auth failed:', error.message);
    } else {
        console.log('✅ Gmail transporter ready');
    }
});


// --- AUTH MIDDLEWARE ---

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Access denied. No token provided.' });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(403).json({ error: 'Invalid or expired token.' });
    }
};


// --- AUTHENTICATION ROUTES ---

app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        const db = await getDbConnection();
        const existingUser = await db.get('SELECT * FROM users WHERE email = ?', [email]);
        if (existingUser) return res.status(401).json({ error: 'User already exists' });
        const salt = await bcrypt.genSalt(10);
        const bcryptPassword = await bcrypt.hash(password, salt);
        const result = await db.run('INSERT INTO users (name, email, password) VALUES (?, ?, ?)', [name, email, bcryptPassword]);
        const newUser = await db.get('SELECT id, name, email FROM users WHERE id = ?', [result.lastID]);
        res.status(201).json({ message: 'User registered successfully!', user: newUser });
    } catch (err) {
        res.status(500).json({ error: 'Server error during registration' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const db = await getDbConnection();
        const user = await db.get('SELECT * FROM users WHERE email = ?', [email]);
        if (!user) return res.status(401).json({ error: 'Invalid email or password' });
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) return res.status(401).json({ error: 'Invalid email or password' });
        const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1h' });
        res.json({ message: 'Login successful', token, user: { id: user.id, name: user.name, email: user.email } });
    } catch (err) {
        res.status(500).json({ error: 'Server error during login' });
    }
});


// --- FILE UPLOAD ROUTE ---

app.post('/api/upload', authenticateToken, upload.single('file'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
    }

    try {
        // 🔒 CHECK 1: Scan the uploads folder for already-moved files
        const existingFiles = fs.readdirSync(uploadDir);
        const isInFolder = existingFiles.some(f => f.endsWith('-' + req.file.originalname));

        if (isInFolder) {
            return res.status(409).json({
                error: `A file named "${req.file.originalname}" already exists in the uploads folder. Duplicate filenames are not allowed.`
            });
        }

        const db = await getDbConnection();

        // 🔒 CHECK 2: Check the database for pending files with the same name
        const isInDb = await db.get(
            "SELECT id FROM files WHERE name = ? AND status = 'Newly Added'",
            [req.file.originalname]
        );

        if (isInDb) {
            return res.status(409).json({
                error: `A file named "${req.file.originalname}" is already pending transfer. Duplicate filenames are not allowed.`
            });
        }

        const description = req.body.description || '';
        const sizeInMB = (req.file.size / (1024 * 1024)).toFixed(2);
        const sizeLabel = sizeInMB >= 1 ? `${sizeInMB} MB` : `${(req.file.size / 1024).toFixed(0)} KB`;

        await db.run(
            'INSERT INTO files (name, size, description, status, file_data, user_id) VALUES (?, ?, ?, ?, ?, ?)',
            [req.file.originalname, sizeLabel, description, 'Newly Added', req.file.buffer, req.user.id]
        );

        res.status(201).json({ message: 'File securely stored in database!' });

    } catch (err) {
        console.error('Upload error:', err);
        res.status(500).json({ error: 'Failed to save file to database' });
    }
});


// --- FILE MANAGEMENT ROUTES (GET & DELETE) ---

// 1. Get all files for the dashboard
app.get('/api/files', async (req, res) => {
    try {
        const db = await getDbConnection();
        const files = await db.all(
            'SELECT id, name, size, description, status, upload_date FROM files ORDER BY upload_date DESC'
        );
        res.json(files);
    } catch (err) {
        console.error('Error fetching files:', err);
        res.status(500).json({ error: 'Failed to fetch files from database' });
    }
});

// 2. Delete a file (with Status Protection)
app.delete('/api/files/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const db = await getDbConnection();

        const file = await db.get('SELECT * FROM files WHERE id = ?', [id]);

        if (!file) {
            return res.status(404).json({ error: 'File not found' });
        }

        if (file.status === 'Moved') {
            return res.status(403).json({
                error: 'Protected File: Cannot delete files that have already been moved.'
            });
        }

        await db.run('DELETE FROM files WHERE id = ?', [id]);
        res.json({ message: 'File permanently deleted from database', id });

    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ error: 'Server error while deleting file' });
    }
});


// --- CRON JOB: 11:00 PM AUTOMATED TRANSFER + EMAIL NOTIFICATION ---

cron.schedule('0 23 * * *', async () => {
    console.log('⏰ Running Scheduled File Transfer...');

    try {
        const db = await getDbConnection();

        const pendingFiles = await db.all(`
            SELECT files.*, users.email AS user_email, users.name AS user_name
            FROM files
            LEFT JOIN users ON files.user_id = users.id
            WHERE files.status = 'Newly Added'
        `);

        // 🔍 DEBUG: See how many files are pending and if emails exist
        console.log(`📂 Pending files found: ${pendingFiles.length}`);
        pendingFiles.forEach(f => {
            console.log(`   → File: "${f.name}" | user_email: ${f.user_email || '❌ NULL'} | user_id: ${f.user_id || '❌ NULL'}`);
        });

        for (const file of pendingFiles) {
            if (file.file_data) {
                // 1. Generate a unique name and save to disk
                const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
                const newFileName = uniqueSuffix + '-' + file.name;
                const filePath = path.join(__dirname, 'uploads', newFileName);

                fs.writeFileSync(filePath, file.file_data);

                // 2. Update DB: change status, set path, clear BLOB
                await db.run(
                    "UPDATE files SET status = 'Moved', path = ?, file_data = NULL, moved_at = CURRENT_TIMESTAMP WHERE id = ?",
                    [filePath, file.id]
                );

                console.log(`✅ Successfully moved: ${file.name}`);

                // 3. Send email notification to the uploader
                if (file.user_email) {
                    try {
                        const mailOptions = {
                            from: `"File Manager" <${process.env.GMAIL_USER}>`,
                            to: file.user_email,
                            subject: `✅ Your file "${file.name}" has been moved`,
                            html: `
                                <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; padding: 24px; border: 1px solid #e0e0e0; border-radius: 8px;">
                                    <h2 style="color: #4CAF50;">File Transfer Successful</h2>
                                    <p>Hi <strong>${file.user_name}</strong>,</p>
                                    <p>Your file has been successfully moved to the uploads folder.</p>
                                    <table style="width: 100%; border-collapse: collapse; margin-top: 16px;">
                                        <tr style="background: #f5f5f5;">
                                            <td style="padding: 8px; font-weight: bold;">File Name</td>
                                            <td style="padding: 8px;">${file.name}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 8px; font-weight: bold;">Size</td>
                                            <td style="padding: 8px;">${file.size}</td>
                                        </tr>
                                        <tr style="background: #f5f5f5;">
                                            <td style="padding: 8px; font-weight: bold;">Uploaded On</td>
                                            <td style="padding: 8px;">${new Date(file.upload_date).toLocaleString()}</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 8px; font-weight: bold;">Moved At</td>
                                            <td style="padding: 8px;">${new Date().toLocaleString()}</td>
                                        </tr>
                                    </table>
                                    <p style="margin-top: 24px; color: #888; font-size: 12px;">This is an automated message. Please do not reply.</p>
                                </div>
                            `
                        };

                        await transporter.sendMail(mailOptions);
                        console.log(`📧 Email successfully sent to: ${file.user_email}`);

                    } catch (mailErr) {
                        // 🔍 DEBUG: Print exact mail error
                        console.error(`❌ Failed to send email to ${file.user_email}:`, mailErr.message);
                    }

                } else {
                    console.warn(`⚠️ Skipped email for "${file.name}" — no user_email (user_id was ${file.user_id})`);
                }
            }
        }

        console.log(`🎉 Transfer complete! Moved ${pendingFiles.length} files.`);
    } catch (err) {
        console.error('Error during scheduled transfer:', err);
    }
});


app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
});
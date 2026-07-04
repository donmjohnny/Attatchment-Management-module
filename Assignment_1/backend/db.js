const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

async function getDbConnection() {
    const db = await open({
        filename: './dashboard.sqlite',
        driver: sqlite3.Database
    });

    // Create users table
    await db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
    `);

    // Create files table — now includes user_id to track who uploaded
    await db.exec(`
        CREATE TABLE IF NOT EXISTS files (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            size TEXT NOT NULL,
            description TEXT,
            status TEXT DEFAULT 'Newly Added',
            path TEXT,
            file_data BLOB,
            upload_date DATETIME DEFAULT CURRENT_TIMESTAMP,
            moved_at DATETIME,
            user_id INTEGER,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );
    `);

    return db;
}

module.exports = getDbConnection;
import React, { useState, useEffect, useMemo } from 'react';

const STATUS_OPTIONS = ['All Status', 'Newly Added', 'Moved'];

const statusKeyMap = {
  'All Status': 'all', 'Newly Added': 'Newly Added', 'Moved': 'Moved',
};

const Profile = ({ triggerToast }) => {
  const [showSignOut, setShowSignOut]     = useState(false);
  const [files, setFiles]                 = useState([]);
  const [search, setSearch]               = useState('');
  const [statusFilter, setStatusFilter]   = useState('All Status');
  
  // --- NEW CALENDAR STATE ---
  const [selectedDate, setSelectedDate]   = useState(''); // Stores 'YYYY-MM-DD'

  // Grab user info from localStorage
  const storedUser = JSON.parse(localStorage.getItem('user')) || { name: 'User', email: 'user@email.com' };
  const userInitials = storedUser.name.substring(0, 2).toUpperCase();

  // --- FETCH FILES ---
  useEffect(() => {
    const fetchFiles = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/files');
        if (response.ok) {
          const data = await response.json();
          
          // Process dates for the calendar filter and UI
          const formattedData = data.map(f => {
            const uploadDate = new Date(f.upload_date);
            
            // Extract YYYY-MM-DD for precise filtering
            const year = uploadDate.getFullYear();
            const month = String(uploadDate.getMonth() + 1).padStart(2, '0');
            const day = String(uploadDate.getDate()).padStart(2, '0');
            const filterDateStr = `${year}-${month}-${day}`;

            // Format a pretty UI label (e.g., "Oct 24, 2023")
            const dateLabel = uploadDate.toLocaleDateString(undefined, { 
                year: 'numeric', month: 'short', day: 'numeric' 
            });

            return { ...f, filterDateStr, dateLabel };
          });

          setFiles(formattedData);
        }
      } catch (error) {
        console.error("Failed to load files:", error);
        if (triggerToast) triggerToast('Failed to load files from server.', 'error');
      }
    };

    fetchFiles();
  }, [triggerToast]);

  // --- SECURE DELETE FUNCTION ---
  const handleDelete = async (id) => {
    try {
      const response = await fetch(`http://localhost:5000/api/files/${id}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!response.ok) {
        if (triggerToast) triggerToast(data.error || 'Failed to delete file', 'error');
        return;
      }

      setFiles((prev) => prev.filter(file => file.id !== id));
      if (triggerToast) triggerToast('File permanently deleted.', 'success');

    } catch (error) {
      console.error('Error deleting file:', error);
      if (triggerToast) triggerToast('Network error while deleting.', 'error');
    }
  };

  // --- APPLY FILTERS (UPDATED FOR CALENDAR) ---
  const filtered = useMemo(() => {
    const sk = statusKeyMap[statusFilter];
    return files.filter((f) => {
      // 1. Search Filter
      if (search && !f.name.toLowerCase().includes(search.toLowerCase())) return false;
      
      // 2. Exact Date Filter
      if (selectedDate && f.filterDateStr !== selectedDate) return false;
      
      // 3. Status Filter
      if (sk !== 'all' && f.status !== sk) return false;
      
      return true;
    });
  }, [files, search, selectedDate, statusFilter]);

  // Handle Logout
  const handleSignOut = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.reload(); 
  };

  return (
    <div className="view-animate profile-root">
      <style>{`
        .profile-root {
          width: 100%;
          max-width: 860px;
          display: flex;
          flex-direction: column;
          gap: 1.4rem;
          height: 100%;
          padding-bottom: 90px;
        }

        .profile-page-header { text-align: center; }
        .profile-page-header h1 { font-size: 2rem; margin: 0 0 0.3rem 0; font-weight: 800; color: var(--primary); letter-spacing: -0.5px; }
        .profile-page-header p { color: var(--text-muted); margin: 0; font-size: 1rem; }

        .profile-avatar {
          width: 64px; height: 64px; border-radius: 18px; background: var(--primary);
          display: flex; align-items: center; justify-content: center;
          font-weight: 800; font-size: 1.3rem; color: #fff; flex-shrink: 0;
          box-shadow: var(--clay-outset);
        }

        .profile-row { display: flex; align-items: center; justify-content: space-between; }
        .profile-left { display: flex; align-items: center; gap: 1.2rem; }
        .profile-name  { font-size: 1.2rem; font-weight: 800; color: var(--text-main); margin: 0 0 3px 0; }
        .profile-email { color: var(--text-muted); font-size: 0.9rem; font-weight: 600; margin: 0; }

        .signout-btn {
          background: var(--bg-color); color: #ef4444; border: none;
          padding: 0.7rem 1.3rem; border-radius: 14px;
          font-weight: 700; cursor: pointer; font-size: 0.9rem;
          display: flex; align-items: center; gap: 7px;
          box-shadow: var(--clay-outset); transition: 0.2s; white-space: nowrap; font-family: inherit;
        }
        .signout-btn:active { box-shadow: var(--clay-inset); transform: translateY(2px); }

        .signout-overlay { position: fixed; inset: 0; background: rgba(200, 215, 228, 0.55); backdrop-filter: blur(10px); display: flex; align-items: center; justify-content: center; z-index: 999; }
        .signout-modal { background: var(--bg-color); border-radius: 32px; padding: 2.2rem 2.8rem; box-shadow: var(--clay-outset); text-align: center; min-width: 280px; }
        .signout-modal h3 { font-size: 1.3rem; font-weight: 800; color: var(--text-main); margin: 0 0 0.5rem 0; }
        .signout-modal p { color: var(--text-muted); font-size: 0.95rem; margin: 0 0 1.6rem 0; }
        .signout-modal-btns { display: flex; gap: 12px; justify-content: center; }
        
        .clay-btn-danger {
          background: #ef4444; color: white; border: none; padding: 0.8rem 1.8rem; border-radius: 18px;
          font-weight: 800; cursor: pointer; font-size: 0.95rem; box-shadow: var(--clay-outset); transition: 0.2s; font-family: inherit;
        }
        .clay-btn-danger:active { transform: translateY(2px); box-shadow: var(--clay-inset); }

        .activity-label { font-size: 0.78rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; display: block; margin-bottom: 1rem; }
        .controls-row { display: flex; align-items: center; gap: 0.9rem; margin-bottom: 1.2rem; flex-wrap: wrap; }
        
        .search-wrap { position: relative; flex: 1; min-width: 180px; }
        .search-icon { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); font-size: 1rem; pointer-events: none; color: #1e293b; line-height: 1; }
        .clay-search-input { width: 100%; padding: 0.75rem 1rem 0.75rem 2.8rem; border: none; border-radius: 14px; font-size: 0.9rem; outline: none; box-sizing: border-box; background: var(--bg-color); box-shadow: var(--clay-inset); color: var(--text-main); font-family: inherit; transition: 0.2s; }
        .clay-search-input:focus { box-shadow: var(--clay-inset), 0 0 0 3px rgba(15,98,254,0.2); }
        .clay-select-input { padding: 0.75rem 1rem; border: none; border-radius: 14px; font-size: 0.9rem; outline: none; background: var(--bg-color); box-shadow: var(--clay-inset); color: var(--text-main); font-family: inherit; font-weight: 600; cursor: pointer; }
        
        /* Clear button style */
        .clear-date-btn {
            background: none; border: none; color: #ef4444; font-weight: 800; font-size: 0.8rem; cursor: pointer; padding: 0.5rem; transition: 0.2s;
        }
        .clear-date-btn:hover { color: #b91c1c; text-decoration: underline; }

        .activity-scroll { flex: 1; max-height: 220px; overflow-y: auto; padding-right: 5px; }
        .activity-scroll::-webkit-scrollbar { width: 5px; }
        .activity-scroll::-webkit-scrollbar-track { background: transparent; }
        .activity-scroll::-webkit-scrollbar-thumb { background: #c5d4e3; border-radius: 4px; }

        .activity-table { width: 100%; border-collapse: collapse; }
        .activity-table thead th { font-size: 0.72rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.5px; padding-bottom: 9px; text-align: left; position: sticky; top: 0; background: var(--bg-color); z-index: 1; }
        .activity-table tbody tr { border-top: 1px solid #d1d9e6; }
        .activity-table tbody td { padding: 0.8rem 0; font-size: 0.88rem; color: var(--text-main); }

        .file-name-text { font-weight: 700; color: var(--text-main); margin: 0 0 2px; font-size: 0.88rem; }
        .file-size-text { font-size: 0.73rem; color: var(--text-muted); margin: 0; font-weight: 600; }
        .file-date-text { font-size: 0.8rem; color: var(--text-muted); font-weight: 600; }

        .badge { display: inline-block; padding: 3px 11px; border-radius: 9px; font-size: 0.73rem; font-weight: 700; box-shadow: var(--clay-outset); background: var(--bg-color); }
        .badge-new   { color: var(--primary); }
        .badge-moved { color: #f59e0b; }

        .del-btn-active { background: none; border: none; cursor: pointer; color: #ef4444; font-weight: 700; font-size: 0.82rem; padding: 0; font-family: inherit; }
        .del-btn-disabled { background: none; border: none; cursor: not-allowed; color: #cbd5e1; font-weight: 700; font-size: 0.82rem; padding: 0; font-family: inherit; }
        .empty-row td { text-align: center; padding: 1.8rem 0; color: var(--text-muted); font-size: 0.9rem; font-weight: 600; }
      `}</style>

      {/* ── Page Header ── */}
      <div className="profile-page-header">
        <h1>User Profile</h1>
        <p>Manage your account and recent file activity.</p>
      </div>

      {/* ── Profile Card ── */}
      <div className="clay-card-wide">
        <div className="profile-row">
          <div className="profile-left">
            <div className="profile-avatar">{userInitials}</div>
            <div>
              <p className="profile-name">{storedUser.name}</p>
              <p className="profile-email">{storedUser.email}</p>
            </div>
          </div>
          <button className="signout-btn" onClick={() => setShowSignOut(true)}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            Sign Out
          </button>
        </div>
      </div>

      {/* ── Sign-out modal ── */}
      {showSignOut && (
        <div className="signout-overlay">
          <div className="signout-modal">
            <h3>Sign Out?</h3>
            <p>Are you sure you want to log out?</p>
            <div className="signout-modal-btns">
              <button className="clay-btn-secondary" onClick={() => setShowSignOut(false)}>Stay</button>
              <button className="clay-btn-danger" onClick={handleSignOut}>
                Yes, Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Activity Card ── */}
      <div className="clay-card-wide" style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <span className="activity-label">Recent Activity</span>

        {/* Controls */}
        <div className="controls-row">
          <div className="search-wrap">
            <span className="search-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1e293b" strokeWidth="2.5">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
            </span>
            <input
              className="clay-search-input"
              type="text"
              placeholder="Search by file name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* --- CALENDAR PICKER --- */}
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <input 
              type="date" 
              className="clay-select-input" 
              value={selectedDate} 
              onChange={(e) => setSelectedDate(e.target.value)} 
              title="Filter by Exact Date"
            />
            {selectedDate && (
              <button className="clear-date-btn" onClick={() => setSelectedDate('')}>
                Clear
              </button>
            )}
          </div>

          <select className="clay-select-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            {STATUS_OPTIONS.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        </div>

        {/* Scrollable table */}
        <div className="activity-scroll">
          <table className="activity-table">
            <thead>
              <tr>
                <th>File Name</th>
                <th>Status</th>
                <th style={{ width: '130px' }}>Date</th>
                <th style={{ width: '80px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr className="empty-row">
                    <td colSpan={4}>
                        {selectedDate ? 'No files found for this specific date.' : 'No files found in database.'}
                    </td>
                </tr>
              ) : (
                filtered.map((file) => {
                  const canDelete = file.status === 'Newly Added';
                  return (
                    <tr key={file.id}>
                      <td>
                        <p className="file-name-text">{file.name}</p>
                        <p className="file-size-text">{file.size}</p>
                      </td>
                      <td>
                        <span className={`badge ${file.status === 'Newly Added' ? 'badge-new' : 'badge-moved'}`}>
                          {file.status}
                        </span>
                      </td>
                      <td><span className="file-date-text">{file.dateLabel}</span></td>
                      <td>
                        <button
                          className={canDelete ? 'del-btn-active' : 'del-btn-disabled'}
                          disabled={!canDelete}
                          onClick={() => handleDelete(file.id)}
                          title={!canDelete ? "Protected: Cannot delete moved files" : "Delete File"}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Profile;
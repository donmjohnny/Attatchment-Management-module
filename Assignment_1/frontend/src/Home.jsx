import React, { useState, useRef } from 'react';
import Profile from './Profile';
import Report from './Report';

const Home = () => {
  const [activeTab, setActiveTab] = useState('upload'); 

  const [fileData, setFileData] = useState(null);
  const [description, setDescription] = useState('');
  const inputRef = useRef(null);

  const [isUploading, setIsUploading] = useState(false);
  const [toast, setToast] = useState(null); 

  const Icons = {
    Profile: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
    Report: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
    FileAdd: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>,
    UploadArrow: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>,
    Transferring: <svg className="anim-transfer" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/><polyline points="16 16 12 12 8 16"/></svg>,
    Check: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>,
    Folder: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
  };

  // ✅ Truncate long filenames with ellipsis after N characters
  const truncate = (str, max = 25) => {
    if (!str) return '';
    return str.length > max ? str.slice(0, max) + '...' : str;
  };

  const processFile = (file) => {
    if (!file) return;
    const sizeInMB = (file.size / (1024 * 1024)).toFixed(2);
    const fileExt = file.name.split('.').pop().toUpperCase() || 'UNKNOWN';
    setFileData({ name: file.name, size: `${sizeInMB} MB`, type: fileExt, rawFile: file });
  };

  const handleChange = (e) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const triggerToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const handleUploadClick = async () => {
    if (!fileData || !fileData.rawFile) {
      triggerToast('Please select a file to upload first.', 'error');
      return;
    }

    setIsUploading(true);

    const formData = new FormData();
    formData.append('file', fileData.rawFile);
    formData.append('description', description);

    const token = localStorage.getItem('token');

    try {
      const response = await fetch('http://localhost:5000/api/upload', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Upload failed');
      }

      setIsUploading(false);
      triggerToast('File successfully securely uploaded to cloud repository!');
      
      setFileData(null);
      setDescription('');
      if (inputRef.current) inputRef.current.value = '';

    } catch (error) {
      console.error('Upload error:', error);
      setIsUploading(false);
      triggerToast(error.message || 'Something went wrong. Try again.', 'error');
    }
  };

  const cubes = Array.from({ length: 24 });

  return (
    <div className="app-layout">
      <style>{`
        :root {
          --bg-color: #e6eef5; 
          --primary: #0f62fe;
          --primary-hover: #0050e6;
          --text-main: #1e293b;
          --text-muted: #64748b;
          --clay-outset: 10px 10px 20px #c5d4e3, -10px -10px 20px #ffffff;
          --clay-inset: inset 6px 6px 12px #c5d4e3, inset -6px -6px 12px #ffffff;
          --clay-btn-inset: inset 4px 4px 8px rgba(255,255,255,0.3), inset -4px -4px 8px rgba(0,0,0,0.15);
        }

        body { 
          margin: 0; 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; 
          background-color: var(--bg-color); 
          color: var(--text-main); 
          overflow: hidden; 
        }

        .app-layout { 
          height: 100vh; 
          display: flex; 
          flex-direction: column; 
          position: relative; 
          overflow: hidden;
        }

        .particles-container { position: absolute; top: 0; left: 0; width: 100vw; height: 100vh; z-index: 0; pointer-events: none; }
        .cube { 
          position: absolute; 
          background: linear-gradient(135deg, rgba(15, 98, 254, 0.15), rgba(15, 98, 254, 0.3));
          border-radius: 20%; 
          backdrop-filter: blur(4px);
          border: 1px solid rgba(15, 98, 254, 0.4);
          bottom: -200px;
          opacity: 0; 
          animation: floatCube infinite linear; 
        }

        @keyframes floatCube {
          0% { transform: translateY(0) rotate(0deg) scale(0.8); opacity: 0; }
          10% { opacity: 1; }
          90% { opacity: 1; }
          100% { transform: translateY(-130vh) rotate(360deg) scale(1.2); opacity: 0; }
        }

        .cube-1 { width: 100px; height: 100px; left: 5%; animation-duration: 8s; animation-delay: 0.1s; }
        .cube-2 { width: 60px; height: 60px; left: 85%; animation-duration: 6s; animation-delay: 2s; }
        .cube-3 { width: 120px; height: 120px; left: 45%; animation-duration: 12s; animation-delay: 1s; }
        .cube-4 { width: 40px; height: 40px; left: 25%; animation-duration: 5s; animation-delay: 0.5s; }
        .cube-5 { width: 90px; height: 90px; left: 70%; animation-duration: 9s; animation-delay: 3s; }
        .cube-6 { width: 140px; height: 140px; left: 15%; animation-duration: 14s; animation-delay: 4s; }
        .cube-7 { width: 70px; height: 70px; left: 60%; animation-duration: 7s; animation-delay: 1.2s; }
        .cube-8 { width: 50px; height: 50px; left: 35%; animation-duration: 6s; animation-delay: 5s; }
        .cube-9 { width: 110px; height: 110px; left: 90%; animation-duration: 11s; animation-delay: 2.5s; }
        .cube-10 { width: 35px; height: 35px; left: 50%; animation-duration: 5s; animation-delay: 1.5s; }
        .cube-11 { width: 85px; height: 85px; left: 10%; animation-duration: 10s; animation-delay: 6s; }
        .cube-12 { width: 130px; height: 130px; left: 75%; animation-duration: 13s; animation-delay: 0.3s; }
        .cube-13 { width: 65px; height: 65px; left: 20%; animation-duration: 7s; animation-delay: 2.5s; }
        .cube-14 { width: 95px; height: 95px; left: 80%; animation-duration: 9s; animation-delay: 4.5s; }
        .cube-15 { width: 45px; height: 45px; left: 40%; animation-duration: 5s; animation-delay: 1.8s; }
        .cube-16 { width: 105px; height: 105px; left: 65%; animation-duration: 11s; animation-delay: 3.5s; }
        .cube-17 { width: 55px; height: 55px; left: 30%; animation-duration: 6s; animation-delay: 0.8s; }
        .cube-18 { width: 75px; height: 75px; left: 55%; animation-duration: 8s; animation-delay: 5.5s; }
        .cube-19 { width: 115px; height: 115px; left: 95%; animation-duration: 12s; animation-delay: 1.2s; }
        .cube-20 { width: 30px; height: 30px; left: 8%; animation-duration: 4.5s; animation-delay: 2.1s; }
        .cube-21 { width: 125px; height: 125px; left: 88%; animation-duration: 14s; animation-delay: 3.2s; }
        .cube-22 { width: 80px; height: 80px; left: 28%; animation-duration: 9s; animation-delay: 0.5s; }
        .cube-23 { width: 60px; height: 60px; left: 48%; animation-duration: 6.5s; animation-delay: 4.1s; }
        .cube-24 { width: 150px; height: 150px; left: 72%; animation-duration: 15s; animation-delay: 2.5s; }

        /* --- TOAST — fixed width, truncated message --- */
        .toast-container {
          position: fixed;
          top: 30px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 1000;
          pointer-events: none;
          max-width: 420px;
          width: 90%;
        }

        .toast {
          background: var(--bg-color);
          box-shadow: var(--clay-outset);
          border-radius: 20px;
          padding: 1rem 1.5rem;
          display: flex;
          align-items: center;
          gap: 12px;
          font-weight: 700;
          color: var(--primary);
          animation: slideDownFade 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
          width: 100%;
          box-sizing: border-box;
        }

        .toast.error { color: #ef4444; }

        /* ✅ Toast message truncates with ellipsis if too long */
        .toast-message {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          flex: 1;
          min-width: 0;
        }

        .toast-icon {
          display: flex;
          align-items: center;
          justify-content: center;
          background: white;
          border-radius: 50%;
          padding: 4px;
          box-shadow: var(--clay-inset);
          flex-shrink: 0;
        }

        @keyframes slideDownFade {
          from { opacity: 0; transform: translateY(-50px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .main-content { 
          position: relative; 
          z-index: 10; 
          max-width: 1000px; 
          margin: 0 auto; 
          padding: 2rem; 
          width: 100%; 
          height: calc(100vh - 90px); 
          display: flex;
          flex-direction: column;
          justify-content: center; 
          box-sizing: border-box; 
        }

        .view-animate {
          animation: fadeDown 0.4s ease;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        @keyframes fadeDown { from { opacity: 0; transform: translateY(-15px); } to { opacity: 1; transform: translateY(0); } }

        .page-header { text-align: center; margin-bottom: 2rem; width: 100%; }
        .page-header h1 { font-size: 2.2rem; margin: 0 0 0.5rem 0; font-weight: 800; color: var(--primary); letter-spacing: -0.5px; }
        .page-header p { color: var(--text-muted); margin: 0; font-size: 1.05rem; }

        .clay-card-wide {
          background: var(--bg-color); 
          border-radius: 40px; 
          padding: 2.5rem; 
          box-shadow: var(--clay-outset);
          width: 100%;
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
        }

        .upload-columns {
          display: grid;
          grid-template-columns: 1.2fr 1fr;
          gap: 3rem;
          margin-bottom: 2.5rem;
          min-width: 0; /* ✅ Prevents grid blowout */
        }

        .compact-upload-box {
          background: var(--bg-color);
          box-shadow: var(--clay-inset);
          border-radius: 20px;
          padding: 1.5rem;
          display: flex;
          align-items: center;
          gap: 1.5rem;
          margin-bottom: 1.5rem;
          min-width: 0; /* ✅ Prevents overflow */
          overflow: hidden;
        }

        .clay-btn-secondary {
          background: var(--bg-color); 
          color: var(--primary); 
          border: none; 
          padding: 0.8rem 1.5rem; 
          border-radius: 14px; 
          font-weight: 700; 
          cursor: pointer; 
          transition: 0.2s; 
          font-size: 1rem; 
          display: flex; align-items: center; gap: 8px; 
          box-shadow: var(--clay-outset); 
          white-space: nowrap;
          flex-shrink: 0; /* ✅ Browse button never shrinks */
        }
        .clay-btn-secondary:active { box-shadow: var(--clay-inset); transform: translateY(2px); }

        /* ✅ File name in browse box — ellipsis, never overflows */
        .selected-file-name {
          color: var(--text-muted);
          font-size: 0.95rem;
          font-weight: 600;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
          flex: 1;
        }

        .clay-textarea { 
          width: 100%; 
          padding: 1.5rem; 
          border: none; 
          border-radius: 20px; 
          font-size: 1.05rem; 
          outline: none; 
          box-sizing: border-box; 
          background: var(--bg-color); 
          box-shadow: var(--clay-inset); 
          color: var(--text-main);
          transition: 0.2s; 
          resize: none;
          min-height: 200px; 
          font-family: inherit;
        }
        .clay-textarea:focus { box-shadow: var(--clay-inset), 0 0 0 3px rgba(15,98,254,0.2); }

        .btn-wrapper {
          display: flex;
          justify-content: center;
          width: 100%;
        }

        .clay-btn-main { 
          background: var(--primary); 
          color: white; 
          border: none; 
          padding: 1.2rem 3rem; 
          border-radius: 24px; 
          font-weight: 800; 
          cursor: pointer; 
          transition: all 0.3s ease; 
          font-size: 1.15rem; 
          display: flex; justify-content: center; align-items: center; gap: 12px; 
          box-shadow: var(--clay-outset), var(--clay-btn-inset); 
          min-width: 300px;
        }
        .clay-btn-main:hover { background: var(--primary-hover); transform: translateY(-2px); }
        .clay-btn-main:active { transform: translateY(2px); box-shadow: var(--clay-inset); }
        .clay-btn-main.uploading {
          background: #0ea5e9;
          cursor: not-allowed;
          pointer-events: none;
          box-shadow: var(--clay-inset);
        }

        .anim-transfer { animation: floatArrow 1.5s infinite ease-in-out; }

        @keyframes floatArrow {
          0% { transform: translateY(2px); }
          50% { transform: translateY(-3px); }
          100% { transform: translateY(2px); }
        }

        .info-label { 
          font-size: 0.9rem; 
          font-weight: 700; 
          color: var(--text-muted); 
          margin-bottom: 0.5rem; 
          display: block; 
          text-transform: uppercase; 
          letter-spacing: 0.5px; 
        }

        /* ✅ Static destination path box — replaces the dropdown */
        .destination-box {
          width: 100%;
          padding: 1rem 1.5rem;
          border-radius: 16px;
          font-size: 0.95rem;
          background: var(--bg-color);
          box-shadow: var(--clay-inset);
          color: var(--primary);
          margin-bottom: 2.5rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 10px;
          box-sizing: border-box;
          overflow: hidden;
          min-width: 0;
        }

        .destination-path {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
          flex: 1;
          font-family: 'Courier New', monospace;
          font-size: 0.88rem;
          letter-spacing: 0.3px;
        }

        .clay-details-grid {
          display: grid; 
          grid-template-columns: repeat(3, 1fr); 
          gap: 1rem; 
          background: var(--bg-color); 
          box-shadow: var(--clay-outset); 
          padding: 1.5rem; 
          border-radius: 16px;
          min-width: 0; /* ✅ Prevents grid cell blowout */
        }

        .detail-item { 
          font-size: 0.9rem; 
          min-width: 0; /* ✅ Each cell respects its boundary */
          overflow: hidden;
        }
        .detail-item span { 
          display: block; 
          color: var(--text-muted); 
          margin-bottom: 0.4rem; 
          font-weight: 700; 
          text-transform: uppercase; 
          font-size: 0.75rem; 
          letter-spacing: 0.5px; 
        }
        /* ✅ Filename in details grid — ellipsis, never overflows its cell */
        .detail-item strong { 
          color: var(--primary); 
          font-size: 1.1rem; 
          font-weight: 800; 
          display: block; 
          overflow: hidden; 
          text-overflow: ellipsis; 
          white-space: nowrap;
          max-width: 100%;
        }

        .bottom-nav-container { 
          position: fixed; 
          bottom: 20px; 
          left: 0; 
          width: 100vw; 
          display: flex; 
          justify-content: center; 
          z-index: 100; 
          pointer-events: none; 
        }

        .bottom-nav { 
          background: var(--bg-color); 
          border-radius: 60px; 
          padding: 6px 30px; 
          width: 90%;
          max-width: 600px; 
          display: flex; 
          justify-content: space-between; 
          box-shadow: var(--clay-outset); 
          pointer-events: auto; 
        }

        .nav-item { 
          display: flex; 
          flex-direction: column; 
          align-items: center; 
          justify-content: center; 
          width: 80px; 
          height: 65px; 
          border-radius: 16px; 
          border: none; 
          background: transparent; 
          color: #94a3b8; 
          cursor: pointer; 
          transition: 0.3s ease; 
          gap: 4px; 
        }

        .nav-item span { font-size: 0.8rem; font-weight: 800; }
        .nav-item:hover { color: var(--primary); }
        .nav-item.active { color: var(--primary); box-shadow: var(--clay-inset); }
      `}</style>

      {/* TOAST NOTIFICATION */}
      {toast && (
        <div className="toast-container">
          <div className={`toast ${toast.type}`}>
            <span className="toast-icon">
              {toast.type === 'error' ? '⚠️' : Icons.Check}
            </span>
            {/* ✅ Toast message truncates with ellipsis */}
            <span className="toast-message" title={toast.message}>
              {toast.message}
            </span>
          </div>
        </div>
      )}

      {/* BACKGROUND CUBES */}
      <div className="particles-container">
        {cubes.map((_, i) => (
          <div key={i} className={`cube cube-${i + 1}`}></div>
        ))}
      </div>

      <main className="main-content">
        {activeTab === 'upload' && (
          <div className="view-animate">
            <div className="page-header">
              <h1>Upload Attachment</h1>
              <p>Securely add documents to the cloud infrastructure.</p>
            </div>

            <div className="clay-card-wide">
              <div className="upload-columns">

                {/* Left Column */}
                <div style={{ minWidth: 0 }}>
                  <div className="compact-upload-box">
                    <input 
                      type="file" 
                      id="file-upload"
                      ref={inputRef}
                      style={{ display: 'none' }} 
                      onChange={handleChange} 
                    />
                    <label htmlFor="file-upload" className="clay-btn-secondary">
                      {Icons.FileAdd} Browse
                    </label>
                    {/* ✅ Full name in title tooltip, truncated display */}
                    <div className="selected-file-name" title={fileData?.name || 'No file selected'}>
                      {fileData ? truncate(fileData.name, 28) : 'No file selected...'}
                    </div>
                  </div>

                  <textarea 
                    className="clay-textarea" 
                    placeholder="Add a detailed description for this attachment..." 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                {/* Right Column */}
                <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', paddingTop: '10px', minWidth: 0 }}>
                  
                  <span className="info-label">Destination Folder</span>

                  {/* ✅ Static path box — no dropdown */}
                  <div className="destination-box">
                    {Icons.Folder}
                    <span className="destination-path" title="Assignment_1\backend\uploads">
                      Assignment_1\backend\uploads
                    </span>
                  </div>

                  <span className="info-label">Current File Details</span>
                  <div className="clay-details-grid">
                    <div className="detail-item">
                      <span>Filename</span>
                      {/* ✅ Truncated at 12 chars in the tight grid cell */}
                      <strong title={fileData?.name || 'Pending...'}>
                        {fileData ? truncate(fileData.name, 12) : 'Pending...'}
                      </strong>
                    </div>
                    <div className="detail-item">
                      <span>Size</span>
                      <strong>{fileData ? fileData.size : '-- MB'}</strong>
                    </div>
                    <div className="detail-item">
                      <span>Type</span>
                      <strong>{fileData ? fileData.type : '--'}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Upload Button */}
              <div className="btn-wrapper">
                <button 
                  className={`clay-btn-main ${isUploading ? 'uploading' : ''}`} 
                  onClick={handleUploadClick}
                  disabled={isUploading}
                >
                  {isUploading ? Icons.Transferring : Icons.UploadArrow}
                  {isUploading ? 'Transferring File...' : 'Secure Upload'}
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'report' && <Report />}
        {activeTab === 'profile' && <Profile triggerToast={triggerToast} />}
      </main>

      {/* BOTTOM NAV */}
      <div className="bottom-nav-container">
        <nav className="bottom-nav">
          <button 
            className={`nav-item ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => setActiveTab('upload')}
          >
            {Icons.UploadArrow}
            <span>Upload</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'report' ? 'active' : ''}`}
            onClick={() => setActiveTab('report')}
          >
            {Icons.Report}
            <span>Report</span>
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => setActiveTab('profile')}
          >
            {Icons.Profile}
            <span>Profile</span>
          </button>
        </nav>
      </div>
    </div>
  );
};

export default Home;
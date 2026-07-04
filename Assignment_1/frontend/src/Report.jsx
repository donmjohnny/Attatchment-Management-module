// Required packages — run once in your project:
//   npm install jspdf jspdf-autotable
import React, { useState, useEffect, useCallback } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

/* ─── helpers ─── */
const jsDayToIdx = (d) => (d === 0 ? 6 : d - 1); // Mon=0…Sun=6
const MAX_BAR_H  = 88;
const PRIMARY    = '#0f62fe';

const fmt = (raw) => {
  if (!raw) return { dateLabel: '—', timeLabel: '—' };
  const d = new Date(raw);
  return {
    dateLabel: d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }),
    timeLabel: d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
  };
};

/* ─── PDF generator ─── */
const generatePDF = (type, reportTitle, files, singleFile = null) => {
  const doc   = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pW    = doc.internal.pageSize.getWidth();
  const now   = new Date().toLocaleString();

  /* ── Cover strip ── */
  doc.setFillColor(15, 98, 254);
  doc.rect(0, 0, pW, 52, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Upload Reports', 32, 34);

  /* ── Sub-header ── */
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  const subtitle = type === 'combined'
    ? `${reportTitle} — Combined Report`
    : `Individual Report — ${singleFile?.name}`;
  doc.text(subtitle, 32, 47);

  /* ── Meta row ── */
  doc.setTextColor(100, 116, 139);
  doc.setFontSize(8.5);
  doc.text(`Generated: ${now}`, 32, 68);
  if (type === 'combined') {
    doc.text(`Total records: ${files.length}`, 200, 68);
  }

  /* ── Table ── */
  const rows = (type === 'combined' ? files : [singleFile]).map((f) => {
    const movedFmt = fmt(f.moved_time ?? f.movedTime ?? null);
    return [
      f.id ?? '—',
      f.name,
      f.status,
      f.dateLabel,
      f.timeLabel,
      movedFmt.dateLabel !== '—' ? `${movedFmt.dateLabel} ${movedFmt.timeLabel}` : '—',
      f.size ?? '—',
    ];
  });

  autoTable(doc, {
    startY        : 78,
    head          : [['ID', 'File Name', 'Status', 'Upload Date', 'Upload Time', 'Moved Time', 'Size']],
    body          : rows,
    headStyles    : { fillColor: [15, 98, 254], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    bodyStyles    : { fontSize: 8.5, textColor: [30, 41, 59] },
    alternateRowStyles: { fillColor: [237, 242, 248] },
    columnStyles  : {
      0: { cellWidth: 40 },
      1: { cellWidth: 140 },
      2: { cellWidth: 72 },
      3: { cellWidth: 80 },
      4: { cellWidth: 60 },
      5: { cellWidth: 110 },
      6: { cellWidth: 52 },
    },
    margin        : { left: 32, right: 32 },
    didDrawPage   : (data) => {
      /* page footer */
      const pg = doc.internal.getCurrentPageInfo().pageNumber;
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text(`Page ${pg}`, pW / 2, doc.internal.pageSize.getHeight() - 14, { align: 'center' });
      doc.text('Upload Reports · Confidential', 32, doc.internal.pageSize.getHeight() - 14);
    },
  });

  const safeName = (type === 'combined' ? reportTitle : singleFile?.name ?? 'file')
    .replace(/[^a-z0-9]/gi, '_').toLowerCase();
  doc.save(`${type}_report_${safeName}_${Date.now()}.pdf`);
};

/* ─── Icon map ─── */
const ICONS = {
  'Newly Added': (sz = 15) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/>
      <line x1="8" y1="12" x2="16" y2="12"/>
    </svg>
  ),
  'Moved': (sz = 15) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <polyline points="17 1 21 5 17 9"/>
      <path d="M3 11V9a4 4 0 0 1 4-4h14"/>
      <polyline points="7 23 3 19 7 15"/>
      <path d="M21 13v2a4 4 0 0 1-4 4H3"/>
    </svg>
  ),
  'Total Attachments': (sz = 15) => (
    <svg width={sz} height={sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <line x1="8" y1="21" x2="16" y2="21"/>
      <line x1="12" y1="17" x2="12" y2="21"/>
    </svg>
  ),
};

const SUBS = {
  'Newly Added'      : 'Latest ingestion stats',
  'Moved'            : 'File migration tracking',
  'Total Attachments': 'Full system overview',
};

const REPORT_TITLES = ['Newly Added', 'Moved', 'Total Attachments'];

/* ═══════════════════════════════════════════════ */
const Analytics = () => {
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

  const [allFiles,    setAllFiles]    = useState([]);
  const [chartH,      setChartH]      = useState([0,0,0,0,0,0,0]);
  const [chartCounts, setChartCounts] = useState([0,0,0,0,0,0,0]);
  const [barsReady,   setBarsReady]   = useState(false);

  /* panel */
  const [panelMounted,   setPanelMounted]   = useState(false);
  const [panelSlide,     setPanelSlide]     = useState(false);
  const [displayedRpt,   setDisplayedRpt]   = useState(null);
  const [contentVisible, setContentVisible] = useState(false);
  const [activeBtn,      setActiveBtn]      = useState(null);

  /* popup */
  const [popup,        setPopup]        = useState(null);
  const [popupVisible, setPopupVisible] = useState(false);

  /* ── fetch ── */
  useEffect(() => {
    fetch('http://localhost:5000/api/files')
      .then(r => r.json())
      .then(data => {
        const fmtd = data.map(f => {
          const up   = fmt(f.upload_date);
          const mv   = fmt(f.moved_time ?? f.movedTime ?? null);
          const d    = new Date(f.upload_date);
          return {
            ...f,
            dateLabel     : up.dateLabel,
            timeLabel     : up.timeLabel,
            movedDateLabel: mv.dateLabel,
            movedTimeLabel: mv.timeLabel,
            dayIdx        : jsDayToIdx(d.getDay()),
          };
        });
        setAllFiles(fmtd);

        const counts = [0,0,0,0,0,0,0];
        fmtd.forEach(f => counts[f.dayIdx]++);
        setChartCounts(counts);
        const mx = Math.max(...counts, 1);
        setChartH(counts.map(c => Math.round((c / mx) * MAX_BAR_H)));
        setTimeout(() => setBarsReady(true), 120);
      })
      .catch(console.error);
  }, []);

  const getFiles = useCallback((title) => {
    if (!title || title === 'Total Attachments') return allFiles;
    return allFiles.filter(f => f.status === title);
  }, [allFiles]);

  /* ── panel controls ── */
  const openPanel = (title) => {
    setPanelMounted(true);
    setDisplayedRpt(title);
    setActiveBtn(title);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      setPanelSlide(true);
      setTimeout(() => setContentVisible(true), 55);
    }));
  };

  const switchContent = (title) => {
    setActiveBtn(title);
    setContentVisible(false);
    setTimeout(() => {
      setDisplayedRpt(title);
      setTimeout(() => setContentVisible(true), 40);
    }, 200);
  };

  const closePanel = () => {
    setContentVisible(false);
    setPanelSlide(false);
    setActiveBtn(null);
    setTimeout(() => { setPanelMounted(false); setDisplayedRpt(null); }, 380);
  };

  const handleIndividualClick = (title) => {
    if (!panelMounted)        openPanel(title);
    else if (activeBtn===title) closePanel();
    else                      switchContent(title);
  };

  /* ── popup controls ── */
  const openPopup = (type, report, file = null) => {
    setPopup({ type, report, file });
    requestAnimationFrame(() => requestAnimationFrame(() => setPopupVisible(true)));
  };
  const closePopup = () => {
    setPopupVisible(false);
    setTimeout(() => setPopup(null), 280);
  };

  /* ── derived ── */
  const newlyCount = allFiles.filter(f => f.status==='Newly Added').length;
  const movedCount = allFiles.filter(f => f.status==='Moved').length;
  const totalCount = allFiles.length;

  const stats = [
    { label:'Newly Added',       value:newlyCount||'—', sub:'↑ +12%', subCls:'green' },
    { label:'Moved',             value:movedCount||'—', sub:'↺ Active',  subCls:'amber' },
    { label:'Total Attachments', value:totalCount||'—', sub:null,         subCls:'' },
  ];

  const popupFiles = popup
    ? (popup.type==='individual' ? [popup.file] : getFiles(popup.report))
    : [];

  /* ═══════════════ RENDER ═══════════════ */
  return (
    <div className="analytics-root">
      <style>{`
        .analytics-root {
          width:100%; max-width:860px;
          display:flex; flex-direction:column; gap:1.4rem;
          padding-bottom:2rem;
          /* scroll is handled by parent view container */
        }

        /* ── Page heading ── */
        .ur-page-header { text-align:center; }
        .ur-page-header h1 {
          font-size:2rem; margin:0 0 .3rem 0;
          font-weight:800; color:var(--primary); letter-spacing:-.5px;
        }
        .ur-page-header p { color:var(--text-muted); margin:0; font-size:1rem; }

        /* ── Main row ── */
        .an-main-row { display:flex; gap:1.2rem; align-items:stretch; }

        .an-chart-card {
          flex:1; background:var(--bg-color); border-radius:24px;
          padding:1.2rem 1.4rem; box-shadow:var(--clay-outset);
          box-sizing:border-box; display:flex; flex-direction:column;
        }
        .an-chart-header {
          display:flex; justify-content:space-between; align-items:center; margin-bottom:.9rem;
        }
        .an-chart-title  { font-size:.88rem; font-weight:800; color:var(--text-main); margin:0; }
        .an-chart-period { font-size:.75rem; font-weight:700; color:var(--text-muted); }

        .an-bar-area {
          flex:1; display:flex; align-items:flex-end; gap:8px; padding-bottom:4px; min-height:90px;
        }
        .an-bar-col  { flex:1; display:flex; flex-direction:column; align-items:center; gap:5px; }
        .an-bar-wrap { flex:1; display:flex; align-items:flex-end; justify-content:center; width:100%; }
        .an-bar {
          width:65%; border-radius:9px 9px 5px 5px;
          background:var(--bg-color); box-shadow:var(--clay-outset);
          transition:height .65s cubic-bezier(0.34,1.42,0.64,1);
          position:relative; overflow:visible;
        }
        .an-bar.active { background:var(--primary); box-shadow:4px 4px 10px #9db9e8,-3px -3px 8px #6aaeff33; }
        .an-bar.zero   { opacity:.32; }
        .an-bar-count {
          position:absolute; top:-19px; left:50%; transform:translateX(-50%);
          font-size:.62rem; font-weight:800; color:var(--primary);
          white-space:nowrap; opacity:0; pointer-events:none;
          transition:opacity .25s ease .45s;
        }
        .an-bar.active .an-bar-count,
        .an-bar-col:hover .an-bar-count { opacity:1; }
        .an-bar-label { font-size:.67rem; font-weight:700; color:var(--text-muted); }

        /* stats */
        .an-stats-col { display:flex; flex-direction:column; gap:.85rem; min-width:158px; }
        .an-stat-card {
          flex:1; background:var(--bg-color); border-radius:20px;
          padding:.95rem 1.1rem; box-shadow:var(--clay-outset);
          display:flex; align-items:center; justify-content:space-between;
        }
        .an-stat-label { font-size:.7rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:.4px; margin:0 0 4px 0; }
        .an-stat-value { font-size:1.3rem; font-weight:900; color:var(--primary); margin:0; line-height:1; }
        .an-stat-sub   { font-size:.68rem; font-weight:700; margin:3px 0 0 0; }
        .an-stat-sub.green { color:#10b981; }
        .an-stat-sub.amber { color:#f59e0b; }
        .an-stat-icon {
          width:34px; height:34px; background:var(--bg-color); border-radius:12px;
          box-shadow:var(--clay-inset); display:flex; align-items:center;
          justify-content:center; color:var(--primary); flex-shrink:0;
        }

        /* reports */
        .activity-label {
          font-size:.78rem; font-weight:700; color:var(--text-muted);
          text-transform:uppercase; letter-spacing:.5px; display:block; margin-bottom:1rem;
        }
        .an-reports-outer { display:flex; gap:1rem; align-items:flex-start; }

        .an-reports-cards {
          display:grid; gap:.85rem;
          transition:grid-template-columns .42s cubic-bezier(0.4,0,0.2,1),
                     width .42s cubic-bezier(0.4,0,0.2,1);
        }
        .an-reports-cards.h-mode { grid-template-columns:repeat(3,1fr); width:100%; }
        .an-reports-cards.v-mode { grid-template-columns:1fr; width:216px; flex-shrink:0; }

        .an-report-card {
          background:var(--bg-color); border-radius:20px; padding:1rem 1.1rem;
          box-shadow:var(--clay-outset); box-sizing:border-box;
          transition:box-shadow .25s ease, transform .25s ease;
        }
        .an-report-card.is-active { box-shadow:var(--clay-inset); }
        .an-report-header { display:flex; align-items:center; gap:9px; margin-bottom:.85rem; }
        .an-report-icon {
          width:30px; height:30px; background:var(--bg-color); border-radius:10px;
          box-shadow:var(--clay-inset); display:flex; align-items:center;
          justify-content:center; color:var(--primary); flex-shrink:0;
        }
        .an-rc-title { font-size:.82rem; font-weight:800; color:var(--text-main); margin:0 0 1px 0; }
        .an-rc-sub   { font-size:.68rem; font-weight:600; color:var(--text-muted); margin:0; }

        .an-btn-combined {
          width:100%; padding:.52rem 0; background:var(--primary); color:#fff;
          border:none; border-radius:14px; font-weight:800; font-size:.78rem;
          cursor:pointer; font-family:inherit;
          box-shadow:3px 3px 8px #9db9e8,-2px -2px 6px #ffffff55;
          transition:box-shadow .18s,transform .18s; margin-bottom:.48rem;
        }
        .an-btn-combined:active { box-shadow:var(--clay-inset); transform:translateY(1px); }
        .an-btn-individual {
          width:100%; padding:.45rem 0; background:var(--bg-color); color:var(--primary);
          border:none; border-radius:14px; font-weight:800; font-size:.78rem;
          cursor:pointer; font-family:inherit; box-shadow:var(--clay-outset);
          transition:box-shadow .18s,transform .18s,background .25s,color .25s;
        }
        .an-btn-individual:active { box-shadow:var(--clay-inset); transform:translateY(1px); }
        .an-btn-individual.ind-on { background:var(--primary); color:#fff; box-shadow:var(--clay-inset); }

        /* file panel */
        .an-file-panel {
          flex:1; background:var(--bg-color); border-radius:20px;
          padding:1rem 1.1rem; box-shadow:var(--clay-outset); box-sizing:border-box;
          display:flex; flex-direction:column; max-height:360px; overflow:hidden;
          transform:translateX(28px); opacity:0;
          transition:transform .4s cubic-bezier(0.4,0,0.2,1),
                     opacity   .4s cubic-bezier(0.4,0,0.2,1);
        }
        .an-file-panel.panel-in { transform:translateX(0); opacity:1; }

        .an-panel-head {
          display:flex; align-items:center; justify-content:space-between;
          margin-bottom:.8rem; flex-shrink:0;
        }
        .an-panel-title { font-size:.78rem; font-weight:800; color:var(--text-main); margin:0; }
        .an-panel-close {
          background:none; border:none; cursor:pointer;
          color:var(--text-muted); font-size:1.05rem; padding:0; font-family:inherit;
          line-height:1; transition:color .18s;
        }
        .an-panel-close:hover { color:#ef4444; }

        .an-panel-content {
          flex:1; display:flex; flex-direction:column; overflow:hidden;
          opacity:0; transform:translateY(7px);
          transition:opacity .22s ease,transform .22s ease;
        }
        .an-panel-content.content-in { opacity:1; transform:translateY(0); }

        .an-panel-scroll { flex:1; overflow-y:auto; padding-right:4px; }
        .an-panel-scroll::-webkit-scrollbar { width:4px; }
        .an-panel-scroll::-webkit-scrollbar-thumb { background:#c5d4e3; border-radius:4px; }

        .an-file-row {
          display:flex; align-items:center; justify-content:space-between;
          padding:.56rem 0; border-bottom:1px solid #d1d9e6; gap:.6rem;
        }
        .an-file-row:last-child { border-bottom:none; }
        .an-file-info { flex:1; min-width:0; }
        .an-file-name { font-size:.8rem; font-weight:700; color:var(--text-main); margin:0 0 2px 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .an-file-meta { font-size:.67rem; color:var(--text-muted); font-weight:600; margin:0; }
        .badge { display:inline-block; padding:3px 9px; border-radius:9px; font-size:.67rem; font-weight:700; box-shadow:var(--clay-outset); background:var(--bg-color); flex-shrink:0; }
        .badge-new   { color:var(--primary); }
        .badge-moved { color:#f59e0b; }
        .an-file-rpt-btn {
          background:var(--primary); color:#fff; border:none;
          border-radius:10px; font-size:.7rem; font-weight:800;
          padding:.36rem .72rem; cursor:pointer; font-family:inherit; flex-shrink:0;
          box-shadow:2px 2px 6px #9db9e8; transition:box-shadow .15s,transform .15s;
        }
        .an-file-rpt-btn:active { box-shadow:var(--clay-inset); transform:translateY(1px); }
        .an-empty-msg { text-align:center; padding:2rem 0; font-size:.85rem; font-weight:600; color:var(--text-muted); }

        /* ══ POPUP ══ */
        .an-popup-overlay {
          position:fixed; inset:0;
          background:rgba(172,188,204,.5);
          backdrop-filter:blur(12px);
          display:flex; align-items:center; justify-content:center;
          z-index:1000; opacity:0;
          transition:opacity .28s ease; pointer-events:none;
        }
        .an-popup-overlay.pop-in { opacity:1; pointer-events:auto; }

        .an-popup-modal {
          background:var(--bg-color); border-radius:28px;
          padding:1.6rem 1.8rem; box-shadow:var(--clay-outset);
          width:min(700px,92vw); max-height:82vh;
          display:flex; flex-direction:column;
          transform:scale(.93) translateY(12px);
          transition:transform .32s cubic-bezier(0.34,1.28,0.64,1);
        }
        .an-popup-overlay.pop-in .an-popup-modal { transform:scale(1) translateY(0); }

        .an-popup-header {
          display:flex; align-items:flex-start; justify-content:space-between;
          margin-bottom:1.1rem; flex-shrink:0; gap:.8rem;
        }
        .an-popup-title { font-size:1rem; font-weight:800; color:var(--text-main); margin:0 0 3px 0; }
        .an-popup-sub   { font-size:.75rem; font-weight:600; color:var(--text-muted); margin:0; }

        /* header right: download + close */
        .an-popup-actions { display:flex; align-items:center; gap:.6rem; flex-shrink:0; }
        .an-dl-btn {
          display:flex; align-items:center; gap:6px;
          background:var(--primary); color:#fff; border:none;
          border-radius:14px; font-size:.78rem; font-weight:800;
          padding:.52rem 1rem; cursor:pointer; font-family:inherit;
          box-shadow:3px 3px 8px #9db9e8,-2px -2px 5px #ffffff44;
          transition:box-shadow .18s,transform .18s; white-space:nowrap;
        }
        .an-dl-btn:active { box-shadow:var(--clay-inset); transform:translateY(1px); }
        .an-popup-close {
          background:var(--bg-color); border:none; cursor:pointer;
          color:var(--text-muted); font-size:1.05rem; padding:.5rem .65rem;
          border-radius:12px; box-shadow:var(--clay-outset);
          font-family:inherit; line-height:1;
          transition:box-shadow .18s,color .18s;
        }
        .an-popup-close:hover  { color:#ef4444; }
        .an-popup-close:active { box-shadow:var(--clay-inset); }

        .an-popup-scroll { flex:1; overflow-y:auto; padding-right:4px; }
        .an-popup-scroll::-webkit-scrollbar { width:5px; }
        .an-popup-scroll::-webkit-scrollbar-thumb { background:#c5d4e3; border-radius:4px; }

        /* combined table */
        .an-popup-table { width:100%; border-collapse:collapse; }
        .an-popup-table thead th {
          font-size:.7rem; font-weight:800; color:var(--text-muted);
          text-transform:uppercase; letter-spacing:.5px; padding-bottom:8px;
          text-align:left; position:sticky; top:0; background:var(--bg-color); z-index:1;
          border-bottom:1px solid #d1d9e6;
        }
        .an-popup-table tbody tr { border-top:1px solid #d1d9e6; }
        .an-popup-table tbody td { padding:.65rem 0; font-size:.82rem; color:var(--text-main); padding-right:.6rem; }
        .an-popup-table td.muted { color:var(--text-muted); font-size:.75rem; font-weight:600; }
        .an-popup-table td.id-col { font-size:.72rem; color:var(--text-muted); font-weight:700; font-family:monospace; }

        /* individual card rows */
        .an-ind-body { display:flex; flex-direction:column; gap:.75rem; }
        .an-ind-row {
          display:flex; justify-content:space-between; align-items:center;
          padding:.6rem .9rem; background:var(--bg-color);
          border-radius:14px; box-shadow:var(--clay-inset);
        }
        .an-ind-key { font-size:.7rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; letter-spacing:.4px; }
        .an-ind-val { font-size:.85rem; font-weight:700; color:var(--text-main); font-family:inherit; word-break:break-all; text-align:right; max-width:60%; }
        .an-ind-val.mono { font-family:monospace; font-size:.8rem; }

        @media(max-width:600px){
          .an-main-row { flex-direction:column; }
          .an-stats-col { flex-direction:row; flex-wrap:wrap; min-width:unset; }
          .an-stat-card { flex:1; min-width:130px; }
          .an-reports-cards.v-mode { width:100%; }
          .an-reports-outer { flex-direction:column; }
        }
      `}</style>

      {/* ══ Page heading ══ */}
      <div className="ur-page-header">
        <h1>Upload Reports</h1>
        <p>Analytics &amp; attachment intelligence</p>
      </div>

      {/* ══ Chart + Stats ══ */}
      <div className="an-main-row">
        <div className="an-chart-card">
          <div className="an-chart-header">
            <p className="an-chart-title">Files Uploaded</p>
            <span className="an-chart-period">This Week</span>
          </div>
          <div className="an-bar-area">
            {days.map((day, i) => {
              const count    = chartCounts[i];
              const isActive = count > 0 && count === Math.max(...chartCounts);
              return (
                <div className="an-bar-col" key={day}>
                  <div className="an-bar-wrap">
                    <div
                      className={`an-bar${isActive?' active':''}${count===0?' zero':''}`}
                      style={{ height: barsReady && count>0 ? `${chartH[i]}px` : '0px', transitionDelay:`${i*55}ms` }}
                    >
                      {count > 0 && <span className="an-bar-count">{count}</span>}
                    </div>
                  </div>
                  <span className="an-bar-label">{day}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="an-stats-col">
          {stats.map((s) => (
            <div className="an-stat-card" key={s.label}>
              <div>
                <p className="an-stat-label">{s.label}</p>
                <p className="an-stat-value">{typeof s.value==='number' ? s.value.toLocaleString() : s.value}</p>
                {s.sub && <p className={`an-stat-sub ${s.subCls}`}>{s.sub}</p>}
              </div>
              <div className="an-stat-icon">{ICONS[s.label](16)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ══ Reports ══ */}
      <div className="clay-card-wide">
        <span className="activity-label">Reports</span>

        <div className="an-reports-outer">
          {/* Cards grid */}
          <div className={`an-reports-cards ${panelMounted ? 'v-mode' : 'h-mode'}`}>
            {REPORT_TITLES.map((title) => (
              <div className={`an-report-card${activeBtn===title?' is-active':''}`} key={title}>
                <div className="an-report-header">
                  <div className="an-report-icon">{ICONS[title](15)}</div>
                  <div>
                    <p className="an-rc-title">{title}</p>
                    <p className="an-rc-sub">{SUBS[title]}</p>
                  </div>
                </div>
                <button className="an-btn-combined" onClick={() => openPopup('combined', title)}>
                  Combined Report
                </button>
                <button
                  className={`an-btn-individual${activeBtn===title?' ind-on':''}`}
                  onClick={() => handleIndividualClick(title)}
                >
                  {activeBtn===title ? '✕ Close' : 'Individual Report'}
                </button>
              </div>
            ))}
          </div>

          {/* File panel */}
          {panelMounted && (
            <div className={`an-file-panel${panelSlide?' panel-in':''}`}>
              <div className="an-panel-head">
                <p className="an-panel-title">
                  {displayedRpt} &mdash; {getFiles(displayedRpt).length} files
                </p>
                <button className="an-panel-close" onClick={closePanel}>✕</button>
              </div>
              <div className={`an-panel-content${contentVisible?' content-in':''}`}>
                <div className="an-panel-scroll">
                  {getFiles(displayedRpt).length === 0 ? (
                    <p className="an-empty-msg">No files found.</p>
                  ) : (
                    getFiles(displayedRpt).map((file) => (
                      <div className="an-file-row" key={file.id}>
                        <div className="an-file-info">
                          <p className="an-file-name">{file.name}</p>
                          <p className="an-file-meta">
                            #{file.id} &bull; {file.size} &bull; {file.dateLabel} {file.timeLabel}
                          </p>
                        </div>
                        <span className={`badge ${file.status==='Newly Added'?'badge-new':'badge-moved'}`}>
                          {file.status}
                        </span>
                        <button className="an-file-rpt-btn" onClick={() => openPopup('individual', null, file)}>
                          Report
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ══ POPUP MODAL ══ */}
      {popup && (
        <div
          className={`an-popup-overlay${popupVisible?' pop-in':''}`}
          onClick={(e) => { if(e.target===e.currentTarget) closePopup(); }}
        >
          <div className="an-popup-modal">
            {/* Header */}
            <div className="an-popup-header">
              <div>
                <p className="an-popup-title">
                  {popup.type==='combined'
                    ? `${popup.report} — Combined Report`
                    : `${popup.file?.name}`}
                </p>
                <p className="an-popup-sub">
                  {popup.type==='combined'
                    ? `${popupFiles.length} records · ${new Date().toLocaleDateString()}`
                    : `Individual file report · ID #${popup.file?.id}`}
                </p>
              </div>
              <div className="an-popup-actions">
                {/* Download PDF */}
                <button
                  className="an-dl-btn"
                  onClick={() =>
                    popup.type==='combined'
                      ? generatePDF('combined', popup.report, popupFiles)
                      : generatePDF('individual', null, [], popup.file)
                  }
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7 10 12 15 17 10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                  </svg>
                  Download PDF
                </button>
                <button className="an-popup-close" onClick={closePopup}>✕</button>
              </div>
            </div>

            {/* Body */}
            <div className="an-popup-scroll">
              {popup.type==='combined' ? (
                <table className="an-popup-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>File Name</th>
                      <th>Status</th>
                      <th>Upload Date</th>
                      <th>Upload Time</th>
                      <th>Moved Time</th>
                      <th>Size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {popupFiles.length===0 ? (
                      <tr><td colSpan={7} style={{textAlign:'center',padding:'1.5rem 0',color:'var(--text-muted)'}}>No records.</td></tr>
                    ) : popupFiles.map((f) => (
                      <tr key={f.id}>
                        <td className="id-col">#{f.id}</td>
                        <td style={{fontWeight:700,maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{f.name}</td>
                        <td>
                          <span className={`badge ${f.status==='Newly Added'?'badge-new':'badge-moved'}`}>{f.status}</span>
                        </td>
                        <td className="muted">{f.dateLabel}</td>
                        <td className="muted">{f.timeLabel}</td>
                        <td className="muted">
                          {f.movedDateLabel!=='—' ? `${f.movedDateLabel} ${f.movedTimeLabel}` : '—'}
                        </td>
                        <td className="muted">{f.size}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="an-ind-body">
                  {[
                    ['ID',          `#${popup.file?.id}`,         'mono'],
                    ['File Name',   popup.file?.name,              ''],
                    ['Status',      popup.file?.status,            ''],
                    ['Upload Date', popup.file?.dateLabel,         ''],
                    ['Upload Time', popup.file?.timeLabel,         ''],
                    ['Moved Time',  popup.file?.movedDateLabel!=='—'
                                     ? `${popup.file?.movedDateLabel} ${popup.file?.movedTimeLabel}`
                                     : '—',                       ''],
                    ['Size',        popup.file?.size ?? '—',       ''],
                  ].map(([k, v, extra]) => (
                    <div className="an-ind-row" key={k}>
                      <span className="an-ind-key">{k}</span>
                      <span className={`an-ind-val${extra?' '+extra:''}`}>
                        {k==='Status' ? (
                          <span className={`badge ${v==='Newly Added'?'badge-new':'badge-moved'}`}>{v}</span>
                        ) : (v || '—')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Analytics;
import { useEffect, useMemo, useState } from 'react';
import {
  advanceAdminManufacturingJob,
  getAdminManufacturing,
  getAdminManufacturingJob,
  recordAdminProductionBatch,
  recordAdminQualityCheck,
  updateAdminManufacturingNote
} from '../lib/api';
import { formatOrderDate } from '../lib/order';
import { manufacturingJobStatusLabel, manufacturingProgress, nextManufacturingStage, resolvedManufacturingFlow } from '../lib/manufacturing';

export default function AdminManufacturing() {
  const [filters, setFilters] = useState({ q: '', status: 'ALL' });
  const [jobs, setJobs] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState('');
  const [stageNote, setStageNote] = useState('');
  const [batch, setBatch] = useState({ quantity: '', note: '' });
  const [quality, setQuality] = useState({ passedQuantity: '', rejectedQuantity: '', note: '' });
  const [internalNote, setInternalNote] = useState('');

  const loadList = async (next = filters) => {
    setLoading(true); setError('');
    try { const payload = await getAdminManufacturing(next); setJobs(payload.data || []); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { loadList(); }, []);

  const choose = async (job) => {
    setDetailLoading(true); setError('');
    try {
      const payload = await getAdminManufacturingJob(job.jobNumber);
      setSelected(payload.data);
      setInternalNote(payload.data.internalNote || '');
      setStageNote(''); setBatch({ quantity: '', note: '' }); setQuality({ passedQuantity: '', rejectedQuantity: '', note: '' });
    } catch (err) { setError(err.message); }
    finally { setDetailLoading(false); }
  };

  const refreshSelected = async (identifier) => {
    const payload = await getAdminManufacturingJob(identifier || selected.jobNumber);
    setSelected(payload.data);
    setInternalNote(payload.data.internalNote || '');
    await loadList(filters);
  };

  const advance = async () => {
    const next = nextManufacturingStage(selected.status);
    if (!next) return;
    setActing(true); setError('');
    try {
      await advanceAdminManufacturingJob(selected._id, next, stageNote);
      setStageNote(''); await refreshSelected();
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const addBatch = async (event) => {
    event.preventDefault(); setActing(true); setError('');
    try {
      await recordAdminProductionBatch(selected._id, Number(batch.quantity), batch.note);
      setBatch({ quantity: '', note: '' }); await refreshSelected();
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const addQuality = async (event) => {
    event.preventDefault(); setActing(true); setError('');
    try {
      await recordAdminQualityCheck(selected._id, Number(quality.passedQuantity || 0), Number(quality.rejectedQuantity || 0), quality.note);
      setQuality({ passedQuantity: '', rejectedQuantity: '', note: '' }); await refreshSelected();
    } catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const saveNote = async () => {
    setActing(true); setError('');
    try { await updateAdminManufacturingNote(selected._id, internalNote); await refreshSelected(); }
    catch (err) { setError(err.message); }
    finally { setActing(false); }
  };

  const workflow = selected ? resolvedManufacturingFlow(selected.workflowSnapshot) : [];
  const next = selected ? nextManufacturingStage(selected.status, workflow) : null;
  const inspected = selected ? Number(selected.qualityPassedQuantity || 0) + Number(selected.qualityRejectedQuantity || 0) : 0;
  const waitingInspection = selected ? Math.max(Number(selected.producedQuantity || 0) - inspected, 0) : 0;
  const orderReady = selected?.order?.paymentStatus === 'PAID' && selected?.order?.status === 'CONFIRMED' && (!selected?.order?.manualVerification?.required || selected?.order?.manualVerification?.status === 'APPROVED');
  const progress = selected ? manufacturingProgress(selected.status, workflow) : 0;
  const stageIndex = selected ? workflow.indexOf(selected.status) : -1;
  const submitFilters = (event) => { event.preventDefault(); loadList(filters); };

  return <section className="admin-manufacturing-page">
    <div className="shell admin-head"><div className="eyebrow">SELCO PRODUCTION</div><h1>Production Desk</h1><p>Manufacturing jobs, stage progression, partial production and quality checks for paid and approved orders.</p></div>
    <div className="shell admin-manufacturing-layout">
      <aside className="admin-order-list-panel">
        <form className="admin-order-filters" onSubmit={submitFilters}>
          <input placeholder="Job / order / product" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })}/><button className="ui-btn ui-btn-primary">Search</button>
          <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}><option value="ALL">All production stages</option><option value="AWAITING_APPROVAL">Awaiting approval</option><option value="NOT_STARTED">Not started</option><option value="MATERIAL_PREPARATION">Material preparation</option><option value="IN_PRODUCTION">In production</option><option value="PROCESSING_JOINING">Processing / jointing</option><option value="SHARPENING">Sharpening</option><option value="QUALITY_CHECK">Quality check</option><option value="READY">Ready</option><option value="CANCELLED">Cancelled</option></select>
        </form>
        {loading ? <div className="admin-list-state">Loading manufacturing jobs…</div> : jobs.length === 0 ? <div className="admin-list-state">No manufacturing jobs yet. Paid orders create them automatically.</div> : <div className="admin-order-list manufacturing-job-list">{jobs.map((job) => <button key={job._id} className={selected?._id === job._id ? 'active' : ''} onClick={() => choose(job)}><div><strong>{job.jobNumber}</strong><span>{manufacturingJobStatusLabel[job.status] || job.status}</span></div><span>{job.productSnapshot.name}</span><small>{job.order?.orderNumber || 'Order'} · {job.qualityPassedQuantity}/{job.orderedQuantity} ready</small></button>)}</div>}
      </aside>

      <main className="admin-manufacturing-detail">
        {detailLoading ? <div className="admin-empty-detail">Loading production job…</div> : !selected ? <div className="admin-empty-detail">Select a manufacturing job to update production.</div> : <>
          {error && <div className="form-alert error">{error}</div>}
          <div className="admin-order-title"><div><div className="panel-kicker">MANUFACTURING JOB</div><h2>{selected.jobNumber}</h2><p>{selected.order?.orderNumber} · {selected.productSnapshot.name}</p></div><div className="production-stage-badge"><span>Current stage</span><strong>{manufacturingJobStatusLabel[selected.status] || selected.status}</strong></div></div>

          <section className="admin-detail-block"><div className="production-meter-head"><div><span>Production completion</span><strong>{selected.qualityPassedQuantity} / {selected.orderedQuantity} units quality-passed</strong></div><b>{Math.min(Math.round((selected.qualityPassedQuantity / selected.orderedQuantity) * 100), 100)}%</b></div><div className="production-meter"><i style={{ width: `${Math.min((selected.qualityPassedQuantity / selected.orderedQuantity) * 100, 100)}%` }}/></div><div className="admin-state-grid production-stats"><div><span>Ordered</span><strong>{selected.orderedQuantity}</strong></div><div><span>Produced</span><strong>{selected.producedQuantity}</strong></div><div><span>QC passed</span><strong>{selected.qualityPassedQuantity}</strong></div><div><span>Remaining</span><strong>{Math.max(selected.orderedQuantity - selected.qualityPassedQuantity, 0)}</strong></div></div></section>

          <section className="admin-detail-block"><div className="panel-kicker">WORKFLOW</div><div className="production-workflow">{workflow.map((stage, index) => <div key={stage} className={`${index < stageIndex || selected.status === 'READY' ? 'complete' : ''} ${stage === selected.status ? 'current' : ''}`}><i>{index + 1}</i><span>{manufacturingJobStatusLabel[stage]}</span></div>)}</div>{selected.status === 'AWAITING_APPROVAL' && <div className="locked-admin-note"><strong>Waiting for Sales approval.</strong><p>The order crossed a manual-verification threshold. Production controls stay locked until approval.</p></div>}{selected.status === 'NOT_STARTED' && !orderReady && <div className="locked-admin-note"><strong>Production is locked.</strong><p>Payment and order verification must be complete first.</p></div>}{next && orderReady && <div className="production-stage-action"><textarea className="admin-note-box" value={stageNote} onChange={(e) => setStageNote(e.target.value)} placeholder={`Optional note before moving to ${manufacturingJobStatusLabel[next]}…`}/><button className="primary-action" disabled={acting} onClick={advance}>{acting ? 'Working…' : `Advance to ${manufacturingJobStatusLabel[next]}`}</button></div>}</section>

          {['IN_PRODUCTION','PROCESSING_JOINING','SHARPENING','QUALITY_CHECK'].includes(selected.status) && <section className="admin-detail-block"><div className="panel-kicker">PARTIAL PRODUCTION</div><p className="admin-help-copy">Record completed production in batches. Rejected pieces later increase the allowed replacement-production quantity.</p><form className="production-inline-form" onSubmit={addBatch}><label>Batch quantity<input type="number" min="1" step="1" required value={batch.quantity} onChange={(e) => setBatch({ ...batch, quantity: e.target.value })}/></label><label>Production note<input value={batch.note} onChange={(e) => setBatch({ ...batch, note: e.target.value })} placeholder="Optional batch note"/></label><button className="secondary-action" disabled={acting}>Record batch</button></form>{selected.productionBatches?.length > 0 && <div className="production-log">{selected.productionBatches.slice().reverse().map((item) => <div key={item._id}><strong>+{item.quantity} produced</strong><span>{formatOrderDate(item.recordedAt)}</span>{item.note && <p>{item.note}</p>}</div>)}</div>}</section>}

          {selected.status === 'QUALITY_CHECK' && <section className="admin-detail-block quality-block"><div className="panel-kicker">QUALITY CHECK</div><div className="quality-waiting"><span>Awaiting inspection</span><strong>{waitingInspection} unit{waitingInspection === 1 ? '' : 's'}</strong></div><form className="production-inline-form quality-form" onSubmit={addQuality}><label>Passed<input type="number" min="0" step="1" required value={quality.passedQuantity} onChange={(e) => setQuality({ ...quality, passedQuantity: e.target.value })}/></label><label>Rejected<input type="number" min="0" step="1" required value={quality.rejectedQuantity} onChange={(e) => setQuality({ ...quality, rejectedQuantity: e.target.value })}/></label><label className="quality-note">QC note<input value={quality.note} onChange={(e) => setQuality({ ...quality, note: e.target.value })}/></label><button className="primary-action" disabled={acting || waitingInspection <= 0}>Record QC</button></form>{selected.qualityChecks?.length > 0 && <div className="production-log">{selected.qualityChecks.slice().reverse().map((item) => <div key={item._id}><strong>{item.passedQuantity} passed · {item.rejectedQuantity} rejected</strong><span>{formatOrderDate(item.checkedAt)}</span>{item.note && <p>{item.note}</p>}</div>)}</div>}</section>}

          <section className="admin-detail-block"><div className="panel-kicker">INTERNAL PRODUCTION NOTE</div><textarea className="admin-note-box" value={internalNote} onChange={(e) => setInternalNote(e.target.value)} placeholder="Machine setup, material lot, internal production context…"/><button className="secondary-action" disabled={acting} onClick={saveNote}>Save internal note</button></section>

          <section className="admin-detail-block"><div className="panel-kicker">JOB HISTORY</div><div className="quote-timeline">{(selected.history || []).slice().reverse().map((entry, index) => <div key={`${entry.at}-${index}`}><i/><div><strong>{entry.kind}: {String(entry.to).replaceAll('_',' ')}</strong><span>{formatOrderDate(entry.at)}</span>{entry.quantity !== null && entry.quantity !== undefined && <small>Quantity: {entry.quantity}</small>}{entry.note && <p>{entry.note}</p>}</div></div>)}</div></section>
        </>}
      </main>
    </div>
  </section>;
}

import { useEffect, useState } from 'react';
import { heroContent } from '../lib/homepage';
import { getAdminHomepageSettings, updateAdminHomepageSettings, uploadAdminMedia } from '../lib/api';

const defaults = {
  eyebrow:'INDUSTRIAL CUTTING SOLUTIONS', headline:'Precision blades.', highlightedHeadline:'Built to perform.',
  description:'Bandknife blades and industrial cutting solutions for standard requirements, custom dimensions and production-scale orders.',
  primaryCta:{label:'Explore products',link:'/products'}, secondaryCta:{label:'Request custom blade',link:'/quote'},
  heroVideo:{url:'',publicId:'',resourceType:'video'}, heroPoster:{url:'',publicId:'',resourceType:'image'},
  videoEnabled:true, featuredProductLimit:3, applicationLimit:6
};

function Field({ label, hint, children }) { return <label className="catalog-field"><span className="catalog-field-label">{label}</span>{children}{hint&&<small>{hint}</small>}</label>; }

export default function AdminHomepage(){
  const [form,setForm]=useState(defaults); const [busy,setBusy]=useState(false); const [uploading,setUploading]=useState(''); const [error,setError]=useState(''); const [notice,setNotice]=useState('');
  useEffect(()=>{ getAdminHomepageSettings().then(r=>setForm({...defaults,...r.data,primaryCta:{...defaults.primaryCta,...r.data?.primaryCta},secondaryCta:{...defaults.secondaryCta,...r.data?.secondaryCta},heroVideo:{...defaults.heroVideo,...r.data?.heroVideo},heroPoster:{...defaults.heroPoster,...r.data?.heroPoster}})).catch(e=>setError(e.message)); },[]);
  const save=async(e)=>{e.preventDefault();try{setBusy(true);setError('');setNotice('');const r=await updateAdminHomepageSettings(form);setForm(r.data);setNotice('Homepage settings saved.');}catch(e2){setError(e2.message)}finally{setBusy(false)}};
  const upload=async(file,kind,key)=>{if(!file)return;try{setUploading(key);setError('');const r=await uploadAdminMedia(file,kind);setForm(c=>({...c,[key]:{url:r.data.url,publicId:r.data.publicId,resourceType:r.data.resourceType}}));setNotice(`${key==='heroVideo'?'Hero video':'Poster image'} uploaded. Save settings to publish it.`);}catch(e){setError(e.message)}finally{setUploading('')}};
  const addPhoto = async file => {
    if (!file) return;
    setUploading('gallery'); setError('');
    try {
      const { data } = await uploadAdminMedia(file, 'hero-poster');
      setForm(current => ({...current, gallery:[...(current.gallery || []), {url:data.url, caption:''}]}));
    } catch (error) { setError(error.message); }
    finally { setUploading(''); }
  };
  return <section className="admin-homepage-page"><div className="shell admin-head"><div className="eyebrow">STOREFRONT</div><h1>Homepage</h1><p>Control the hero media and key homepage messaging without editing code.</p></div><div className="shell">
    {error&&<div className="form-alert error">{error}</div>}{notice&&<div className="form-alert success">{notice}</div>}
    <form className="homepage-settings-grid" onSubmit={save}>
      <div className="catalog-editor">
        <div className="catalog-editor-header"><div><span>HERO CONTENT</span><h2>Homepage hero</h2><p>Use a wide poster with the subject on the right to keep text readable.</p></div></div>
        <section className="catalog-form-section"><div className="catalog-form-stack">
          <Field label="Eyebrow"><input value={form.eyebrow} onChange={e=>setForm({...form,eyebrow:e.target.value})}/></Field>
          <div className="catalog-form-grid two"><Field label="Headline"><input value={form.headline} onChange={e=>setForm({...form,headline:e.target.value})}/></Field><Field label="Highlighted line"><input value={form.highlightedHeadline} onChange={e=>setForm({...form,highlightedHeadline:e.target.value})}/></Field></div>
          <Field label="Description"><textarea rows="4" value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></Field>
          <div className="catalog-form-grid two"><Field label="Primary CTA label"><input value={form.primaryCta.label} onChange={e=>setForm({...form,primaryCta:{...form.primaryCta,label:e.target.value}})}/></Field><Field label="Primary CTA link"><input value={form.primaryCta.link} onChange={e=>setForm({...form,primaryCta:{...form.primaryCta,link:e.target.value}})}/></Field><Field label="Secondary CTA label"><input value={form.secondaryCta.label} onChange={e=>setForm({...form,secondaryCta:{...form.secondaryCta,label:e.target.value}})}/></Field><Field label="Secondary CTA link"><input value={form.secondaryCta.link} onChange={e=>setForm({...form,secondaryCta:{...form.secondaryCta,link:e.target.value}})}/></Field></div>
        </div></section>
        <section className="catalog-form-section"><div className="catalog-section-title"><div><span>02</span><h3>Homepage artwork and manufacturing video</h3></div><p>Recommended: a muted 8–15 second factory or cutting clip. MP4/WebM/MOV, up to 35 MB.</p></div>
          <div className="homepage-media-grid">
            <div className="homepage-media-card"><div className="homepage-media-preview">{form.heroVideo.url?<video src={form.heroVideo.url} muted loop playsInline controls/>:<div className="media-placeholder">No hero video uploaded</div>}</div><label className="ui-btn ui-btn-secondary file-btn"><input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={e=>upload(e.target.files?.[0],'hero-video','heroVideo')}/>{uploading==='heroVideo'?'Uploading…':'Upload / replace video'}</label></div>
            <div className="homepage-media-card"><div className="homepage-media-preview">{form.heroPoster.url?<img src={form.heroPoster.url} alt="Hero poster preview"/>:<div className="media-placeholder">No poster image uploaded</div>}</div><label className="ui-btn ui-btn-secondary file-btn"><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>upload(e.target.files?.[0],'hero-poster','heroPoster')}/>{uploading==='heroPoster'?'Uploading…':'Upload / replace poster'}</label></div>
          </div>
          <label className="catalog-check homepage-video-toggle"><input type="checkbox" checked={form.videoEnabled} onChange={e=>setForm({...form,videoEnabled:e.target.checked})}/><span><strong>Show video on the manufacturing page</strong><small>Playback is controlled by visitors.</small></span></label>
        </section>
        <section className="catalog-form-section"><div className="catalog-form-grid two"><Field label="Featured products"><input type="number" min="1" max="6" value={form.featuredProductLimit} onChange={e=>setForm({...form,featuredProductLimit:Number(e.target.value)})}/></Field><Field label="Homepage applications"><input type="number" min="3" max="8" value={form.applicationLimit} onChange={e=>setForm({...form,applicationLimit:Number(e.target.value)})}/></Field></div></section>
        <section className="catalog-form-section">
          <h3>Manufacturing gallery</h3>
          <p>Upload up to six approved photos from the workshop. Include a descriptive caption for each.</p>
          {(form.gallery || []).map((photo,index) => <div className="catalog-form-grid two" key={photo.url + index}>
            <img loading="lazy" src={photo.url} width="140" alt={photo.caption} />
            <Field label="Photo caption"><input required maxLength={160} value={photo.caption} onChange={e => setForm({...form,gallery:form.gallery.map((item,i) => i === index ? {...item,caption:e.target.value} : item)})}/></Field>
            <button type="button" className="ui-btn ui-btn-secondary" onClick={() => setForm({...form,gallery:form.gallery.filter((_,i)=>i !== index)})}>Remove from gallery</button>
          </div>)}
          {(form.gallery?.length || 0) < 6 && <Field label="Add workshop photo"><input disabled={Boolean(uploading)} type="file" accept="image/png,image/webp,image/jpeg" onChange={e=>{addPhoto(e.target.files?.[0]); e.target.value='';}} /></Field>}
        </section>
        <section className="catalog-form-section">
          <h3>Customer feedback</h3>
          <p>Only publish genuine comments with permission. Leave empty to hide.</p>
          <Field label="Quote"><textarea maxLength={500} rows="3" value={form.testimonial?.quote || ''} onChange={e=>setForm({...form,testimonial:{...form.testimonial,quote:e.target.value}})} /></Field>
          <Field label="Customer attribution"><input required={!!form.testimonial?.quote} maxLength={100} value={form.testimonial?.attribution || ''} onChange={e=>setForm({...form,testimonial:{...form.testimonial,attribution:e.target.value}})} /></Field>
        </section>
        <div className="catalog-editor-actions"><button className="ui-btn ui-btn-primary" disabled={busy||Boolean(uploading)}>{busy?'Saving…':'Save homepage'}</button></div>
      </div>
      <aside className="homepage-admin-preview"><span>LIVE PREVIEW</span><div className="homepage-admin-preview-media"><img src={heroContent(form).art} alt="Homepage artwork"/><div className="homepage-admin-preview-overlay"/><div className="homepage-admin-preview-copy"><small>{heroContent(form).eyebrow}</small><h2>{heroContent(form).headline}<strong>{heroContent(form).highlightedHeadline}</strong></h2><p>{heroContent(form).description}</p></div></div><p>The homepage uses a still image. Video is loaded only when a visitor plays it on the manufacturing page.</p></aside>
    </form>
  </div></section>;
}

import { useEffect, useMemo, useState } from 'react';
import {
  getAdminCatalogProducts, getAdminCatalogProduct, createAdminCatalogProduct, updateAdminCatalogProduct, setAdminCatalogProductStatus,
  getAdminCatalogCategories, createAdminCatalogCategory, updateAdminCatalogCategory,
  getAdminCatalogApplications, createAdminCatalogApplication, updateAdminCatalogApplication,
  getAdminCatalogSpecifications, createAdminCatalogSpecification, updateAdminCatalogSpecification, uploadAdminMedia
} from '../lib/api';
import { formatINR } from '../lib/format';

const blankProduct = { name:'', sku:'', categoryId:'', applicationIds:[], sellingMode:'STANDARD', price:'', moq:1, shortDescription:'', description:'', status:'ACTIVE', images:[], bulkQty:'', largeQty:'', specifications:{} };
const blankCategory = { name:'', description:'', sortOrder:0, status:'ACTIVE' };
const blankApplication = { name:'', shortDescription:'', description:'', imageUrl:'', sortOrder:0, status:'ACTIVE' };
const blankSpec = { name:'', key:'', scope:'COMMON', categoryId:'', valueType:'TEXT', unit:'', required:false, allowedValues:'', sortOrder:0, status:'ACTIVE' };

function valForSpec(spec, value) {
  if (spec.valueType === 'BOOLEAN') return Boolean(value);
  if (spec.valueType === 'MEASUREMENT') return value?.amount ?? '';
  return value ?? '';
}

function Field({ label, hint, className='', children }) {
  return <label className={`catalog-field ${className}`}><span className="catalog-field-label">{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

function SearchFields({ item, update }) {
  const seo = item.seo || {};
  const change = (field,value) => update({ ...item, seo:{ ...seo, [field]:value } });
  return <details className="search-fields">
    <summary>Google Search appearance</summary>
    <p>Leave blank to generate titles and descriptions from the catalogue.</p>
    <Field label="Page title"><input maxLength={100} value={seo.title || ''} onChange={e => change('title',e.target.value)} /></Field>
    <Field label="Meta description"><textarea rows={3} maxLength={180} value={seo.description || ''} onChange={e => change('description',e.target.value)} /></Field>
    <label><input type="checkbox" checked={Boolean(seo.noindex)} onChange={e => change('noindex',e.target.checked)} /> Exclude from search and sitemap (still visible to customers)</label>
    <p><strong>Preview: {seo.title || item.name || 'Page name'} | Selco Blade Industries</strong><br/>{seo.description || item.shortDescription || item.description}</p>
    <small>Before publishing, check the name, description, photo, specifications and pricing. Use Inactive to save a draft.</small>
  </details>;
}

function SectionTitle({ eyebrow, title, copy }) {
  return <div className="catalog-section-title"><div><span>{eyebrow}</span><h3>{title}</h3></div>{copy && <p>{copy}</p>}</div>;
}

export default function AdminCatalog({ initialTab = 'products' }) {
  const [tab, setTab] = useState(initialTab);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [applications, setApplications] = useState([]);
  const [specs, setSpecs] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [product, setProduct] = useState(blankProduct);
  const [editingProduct, setEditingProduct] = useState(null);
  const [category, setCategory] = useState(blankCategory);
  const [editingCategory, setEditingCategory] = useState(null);
  const [application, setApplication] = useState(blankApplication);
  const [editingApplication, setEditingApplication] = useState(null);
  const [spec, setSpec] = useState(blankSpec);
  const [editingSpec, setEditingSpec] = useState(null);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [applicationMediaUploading, setApplicationMediaUploading] = useState(false);

  const load = async () => {
    try {
      setError('');
      const [p,c,a,s] = await Promise.all([
        getAdminCatalogProducts({status:'ALL',limit:100}),
        getAdminCatalogCategories({status:'ALL'}),
        getAdminCatalogApplications({status:'ALL'}),
        getAdminCatalogSpecifications({status:'ALL'})
      ]);
      setProducts(p.data || []); setCategories(c.data || []); setApplications(a.data || []); setSpecs(s.data || []);
    } catch (requestError) { setError(requestError.message); }
  };

  useEffect(() => { load(); }, []);
  useEffect(() => { setTab(initialTab); }, [initialTab]);

  const categorySpecs = useMemo(() => specs.filter((item) =>
    item.status === 'ACTIVE' && item.key !== 'application' &&
    (item.scope === 'COMMON' || String(item.category?._id || item.category) === String(product.categoryId))
  ), [specs, product.categoryId]);

  const resetProduct = () => { setEditingProduct(null); setProduct({...blankProduct, applicationIds:[], specifications:{}}); };

  const editProduct = async (item) => {
    try {
      setError('');
      const data = (await getAdminCatalogProduct(item._id)).data;
      const specificationValues = {};
      (data.specifications || []).forEach((value) => { specificationValues[String(value.definitionId)] = valForSpec(value, value.value); });
      setEditingProduct(data._id);
      setProduct({
        name:data.name || '', sku:data.sku || '', categoryId:data.category?._id || data.category || '',
        applicationIds:(data.applications || []).map((entry) => String(entry._id || entry)),
        sellingMode:data.sellingMode, price:data.listedPrice?.amount ?? '', moq:data.moq || 1,
        slug:data.slug, seo:data.seo,
        shortDescription:data.shortDescription || '', description:data.description || '', status:data.status,
        images:(data.images || []).map((image,index)=>({...image,isPrimary:image.isPrimary || (!(data.images||[]).some(i=>i.isPrimary)&&index===0),sortOrder:index})), bulkQty:(data.bulkPricing?.quantityThresholds || []).join(', '),
        largeQty:data.largeOrderVerification?.quantityThreshold ?? '', specifications:specificationValues
      });
      window.scrollTo({top:0, behavior:'smooth'});
    } catch (requestError) { setError(requestError.message); }
  };

  const specPayload = () => categorySpecs.map((definition) => {
    let value = product.specifications[String(definition._id)];
    if (definition.valueType === 'BOOLEAN') value = Boolean(value);
    if (definition.valueType === 'NUMBER') value = value === '' ? null : Number(value);
    if (definition.valueType === 'MEASUREMENT') value = value === '' ? null : { amount:Number(value), unit:definition.unit };
    return { definitionId:definition._id, value };
  }).filter((item) => item.value !== '' && item.value !== null && item.value !== undefined);

  const saveProduct = async (event) => {
    event.preventDefault();
    try {
      setBusy(true); setError(''); setNotice('');
      const direct = ['STANDARD','BOTH'].includes(product.sellingMode);
      const payload = {
        name:product.name, slug:product.slug, seo:product.seo, sku:product.sku || undefined, categoryId:product.categoryId,
        applicationIds:product.applicationIds,
        sellingMode:product.sellingMode, listedPrice:{amount:direct ? Number(product.price) : null,currency:'INR'},
        moq:Number(product.moq), shortDescription:product.shortDescription, description:product.description, status:product.status,
        bulkPricing:{quantityThresholds:product.bulkQty.split(',').map(Number).filter(Number.isFinite),orderValueThresholds:[]},
        largeOrderVerification:{quantityThreshold:product.largeQty ? Number(product.largeQty) : null,orderValueThreshold:null},
        images:(product.images || []).map((image,index)=>({...image,alt:image.alt || product.name,isPrimary:Boolean(image.isPrimary),sortOrder:index})),
        specifications:specPayload()
      };
      if (editingProduct) await updateAdminCatalogProduct(editingProduct, payload); else await createAdminCatalogProduct(payload);
      setNotice(editingProduct ? 'Product updated successfully.' : 'Product created successfully.');
      resetProduct(); await load();
    } catch (requestError) { setError(requestError.message); } finally { setBusy(false); }
  };

  const changeProductStatus = async (id, status) => {
    try {
      setBusy(true); setError(''); setNotice('');
      await setAdminCatalogProductStatus(id, status);
      setNotice(status === 'ACTIVE' ? 'Product activated and visible in the storefront.' : 'Product deactivated; historical records are preserved.');
      if (editingProduct === id) setProduct((current) => ({...current,status}));
      await load();
    } catch (requestError) { setError(requestError.message); } finally { setBusy(false); }
  };


  const uploadProductImages = async (files) => {
    const selected = Array.from(files || []);
    if (!selected.length) return;
    try {
      setMediaUploading(true); setError(''); setNotice('');
      const uploaded = [];
      for (const file of selected) {
        const response = await uploadAdminMedia(file, 'product-image');
        uploaded.push({ url:response.data.url, publicId:response.data.publicId, alt:product.name || file.name, isPrimary:false, sortOrder:0 });
      }
      setProduct((current) => {
        const existing = current.images || [];
        const merged = [...existing, ...uploaded].map((image,index)=>({...image,sortOrder:index}));
        if (!merged.some((image)=>image.isPrimary) && merged.length) merged[0] = {...merged[0],isPrimary:true};
        return {...current,images:merged};
      });
      setNotice(`${uploaded.length} product image${uploaded.length===1?'':'s'} uploaded. Save the product to publish.`);
    } catch (requestError) { setError(requestError.message); } finally { setMediaUploading(false); }
  };

  const removeProductImage = (index) => setProduct((current) => {
    const next = (current.images || []).filter((_,i)=>i!==index).map((image,i)=>({...image,sortOrder:i}));
    if (next.length && !next.some((image)=>image.isPrimary)) next[0] = {...next[0],isPrimary:true};
    return {...current,images:next};
  });

  const makePrimaryImage = (index) => setProduct((current) => ({
    ...current, images:(current.images || []).map((image,i)=>({...image,isPrimary:i===index,sortOrder:i}))
  }));

  const moveProductImage = (index,direction) => setProduct((current) => {
    const next=[...(current.images||[])]; const target=index+direction;
    if(target<0||target>=next.length)return current;
    [next[index],next[target]]=[next[target],next[index]];
    return {...current,images:next.map((image,i)=>({...image,sortOrder:i}))};
  });

  const toggleApplication = (id) => setProduct((current) => ({
    ...current,
    applicationIds: current.applicationIds.includes(String(id))
      ? current.applicationIds.filter((value) => value !== String(id))
      : [...current.applicationIds, String(id)]
  }));

  const saveCategory = async (event) => {
    event.preventDefault();
    try { setBusy(true); const payload={...category,sortOrder:Number(category.sortOrder)}; editingCategory ? await updateAdminCatalogCategory(editingCategory,payload) : await createAdminCatalogCategory(payload); setCategory(blankCategory); setEditingCategory(null); setNotice('Category saved.'); await load(); }
    catch(requestError){setError(requestError.message)} finally{setBusy(false)}
  };

  const uploadApplicationImage = async (file) => {
    if (!file) return;
    try {
      setApplicationMediaUploading(true); setError(''); setNotice('');
      const response = await uploadAdminMedia(file, 'application-image');
      const nextUrl = response.data.url;
      setApplication((current)=>({...current,imageUrl:nextUrl}));
      if (editingApplication) {
        await updateAdminCatalogApplication(editingApplication, { imageUrl: nextUrl });
        setNotice('Application image updated and published.');
        await load();
      } else {
        setNotice('Application image uploaded. Complete the application and save it to publish.');
      }
    } catch (requestError) { setError(requestError.message); } finally { setApplicationMediaUploading(false); }
  };

  const removeApplicationImage = async () => {
    try {
      setApplicationMediaUploading(true); setError(''); setNotice('');
      setApplication((current)=>({...current,imageUrl:''}));
      if (editingApplication) {
        await updateAdminCatalogApplication(editingApplication, { imageUrl: '' });
        setNotice('Application image removed. The storefront will use the fallback artwork until a new image is uploaded.');
        await load();
      }
    } catch (requestError) { setError(requestError.message); } finally { setApplicationMediaUploading(false); }
  };

  const saveApplication = async (event) => {
    event.preventDefault();
    try {
      setBusy(true); setError('');
      const payload={...application,sortOrder:Number(application.sortOrder)};
      editingApplication ? await updateAdminCatalogApplication(editingApplication,payload) : await createAdminCatalogApplication(payload);
      setApplication(blankApplication); setEditingApplication(null); setNotice('Application saved.'); await load();
    } catch(requestError){setError(requestError.message)} finally{setBusy(false)}
  };

  const saveSpec = async (event) => {
    event.preventDefault();
    try {
      setBusy(true);
      const payload={name:spec.name,key:spec.key||undefined,scope:spec.scope,categoryId:spec.scope==='CATEGORY'?spec.categoryId:undefined,valueType:spec.valueType,unit:spec.unit||null,required:Boolean(spec.required),allowedValues:spec.valueType==='SELECT'?spec.allowedValues.split(',').map(v=>v.trim()).filter(Boolean):[],sortOrder:Number(spec.sortOrder),status:spec.status};
      editingSpec ? await updateAdminCatalogSpecification(editingSpec,payload) : await createAdminCatalogSpecification(payload);
      setSpec(blankSpec); setEditingSpec(null); setNotice('Specification saved.'); await load();
    } catch(requestError){setError(requestError.message)} finally{setBusy(false)}
  };

  return <section className="admin-catalog-page">
    <div className="shell admin-head"><div className="eyebrow">PRODUCT ENGINE</div><h1>Catalog Management</h1><p>Manage products, application groups and technical data with a cleaner workflow. Product applications are many-to-many and can be reused across the storefront.</p></div>
    <div className="shell">
      <div className="admin-tabbar catalog-tabs">
        <button className={tab==='products'?'active':''} onClick={()=>setTab('products')}>Products</button>
        <button className={tab==='applications'?'active':''} onClick={()=>setTab('applications')}>Applications</button>
        <button className={tab==='categories'?'active':''} onClick={()=>setTab('categories')}>Categories</button>
        <button className={tab==='specs'?'active':''} onClick={()=>setTab('specs')}>Specifications</button>
      </div>
      {error && <div className="form-alert error">{error}</div>}{notice && <div className="form-alert success">{notice}</div>}

      {tab==='products' && <div className="admin-catalog-layout catalog-product-layout">
        <form className="catalog-editor" onSubmit={saveProduct}>
          <div className="catalog-editor-header"><div><span>{editingProduct?'EDIT PRODUCT':'NEW PRODUCT'}</span><h2>{editingProduct?'Update product':'Create a catalogue product'}</h2><p>Fill the commercial information first, then assign applications and technical specifications.</p></div>{editingProduct && <button type="button" className="ui-btn ui-btn-secondary" onClick={resetProduct}>Clear editor</button>}</div>

          <section className="catalog-form-section"><SectionTitle eyebrow="01" title="Basic information" copy="The identifiers customers and staff use to recognize this product."/><div className="catalog-form-grid two">
            <Field label="Product name"><input required value={product.name} onChange={e=>setProduct({...product,name:e.target.value})}/></Field>
            <Field label="SKU" hint="Optional internal/product code"><input value={product.sku} onChange={e=>setProduct({...product,sku:e.target.value})}/></Field>
            <Field label="Category"><select required value={product.categoryId} onChange={e=>setProduct({...product,categoryId:e.target.value,specifications:{}})}><option value="">Select category</option>{categories.filter(c=>c.status==='ACTIVE').map(c=><option key={c._id} value={c._id}>{c.name}</option>)}</select></Field>
            <Field label="Selling mode"><select value={product.sellingMode} onChange={e=>setProduct({...product,sellingMode:e.target.value})}><option value="STANDARD">Standard purchase</option><option value="CUSTOM">Custom quote only</option><option value="BOTH">Purchase + custom quote</option></select></Field>
          </div></section>

          <section className="catalog-form-section"><SectionTitle eyebrow="02" title="Applications" copy="Select every material/application group this product is suitable for. One product can appear in several groups."/>
            {applications.filter(a=>a.status==='ACTIVE').length ? <div className="application-multiselect">{applications.filter(a=>a.status==='ACTIVE').map((item)=><label key={item._id} className={product.applicationIds.includes(String(item._id))?'selected':''}><input type="checkbox" checked={product.applicationIds.includes(String(item._id))} onChange={()=>toggleApplication(item._id)}/><span><strong>{item.name}</strong><small>{item.shortDescription || 'Application group'}</small></span></label>)}</div> : <div className="catalog-empty-note">No active application groups. Create them from the Applications tab.</div>}
          </section>

          <section className="catalog-form-section"><SectionTitle eyebrow="03" title="Commercial rules" copy="Pricing, minimum quantity and large-order verification controls."/><div className="catalog-form-grid three">
            {['STANDARD','BOTH'].includes(product.sellingMode) && <Field label="Listed price (₹)"><input type="number" min="0" step="0.01" required value={product.price} onChange={e=>setProduct({...product,price:e.target.value})}/></Field>}
            <Field label="MOQ"><input type="number" min="1" value={product.moq} onChange={e=>setProduct({...product,moq:e.target.value})}/></Field>
            <Field label="Product status"><select value={product.status} onChange={e=>setProduct({...product,status:e.target.value})}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive / draft</option></select></Field>
            <Field label="Bulk quantity thresholds" hint="Comma separated, e.g. 25, 50, 100"><input placeholder="25, 50, 100" value={product.bulkQty} onChange={e=>setProduct({...product,bulkQty:e.target.value})}/></Field>
            <Field label="Large-order verification qty" hint="Leave blank if not used"><input type="number" min="1" value={product.largeQty} onChange={e=>setProduct({...product,largeQty:e.target.value})}/></Field>
          </div></section>

          <section className="catalog-form-section"><SectionTitle eyebrow="04" title="Customer-facing content" copy="Keep the short description concise; the long description can explain the industrial use in more detail."/><div className="catalog-form-stack">
            <Field label="Short description"><textarea rows="3" value={product.shortDescription} onChange={e=>setProduct({...product,shortDescription:e.target.value})}/></Field>
            <Field label="Description"><textarea rows="5" value={product.description} onChange={e=>setProduct({...product,description:e.target.value})}/></Field>
            <SearchFields item={product} update={setProduct} />
          </div></section>

          <section className="catalog-form-section"><SectionTitle eyebrow="05" title="Product media" copy="Upload real product photos. The primary image appears on catalogue cards; the full set becomes the product gallery."/>
            <div className="product-media-manager">
              <label className={`product-media-upload ${mediaUploading?'is-busy':''}`}><input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={mediaUploading} onChange={e=>{uploadProductImages(e.target.files);e.target.value='';}}/><span className="product-media-plus">+</span><strong>{mediaUploading?'Uploading…':'Upload product images'}</strong><small>JPG, PNG or WEBP · select multiple</small></label>
              {(product.images||[]).map((image,index)=><div className={`product-media-tile ${image.isPrimary?'is-primary':''}`} key={`${image.publicId||image.url}-${index}`}>
                <div className="product-media-image"><img src={image.url} alt={image.alt||product.name||`Product ${index+1}`}/>{image.isPrimary&&<span>PRIMARY</span>}</div>
                <input aria-label={`Alt text for image ${index+1}`} value={image.alt||''} placeholder="Image alt text" onChange={e=>setProduct(c=>({...c,images:c.images.map((img,i)=>i===index?{...img,alt:e.target.value}:img)}))}/>
                <div className="product-media-actions"><button type="button" onClick={()=>makePrimaryImage(index)} disabled={image.isPrimary}>Primary</button><button type="button" onClick={()=>moveProductImage(index,-1)} disabled={index===0}>←</button><button type="button" onClick={()=>moveProductImage(index,1)} disabled={index===product.images.length-1}>→</button><button type="button" className="danger" onClick={()=>removeProductImage(index)}>Remove</button></div>
              </div>)}
            </div>
            {(product.images||[]).length===0&&<div className="catalog-empty-note media-note">No images yet. The storefront will use the Selco blade visual until a product image is uploaded.</div>}
          </section>

          {product.categoryId && <section className="catalog-form-section"><SectionTitle eyebrow="06" title="Technical specifications" copy="Technical fields come from the selected category. Application is managed separately above so multiple values can be selected."/><div className="catalog-form-grid two">
            {categorySpecs.length ? categorySpecs.map((definition)=><Field key={definition._id} label={`${definition.name}${definition.required?' *':''}`} hint={definition.unit ? `Unit: ${definition.unit}` : undefined}>{definition.valueType==='SELECT'?<select required={definition.required} value={product.specifications[String(definition._id)]??''} onChange={e=>setProduct({...product,specifications:{...product.specifications,[String(definition._id)]:e.target.value}})}><option value="">Select</option>{definition.allowedValues.map(v=><option key={v}>{v}</option>)}</select>:definition.valueType==='BOOLEAN'?<select value={String(product.specifications[String(definition._id)]??false)} onChange={e=>setProduct({...product,specifications:{...product.specifications,[String(definition._id)]:e.target.value==='true'}})}><option value="false">No</option><option value="true">Yes</option></select>:<input required={definition.required} type={['NUMBER','MEASUREMENT'].includes(definition.valueType)?'number':'text'} value={product.specifications[String(definition._id)]??''} onChange={e=>setProduct({...product,specifications:{...product.specifications,[String(definition._id)]:e.target.value}})}/>}</Field>) : <div className="catalog-empty-note full">No active technical specifications for this category.</div>}
          </div></section>}

          <div className="catalog-editor-actions">
            {editingProduct && <button type="button" className={`ui-btn ${product.status==='ACTIVE'?'ui-btn-danger':'ui-btn-secondary'}`} onClick={()=>changeProductStatus(editingProduct,product.status==='ACTIVE'?'INACTIVE':'ACTIVE')} disabled={busy}>{product.status==='ACTIVE'?'Deactivate product':'Activate product'}</button>}
            <button className="ui-btn ui-btn-primary catalog-save-btn" disabled={busy||mediaUploading}>{busy?'Saving…':editingProduct?'Save changes':'Create product'}</button>
          </div>
        </form>

        <aside className="catalog-product-list-panel"><div className="catalog-list-heading"><span>CATALOGUE</span><h3>{products.length} products</h3><p>Choose a product to edit it. Status can be changed directly here.</p></div><div className="catalog-product-list">{products.map((item)=><div className={`catalog-product-row ${editingProduct===item._id?'active':''}`} key={item._id}><button type="button" className="catalog-product-main" onClick={()=>editProduct(item)}><div><strong>{item.name}</strong><span>{item.sku||'No SKU'} · {item.category?.name || 'No category'}</span><div className="catalog-row-apps">{(item.applications||[]).slice(0,2).map(a=><small key={a._id||a.slug}>{a.name}</small>)}{(item.applications||[]).length>2&&<small>+{item.applications.length-2}</small>}</div></div><div><b>{item.listedPrice?.amount!=null?formatINR(item.listedPrice.amount):'QUOTE'}</b><span className={`catalog-status ${item.status==='ACTIVE'?'is-active':'is-inactive'}`}>{item.status}</span></div></button><button type="button" className={`catalog-status-action ${item.status==='ACTIVE'?'deactivate':'activate'}`} onClick={()=>changeProductStatus(item._id,item.status==='ACTIVE'?'INACTIVE':'ACTIVE')} disabled={busy}>{item.status==='ACTIVE'?'Deactivate':'Activate'}</button></div>)}</div></aside>
      </div>}

      {tab==='applications' && <div className="admin-catalog-layout application-admin-layout">
        <form className="catalog-editor compact" onSubmit={saveApplication}>
          <div className="catalog-editor-header">
            <div><span>{editingApplication?'EDIT APPLICATION':'NEW APPLICATION'}</span><h2>{editingApplication?'Update application group':'Add application group'}</h2><p>Each application can have one storefront cover image. The same image is used on the homepage, Applications page and application detail page.</p></div>
            {editingApplication&&<button type="button" className="ui-btn ui-btn-secondary" onClick={()=>{setEditingApplication(null);setApplication(blankApplication)}}>Create new</button>}
          </div>
          <section className="catalog-form-section first">
            <SectionTitle eyebrow="01" title="Application details" copy="Name, description and visibility are shared across the storefront."/>
            <div className="catalog-form-grid two">
              <Field label="Name"><input required value={application.name} onChange={e=>setApplication({...application,name:e.target.value})}/></Field>
              <Field label="Status"><select value={application.status} onChange={e=>setApplication({...application,status:e.target.value})}><option>ACTIVE</option><option>INACTIVE</option></select></Field>
              <Field label="Sort order"><input type="number" min="0" value={application.sortOrder} onChange={e=>setApplication({...application,sortOrder:e.target.value})}/></Field>
            </div>
            <div className="catalog-form-stack">
              <Field label="Short description"><textarea rows="3" value={application.shortDescription} onChange={e=>setApplication({...application,shortDescription:e.target.value})}/></Field>
              <Field label="Detailed description"><textarea rows="5" value={application.description} onChange={e=>setApplication({...application,description:e.target.value})}/></Field>
              <SearchFields item={application} update={setApplication} />
            </div>
          </section>
          <section className="catalog-form-section application-image-section">
            <SectionTitle eyebrow="02" title="Application cover image" copy="Use a clear industrial photo related to the material or cutting process. Recommended landscape image, at least 1200 × 800 px."/>
            <div className="application-image-manager">
              <div className={`application-image-preview ${application.imageUrl?'has-image':''}`}>
                {application.imageUrl ? <img src={application.imageUrl} alt={`${application.name || 'Application'} preview`}/> : <div className="application-image-placeholder"><strong>No image uploaded</strong><span>The storefront will use fallback artwork.</span></div>}
              </div>
              <div className="application-image-actions">
                <label className="ui-btn ui-btn-primary file-btn"><input type="file" accept="image/jpeg,image/png,image/webp" disabled={applicationMediaUploading} onChange={e=>{uploadApplicationImage(e.target.files?.[0]);e.target.value='';}}/>{applicationMediaUploading?'Uploading…':application.imageUrl?'Replace image':'Upload image'}</label>
                {application.imageUrl && <button type="button" className="ui-btn ui-btn-secondary" disabled={applicationMediaUploading} onClick={removeApplicationImage}>Remove image</button>}
                <p>{editingApplication ? 'Image changes are published immediately. Text/status changes are published when you save the application.' : 'For a new application, upload the image and then save the application.'}</p>
              </div>
            </div>
          </section>
          <div className="catalog-editor-actions"><button className="ui-btn ui-btn-primary" disabled={busy||applicationMediaUploading}>{busy?'Saving…':editingApplication?'Save changes':'Create application'}</button></div>
        </form>
        <aside className="admin-list-card catalog-list application-admin-list">
          <div className="application-admin-list-head"><strong>Application groups</strong><span>{applications.length} total</span></div>
          {applications.map((item)=><button className={`admin-list-row application-admin-row ${editingApplication===item._id?'active':''}`} key={item._id} onClick={()=>{setEditingApplication(item._id);setApplication({name:item.name,slug:item.slug,seo:item.seo,shortDescription:item.shortDescription||'',description:item.description||'',imageUrl:item.imageUrl||'',sortOrder:item.sortOrder||0,status:item.status})}}>
            <div className={`application-admin-thumb ${item.imageUrl?'has-image':''}`}>{item.imageUrl?<img src={item.imageUrl} alt=""/>:<span>{String(item.name||'?').slice(0,1)}</span>}</div>
            <div className="application-admin-row-copy"><strong>{item.name}</strong><span>{item.productCount || 0} linked product{item.productCount===1?'':'s'} · {item.imageUrl?'Image set':'No image'}</span></div>
            <div><span className={`catalog-status catalog-status-${String(item.status).toLowerCase()}`}>{item.status}</span></div>
          </button>)}
        </aside>
      </div>}

      {tab==='categories' && <div className="admin-catalog-layout"><form className="catalog-editor compact" onSubmit={saveCategory}><div className="catalog-editor-header"><div><span>{editingCategory?'EDIT CATEGORY':'NEW CATEGORY'}</span><h2>Product category</h2><p>Categories define product families and category-specific technical fields.</p></div></div><section className="catalog-form-section first"><div className="catalog-form-stack"><Field label="Name"><input required value={category.name} onChange={e=>setCategory({...category,name:e.target.value})}/></Field><Field label="Description"><textarea value={category.description} onChange={e=>setCategory({...category,description:e.target.value})}/></Field></div><div className="catalog-form-grid two"><Field label="Sort order"><input type="number" min="0" value={category.sortOrder} onChange={e=>setCategory({...category,sortOrder:e.target.value})}/></Field><Field label="Status"><select value={category.status} onChange={e=>setCategory({...category,status:e.target.value})}><option>ACTIVE</option><option>INACTIVE</option></select></Field></div></section><div className="catalog-editor-actions"><button className="ui-btn ui-btn-primary" disabled={busy}>Save category</button></div></form><aside className="admin-list-card catalog-list">{categories.map(c=><button className={`admin-list-row ${editingCategory===c._id?'active':''}`} key={c._id} onClick={()=>{setEditingCategory(c._id);setCategory({name:c.name,description:c.description||'',sortOrder:c.sortOrder||0,status:c.status})}}><div><strong>{c.name}</strong><span>{c.productCount} products · {c.specificationCount} specs</span></div><div><span>{c.status}</span></div></button>)}</aside></div>}

      {tab==='specs' && <div className="admin-catalog-layout"><form className="catalog-editor compact" onSubmit={saveSpec}><div className="catalog-editor-header"><div><span>{editingSpec?'EDIT DEFINITION':'NEW DEFINITION'}</span><h2>Technical specification</h2><p>These fields appear in product technical data. The legacy Application definition remains for custom quote requirements and is not used for product application assignment.</p></div></div><section className="catalog-form-section first"><div className="catalog-form-grid two"><Field label="Name"><input required value={spec.name} onChange={e=>setSpec({...spec,name:e.target.value})}/></Field><Field label="Key"><input value={spec.key} onChange={e=>setSpec({...spec,key:e.target.value})} placeholder="auto from name"/></Field><Field label="Scope"><select value={spec.scope} onChange={e=>setSpec({...spec,scope:e.target.value})}><option>COMMON</option><option>CATEGORY</option></select></Field>{spec.scope==='CATEGORY'&&<Field label="Category"><select required value={spec.categoryId} onChange={e=>setSpec({...spec,categoryId:e.target.value})}><option value="">Select</option>{categories.filter(c=>c.status==='ACTIVE').map(c=><option value={c._id} key={c._id}>{c.name}</option>)}</select></Field>}<Field label="Value type"><select value={spec.valueType} onChange={e=>setSpec({...spec,valueType:e.target.value})}><option>TEXT</option><option>NUMBER</option><option>MEASUREMENT</option><option>SELECT</option><option>BOOLEAN</option></select></Field>{spec.valueType==='MEASUREMENT'&&<Field label="Unit"><input required value={spec.unit} onChange={e=>setSpec({...spec,unit:e.target.value})}/></Field>}{spec.valueType==='SELECT'&&<Field label="Allowed values"><input required value={spec.allowedValues} onChange={e=>setSpec({...spec,allowedValues:e.target.value})} placeholder="A, B, C"/></Field>}<Field label="Sort order"><input type="number" min="0" value={spec.sortOrder} onChange={e=>setSpec({...spec,sortOrder:e.target.value})}/></Field><Field label="Status"><select value={spec.status} onChange={e=>setSpec({...spec,status:e.target.value})}><option>ACTIVE</option><option>INACTIVE</option></select></Field><label className="catalog-check"><input type="checkbox" checked={spec.required} onChange={e=>setSpec({...spec,required:e.target.checked})}/><span><strong>Required field</strong><small>Product cannot be saved without this specification.</small></span></label></div></section><div className="catalog-editor-actions"><button className="ui-btn ui-btn-primary" disabled={busy}>Save specification</button></div></form><aside className="admin-list-card catalog-list">{specs.map(s=><button className={`admin-list-row ${editingSpec===s._id?'active':''}`} key={s._id} onClick={()=>{setEditingSpec(s._id);setSpec({name:s.name,key:s.key,scope:s.scope,categoryId:s.category?._id||'',valueType:s.valueType,unit:s.unit||'',required:s.required,allowedValues:(s.allowedValues||[]).join(', '),sortOrder:s.sortOrder||0,status:s.status})}}><div><strong>{s.name}</strong><span>{s.key==='application'?'Quote/custom requirement field':`${s.scope==='COMMON'?'Common':s.category?.name} · ${s.valueType}${s.unit?` · ${s.unit}`:''}`}</span></div><div><span>{s.status}</span></div></button>)}</aside></div>}
    </div>
  </section>;
}

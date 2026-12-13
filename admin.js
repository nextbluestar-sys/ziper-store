(() => {
  const $ = (id) => document.getElementById(id);
  const loginForm = $('loginForm');
  const loginMsg = $('loginMsg');
  const setLoginStatus = (text, kind='error') => {
    if (!loginMsg) return;
    loginMsg.textContent = text;
    loginMsg.style.color = kind === 'success' ? '#137547' : kind === 'info' ? '#344054' : '#c9273d';
  };
  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    setLoginStatus('Could not load the sign-in service. Refresh this page or try another network.');
    return;
  }
  if (!window.ZIPER_SUPABASE_URL || !window.ZIPER_SUPABASE_KEY) {
    setLoginStatus('Store connection is missing. Please contact the site administrator.');
    return;
  }
  const client = window.supabase.createClient(window.ZIPER_SUPABASE_URL, window.ZIPER_SUPABASE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  let currentUser = null, activeType = '', editingId = null, categoriesCache = [];
  const configs = {
    products: {table:'products',title:'Product',fields:[
      ['sku','SKU','text',true],['name','Product name','text',true],['slug','URL slug','text',true],['description','Description','textarea'],
      ['audience','Audience','select',['men:Men','women:Women','unisex:Unisex']],['category_id','Category','category'],['collection','Store collection','select',['regular:Regular','genz:GEN-Z','both:Both collections']],
      ['price','Selling price (INR)','number',true],['compare_at_price','MRP / compare price (INR)','number'],['stock','Stock quantity','number',true],
      ['sizes','Sizes (comma separated)','text'],['colors','Colours (comma separated)','text'],['images','Product images','files'],['is_active','Publish product','checkbox'],['is_featured','Featured product','checkbox']
    ]},
    categories:{table:'categories',title:'Category',fields:[['name','Category name','text',true],['slug','URL slug','text',true],['audience','Audience','select',['all:All','men:Men','women:Women','unisex:Unisex']],['image_url','Category image URL','text'],['sort_order','Display order','number'],['is_active','Active','checkbox']]},
    banners:{table:'banners',title:'Banner',fields:[['title','Banner title','text',true],['placement','Display location','select',['home_regular:Regular homepage','home_genz:GEN-Z homepage','men:Men collection','women:Women collection','offers:Offers page']],['image_url','Desktop banner image','file',true],['mobile_image_url','Mobile banner image URL','text'],['link_url','Click destination URL','text'],['starts_at','Start date and time','datetime'],['ends_at','End date and time','datetime'],['sort_order','Display order','number'],['is_active','Publish banner','checkbox']]},
    promotions:{table:'promotions',title:'Promotion',fields:[['title','Offer title','text',true],['code','Discount code (optional)','text'],['description','Description','textarea'],['discount_type','Discount type','select',['percentage:Percentage','fixed:Fixed amount (INR)']],['discount_value','Discount value','number',true],['min_order_value','Minimum order value (INR)','number'],['usage_limit','Usage limit (blank = unlimited)','number'],['starts_at','Start date and time','datetime'],['ends_at','End date and time','datetime'],['is_active','Activate offer','checkbox']]}
  };
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function slugify(s){return String(s||'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
  function message(id,text){$(id).textContent=text;}
  async function verifyAdmin(user){
    const {data,error}=await client.from('admin_users').select('role').eq('user_id',user.id).maybeSingle();
    if(error) throw error;
    if(!data) throw new Error('This login does not have ZIPER administrator access. Ask the project owner to add your user to admin_users.');
    return data;
  }
  async function boot(user){
    try {
      if (!user) throw new Error('Sign-in did not return an account. Please try again.');
      await verifyAdmin(user);
      currentUser=user;
      $('login').style.display='none';
      $('app').style.display='block';
      $('adminEmail').textContent=user.email||'';
      await refreshDashboard();
      showView('dashboard');
    } catch(e) {
      $('login').style.display='grid';
      $('app').style.display='none';
      setLoginStatus(e?.message || 'Your account could not be verified for admin access.');
      try { await client.auth.signOut(); } catch (_) {}
    }
  }
  loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    const button=loginForm.querySelector('button[type="submit"]');
    if(button.disabled) return;
    button.disabled=true;
    button.textContent='Signing in…';
    setLoginStatus('Connecting securely…','info');
    try {
      const email=$('loginEmail').value.trim();
      const password=$('loginPassword').value;
      if(!email || !password) throw new Error('Enter your email address and password.');
      const {data,error}=await client.auth.signInWithPassword({email,password});
      if(error) throw error;
      if(!data?.user) throw new Error('Authentication returned no user. Please try again.');
      setLoginStatus('Signed in. Checking administrator access…','info');
      await boot(data.user);
    } catch(err) {
      setLoginStatus(err?.message || 'Sign-in failed. Please refresh and try again.');
    } finally {
      button.disabled=false;
      button.textContent='Sign in securely';
    }
  });
  const resetButton=$('resetPasswordBtn');
  if(resetButton) resetButton.addEventListener('click', async () => {
    const email=$('loginEmail').value.trim();
    if(!email){setLoginStatus('Enter your admin email address first.');$('loginEmail').focus();return;}
    resetButton.disabled=true;
    setLoginStatus('Sending password reset email…','info');
    try {
      const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
      if(error) throw error;
      setLoginStatus('If this email is registered, a password reset link has been sent. Check your inbox and spam folder.','success');
    } catch(err) {
      setLoginStatus(err?.message || 'Could not send the reset email.');
    } finally { resetButton.disabled=false; }
  });
  $('logoutBtn').addEventListener('click',async()=>{await client.auth.signOut();currentUser=null;$('app').style.display='none';$('login').style.display='grid';});
  client.auth.getSession().then(({data,error})=>{
    if(error) setLoginStatus(error.message);
    else if(data?.session) boot(data.session.user);
  }).catch(err=>setLoginStatus(err?.message || 'Could not check the existing sign-in session.'));
  client.auth.onAuthStateChange((event,session)=>{
    if(event==='SIGNED_OUT' || !session) {
      $('app').style.display='none';
      $('login').style.display='grid';
    }
  });
  window.showView=(view)=>{
    const titles={dashboard:'Dashboard',products:'Products',categories:'Categories',banners:'Banners',promotions:'Promotions & Offers',settings:'Store Settings'};
    if(!Object.prototype.hasOwnProperty.call(titles,view)) return false;
    const sections=Array.from(document.querySelectorAll('main.main .content > section.view'));
    sections.forEach(section=>{
      const selected=section.id==='view-'+view;
      section.hidden=!selected;
      section.classList.toggle('active',selected);
      section.style.setProperty('display',selected?'block':'none','important');
      section.setAttribute('aria-hidden',selected?'false':'true');
    });
    document.querySelectorAll('.sidebar button[data-view]').forEach(button=>{
      const selected=button.dataset.view===view;
      button.classList.toggle('active',selected);
      if(selected) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    const heading=document.getElementById('pageTitle');
    if(heading) heading.textContent=titles[view];
    document.documentElement.setAttribute('data-admin-view',view);
    const loaders={products:loadProducts,categories:loadCategories,banners:loadBanners,promotions:loadPromotions,settings:loadSettings};
    if(loaders[view]) Promise.resolve().then(()=>loaders[view]()).catch(error=>{
      console.error('ZIPER section load failed:',error);
      const target=document.getElementById('view-'+view);
      if(target){
        let notice=target.querySelector('.section-load-error');
        if(!notice){notice=document.createElement('p');notice.className='section-load-error';notice.style.cssText='padding:12px;background:#fff1f2;color:#9f1239;border-radius:8px';target.prepend(notice);}
        notice.textContent='This section opened, but its data could not load: '+(error?.message||'Unknown error');
      }
    });
    window.scrollTo(0,0);
    return true;
  };
  window.addEventListener('ziper:admin-view',event=>{const view=event.detail&&event.detail.view;const loaders={products:loadProducts,categories:loadCategories,banners:loadBanners,promotions:loadPromotions,settings:loadSettings};if(loaders[view])loaders[view]().catch(error=>console.error('ZIPER section load failed:',error));});
  async function count(table,filter){let q=client.from(table).select('*',{count:'exact',head:true});if(filter)q=filter(q);const {count,error}=await q;if(error)throw error;return count||0;}
  async function refreshDashboard(){
    try{const [p,o,b,low]=await Promise.all([count('products'),count('promotions',q=>q.eq('is_active',true)),count('banners',q=>q.eq('is_active',true)),count('products',q=>q.lte('stock',5))]);$('statProducts').textContent=p;$('statPromos').textContent=o;$('statBanners').textContent=b;$('statStock').textContent=low;}
    catch(e){$('securityStatus').textContent='Could not load dashboard data: '+e.message;}
  }
  async function ensureCategories(){const {data,error}=await client.from('categories').select('id,name').order('name');if(error)throw error;categoriesCache=data||[];return categoriesCache;}
  function tableHtml(headers,rows){if(!rows.length)return '<div class="empty">No records yet. Use the Add button to create your first record.</div>';return '<div class="table-wrap"><table class="data"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'<th>Actions</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';}
  function actionButtons(type,id){return '<div class="actions"><button class="btn mutedbtn" onclick="editItem(\\''+type+'\\',\\''+id+'\\')">Edit</button><button class="btn danger" onclick="deleteItem(\\''+type+'\\',\\''+id+'\\')">Delete</button></div>';}
  async function loadProducts(){try{await ensureCategories();const search=($('productSearch').value||'').trim();let q=client.from('products').select('*,categories(name)').order('created_at',{ascending:false});if(search)q=q.or('name.ilike.%'+search+'%,sku.ilike.%'+search+'%');const {data,error}=await q;if(error)throw error;$('productsTable').innerHTML=tableHtml(['SKU','Product','Category','Price','Stock','Status'],(data||[]).map(x=>'<tr><td><b>'+esc(x.sku)+'</b></td><td>'+esc(x.name)+'</td><td>'+esc(x.categories?.name||'—')+'</td><td>₹'+Number(x.price).toLocaleString('en-IN')+'</td><td>'+x.stock+'</td><td><span class="pill '+(x.is_active?'on':'off')+'">'+(x.is_active?'Published':'Draft')+'</span></td><td>'+actionButtons('products',x.id)+'</td></tr>'));refreshDashboard();}catch(e){$('productsTable').innerHTML='<div class="empty">'+esc(e.message)+'</div>';}}
  async function loadCategories(){try{const {data,error}=await client.from('categories').select('*').order('sort_order');if(error)throw error;$('categoriesTable').innerHTML=tableHtml(['Category','Audience','Order','Status'],(data||[]).map(x=>'<tr><td><b>'+esc(x.name)+'</b><br><small>'+esc(x.slug)+'</small></td><td>'+esc(x.audience)+'</td><td>'+x.sort_order+'</td><td><span class="pill '+(x.is_active?'on':'off')+'">'+(x.is_active?'Active':'Hidden')+'</span></td><td>'+actionButtons('categories',x.id)+'</td></tr>'));}catch(e){$('categoriesTable').innerHTML='<div class="empty">'+esc(e.message)+'</div>';}}
  async function loadBanners(){try{const {data,error}=await client.from('banners').select('*').order('sort_order');if(error)throw error;$('bannersTable').innerHTML=tableHtml(['Banner','Placement','Schedule','Status'],(data||[]).map(x=>'<tr><td><b>'+esc(x.title)+'</b><br><small>'+esc(x.image_url)+'</small></td><td>'+esc(x.placement)+'</td><td>'+esc(x.starts_at||'Now')+' – '+esc(x.ends_at||'No end')+'</td><td><span class="pill '+(x.is_active?'on':'off')+'">'+(x.is_active?'Live':'Hidden')+'</span></td><td>'+actionButtons('banners',x.id)+'</td></tr>'));}catch(e){$('bannersTable').innerHTML='<div class="empty">'+esc(e.message)+'</div>';}}
  async function loadPromotions(){try{const {data,error}=await client.from('promotions').select('*').order('created_at',{ascending:false});if(error)throw error;$('promotionsTable').innerHTML=tableHtml(['Offer','Code','Discount','Validity','Status'],(data||[]).map(x=>'<tr><td><b>'+esc(x.title)+'</b></td><td>'+esc(x.code||'—')+'</td><td>'+esc(x.discount_type==='percentage'?x.discount_value+'%':'₹'+x.discount_value)+'</td><td>'+esc(x.starts_at||'Now')+' – '+esc(x.ends_at||'No end')+'</td><td><span class="pill '+(x.is_active?'on':'off')+'">'+(x.is_active?'Active':'Disabled')+'</span></td><td>'+actionButtons('promotions',x.id)+'</td></tr>'));refreshDashboard();}catch(e){$('promotionsTable').innerHTML='<div class="empty">'+esc(e.message)+'</div>';}}
  async function loadSettings(){const {data,error}=await client.from('store_settings').select('*');if(error){$('settingsForm').insertAdjacentHTML('beforeend','<p class="msg">'+esc(error.message)+'</p>');return;}const values={};(data||[]).forEach(x=>values[x.key]=x.value);const f=$('settingsForm');['store_name','support_email','support_phone','shipping_message','about_text','footer_text'].forEach(k=>{if(f.elements[k])f.elements[k].value=values[k]??'';});f.elements.show_contact.checked=values.show_contact!==false;}
  $('settingsForm').addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;const payload={store_name:f.elements.store_name.value,support_email:f.elements.support_email.value,support_phone:f.elements.support_phone.value,shipping_message:f.elements.shipping_message.value,about_text:f.elements.about_text.value,footer_text:f.elements.footer_text.value,show_contact:f.elements.show_contact.checked};const rows=Object.entries(payload).map(([key,value])=>({key,value,is_public:true,updated_at:new Date().toISOString()}));const {error}=await client.from('store_settings').upsert(rows);alert(error?error.message:'Store settings saved.');});
  function inputFor(field,value){
    const [key,label,type,required,options]=field;let html='';
    if(type==='textarea')html='<textarea name="'+key+'">'+esc(value||'')+'</textarea>';
    else if(type==='select'){const opts=(required||[]).map(v=>{const [val,txt]=v.split(':');return '<option value="'+val+'" '+(val===(value||'')?'selected':'')+'>'+txt+'</option>';}).join('');html='<select name="'+key+'">'+opts+'</select>';}
    else if(type==='category'){const opts='<option value="">No category</option>'+categoriesCache.map(c=>'<option value="'+c.id+'" '+(c.id===(value||'')?'selected':'')+'>'+esc(c.name)+'</option>').join('');html='<select name="'+key+'">'+opts+'</select>';}
    else if(type==='checkbox')html='<label class="checkrow"><input type="checkbox" name="'+key+'" '+(value?'checked':'')+'> '+label+'</label>';
    else if(type==='files'||type==='file')html='<input type="file" name="'+key+'" accept="image/png,image/jpeg,image/webp" '+(type==='files'?'multiple':'')+' '+(required?'':'')+'><small class="hint">'+(value?(type==='files'?value.length+' image(s) currently saved':'Current: '+esc(value)):'')+'</small>';
    else html='<input name="'+key+'" type="'+(type==='datetime'?'datetime-local':type)+'" value="'+esc(type==='datetime'&&value?String(value).slice(0,16):value??'')+'" '+(required?'required':'')+'>';
    return '<div class="field '+(['description','images','image_url','mobile_image_url','link_url'].includes(key)?'full':'')+'"><label>'+label+'</label>'+html+'</div>';
  }
  async function openForm(type,id){
    activeType=type;editingId=id||null;const cfg=configs[type];if(!cfg)return;
    const modal=$('modal'),fields=$('formFields');
    $('modalTitle').textContent=(id?'Edit ':'Add ')+cfg.title;
    fields.innerHTML='<p class="hint">Preparing form…</p>';
    modal.classList.add('open');
    try{
      let item={};
      if(id){const {data,error}=await client.from(cfg.table).select('*').eq('id',id).single();if(error)throw error;item=data;}
      if(type==='products'){
        try{await ensureCategories();}
        catch(categoryError){console.error('Category list unavailable:',categoryError);categoriesCache=[];}
      }
      fields.innerHTML=cfg.fields.map(f=>inputFor(f,item[f[0]])).join('');
      const prior=modal.querySelector('.form-open-error');if(prior)prior.remove();
    }catch(error){
      fields.innerHTML='<p class="section-load-error" style="padding:12px;background:#fff1f2;color:#9f1239;border-radius:8px">Could not prepare this form: '+esc(error.message||'Unknown error')+'</p>';
    }
  }
  window.openForm=openForm;window.closeModal=()=>{$('modal').classList.remove('open');$('itemForm').reset();};
  window.editItem=(type,id)=>openForm(type,id);
  async function uploadFile(file){if(!file)return null;if(file.size>10*1024*1024)throw new Error('Each image must be 10 MB or smaller.');if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error('Only JPG, PNG or WebP images are allowed.');const path=Date.now()+'-'+Math.random().toString(36).slice(2,9)+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'-');const {error}=await client.storage.from('store-media').upload(path,file,{upsert:false,contentType:file.type});if(error)throw error;const {data}=client.storage.from('store-media').getPublicUrl(path);return data.publicUrl;}
  $('itemForm').addEventListener('submit',async e=>{
    e.preventDefault();const cfg=configs[activeType],form=e.currentTarget,payload={};
    try{
      for(const f of cfg.fields){const [key,label,type]=f,el=form.elements[key];if(type==='checkbox')payload[key]=el.checked;else if(type==='files'){const old=editingId?(await client.from(cfg.table).select('images').eq('id',editingId).single()).data?.images||[]:[];const uploaded=[];for(const file of Array.from(el.files||[])){const url=await uploadFile(file);if(url)uploaded.push(url);}payload[key]=old.concat(uploaded);}else if(type==='file'){if(el.files?.[0])payload[key]=await uploadFile(el.files[0]);else if(editingId){const old=(await client.from(cfg.table).select(key).eq('id',editingId).single()).data?.[key];if(old)payload[key]=old;}else if(f[3])throw new Error(label+' is required.');}else if(type==='number')payload[key]=el.value===''?null:Number(el.value);else if(type==='datetime')payload[key]=el.value?new Date(el.value).toISOString():null;else if(type==='category')payload[key]=el.value||null;else if(type==='select')payload[key]=el.value;else if(type==='text'||type==='textarea')payload[key]=el.value.trim()||null;}
      if(activeType==='products'){payload.sizes=String(form.elements.sizes.value||'').split(',').map(x=>x.trim()).filter(Boolean);payload.colors=String(form.elements.colors.value||'').split(',').map(x=>x.trim()).filter(Boolean);if(!payload.slug)payload.slug=slugify(payload.name);if(!payload.stock)payload.stock=0;if(!payload.price)payload.price=0;}
      if(activeType==='categories'&&!payload.slug)payload.slug=slugify(payload.name);
      if(activeType==='promotions'&&payload.code)payload.code=payload.code.toUpperCase();
      if(editingId){const {error}=await client.from(cfg.table).update(payload).eq('id',editingId);if(error)throw error;}else{const {error}=await client.from(cfg.table).insert(payload);if(error)throw error;}
      closeModal();await refreshDashboard();if(activeType==='products')loadProducts();if(activeType==='categories')loadCategories();if(activeType==='banners')loadBanners();if(activeType==='promotions')loadPromotions();
    }catch(err){alert('Could not save: '+err.message);}
  });
  window.deleteItem=async(type,id)=>{if(!confirm('Delete this record? This cannot be undone.'))return;const {error}=await client.from(configs[type].table).delete().eq('id',id);if(error){alert(error.message);return;}if(type==='products')loadProducts();if(type==='categories')loadCategories();if(type==='banners')loadBanners();if(type==='promotions')loadPromotions();refreshDashboard();};
})();
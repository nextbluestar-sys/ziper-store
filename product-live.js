(async function(){
 const db=window.supabase.createClient(window.ZIPER_SUPABASE_URL,window.ZIPER_SUPABASE_KEY);
 const sku=new URLSearchParams(location.search).get('sku');if(!sku)return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 try{
  const {data:p,error}=await db.from('products').select('*,categories(name)').eq('sku',sku).eq('is_active',true).maybeSingle();
  if(error||!p)return;
  const images=p.images||[],colors=p.colors||[],sizes=p.sizes||[];
  document.title=p.name+' | ZIPER';
  const photo=images[0]||'images/logo.jpg';
  const sizeOptions=sizes.length?sizes.map(s=>'<option value="'+esc(s)+'">'+esc(s)+'</option>').join(''):'<option value="One Size">One Size</option>';
  const colorOptions=colors.length?colors.map(s=>'<option>'+esc(s)+'</option>').join(''):'<option>Standard</option>';
  const price=Number(p.price||0).toLocaleString('en-IN');
  document.getElementById('productRoot').innerHTML='<article class="product"><div class="visual"><img id="liveProductImage" src="'+esc(photo)+'" alt="'+esc(p.name)+'"></div><div class="details"><span class="sku">SKU: '+esc(p.sku)+'</span><h1>'+esc(p.name)+'</h1><div class="category">'+esc(p.categories?.name||p.collection||'ZIPER Collection')+'</div><div class="price">₹'+price+'</div>'+(p.compare_at_price?'<div class="note"><s>₹'+Number(p.compare_at_price).toLocaleString('en-IN')+'</s></div>':'')+'<p class="description">'+esc(p.description||'Explore this ZIPER product.')+'</p><div class="field"><label for="colour">Colour</label><select class="select" id="colour">'+colorOptions+'</select></div><div class="field"><label for="size">'+(String(p.category_id||'').includes('footwear')?'Select size':'Size / fit')+'</label><select class="select" id="size">'+sizeOptions+'</select></div><div class="hint">'+(p.stock>0?'In stock: '+p.stock:'Please contact ZIPER to confirm availability')+'</div><div class="actions"><button class="btn primary" id="liveAddCart">Add to Cart</button><a class="btn secondary" href="index.html" style="text-decoration:none">Continue shopping</a></div></div></article>';
  document.getElementById('specs').innerHTML=[['Product name',p.name],['SKU',p.sku],['Category',p.categories?.name||'—'],['Audience',p.audience],['Colours',colors.join(', ')||'Standard'],['Sizes',sizes.join(', ')||'One Size'],['Stock',p.stock],['Listed price','₹'+price]].map(x=>'<div class="spec"><span class="muted">'+esc(x[0])+'</span><strong>'+esc(x[1])+'</strong></div>').join('');
  document.getElementById('liveAddCart').addEventListener('click',()=>{const cart=JSON.parse(localStorage.getItem('ziper-cart')||'[]');const item=cart.find(x=>x.sku===p.sku);if(item)item.qty++;else cart.push({sku:p.sku,qty:1,size:document.getElementById('size').value,color:document.getElementById('colour').value});localStorage.setItem('ziper-cart',JSON.stringify(cart));alert('Added to your cart.');});
 }catch(e){console.warn('Could not load live product details',e);}
})();
(function(){
const $=id=>document.getElementById(id),collection=document.body.dataset.collection||'regular',isGenz=collection==='genz';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>'₹'+Number(v||0).toLocaleString('en-IN',{maximumFractionDigits:0});
const db=window.supabase.createClient(window.ZIPER_SUPABASE_URL,window.ZIPER_SUPABASE_KEY);
let products=[],categories=[],offers=[],activeCategory='All',wishlist=JSON.parse(localStorage.getItem('ziper-wishlist')||'[]'),cart=JSON.parse(localStorage.getItem('ziper-cart')||'[]'),quickProduct=null;
function inCollection(p){const c=String(p.collection||'both').toLowerCase();return c==='both'||c==='all'||c===collection;}
function imgSrc(p){return p.images&&p.images[0]?p.images[0]:'images/logo.jpg';}
function cartCount(){$('cartCount').textContent=cart.reduce((n,x)=>n+Number(x.qty||0),0);}
function renderCategories(){
 const names=['All',...categories.map(c=>c.name)];
 $('categoryStrip').innerHTML=names.map(n=>'<button class="category-chip '+(activeCategory===n?'active':'')+'" data-category="'+esc(n)+'">'+esc(n)+'</button>').join('');
}
function renderProducts(){
 const q=$('searchInput').value.trim().toLowerCase();
 const list=products.filter(p=>(activeCategory==='All'||p.categories?.name===activeCategory)&&(!q||(p.name+' '+p.sku+' '+(p.categories?.name||'')+' '+(p.description||'')).toLowerCase().includes(q)));
 $('resultCount').textContent=list.length+' '+(list.length===1?'product':'products');
 $('productGrid').innerHTML=list.length?list.map(p=>{
  const stock=Number(p.stock||0),sold=stock<1;
  return '<article class="product-card"><div class="product-media"><img src="'+esc(imgSrc(p))+'" alt="'+esc(p.name)+'" loading="lazy" onerror="this.src=\'images/logo.jpg\'"><span class="product-tag">'+(p.is_featured?'Featured':sold?'Coming soon':esc(p.audience||'ZIPER'))+'</span><button class="wish '+(wishlist.includes(p.sku)?'on':'')+'" data-wish="'+esc(p.sku)+'" aria-label="Toggle wishlist">'+(wishlist.includes(p.sku)?'♥':'♡')+'</button></div><div class="product-info"><div class="product-meta"><span>'+esc(p.categories?.name||'ZIPER collection')+'</span><span>'+esc(p.sku)+'</span></div><h3>'+esc(p.name)+'</h3><div class="product-price">'+money(p.price)+(p.compare_at_price?'<span class="compare">'+money(p.compare_at_price)+'</span>':'')+'</div><div class="stock-note">'+(sold?'Availability to be confirmed':'In stock · '+stock+' available')+'</div><div class="product-actions"><button data-quick="'+esc(p.sku)+'">View details</button><button class="secondary" data-add="'+esc(p.sku)+'" '+(sold?'disabled':'')+'>Add to bag</button></div></div></article>';
 }).join(''):'<div class="empty-state"><div class="symbol">Z</div><h3>Curating the next drop.</h3><p>There are no published products in this collection yet. New ZIPER styles will appear here as soon as they are approved in the store admin.</p></div>';
}
function renderOffers(){
 if(!offers.length){$('offerList').innerHTML='<div class="offer-card"><b>THE ZIPER EDIT</b><span>Discover the latest collection and signature essentials.</span></div><div class="offer-card"><b>MADE TO MOVE</b><span>Premium everyday style, selected with care.</span></div>';return;}
 $('offerList').innerHTML=offers.map(o=>'<div class="offer-card"><b>'+esc(o.title)+'</b><span>'+(o.discount_type==='percentage'?esc(o.discount_value)+'% off':'Save '+money(o.discount_value))+(o.code?' · Use '+esc(o.code):'')+'</span></div>').join('');
}
function renderCart(){
 const lines=cart.map(item=>{const p=products.find(x=>x.sku===item.sku);if(!p)return '';return '<div class="cart-line"><img src="'+esc(imgSrc(p))+'" alt=""><div><b>'+esc(p.name)+'</b><small>'+esc(p.sku)+' · '+money(p.price)+' · Qty '+Number(item.qty)+'</small><button data-remove="'+esc(p.sku)+'">Remove</button></div><strong>'+money(Number(p.price)*Number(item.qty))+'</strong></div>';}).join('');
 $('cartItems').innerHTML=lines||'<div class="empty-state"><h3>Your bag is waiting.</h3><p>Add a few favourites and they will be saved here on this device.</p></div>';
 const total=cart.reduce((sum,item)=>{const p=products.find(x=>x.sku===item.sku);return sum+(p?Number(p.price)*Number(item.qty):0)},0);
 $('cartTotal').innerHTML=cart.length?'<div class="cart-total"><span>Estimated total</span><span>'+money(total)+'</span></div><p class="drawer-note">This is a saved shopping bag preview. Online checkout and payment are not connected yet.</p>':'';
}
function openQuick(sku){
 const p=products.find(x=>x.sku===sku);if(!p)return;quickProduct=p;
 const images=(p.images||[]);$('quickImage').src=imgSrc(p);$('quickImage').alt=p.name;
 $('quickDetail').innerHTML='<span class="kicker">'+esc(p.sku)+'</span><h2>'+esc(p.name)+'</h2><strong>'+money(p.price)+'</strong><p>'+esc(p.description||'A selected ZIPER style. Contact the store for additional product information.')+'</p><label>Size / fit</label><select id="quickSize">'+(p.sizes||[]).map(x=>'<option>'+esc(x)+'</option>').join('')+'<option value="" '+(!(p.sizes||[]).length?'selected':'')+'>Standard / confirm with store</option></select><label>Colour</label><select id="quickColor">'+(p.colors||[]).map(x=>'<option>'+esc(x)+'</option>').join('')+'<option value="" '+(!(p.colors||[]).length?'selected':'')+'>Standard</option></select><button class="btn btn-gold" id="quickAdd" '+(Number(p.stock||0)<1?'disabled':'')+'>Add to bag</button>';
 $('quickView').classList.add('open');
 $('quickAdd').addEventListener('click',()=>addToCart(p.sku,$('quickSize').value,$('quickColor').value));
}
function addToCart(sku,size='',color=''){
 const p=products.find(x=>x.sku===sku);if(!p||Number(p.stock||0)<1)return;
 const line=cart.find(x=>x.sku===sku&&x.size===size&&x.color===color);
 if(line)line.qty=Math.min(Number(p.stock),Number(line.qty)+1);else cart.push({sku,qty:1,size,color});
 localStorage.setItem('ziper-cart',JSON.stringify(cart));cartCount();renderCart();$('cartDrawer').classList.add('open');$('quickView').classList.remove('open');
}
function toggleWish(sku){wishlist=wishlist.includes(sku)?wishlist.filter(x=>x!==sku):wishlist.concat(sku);localStorage.setItem('ziper-wishlist',JSON.stringify(wishlist));renderProducts();}
function closeLayers(){['cartDrawer','quickView'].forEach(id=>$(id).classList.remove('open'));}
document.addEventListener('click',e=>{
 const cat=e.target.closest('[data-category]');if(cat){activeCategory=cat.dataset.category;renderCategories();renderProducts();}
 const wish=e.target.closest('[data-wish]');if(wish)toggleWish(wish.dataset.wish);
 const quick=e.target.closest('[data-quick]');if(quick)openQuick(quick.dataset.quick);
 const add=e.target.closest('[data-add]');if(add)addToCart(add.dataset.add);
 const remove=e.target.closest('[data-remove]');if(remove){cart=cart.filter(x=>x.sku!==remove.dataset.remove);localStorage.setItem('ziper-cart',JSON.stringify(cart));cartCount();renderCart();}
 if(e.target.closest('[data-close]'))closeLayers();
 if(e.target.classList.contains('overlay'))closeLayers();
});
$('searchInput').addEventListener('input',renderProducts);
$('cartButton').addEventListener('click',()=>{$('cartDrawer').classList.add('open');renderCart();});
$('mobileMenu').addEventListener('click',()=>$('navLinks').classList.toggle('open'));
$('year').textContent=new Date().getFullYear();cartCount();
async function init(){
 try{
  const [p,c,o,b,s]=await Promise.all([
   db.from('products').select('*,categories(name)').eq('is_active',true).order('created_at',{ascending:false}),
   db.from('categories').select('id,name,sort_order').eq('is_active',true).order('sort_order'),
   db.from('promotions').select('title,discount_type,discount_value,code,starts_at,ends_at').eq('is_active',true).order('created_at',{ascending:false}),
   db.from('banners').select('title,image_url,mobile_image_url,link_url,placement').eq('is_active',true).order('sort_order'),
   db.from('store_settings').select('key,value').eq('is_public',true)
  ]);
  if(p.error)throw p.error;
  products=(p.data||[]).filter(inCollection);
  categories=c.data||[];offers=(o.data||[]).filter(x=>(!x.starts_at||new Date(x.starts_at)<=new Date())&&(!x.ends_at||new Date(x.ends_at)>new Date()));
  const placement=isGenz?'home_genz':'home_regular',banner=(b.data||[]).find(x=>x.placement===placement);
  if(banner){$('heroImage').src=banner.image_url;if(banner.mobile_image_url)$('heroImage').srcset=banner.mobile_image_url+' 700w, '+banner.image_url+' 1200w';if(banner.link_url)$('heroCta').href=banner.link_url;}
  const settings={};(s.data||[]).forEach(x=>settings[x.key]=x.value);
  if(settings.store_name)$('storeName').textContent=settings.store_name;
  if(settings.shipping_message)$('shippingMessage').textContent=settings.shipping_message;
  if(settings.about_text)$('aboutText').textContent=settings.about_text;
  if(settings.support_email){$('supportEmail').textContent=settings.support_email;$('supportEmail').href='mailto:'+settings.support_email;}
  if(settings.footer_text)$('footerText').textContent=settings.footer_text;
  renderCategories();renderProducts();renderOffers();renderCart();
 }catch(err){
  console.error('ZIPER storefront could not load live data:',err);
  $('productGrid').innerHTML='<div class="empty-state"><div class="symbol">Z</div><h3>We will be right back.</h3><p>The live collection could not be reached. Please refresh in a moment.</p></div>';
 }
}
init();
})();
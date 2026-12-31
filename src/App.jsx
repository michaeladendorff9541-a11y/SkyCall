import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Plus, Search, LogOut, MapPin, Image as ImageIcon, Check, Trash2, ExternalLink, X, ShoppingBag, Users, Pencil, LoaderCircle } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './supabase';

const blank = { name:'', description:'', price:'', product_url:'', image_url:'', category:'Wishlist', store_location:'', status:'wanted' };
const countries = {
  IN: { name:'India', locale:'en-IN', currency:'INR', symbol:'₹', fractionDigits:0 },
  AU: { name:'Australia', locale:'en-AU', currency:'AUD', symbol:'A$', fractionDigits:2 },
  ZA: { name:'South Africa', locale:'en-ZA', currency:'ZAR', symbol:'R', fractionDigits:2 },
};
const money = (n, country) => {
  if (n === '' || n == null) return '';
  const {locale,currency,fractionDigits} = countries[country] || countries.IN;
  return new Intl.NumberFormat(locale,{style:'currency',currency,maximumFractionDigits:fractionDigits}).format(Number(n));
};

export default function App() {
  const [session,setSession] = useState(null);
  const [loading,setLoading] = useState(true);
  const [email,setEmail] = useState('');
  const [password,setPassword] = useState('');
  const [mode,setMode] = useState('signin');
  const [authBusy,setAuthBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [wishlist,setWishlist] = useState(null);
  const [products,setProducts] = useState([]);
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState('all');
  const [showForm,setShowForm] = useState(false);
  const [editing,setEditing] = useState(null);
  const [form,setForm] = useState(blank);
  const [saving,setSaving] = useState(false);
  const [invite,setInvite] = useState('');
  const [inviteBusy,setInviteBusy] = useState(false);
  const [country,setCountry] = useState(() => localStorage.getItem('skycall-country') || 'IN');

  function changeCountry(event) {
    const selected = event.target.value;
    setCountry(selected);
    localStorage.setItem('skycall-country', selected);
  }

  useEffect(() => {
    if (!isSupabaseConfigured) { setLoading(false); return; }
    supabase.auth.getSession().then(({data}) => { setSession(data.session); setLoading(false); });
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,s) => { setSession(s); });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session) loadWishlist(); else { setWishlist(null); setProducts([]); } }, [session]);

  async function loadWishlist() {
    setLoading(true); setNotice('');
    const {data: memberships,error} = await supabase
      .from('wishlist_members')
      .select('wishlist_id')
      .eq('user_id',session.user.id)
      .order('created_at',{ascending:false})
      .limit(1);
    if (error) {
      setNotice(`SkyCall database error: ${error.message}`);
      setLoading(false);
      return;
    }
    if (!memberships?.length) {
      const {data:w,error:werr} = await supabase.from('wishlists').insert({name:'Our Wishlist',created_by:session.user.id}).select().single();
      if (werr) { setNotice(werr.message); setLoading(false); return; }
      const {error:merr} = await supabase.from('wishlist_members').insert({wishlist_id:w.id,user_id:session.user.id,role:'owner'});
      if (merr) { setNotice(merr.message); setLoading(false); return; }
      setWishlist(w);
    } else {
      const membership=memberships[0];
      const {data:w,error:werr}=await supabase.from('wishlists').select('id,name').eq('id',membership.wishlist_id).single();
      if (werr) setNotice(werr.message);
      setWishlist(w || {id:membership.wishlist_id,name:'Our Wishlist'});
    }
    const wid = memberships?.[0]?.wishlist_id || (await supabase.from('wishlist_members').select('wishlist_id').eq('user_id',session.user.id).limit(1).single()).data?.wishlist_id;
    if (wid) {
      const {data,error:pErr}=await supabase.from('products').select('*').eq('wishlist_id',wid).order('created_at',{ascending:false});
      if (pErr) setNotice(pErr.message); else setProducts(data||[]);
    }
    setLoading(false);
  }

  async function authenticate(e) {
    e.preventDefault(); setAuthBusy(true); setNotice('');
    const result = mode==='signup'
      ? await supabase.auth.signUp({email,password,options:{emailRedirectTo:`${window.location.origin}${import.meta.env.BASE_URL}`}})
      : await supabase.auth.signInWithPassword({email,password});
    if (result.error) setNotice(result.error.message);
    else if (mode==='signup' && !result.data.session) setNotice('Check your email to confirm your account, then sign in.');
    setAuthBusy(false);
  }

  function openNew() { setEditing(null); setForm(blank); setShowForm(true); }
  function openEdit(p) { setEditing(p); setForm({...blank,...p,price:p.price ?? ''}); setShowForm(true); }
  async function saveProduct(e) {
    e.preventDefault(); if (!wishlist) return;
    setSaving(true); setNotice('');
    const payload={...form,wishlist_id:wishlist.id,created_by:session.user.id,price:form.price===''?null:Number(form.price)};
    const result=editing
      ? await supabase.from('products').update(payload).eq('id',editing.id).select().single()
      : await supabase.from('products').insert(payload).select().single();
    if (result.error) setNotice(result.error.message);
    else { setProducts(old=>editing?old.map(p=>p.id===editing.id?result.data:p):[result.data,...old]); setShowForm(false); }
    setSaving(false);
  }
  async function deleteProduct(id) {
    if (!confirm('Remove this item from the shared wishlist?')) return;
    const {error}=await supabase.from('products').delete().eq('id',id);
    if (error) setNotice(error.message); else setProducts(old=>old.filter(p=>p.id!==id));
  }
  async function toggleBought(p) {
    const status=p.status==='purchased'?'wanted':'purchased';
    const {data,error}=await supabase.from('products').update({status}).eq('id',p.id).select().single();
    if(error) setNotice(error.message); else setProducts(old=>old.map(x=>x.id===p.id?data:x));
  }
  async function joinShared(e) {
    e.preventDefault(); setInviteBusy(true); setNotice('');
    const {data,error}=await supabase.rpc('join_wishlist_with_code',{invite_code:invite.trim().toUpperCase()});
    if(error) setNotice(error.message); else { setNotice('You joined the shared wishlist.'); setInvite(''); await loadWishlist(); }
    setInviteBusy(false);
  }
  async function makeInvite() {
    setInviteBusy(true); setNotice('');
    const {data,error}=await supabase.rpc('create_wishlist_invite');
    if(error) setNotice(error.message);
    else {
      try { await navigator.clipboard.writeText(data); setNotice('Invite code copied: '+data); }
      catch { setNotice('Your invite code is: '+data+' — copy it and send it to the other person.'); }
    }
    setInviteBusy(false);
  }
  const visible=useMemo(()=>products.filter(p=>{
    const match=(p.name+' '+(p.description||'')+' '+(p.category||'')).toLowerCase().includes(query.toLowerCase());
    return match && (filter==='all'||p.status===filter);
  }),[products,query,filter]);

  if (loading) return <div className="loading"><div className="brand-mark"><Heart size={22}/></div><span>Preparing your little place…</span></div>;
  if (!isSupabaseConfigured) return <Setup />;
  if (!session) return <main className="auth-shell"><div className="auth-card"><Brand/><p className="eyebrow">A SHARED LITTLE SPACE</p><h1>{mode==='signin'?'Welcome back':'Make it yours'}</h1><p className="muted">A little place for all I want.</p><form onSubmit={authenticate} className="stack"><label>Email address<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label><label>Password<input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/></label><button className="primary" disabled={authBusy}>{authBusy?<LoaderCircle className="spin"/>:null}{mode==='signin'?'Sign in':'Create account'}</button></form><p className="switch">{mode==='signin'?'New to SkyCall?':'Already have an account?'} <button className="text-button" onClick={()=>{setMode(mode==='signin'?'signup':'signin');setNotice('');}}>{mode==='signin'?'Create an account':'Sign in'}</button></p>{notice&&<p className="notice">{notice}</p>}<p className="fine">Private by design · Made to be shared</p></div></main>;

  return <div className="app-shell">
    <header className="topbar"><Brand/><div className="top-actions"><label className="country-picker"><span className="sr-only">Your country and currency</span><select aria-label="Your country and currency" value={country} onChange={changeCountry}>{Object.entries(countries).map(([code,item])=><option key={code} value={code}>{item.name} · {item.currency}</option>)}</select></label><span className="user-email">{session.user.email}</span><button className="icon-button" title="Sign out" onClick={()=>supabase.auth.signOut()}><LogOut size={18}/></button></div></header>
    <main className="main-content">
      <section className="welcome"><div><p className="eyebrow">YOUR SHARED SPACE</p><h1>{wishlist?.name||'Our Wishlist'}<Heart className="heading-heart" size={25}/></h1><p className="muted">A little place for all I want.</p></div><button className="invite-button" onClick={makeInvite} disabled={inviteBusy}><Users size={17}/> {inviteBusy?'Creating…':'Invite her'}</button></section>
      {notice&&<div className="notice banner">{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
      <section className="toolbar"><div className="searchbox"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find something lovely…"/></div><button className="primary add-button" onClick={openNew}><Plus size={18}/> Add a product</button></section>
      <div className="filters">{[['all','Everything'],['wanted','Still wanted'],['purchased','Found & bought']].map(([v,label])=><button key={v} className={filter===v?'filter active':'filter'} onClick={()=>setFilter(v)}>{label}</button>)}</div>
      {visible.length===0?<div className="empty"><div className="empty-icon"><ShoppingBag size={25}/></div><h2>{products.length?'Nothing found':'A little room for lovely things'}</h2><p>{products.length?'Try another search or filter.':'Add the first thing to your shared wishlist.'}</p><button className="primary" onClick={openNew}><Plus size={17}/> Add a product</button></div>:<div className="product-grid">{visible.map(p=><article className={'product-card '+(p.status==='purchased'?'is-bought':'')} key={p.id}><div className="product-image">{p.image_url?<img src={p.image_url} alt={p.name} onError={e=>e.currentTarget.style.display='none'}/>:<div className="image-placeholder"><ImageIcon size={25}/></div>}<button className="round-action edit" onClick={()=>openEdit(p)} title="Edit"><Pencil size={15}/></button></div><div className="product-info"><div className="card-top"><span className="category">{p.category||'Wishlist'}</span>{p.status==='purchased'&&<span className="bought"><Check size={12}/> Bought</span>}</div><h3>{p.name}</h3>{p.description&&<p className="description">{p.description}</p>}{p.price!=null&&<p className="price">{money(p.price,country)}</p>}<div className="product-meta">{p.store_location&&<span><MapPin size={13}/>{p.store_location}</span>}{p.product_url&&<a href={p.product_url} target="_blank" rel="noreferrer">View item <ExternalLink size={12}/></a>}</div><div className="card-actions"><button className="soft-button" onClick={()=>toggleBought(p)}>{p.status==='purchased'?'Still want it':'Mark as bought'}</button><button className="icon-button subtle" onClick={()=>deleteProduct(p.id)} title="Delete"><Trash2 size={16}/></button></div></div></article>)}</div>}
      <section className="join-panel"><div><p className="eyebrow">ALREADY HAVE AN INVITE?</p><h3>Join your shared wishlist</h3><p className="muted">Enter the code shared with you to see the same list.</p></div><form onSubmit={joinShared}><input value={invite} onChange={e=>setInvite(e.target.value)} placeholder="Invite code" required/><button className="secondary" disabled={inviteBusy}>{inviteBusy?'Joining…':'Join wishlist'}</button></form></section>
      <footer>SkyCall <span>·</span> A little place for all I want.</footer>
    </main>
    {showForm&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setShowForm(false)}}><section className="modal"><div className="modal-head"><div><p className="eyebrow">{editing?'MAKE A CHANGE':'SAVE SOMETHING LOVELY'}</p><h2>{editing?'Edit product':'Add to the wishlist'}</h2></div><button className="icon-button" onClick={()=>setShowForm(false)}><X/></button></div><form onSubmit={saveProduct} className="form-grid"><label className="full">Product name *<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="What caught your eye?"/></label><label className="full">Description<textarea value={form.description||''} onChange={e=>setForm({...form,description:e.target.value})} placeholder="A few details…"/></label><label>Price ({countries[country].symbol})<input type="number" min="0" step={country==='IN'?'1':'0.01'} value={form.price??''} onChange={e=>setForm({...form,price:e.target.value})} placeholder="0"/></label><label>Category<input value={form.category||''} onChange={e=>setForm({...form,category:e.target.value})} placeholder="Fashion, home…"/></label><label className="full">Product image URL<input type="url" value={form.image_url||''} onChange={e=>setForm({...form,image_url:e.target.value})} placeholder="https://…"/></label><label className="full">Shopping link<input type="url" value={form.product_url||''} onChange={e=>setForm({...form,product_url:e.target.value})} placeholder="https://…"/></label><label className="full">Store / location<input value={form.store_location||''} onChange={e=>setForm({...form,store_location:e.target.value})} placeholder={`Store name or city in ${countries[country].name}`}/></label><label>Status<select value={form.status||'wanted'} onChange={e=>setForm({...form,status:e.target.value})}><option value="wanted">Still wanted</option><option value="purchased">Bought</option></select></label><div className="form-footer full"><button type="button" className="secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary" disabled={saving}>{saving?'Saving…':'Save product'}</button></div></form></section></div>}
  </div>;
}

function Brand(){return <div className="brand"><span className="brand-mark"><Heart size={19} strokeWidth={1.7}/></span><span>skycall</span></div>}
function Setup(){return <main className="auth-shell"><div className="auth-card"><Brand/><p className="eyebrow">ONE LAST CONNECTION</p><h1>Connect SkyCall</h1><p className="muted">Add your Supabase project details to the local <code>.env</code> file, then restart the app.</p><p className="notice">The project code is ready. Follow the README and run the SQL setup before signing in.</p></div></main>}

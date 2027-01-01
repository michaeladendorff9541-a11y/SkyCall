import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, CalendarDays, Check, Clapperboard, Compass, ExternalLink, Gamepad2, MapPin, Package, Plus, RefreshCw, Search, Ticket, Trash2, X } from 'lucide-react';
import { supabase } from './supabase';
import { DISCOVER_CATEGORIES, DISCOVER_STATUSES, filterDiscoverItems, validateDiscoverItem } from './discover';

const EMPTY_FORM = {
  title: '',
  item_type: 'product',
  description: '',
  source_url: '',
  release_date: '',
  availability_state: 'unknown',
  availability_note: '',
  country_code: 'ZA',
};

const CATEGORY_META = {
  product: { label: 'Products', icon: Package },
  book: { label: 'Books', icon: BookOpen },
  movie: { label: 'Movies', icon: Clapperboard },
  series: { label: 'Series', icon: Clapperboard },
  game: { label: 'Games', icon: Gamepad2 },
  event: { label: 'Events', icon: Ticket },
  place: { label: 'Places', icon: MapPin },
  other: { label: 'Other', icon: Compass },
};

const STATUS_LABELS = {
  unknown: 'Not checked',
  upcoming: 'Coming soon',
  available: 'Available',
  unavailable: 'Not available',
  delayed: 'Delayed',
};

const COUNTRIES = [
  { code: 'ZA', label: 'South Africa' },
  { code: 'AU', label: 'Australia' },
  { code: 'IN', label: 'India' },
];

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value + 'T00:00:00');
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function Discover({ session, countryCode = 'ZA', onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, country_code: countryCode });
  const [notice, setNotice] = useState('');
  const [errors, setErrors] = useState({});

  const loadItems = useCallback(async () => {
    if (!session?.user?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('skycall_discover_items')
        .select('id,owner_id,title,item_type,description,source_url,release_date,availability_state,availability_note,country_code,created_at,updated_at')
        .eq('owner_id', session.user.id)
        .order('updated_at', { ascending: false });
      if (error) throw error;
      setItems(data || []);
      setNotice('');
    } catch (error) {
      setNotice(error.message || 'Could not load your Discover items.');
    } finally {
      setLoading(false);
    }
  }, [session?.user?.id]);

  useEffect(() => { loadItems(); }, [loadItems]);

  const visibleItems = useMemo(
    () => filterDiscoverItems(items, query, category),
    [items, query, category]
  );

  function openNew() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, country_code: countryCode });
    setErrors({});
    setEditorOpen(true);
  }

  function openEdit(item) {
    setEditingId(item.id);
    setForm({
      title: item.title || '',
      item_type: item.item_type || 'other',
      description: item.description || '',
      source_url: item.source_url || '',
      release_date: item.release_date || '',
      availability_state: item.availability_state || 'unknown',
      availability_note: item.availability_note || '',
      country_code: item.country_code || countryCode,
    });
    setErrors({});
    setEditorOpen(true);
  }

  async function saveItem(event) {
    event.preventDefault();
    if (saving) return;
    const checked = validateDiscoverItem(form);
    setErrors(checked.errors);
    if (!checked.valid) return;

    setSaving(true);
    setNotice('');
    try {
      const payload = { ...checked.value, owner_id: session.user.id };
      const result = editingId
        ? await supabase.from('skycall_discover_items').update(payload).eq('id', editingId).eq('owner_id', session.user.id).select('id').single()
        : await supabase.from('skycall_discover_items').insert(payload).select('id').single();
      if (result.error) throw result.error;
      setEditorOpen(false);
      setNotice(editingId ? 'Your Discover item was updated.' : 'Added to your private Discover list.');
      await loadItems();
    } catch (error) {
      setNotice(error.message || 'Could not save this item.');
    } finally {
      setSaving(false);
    }
  }

  async function removeItem(id) {
    if (deleting) return;
    setDeleting(id);
    setNotice('');
    try {
      const { error } = await supabase.from('skycall_discover_items')
        .delete().eq('id', id).eq('owner_id', session.user.id);
      if (error) throw error;
      setItems(current => current.filter(item => item.id !== id));
      setNotice('Removed from your Discover list.');
    } catch (error) {
      setNotice(error.message || 'Could not remove this item.');
    } finally {
      setDeleting('');
    }
  }

  return <div className="discover-overlay" role="dialog" aria-modal="true" aria-label="SkyCall Discover">
    <section className="discover-window">
      <header className="discover-header">
        <button className="icon-button" onClick={onClose} aria-label="Back to SkyCall"><ArrowLeft size={19}/></button>
        <div className="discover-heading"><span className="discover-mark"><Compass size={19}/></span><div><p className="eyebrow">SAVE IT · KEEP TRACK · FIND IT</p><h2>Discover</h2></div></div>
        <button className="primary discover-add" onClick={openNew}><Plus size={16}/> Add item</button>
      </header>

      <main className="discover-content">
        <section className="discover-intro">
          <div><p className="eyebrow">YOUR PERSONAL COLLECTION</p><h1>Keep an eye on things you love.</h1><p>Save products, books, movies, games, events and places in one private space.</p></div>
          <span className="discover-intro-icon"><Compass size={30}/></span>
        </section>

        <div className="discover-search-row">
          <label className="discover-search"><Search size={17}/><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your saved items…" aria-label="Search saved Discover items"/></label>
          <button className="secondary" onClick={loadItems} disabled={loading}><RefreshCw size={15}/> Refresh</button>
        </div>

        <nav className="discover-categories" aria-label="Filter Discover items">
          <button className={category === 'all' ? 'active' : ''} onClick={() => setCategory('all')}>Everything</button>
          {DISCOVER_CATEGORIES.map(value => <button key={value} className={category === value ? 'active' : ''} onClick={() => setCategory(value)}>{CATEGORY_META[value].label}</button>)}
        </nav>

        {notice && <p className="discover-notice" role="status">{notice}</p>}
        <section className="discover-grid" aria-live="polite" aria-busy={loading}>
          {loading ? <p className="discover-empty">Loading your saved items…</p> :
            visibleItems.length === 0 ? <div className="discover-empty"><Compass size={28}/><h3>{items.length ? 'Nothing matches that search' : 'Your Discover list starts here'}</h3><p>{items.length ? 'Try another category or search term.' : 'Save something you want to find, watch, read, play or experience.'}</p><button className="primary" onClick={openNew}><Plus size={16}/> Add your first item</button></div> :
            visibleItems.map(item => {
              const meta = CATEGORY_META[item.item_type] || CATEGORY_META.other;
              const Icon = meta.icon;
              return <article className="discover-card" key={item.id}>
                <div className="discover-card-top"><span className="discover-category-icon"><Icon size={19}/></span><span className={'discover-status status-' + item.availability_state}>{STATUS_LABELS[item.availability_state] || STATUS_LABELS.unknown}</span></div>
                <p className="discover-type">{meta.label}</p>
                <h3>{item.title}</h3>
                {item.description && <p className="discover-description">{item.description}</p>}
                {item.release_date && <p className="discover-detail"><CalendarDays size={14}/> {formatDate(item.release_date)}</p>}
                {item.availability_note && <p className="discover-availability-note">{item.availability_note}</p>}
                {item.source_url && <a className="discover-source" href={item.source_url} target="_blank" rel="noopener noreferrer nofollow">Open saved source <ExternalLink size={13}/></a>}
                <div className="discover-card-footer"><span>{item.country_code || 'Global'}</span><div><button className="icon-button" onClick={() => openEdit(item)} aria-label={'Edit ' + item.title}><RefreshCw size={15}/></button><button className="icon-button" onClick={() => removeItem(item.id)} disabled={deleting === item.id} aria-label={'Remove ' + item.title}><Trash2 size={15}/></button></div></div>
              </article>;
            })}
        </section>

        <aside className="discover-transparency"><strong>Availability information</strong><p>Saved dates and availability are currently user-maintained. Live cinema, streaming, retailer, bookstore and event-provider checks are not connected yet, so SkyCall won't claim something is available until a verified source is integrated.</p></aside>
      </main>

      {editorOpen && <div className="modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setEditorOpen(false); }}>
        <section className="modal discover-editor" role="dialog" aria-modal="true" aria-labelledby="discover-editor-title">
          <div className="modal-head"><div><p className="eyebrow">YOUR PRIVATE COLLECTION</p><h2 id="discover-editor-title">{editingId ? 'Edit saved item' : 'Add to Discover'}</h2></div><button className="icon-button" onClick={() => setEditorOpen(false)} aria-label="Close editor"><X size={18}/></button></div>
          <form className="discover-form" onSubmit={saveItem}>
            <label className="full">Name *<input required maxLength={160} value={form.title} onChange={event => setForm(current => ({ ...current, title: event.target.value }))} placeholder="What would you like to keep track of?"/></label>
            {errors.title && <p className="discover-field-error">{errors.title}</p>}
            <label>Category<select value={form.item_type} onChange={event => setForm(current => ({ ...current, item_type: event.target.value }))}>{DISCOVER_CATEGORIES.map(value => <option key={value} value={value}>{CATEGORY_META[value].label}</option>)}</select></label>
            <label>Country<select value={form.country_code} onChange={event => setForm(current => ({ ...current, country_code: event.target.value }))}>{COUNTRIES.map(value => <option key={value.code} value={value.code}>{value.label}</option>)}</select></label>
            <label className="full">Details<textarea rows={3} maxLength={2000} value={form.description} onChange={event => setForm(current => ({ ...current, description: event.target.value }))} placeholder="Edition, model, season, venue or other details…"/></label>
            <label className="full">Saved link<input type="url" value={form.source_url} onChange={event => setForm(current => ({ ...current, source_url: event.target.value }))} placeholder="https://…"/></label>
            {errors.source_url && <p className="discover-field-error">{errors.source_url}</p>}
            <label>Release / event date<input type="date" value={form.release_date} onChange={event => setForm(current => ({ ...current, release_date: event.target.value }))}/></label>
            <label>Availability<select value={form.availability_state} onChange={event => setForm(current => ({ ...current, availability_state: event.target.value }))}>{DISCOVER_STATUSES.map(value => <option key={value} value={value}>{STATUS_LABELS[value]}</option>)}</select></label>
            <label className="full">Availability note<textarea rows={2} maxLength={500} value={form.availability_note} onChange={event => setForm(current => ({ ...current, availability_note: event.target.value }))} placeholder="Where did you check? Add a store, platform or other note…"/></label>
            <p className="discover-form-note">This item is private to your account. Automatic provider checks and alerts will be added only after reliable data sources are verified.</p>
            <div className="form-footer full"><button type="button" className="secondary" onClick={() => setEditorOpen(false)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save item'}</button></div>
          </form>
        </section>
      </div>}
    </section>
  </div>;
}

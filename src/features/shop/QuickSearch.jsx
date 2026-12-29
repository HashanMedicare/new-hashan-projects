import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { products } from '../../data/products';
import { getMergedCatalogList, useLiveCatalogState } from '../../services/liveCatalog';

export default function QuickSearch() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { liveMap, liveStatus } = useLiveCatalogState();
  const allItems = getMergedCatalogList(products, liveMap, liveStatus);
  const clean = (s) => s.toLowerCase().replace(/[\s-]+/g, '');
  const results = allItems.filter((p) => clean(p.name).includes(clean(q))).slice(0, 5);
  const close = () => {
    setOpen(false);
    setQ('');
  };
  return (
    <form
      role="search"
      className="relative hidden max-w-xl flex-1 lg:block"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        navigate('/products?q=' + encodeURIComponent(q.trim()));
        close();
      }}
    >
      <div className="flex rounded-xl border border-slate-300 bg-surface focus-within:border-blue-600">
        <input
          type="search"
          aria-label="Search products"
          className="min-w-0 flex-1 rounded-l-xl px-4 py-3 text-sm"
          placeholder={'Search ' + allItems.length + ' components, from sensors to ESP32'}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
        <button className="rounded-r-xl bg-electric-700 px-5 text-white" aria-label="Find parts">
          <Search size={19} />
        </button>
      </div>
      {open && q.trim() && (
        <div className="absolute top-full mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
          {results.map((p) => (
            <Link
              key={p.id}
              className="flex items-center gap-3 rounded-lg p-2 text-sm hover:bg-blue-50"
              to={'/products/' + p.slug}
              onClick={close}
            >
              <img className="size-10 object-contain" src={p.image} alt="" />
              <strong className="flex-1">{p.name}</strong>
              {p.formattedPrice}
            </Link>
          ))}
          {!results.length && <p className="p-3 text-sm">No matching parts. Try another name.</p>}
          <button className="p-2 text-sm font-semibold text-electric-700">View search results →</button>
        </div>
      )}
    </form>
  );
}

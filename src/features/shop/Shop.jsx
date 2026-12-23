import { createContext, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Scale, ShoppingCart, Check } from 'lucide-react';
import { catalogue, empty, limit, restore, storageKey, update, maxQuantity } from './store';
import './shop.css';

const Shop = createContext(null);
export const useShop = () => useContext(Shop);

function read() {
  try {
    return restore(localStorage.getItem(storageKey));
  } catch {
    return empty;
  }
}

export function ShopProvider({ children }) {
  const [state, setState] = useState(read);
  const [notice, setNotice] = useState('');
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    function sync(e) {
      if (e.key === storageKey || e.key === null) setState(read());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 3200);
    return () => clearTimeout(timer);
  }, [notice]);
  function save(next, message) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setTemporary(true);
    }
    setState(next);
    setNotice(message);
  }
  function toggle(type, slug, label) {
    const next = update(state, { type, slug });
    if (next === state)
      return setNotice('Compare up to ' + limit + ' components. Remove one to add another.');
    save(
      next,
      catalogue.get(slug).name + (next[type].includes(slug) ? ' added to ' : ' removed from ') + label,
    );
  }
  function add(slug, quantity = 1) {
    const next = update(state, { type: 'add', slug, quantity });
    if (next === state) return;
    const capped = (state.cart[slug] || 0) + quantity > maxQuantity;
    save(
      next,
      capped
        ? 'Maximum of ' + maxQuantity + ' per component.'
        : catalogue.get(slug).name + ' added to enquiry cart',
    );
  }
  function setQuantity(slug, quantity) {
    save(
      update(state, { type: 'set', slug, quantity }),
      quantity ? '' : catalogue.get(slug).name + ' removed from cart',
    );
  }
  return (
    <Shop.Provider
      value={{
        ...state,
        temporary,
        add,
        setQuantity,
        toggleWish: (slug) => toggle('wishlist', slug, 'wishlist'),
        toggleCompare: (slug) => toggle('comparison', slug, 'comparison'),
      }}
    >
      {children}
      <div role="status" aria-live="polite" className="shop-notice">
        {notice}
      </div>
    </Shop.Provider>
  );
}

export function ProductActions({ product }) {
  const { cart, wishlist, comparison, add, toggleWish, toggleCompare } = useShop();
  const { slug, name } = product;
  const saved = wishlist.includes(slug),
    compared = comparison.includes(slug);
  return (
    <div className="shop-actions">
      {cart[slug] ? (
        <Link className="quote-button" to="/cart">
          <Check size={16} />
          In cart ({cart[slug]})
        </Link>
      ) : (
        <button
          type="button"
          className="quote-button"
          aria-label={'Add to enquiry cart: ' + name}
          onClick={() => add(slug)}
        >
          <ShoppingCart size={16} />
          Add to enquiry
        </button>
      )}
      <button
        type="button"
        aria-pressed={saved}
        aria-label={'Wishlist ' + name}
        title={saved ? 'Remove from wishlist' : 'Save to wishlist'}
        onClick={() => toggleWish(slug)}
      >
        <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <button
        type="button"
        aria-pressed={compared}
        aria-label={'Compare ' + name}
        title={compared ? 'Remove from comparison' : 'Compare component'}
        onClick={() => toggleCompare(slug)}
      >
        <Scale size={18} />
      </button>
    </div>
  );
}

import { createContext, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Scale, ShoppingCart, Check } from 'lucide-react';
import { getStockBadgeInfo } from '../../services/liveCatalog';
import ComponentRequestModal from '../../components/products/ComponentRequestModal';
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
  function toggle(type, slug, label, product = null) {
    const next = update(state, { type, slug, product });
    if (next === state)
      return setNotice('Compare up to ' + limit + ' components. Remove one to add another.');
    const labelName = catalogue.get(slug)?.name || product?.name || slug;
    save(
      next,
      labelName + (next[type].includes(slug) ? ' added to ' : ' removed from ') + label,
    );
  }
  function add(slug, quantity = 1, product = null) {
    const next = update(state, { type: 'add', slug, quantity, product });
    if (next === state) return;
    const capped = (state.cart[slug] || 0) + quantity > maxQuantity;
    const labelName = catalogue.get(slug)?.name || product?.name || slug;
    save(
      next,
      capped
        ? 'Maximum of ' + maxQuantity + ' per component.'
        : labelName + ' added to cart',
    );
  }
  function setQuantity(slug, quantity) {
    const labelName = catalogue.get(slug)?.name || slug;
    save(
      update(state, { type: 'set', slug, quantity }),
      quantity ? '' : labelName + ' removed from cart',
    );
  }
  return (
    <Shop.Provider
      value={{
        ...state,
        temporary,
        add,
        setQuantity,
        toggleWish: (slug, product = null) => toggle('wishlist', slug, 'wishlist', product),
        toggleCompare: (slug, product = null) => toggle('comparison', slug, 'comparison', product),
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
  const [requestOpen, setRequestOpen] = useState(false);
  const { slug, name } = product;
  const saved = wishlist.includes(slug),
    compared = comparison.includes(slug);
  const stockBadge = getStockBadgeInfo(product);
  const isOutOfStock = stockBadge.tone === 'out_of_stock';
  const isUnavailable = stockBadge.tone === 'unavailable';
  const disableCart = isOutOfStock || isUnavailable;

  return (
    <div className="shop-actions">
      {isOutOfStock ? (
        <>
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="quote-button cursor-not-allowed opacity-50"
            aria-label={'Out of stock: ' + name}
          >
            <ShoppingCart size={16} />
            Out of Stock
          </button>
          <button
            type="button"
            className="quote-button"
            onClick={() => setRequestOpen(true)}
          >
            Request this component
          </button>
        </>
      ) : cart[slug] ? (
        <Link className="quote-button" to="/cart">
          <Check size={16} />
          In cart ({cart[slug]})
        </Link>
      ) : (
        <button
          type="button"
          disabled={disableCart}
          aria-disabled={disableCart}
          className={`quote-button ${disableCart ? 'cursor-not-allowed opacity-50' : ''}`}
          aria-label={(isUnavailable ? 'Stock unavailable: ' : 'Add to cart: ') + name}
          onClick={() => !disableCart && add(slug, 1, product)}
        >
          <ShoppingCart size={16} />
          {isUnavailable ? 'Stock unavailable' : 'Add to cart'}
        </button>
      )}
      {requestOpen && (
        <ComponentRequestModal product={product} onClose={() => setRequestOpen(false)} />
      )}
      <button
        type="button"
        aria-pressed={saved}
        aria-label={'Wishlist ' + name}
        title={saved ? 'Remove from wishlist' : 'Save to wishlist'}
        onClick={() => toggleWish(slug, product)}
      >
        <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <button
        type="button"
        aria-pressed={compared}
        aria-label={'Compare ' + name}
        title={compared ? 'Remove from comparison' : 'Compare component'}
        onClick={() => toggleCompare(slug, product)}
      >
        <Scale size={18} />
      </button>
    </div>
  );
}

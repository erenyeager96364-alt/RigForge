import { useMemo, useState } from 'react';
import { HARDWARE_CATALOG } from '../../data/catalog';
import { AnyHardwarePart, InstalledBuild } from '../../types/hardware';
import { canInstallPart } from '../../utils/simulation';

interface RigForgePartsShopProps {
  build: InstalledBuild;
  onInstallPart: (part: AnyHardwarePart) => void;
  onInstallParts?: (parts: AnyHardwarePart[]) => void;
  onOrderDelivery?: (parts: AnyHardwarePart[]) => void;
  sandboxFree?: boolean;
  looseParts?: { itemId: string; part: AnyHardwarePart }[];
  onSellLoosePart?: (itemId: string) => void;
  compact?: boolean;
}

type ShopCategory =
  | 'All parts'
  | 'Processors'
  | 'Graphics cards'
  | 'Motherboards'
  | 'Memory'
  | 'Storage'
  | 'Power & cooling'
  | 'Peripherals';

const CATEGORY_ART: Record<ShopCategory, string> = {
  'All parts': 'M20 10h32v30H20zM68 10h32v30H68zM20 50h32v30H20zM68 50h32v30H68z',
  Processors:
    'M35 20h50v50H35zM48 33h24v24H48zM45 20V8M60 20V8M75 20V8M45 82V70M60 82V70M75 82V70M35 30H23M35 45H23M35 60H23M97 30H85M97 45H85M97 60H85',
  'Graphics cards':
    'M10 22h100v40H10zM22 42a14 14 0 1 0 28 0a14 14 0 1 0-28 0M68 42a14 14 0 1 0 28 0a14 14 0 1 0-28 0M24 62v10h50V62M10 16v60',
  Motherboards:
    'M25 8h70v74H25zM38 20h26v26H38zM74 18v34M82 18v34M36 58h46M36 68h46',
  Memory:
    'M10 28h100v30H10zM20 36h14v14H20zM42 36h14v14H42zM64 36h14v14H64zM86 36h14v14H86zM16 58v8h40v-8M64 58v8h40v-8',
  Storage: 'M15 30h90v30H15zM25 38h28v14H25zM62 38h22v14H62zM105 38h6v14h-6',
  'Power & cooling':
    'M30 15h60v60H30zM40 45a20 20 0 1 0 40 0a20 20 0 1 0-40 0M54 45a6 6 0 1 0 12 0a6 6 0 1 0-12 0',
  Peripherals:
    'M14 16h92v52H14zM48 68v10M72 68v10M36 78h48',
};

const CATEGORIES: ShopCategory[] = [
  'All parts',
  'Processors',
  'Graphics cards',
  'Motherboards',
  'Memory',
  'Storage',
  'Power & cooling',
  'Peripherals',
];

function getPartCategory(part: AnyHardwarePart): ShopCategory {
  switch (part.slot) {
    case 'cpu':
      return 'Processors';
    case 'gpu':
      return 'Graphics cards';
    case 'motherboard':
      return 'Motherboards';
    case 'ram':
      return 'Memory';
    case 'ssd':
      return 'Storage';
    case 'psu':
    case 'cooler':
      return 'Power & cooling';
    default:
      return 'Peripherals';
  }
}

export function RigForgePartsShop({
  build,
  onInstallPart,
  onInstallParts,
  onOrderDelivery,
  sandboxFree = false,
  looseParts = [],
  onSellLoosePart,
  compact = false,
}: RigForgePartsShopProps) {
  const [view, setView] = useState<'shop' | 'product' | 'cart'>('shop');
  const [cat, setCat] = useState<ShopCategory>('All parts');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>('gpu-5090-astral');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [orderedNotice, setOrderedNotice] = useState<string | null>(null);

  // Showcase parts with real box photos first in "All parts" so flagship RTX 5090 cards appear immediately
  const sortedCatalog = useMemo(() => {
    const withImg = HARDWARE_CATALOG.filter((p) => Boolean(p.imageUrl));
    const others = HARDWARE_CATALOG.filter((p) => !p.imageUrl);
    return [...withImg, ...others];
  }, []);

  const filteredParts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortedCatalog.filter((part) => {
      const pCat = getPartCategory(part);
      const matchCat = cat === 'All parts' || pCat === cat;
      const haystack =
        `${part.brand} ${part.name} ${pCat} ${part.description}`.toLowerCase();
      return matchCat && (!q || haystack.includes(q));
    });
  }, [sortedCatalog, cat, query]);

  const rows = useMemo(() => {
    const perRow = compact ? 2 : 4;
    const out: AnyHardwarePart[][] = [];
    for (let i = 0; i < filteredParts.length; i += perRow) {
      out.push(filteredParts.slice(i, i + perRow));
    }
    return out;
  }, [filteredParts, compact]);

  const changeQty = (id: string, delta: number) => {
    setOrderedNotice(null);
    setCart((prev) => {
      const next = { ...prev };
      const val = (next[id] || 0) + delta;
      if (val <= 0) delete next[id];
      else next[id] = val;
      return next;
    });
  };

  const cartItems = useMemo(
    () =>
      HARDWARE_CATALOG.filter((p) => (cart[p.id] ?? 0) > 0).map((p) => ({
        part: p,
        qty: cart[p.id],
        lineTotal: p.price * cart[p.id],
      })),
    [cart],
  );

  const cartCount = useMemo(
    () => Object.values(cart).reduce((a, b) => a + b, 0),
    [cart],
  );
  const cartTotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.lineTotal, 0),
    [cartItems],
  );

  const detailPart =
    HARDWARE_CATALOG.find((p) => p.id === selectedId) ?? HARDWARE_CATALOG[0];
  const detailCat = getPartCategory(detailPart);
  const detailCompat = canInstallPart(build, detailPart);
  const detailInstalled = build[detailPart.slot]?.id === detailPart.id;

  const handleCheckout = () => {
    if (cartItems.length === 0) return;
    const orderedParts: AnyHardwarePart[] = [];
    for (const item of cartItems) {
      for (let q = 0; q < item.qty; q++) {
        orderedParts.push(item.part);
      }
    }

    if (onOrderDelivery) {
      onOrderDelivery(orderedParts);
      setCart({});
      setOrderedNotice(
        `Dispatched ${orderedParts.length} delivery box${
          orderedParts.length > 1 ? 'es' : ''
        } to your workshop door! Switch to Free Roam to pick up & unbox.`,
      );
      return;
    }

    let equippedNames: string[] = [];
    const sortedForInstall = [...orderedParts].sort((a, b) => {
      const order = (s: string) =>
        s === 'motherboard' ? 0 : s === 'psu' ? 1 : s === 'cpu' ? 2 : 3;
      return order(a.slot) - order(b.slot);
    });

    if (onInstallParts) {
      onInstallParts(sortedForInstall);
      equippedNames = sortedForInstall.map((p) => `${p.brand} ${p.name}`);
    } else {
      for (const part of sortedForInstall) {
        onInstallPart(part);
        equippedNames.push(`${part.brand} ${part.name}`);
      }
    }

    setCart({});
    setOrderedNotice(
      `Order placed & delivered to workbench: ${equippedNames.join(', ')}.`,
    );
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden bg-white text-[#14181f]"
      style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
    >
      {/* Navy Brand Header + Search + Cart (#14213d & #ff9f1c) */}
      <header
        className={`bg-[#14213d] text-white flex items-center gap-3 shrink-0 ${
          compact ? 'px-3 py-2' : 'px-6 py-3 gap-6'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            setView('shop');
            setCat('All parts');
            setQuery('');
          }}
          className={`border-0 bg-transparent p-0 cursor-pointer font-bold italic text-white shrink-0 ${
            compact ? 'text-lg min-h-[42px]' : 'text-[26px] h-11'
          }`}
        >
          Rig<span className="text-[#ff9f1c]">Forge</span>
        </button>

        <div
          className={`flex-1 min-w-0 flex rounded-full overflow-hidden bg-white ${
            compact ? 'h-10' : 'h-11'
          }`}
        >
          <input
            type="search"
            aria-label="Search parts"
            placeholder="Search PC parts (RTX 5090, Ryzen, DDR5)..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setView('shop');
            }}
            className={`flex-1 min-w-0 border-0 bg-transparent text-[#14181f] placeholder:text-slate-500 focus:outline-none ${
              compact ? 'px-3 text-xs' : 'px-5 text-sm'
            }`}
          />
          <button
            type="button"
            onClick={() => setView('shop')}
            aria-label="Search"
            className={`border-0 bg-[#ff9f1c] hover:bg-[#f5930e] text-[#14181f] flex items-center justify-center cursor-pointer shrink-0 ${
              compact ? 'w-11' : 'w-16'
            }`}
          >
            <svg
              width={compact ? 18 : 20}
              height={compact ? 18 : 20}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M16 16l5 5" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setView('cart')}
          className={`flex items-center gap-2 border border-[#5a6785] hover:border-white/60 rounded-full bg-transparent text-white font-bold cursor-pointer shrink-0 whitespace-nowrap ${
            compact ? 'min-h-[42px] px-3.5 text-xs' : 'h-11 px-4 text-sm'
          }`}
        >
          <span>Cart</span>
          <span className="bg-[#ff9f1c] text-[#14181f] rounded-full px-2 py-0.5 text-xs font-bold">
            {cartCount}
          </span>
        </button>
      </header>

      {/* Main Layout: Left Category Sidebar + Scrollable Store Area */}
      <div className="flex-1 min-h-0 flex items-stretch">
        <nav
          aria-label="Categories"
          className={`shrink-0 border-r-[3px] border-[#14213d] bg-[#f3f4f7] p-1.5 flex flex-col gap-1 overflow-y-auto ${
            compact ? 'w-20' : 'w-28 p-2 gap-1.5'
          }`}
        >
          {CATEGORIES.map((cName) => {
            const active = cat === cName && view === 'shop';
            return (
              <button
                key={cName}
                type="button"
                onClick={() => {
                  setCat(cName);
                  setView('shop');
                }}
                aria-pressed={active}
                className={`flex-1 min-h-[42px] flex flex-col items-center justify-center gap-1 rounded-xl bg-white text-[#14181f] cursor-pointer px-1 py-1.5 transition-colors ${
                  active
                    ? 'border-2 border-[#d97706] font-bold shadow-xs'
                    : 'border-2 border-[#d5d9e0] hover:border-[#14213d]'
                }`}
              >
                <svg
                  width={compact ? 24 : 34}
                  height={compact ? 18 : 26}
                  viewBox="0 0 120 90"
                  fill="none"
                  stroke="#233457"
                  strokeWidth="6"
                  aria-hidden="true"
                >
                  <path d={CATEGORY_ART[cName]} />
                </svg>
                <span
                  className={`text-center leading-tight ${
                    compact ? 'text-[9px]' : 'text-[11px]'
                  }`}
                >
                  {cName}
                </span>
              </button>
            );
          })}
        </nav>

        <main
          className={`flex-1 min-w-0 overflow-y-auto bg-white ${
            compact ? 'px-3 pb-3' : 'px-6 pb-6'
          }`}
        >
          {view === 'shop' && (
            <div>
              {rows.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#4a5261]">
                  No parts match your search.
                </p>
              ) : (
                rows.map((rowItems, rIdx) => (
                  <div
                    key={rIdx}
                    className={`border-b-[3px] border-[#14213d] py-3 grid gap-3 ${
                      compact
                        ? 'grid-cols-2'
                        : 'grid-cols-2 @md:grid-cols-3 @lg:grid-cols-4 gap-5 py-4'
                    }`}
                  >
                    {rowItems.map((part) => {
                      const partCat = getPartCategory(part);
                      const qty = cart[part.id] ?? 0;
                      const isEquipped = build[part.slot]?.id === part.id;
                      const compat = canInstallPart(build, part);

                      return (
                        <article
                          key={part.id}
                          className={`border-[2.5px] border-[#14213d] rounded-2xl bg-white flex flex-col gap-2 ${
                            compact ? 'p-2.5 h-[244px]' : 'p-3.5 h-[310px]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(part.id);
                              setView('product');
                            }}
                            className="flex-1 min-h-0 flex flex-col items-center justify-center gap-1.5 rounded-xl bg-[#f3f4f7] hover:bg-[#e8ebf2] p-2 text-[#14181f] cursor-pointer overflow-hidden transition-colors"
                          >
                            {part.imageUrl ? (
                              <img
                                src={part.imageUrl}
                                alt={`${part.brand} ${part.name}`}
                                className="w-full flex-1 min-h-0 object-contain"
                              />
                            ) : (
                              <svg
                                className="w-full flex-1 min-h-0"
                                viewBox="0 0 120 90"
                                fill="none"
                                stroke="#233457"
                                strokeWidth="2.4"
                                aria-hidden="true"
                              >
                                <path d={CATEGORY_ART[partCat]} />
                              </svg>
                            )}
                            <span
                              className={`font-bold text-center leading-tight line-clamp-2 ${
                                compact ? 'text-xs' : 'text-sm'
                              }`}
                            >
                              {part.brand} {part.name}
                            </span>
                          </button>

                          <div className="flex items-center justify-between gap-1.5 shrink-0">
                            <span
                              className={`font-bold text-[#14181f] ${
                                compact ? 'text-base' : 'text-lg'
                              }`}
                            >
                              {sandboxFree ? '$0' : `$${part.price.toLocaleString()}`}
                            </span>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => changeQty(part.id, 1)}
                                className={`rounded-full bg-[#ff9f1c] hover:bg-[#f5930e] text-[#14181f] font-bold cursor-pointer whitespace-nowrap ${
                                  compact
                                    ? 'min-h-[40px] px-3 text-xs'
                                    : 'h-10 px-4 text-xs'
                                }`}
                              >
                                {qty > 0 ? `Added (${qty})` : 'Add to cart'}
                              </button>
                              {!compact && (
                                <button
                                  type="button"
                                  disabled={isEquipped || !compat.ok}
                                  onClick={() => onInstallPart(part)}
                                  title={
                                    isEquipped
                                      ? 'Installed on Rig'
                                      : compat.ok
                                      ? 'Install directly onto Rig'
                                      : compat.reason
                                  }
                                  className="h-10 px-3 rounded-full bg-[#14213d] hover:bg-[#233457] disabled:opacity-40 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                                >
                                  {isEquipped ? 'Active' : 'Equip'}
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          )}

          {view === 'product' && (
            <div className="py-4 space-y-3">
              <button
                type="button"
                onClick={() => setView('shop')}
                className="text-[#0b5cad] hover:text-[#b34700] font-semibold text-xs cursor-pointer"
              >
                ← Back to shop
              </button>

              <div
                className={`flex flex-wrap gap-5 ${
                  compact ? 'flex-col' : 'items-start'
                }`}
              >
                <div
                  className={`border-2 border-[#14213d] rounded-2xl bg-[#f3f4f7] flex items-center justify-center p-4 ${
                    compact ? 'w-full h-44' : 'flex-1 min-w-[280px] h-[340px]'
                  }`}
                >
                  {detailPart.imageUrl ? (
                    <img
                      src={detailPart.imageUrl}
                      alt={`${detailPart.brand} ${detailPart.name}`}
                      className="max-w-full max-h-full object-contain"
                    />
                  ) : (
                    <svg
                      width="240"
                      height="180"
                      viewBox="0 0 120 90"
                      fill="none"
                      stroke="#233457"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path d={CATEGORY_ART[detailCat]} />
                    </svg>
                  )}
                </div>

                <div className="flex-1 min-w-[220px] space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#233457]">
                    {detailPart.brand} · {detailCat}
                  </div>
                  <h2
                    className={`font-bold text-[#14181f] m-0 ${
                      compact ? 'text-lg' : 'text-2xl'
                    }`}
                  >
                    {detailPart.name}
                  </h2>
                  <div
                    className={`font-bold text-[#14181f] ${
                      compact ? 'text-xl' : 'text-3xl'
                    }`}
                  >
                    {sandboxFree
                      ? '$0 (Sandbox Free)'
                      : `$${detailPart.price.toLocaleString()}`}
                  </div>
                  <p className="text-sm text-[#323a46] leading-relaxed m-0">
                    {detailPart.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => changeQty(detailPart.id, 1)}
                      className="h-10 px-6 rounded-full bg-[#ff9f1c] hover:bg-[#f5930e] text-[#14181f] font-bold text-sm cursor-pointer"
                    >
                      {cart[detailPart.id]
                        ? `Added (${cart[detailPart.id]})`
                        : 'Add to cart'}
                    </button>

                    <button
                      type="button"
                      disabled={detailInstalled || !detailCompat.ok}
                      onClick={() => onInstallPart(detailPart)}
                      className="h-10 px-5 rounded-full bg-[#14213d] hover:bg-[#233457] disabled:opacity-45 text-white font-bold text-sm cursor-pointer"
                    >
                      {detailInstalled
                        ? 'Installed on Rig'
                        : detailCompat.ok
                        ? 'Install Now'
                        : detailCompat.reason || 'Incompatible'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === 'cart' && (
            <div className="py-4 space-y-4 max-w-2xl">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold text-[#14181f] m-0">
                  Your cart
                </h2>
                <button
                  type="button"
                  onClick={() => setView('shop')}
                  className="text-xs font-semibold text-[#0b5cad] hover:text-[#b34700] cursor-pointer"
                >
                  Continue shopping
                </button>
              </div>

              {orderedNotice && (
                <p
                  role="status"
                  className="p-3 border border-[#1b6e3c] rounded-lg text-xs text-[#1b6e3c] bg-emerald-50 font-semibold"
                >
                  {orderedNotice}
                </p>
              )}

              {cartItems.length === 0 ? (
                <p className="text-sm text-[#4a5261]">Your cart is empty.</p>
              ) : (
                <div className="space-y-3">
                  {cartItems.map(({ part, qty, lineTotal }) => (
                    <div
                      key={part.id}
                      className="flex flex-wrap items-center gap-3 border-b-2 border-[#d5d9e0] pb-3"
                    >
                      <strong className="flex-1 min-w-[160px] text-sm">
                        {part.brand} {part.name}
                      </strong>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => changeQty(part.id, -1)}
                          aria-label="Remove one"
                          className="w-10 h-10 border border-[#8b93a1] rounded-lg bg-white text-[#14181f] font-bold text-base cursor-pointer"
                        >
                          −
                        </button>
                        <span className="font-bold text-sm w-6 text-center">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeQty(part.id, 1)}
                          aria-label="Add one"
                          className="w-10 h-10 border border-[#8b93a1] rounded-lg bg-white text-[#14181f] font-bold text-base cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                      <strong className="min-w-[84px] text-right text-sm">
                        ${lineTotal.toLocaleString()}
                      </strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between text-lg font-bold pt-1">
                <span>Total</span>
                <span>
                  {sandboxFree
                    ? '$0 (Sandbox Free)'
                    : `$${cartTotal.toLocaleString()}`}
                </span>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={cartItems.length === 0}
                  onClick={handleCheckout}
                  className={`min-h-[44px] px-7 rounded-full font-bold text-sm cursor-pointer ${
                    cartItems.length === 0
                      ? 'bg-[#d5d9e0] text-[#4a5261] cursor-not-allowed'
                      : 'bg-[#ff9f1c] hover:bg-[#f5930e] text-[#14181f]'
                  }`}
                >
                  {onOrderDelivery
                    ? 'Order Delivery Boxes'
                    : 'Checkout & Equip'}
                </button>
              </div>

              {looseParts.length > 0 && onSellLoosePart && (
                <div className="pt-4 border-t-2 border-[#d5d9e0] space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-[#233457]">
                    Unboxed / Removed Workshop Parts (Sell Back 75%)
                  </div>
                  <div className="space-y-1.5">
                    {looseParts.map(({ itemId, part }) => {
                      const val = Math.round(part.price * 0.75);
                      return (
                        <div
                          key={itemId}
                          className="flex items-center justify-between gap-2 bg-[#f3f4f7] rounded-lg px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-[#14181f] truncate">
                            {part.brand} {part.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSellLoosePart(itemId)}
                            className="min-h-[40px] px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Sell +${val}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <p className="mt-6 text-[#4a5261] text-[11px]">
            RigForge Parts Store · Ordered boxes ship immediately to your workshop
            door.
          </p>
        </main>
      </div>
    </div>
  );
}

// ShopLite: a small e-commerce site. SL5 (stale totals after Remove) lives in this file; SL2 also relaxes the UI.
import { useState } from 'react'
import { AppLink, useBrowser } from '../../lab/browser/BrowserFrame'
import { useApi, useRuntime } from '../../lab/LabContext'
import { formatDateTime, money } from '../../lab/clock'
import { errorOf, fieldErrorsOf, NotFound, Spinner, useLoad } from '../common'
import type { CartSummary } from './api'
import { MAX_QTY } from './flags'

type Product = { id: number; name: string; description: string; category: string; price: number; stock: number; emoji: string }
type OrderRow = { id: number; createdAt: string; total: number; status: string; itemCount: number; subtotal: number; discount: number; tax: number; shipping: number }

const TILE_COLORS = ['bg-orange-100', 'bg-amber-100', 'bg-rose-100', 'bg-lime-100', 'bg-sky-100', 'bg-violet-100']
const btn = 'rounded-md bg-orange-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-orange-700 disabled:bg-orange-300'
const btnGhost = 'rounded-md border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-700 hover:bg-stone-50'

export function ShopLiteApp() {
  const { pathname } = useBrowser()
  let page: React.ReactNode
  let m: RegExpMatchArray | null
  if (pathname === '/' || pathname === '/search') page = <Home />
  else if ((m = pathname.match(/^\/products\/(\d+)$/))) page = <ProductPage id={Number(m[1])} />
  else if (pathname === '/cart') page = <Cart />
  else if (pathname === '/checkout') page = <Checkout />
  else if (pathname === '/orders') page = <Orders />
  else if ((m = pathname.match(/^\/orders\/(\d+)$/))) page = <OrderPage id={Number(m[1])} />
  else page = <NotFound />
  return (
    <div className="min-h-full bg-stone-50 font-sans text-stone-800">
      <Header />
      <div className="mx-auto max-w-4xl p-4">{page}</div>
      <footer className="border-t border-stone-200 p-3 text-center text-[11px] text-stone-400">ShopLite · staging · Free shipping on orders over $100</footer>
    </div>
  )
}

function Header() {
  const { navigate, query } = useBrowser()
  const cart = useLoad<CartSummary>('shoplite', '/api/cart')
  const [q, setQ] = useState(query.get('q') ?? '')
  const count = cart.data?.items.reduce((s, i) => s + i.quantity, 0) ?? 0
  return (
    <header className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-stone-200 bg-white px-4 py-2.5">
      <AppLink to="/" className="flex items-center gap-1.5 text-lg font-extrabold tracking-tight text-orange-600">
        <span aria-hidden>🛍️</span>ShopLite
      </AppLink>
      <form
        role="search"
        className="flex min-w-40 flex-1"
        onSubmit={(e) => {
          e.preventDefault()
          navigate(q.trim() ? `/search?q=${encodeURIComponent(q.trim())}` : '/')
        }}
      >
        <label htmlFor="shop-search" className="sr-only">
          Search products
        </label>
        <input id="shop-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="w-full rounded-l-md border border-stone-300 px-3 py-1.5 text-sm" />
        <button type="submit" className="rounded-r-md border border-l-0 border-stone-300 bg-stone-100 px-3 text-sm hover:bg-stone-200">
          Search
        </button>
      </form>
      <nav className="flex items-center gap-3 text-sm">
        <AppLink to="/orders" className="hover:text-orange-700">
          Orders
        </AppLink>
        <AppLink to="/cart" className="rounded-full bg-orange-50 px-3 py-1 font-medium text-orange-800 hover:bg-orange-100">
          Cart ({count})
        </AppLink>
        <span className="hidden text-xs text-stone-500 md:inline">Hi, Anna</span>
      </nav>
    </header>
  )
}

function Home() {
  const { query, navigate } = useBrowser()
  const q = query.get('q') ?? ''
  const cat = query.get('category') ?? ''
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (cat) params.set('category', cat)
  const { data, loading } = useLoad<{ products: Product[]; count: number }>('shoplite', `/api/products${params.toString() ? `?${params}` : ''}`)
  const cats = ['Kitchen', 'Stationery', 'Home office', 'Home', 'Accessories']
  return (
    <div>
      {q ? (
        <h1 className="mb-3 text-lg font-semibold">
          {data ? `${data.count} result${data.count === 1 ? '' : 's'}` : 'Searching'} for "{q}"
        </h1>
      ) : (
        <div className="mb-4 rounded-xl bg-gradient-to-r from-orange-500 to-amber-400 p-5 text-white">
          <p className="text-xl font-bold">Small things, nicely made.</p>
          <p className="text-sm opacity-90">Use code SAVE10 for 10% off. Free shipping on orders over $100.</p>
        </div>
      )}
      {!q && (
        <div className="mb-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => navigate('/')} className={`rounded-full px-3 py-1 text-xs ${!cat ? 'bg-stone-800 text-white' : 'bg-white ring-1 ring-stone-300'}`}>
            All
          </button>
          {cats.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => navigate(`/?category=${encodeURIComponent(c)}`)}
              className={`rounded-full px-3 py-1 text-xs ${cat === c ? 'bg-stone-800 text-white' : 'bg-white ring-1 ring-stone-300'}`}
            >
              {c}
            </button>
          ))}
        </div>
      )}
      {loading && !data ? (
        <Spinner />
      ) : data && data.products.length === 0 ? (
        <p className="rounded-lg bg-white p-6 text-center text-sm text-stone-500 ring-1 ring-stone-200">No products match your search.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {data?.products.map((p) => (
            <li key={p.id}>
              <AppLink to={`/products/${p.id}`} className="block rounded-xl bg-white p-3 ring-1 ring-stone-200 hover:ring-orange-300">
                <div className={`mb-2 grid h-24 place-items-center rounded-lg text-4xl ${TILE_COLORS[p.id % TILE_COLORS.length]}`} aria-hidden>
                  {p.emoji}
                </div>
                <p className="text-sm font-medium">{p.name}</p>
                <p className="text-sm text-stone-600">{money(p.price)}</p>
              </AppLink>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function ProductPage({ id }: { id: number }) {
  const api = useApi('shoplite')
  const { data, status } = useLoad<Product>('shoplite', `/api/products/${id}`)
  const [qty, setQty] = useState(1)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  if (status === 404) return <NotFound />
  if (!data) return <Spinner />
  const add = async () => {
    const r = await api('POST', '/api/cart/items', { productId: id, quantity: qty })
    setMsg(r.status < 300 ? { ok: true, text: `Added ${qty} × ${data.name} to your cart.` } : { ok: false, text: errorOf(r) })
  }
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className={`grid h-64 place-items-center rounded-2xl text-7xl ${TILE_COLORS[id % TILE_COLORS.length]}`} aria-hidden>
        {data.emoji}
      </div>
      <div>
        <p className="text-xs tracking-wide text-stone-500 uppercase">{data.category}</p>
        <h1 className="text-2xl font-bold">{data.name}</h1>
        <p className="mt-1 text-xl text-orange-700">{money(data.price)}</p>
        <p className="mt-3 text-sm text-stone-600">{data.description}</p>
        <p className="mt-2 text-xs text-stone-500">{data.stock} in stock</p>
        <div className="mt-4 flex items-center gap-2">
          <label htmlFor="pqty" className="text-sm">
            Qty
          </label>
          <select id="pqty" value={qty} onChange={(e) => setQty(Number(e.target.value))} className="rounded-md border border-stone-300 px-2 py-1.5 text-sm">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
          <button type="button" className={btn} onClick={add}>
            Add to cart
          </button>
        </div>
        {msg && (
          <p role="status" className={`mt-3 text-sm ${msg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>
            {msg.text}{' '}
            {msg.ok && (
              <AppLink to="/cart" className="font-medium underline">
                View cart
              </AppLink>
            )}
          </p>
        )}
      </div>
    </div>
  )
}

function QuantityControl({ item, onChange, error }: { item: CartSummary['items'][number]; onChange(q: number): void; error?: string }) {
  const { flags } = useRuntime()
  const relaxed = flags.has('SL2') // SL2: the UI lost its lower bound too
  const [draft, setDraft] = useState(String(item.quantity))
  const commit = () => {
    const n = Number(draft)
    if (draft.trim() === '' || Number.isNaN(n)) {
      setDraft(String(item.quantity))
      return
    }
    if (n !== item.quantity) onChange(n)
  }
  return (
    <div>
      <div className="flex items-center">
        <button
          type="button"
          aria-label={`Decrease quantity of ${item.name}`}
          className="h-8 w-8 rounded-l-md border border-stone-300 bg-white hover:bg-stone-50 disabled:text-stone-300"
          disabled={!relaxed && item.quantity <= 1}
          onClick={() => onChange(item.quantity - 1)}
        >
          −
        </button>
        <label className="sr-only" htmlFor={`qty-${item.id}`}>
          Quantity of {item.name}
        </label>
        <input
          id={`qty-${item.id}`}
          type="number"
          min={relaxed ? undefined : 1}
          max={MAX_QTY}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          className="h-8 w-14 border-y border-stone-300 text-center text-sm"
        />
        <button
          type="button"
          aria-label={`Increase quantity of ${item.name}`}
          className="h-8 w-8 rounded-r-md border border-stone-300 bg-white hover:bg-stone-50"
          onClick={() => onChange(item.quantity + 1)}
        >
          +
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-1 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  )
}

function Summary({ cart }: { cart: CartSummary }) {
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between">
        <dt>Subtotal</dt>
        <dd data-testid="subtotal">{money(cart.subtotal)}</dd>
      </div>
      {cart.discounts.map((d) => (
        <div key={d.id} className="flex justify-between text-emerald-700">
          <dt>Discount ({d.code})</dt>
          <dd>-{money(d.amount)}</dd>
        </div>
      ))}
      <div className="flex justify-between">
        <dt>Tax (8%)</dt>
        <dd>{money(cart.tax)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Shipping</dt>
        <dd data-testid="shipping">{cart.shipping === 0 && cart.items.length ? 'Free' : money(cart.shipping)}</dd>
      </div>
      <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold">
        <dt>Total</dt>
        <dd data-testid="total">{money(cart.total)}</dd>
      </div>
    </dl>
  )
}

function Cart() {
  const api = useApi('shoplite')
  const { flags } = useRuntime()
  const { navigate } = useBrowser()
  const { data: cart, setData, reload } = useLoad<CartSummary>('shoplite', '/api/cart')
  const [lineErrors, setLineErrors] = useState<Record<number, string>>({})
  const [code, setCode] = useState('')
  const [couponMsg, setCouponMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [version, setVersion] = useState(0)
  if (!cart) return <Spinner />

  const changeQty = async (itemId: number, quantity: number) => {
    const r = await api('PATCH', `/api/cart/items/${itemId}`, { quantity })
    if (r.status < 300) {
      setData(r.body as CartSummary)
      setLineErrors((e) => ({ ...e, [itemId]: '' }))
    } else setLineErrors((e) => ({ ...e, [itemId]: errorOf(r) }))
    setVersion((v) => v + 1) // reset the quantity inputs to the saved values
  }

  const remove = async (itemId: number) => {
    const r = await api('DELETE', `/api/cart/items/${itemId}`)
    if (r.status >= 300) return
    if (flags.has('SL5')) {
      // SL5: only the row is removed locally; the totals keep their old values until a reload.
      setData({ ...cart, items: cart.items.filter((i) => i.id !== itemId) })
    } else {
      setData(r.body as CartSummary)
    }
  }

  const applyCoupon = async () => {
    const r = await api('POST', '/api/cart/coupon', { code })
    if (r.status < 300) {
      setCouponMsg({ ok: true, text: `Coupon ${code.trim().toUpperCase()} applied.` })
      await reload() // re-render the cart with fresh data
    } else setCouponMsg({ ok: false, text: errorOf(r) })
  }

  const removeCoupon = async () => {
    const r = await api('DELETE', '/api/cart/coupon')
    if (r.status < 300) setData(r.body as CartSummary)
    setCouponMsg(null)
  }

  if (cart.items.length === 0) {
    return (
      <div className="rounded-xl bg-white p-10 text-center ring-1 ring-stone-200">
        <p className="text-lg font-semibold">Your cart is empty</p>
        <AppLink to="/" className="mt-2 inline-block text-sm text-orange-700 underline">
          Continue shopping
        </AppLink>
      </div>
    )
  }

  const awayFromFree = cart.freeShippingFrom - (cart.subtotal - cart.discount)
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_280px]">
      <div>
        <h1 className="mb-3 text-xl font-bold">Your cart</h1>
        <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
          🚚 Free shipping on orders over {money(cart.freeShippingFrom)}
          {awayFromFree > 0 ? `. You're ${money(awayFromFree)} away.` : '.'}
        </p>
        <ul className="divide-y divide-stone-200 rounded-xl bg-white ring-1 ring-stone-200">
          {cart.items.map((i) => (
            <li key={`${i.id}-${version}`} className="flex flex-wrap items-center gap-3 p-3">
              <span className={`grid h-12 w-12 place-items-center rounded-lg text-2xl ${TILE_COLORS[i.productId % TILE_COLORS.length]}`} aria-hidden>
                {i.emoji}
              </span>
              <div className="min-w-32 flex-1">
                <p className="text-sm font-medium">{i.name}</p>
                <p className="text-xs text-stone-500">{money(i.unitPrice)} each</p>
              </div>
              <QuantityControl item={i} onChange={(q) => changeQty(i.id, q)} error={lineErrors[i.id]} />
              <p className="w-20 text-right text-sm font-medium">{money(i.lineTotal)}</p>
              <button type="button" className="text-xs text-stone-500 underline hover:text-rose-700" onClick={() => remove(i.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      </div>
      <aside className="h-fit space-y-4 rounded-xl bg-white p-4 ring-1 ring-stone-200">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void applyCoupon()
          }}
        >
          <label htmlFor="coupon" className="mb-1 block text-xs font-medium text-stone-600">
            Coupon code
          </label>
          <div className="flex gap-2">
            <input id="coupon" value={code} onChange={(e) => setCode(e.target.value)} className="w-full rounded-md border border-stone-300 px-2 py-1.5 text-sm uppercase" />
            <button type="submit" className={btnGhost}>
              Apply
            </button>
          </div>
          {couponMsg && <p className={`mt-1 text-xs ${couponMsg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{couponMsg.text}</p>}
          {cart.discounts.length > 0 && (
            <button type="button" className="mt-1 text-xs text-stone-500 underline" onClick={removeCoupon}>
              Remove coupon
            </button>
          )}
        </form>
        <Summary cart={cart} />
        <button type="button" className={`${btn} w-full py-2`} onClick={() => navigate('/checkout')}>
          Checkout
        </button>
      </aside>
    </div>
  )
}

function Checkout() {
  const api = useApi('shoplite')
  const { navigate } = useBrowser()
  const { data: cart } = useLoad<CartSummary>('shoplite', '/api/cart')
  const [form, setForm] = useState({ name: 'Anna Lopez', address: '12 Pine Street', city: 'Denver', zip: '80202', card: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [general, setGeneral] = useState('')
  const [busy, setBusy] = useState(false)
  if (!cart) return <Spinner />
  if (cart.items.length === 0)
    return (
      <p className="text-sm">
        Your cart is empty. <AppLink to="/" className="text-orange-700 underline">Shop</AppLink>
      </p>
    )
  const field = (k: keyof typeof form, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div>
      <label htmlFor={`co-${k}`} className="mb-1 block text-xs font-medium text-stone-600">
        {label}
      </label>
      <input
        id={`co-${k}`}
        value={form[k]}
        onChange={(e) => setForm((f) => ({ ...f, [k]: e.target.value }))}
        aria-invalid={!!errors[k]}
        className={`w-full rounded-md border px-2 py-1.5 text-sm ${errors[k] ? 'border-rose-500' : 'border-stone-300'}`}
        {...extra}
      />
      {errors[k] && <p className="mt-0.5 text-xs text-rose-700">{errors[k]}</p>}
    </div>
  )
  const submit = async () => {
    setBusy(true)
    const r = await api('POST', '/api/checkout', form)
    setBusy(false)
    if (r.status < 300) navigate(`/orders/${(r.body as { orderId: number }).orderId}?placed=1`)
    else {
      setErrors(fieldErrorsOf(r))
      setGeneral(errorOf(r))
    }
  }
  return (
    <div className="grid gap-4 md:grid-cols-[1fr_280px]">
      <form
        className="space-y-3 rounded-xl bg-white p-4 ring-1 ring-stone-200"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <h1 className="text-xl font-bold">Checkout</h1>
        {field('name', 'Full name')}
        {field('address', 'Address')}
        <div className="grid grid-cols-2 gap-3">
          {field('city', 'City')}
          {field('zip', 'ZIP code', { inputMode: 'numeric' })}
        </div>
        {field('card', 'Card number', { inputMode: 'numeric', placeholder: '4242 4242 4242 4242' })}
        {general && <p className="text-sm text-rose-700">{general}</p>}
        <button type="submit" className={`${btn} w-full py-2`} disabled={busy}>
          {busy ? 'Placing order…' : `Place order · ${money(cart.total)}`}
        </button>
      </form>
      <aside className="h-fit rounded-xl bg-white p-4 ring-1 ring-stone-200">
        <p className="mb-2 text-sm font-semibold">
          {cart.items.length} item{cart.items.length === 1 ? '' : 's'}
        </p>
        <Summary cart={cart} />
      </aside>
    </div>
  )
}

function Orders() {
  const { query, navigate } = useBrowser()
  const page = Math.max(1, Number(query.get('page') ?? 1) || 1)
  const { data } = useLoad<{ orders: OrderRow[]; page: number; total: number; totalPages: number }>('shoplite', `/api/orders?page=${page}`)
  if (!data) return <Spinner />
  return (
    <div>
      <h1 className="mb-1 text-xl font-bold">Order history</h1>
      <p className="mb-3 text-sm text-stone-500">
        {data.total} order{data.total === 1 ? '' : 's'} · newest first
      </p>
      <ul className="divide-y divide-stone-200 rounded-xl bg-white ring-1 ring-stone-200">
        {data.orders.map((o) => (
          <li key={o.id}>
            <AppLink to={`/orders/${o.id}`} className="flex items-center justify-between gap-3 p-3 hover:bg-stone-50">
              <div>
                <p className="text-sm font-medium">Order #{o.id}</p>
                <p className="text-xs text-stone-500">
                  {formatDateTime(o.createdAt)} · {o.itemCount} item{o.itemCount === 1 ? '' : 's'}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold">{money(o.total)}</p>
                <p className="text-xs text-stone-500">{o.status}</p>
              </div>
            </AppLink>
          </li>
        ))}
        {data.orders.length === 0 && <li className="p-4 text-sm text-stone-500">No orders on this page.</li>}
      </ul>
      <nav className="mt-3 flex items-center justify-center gap-2 text-sm" aria-label="Pages">
        <button type="button" className={btnGhost} disabled={page <= 1} onClick={() => navigate(`/orders?page=${page - 1}`)}>
          ← Newer
        </button>
        <span>
          Page {page} of {data.totalPages}
        </span>
        <button type="button" className={btnGhost} disabled={page >= data.totalPages} onClick={() => navigate(`/orders?page=${page + 1}`)}>
          Older →
        </button>
      </nav>
    </div>
  )
}

function OrderPage({ id }: { id: number }) {
  const { query } = useBrowser()
  const { data, status } = useLoad<OrderRow & { items: { productId: number; name: string; unitPrice: number; quantity: number; lineTotal: number }[] }>(
    'shoplite',
    `/api/orders/${id}`,
  )
  if (status === 404) return <NotFound />
  if (!data) return <Spinner />
  return (
    <div className="space-y-3">
      {query.get('placed') && <p className="rounded-lg bg-emerald-50 p-3 text-sm font-medium text-emerald-800">✓ Thank you! Your order has been placed.</p>}
      <h1 className="text-xl font-bold">Order #{data.id}</h1>
      <p className="text-sm text-stone-500">
        {formatDateTime(data.createdAt)} · {data.status}
      </p>
      <ul className="divide-y divide-stone-200 rounded-xl bg-white ring-1 ring-stone-200">
        {data.items.map((i) => (
          <li key={i.productId} className="flex justify-between p-3 text-sm">
            <span>
              {i.quantity} × {i.name}
            </span>
            <span>{money(i.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="ml-auto max-w-xs space-y-1 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd>{money(data.subtotal)}</dd>
        </div>
        {data.discount > 0 && (
          <div className="flex justify-between text-emerald-700">
            <dt>Discount</dt>
            <dd>-{money(data.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt>Tax</dt>
          <dd>{money(data.tax)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Shipping</dt>
          <dd>{data.shipping ? money(data.shipping) : 'Free'}</dd>
        </div>
        <div className="flex justify-between border-t border-stone-200 pt-1 font-bold">
          <dt>Total</dt>
          <dd>{money(data.total)}</dd>
        </div>
      </dl>
      <AppLink to="/orders" className="text-sm text-orange-700 underline">
        ← All orders
      </AppLink>
    </div>
  )
}

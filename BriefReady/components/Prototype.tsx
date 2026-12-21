import { useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Croissant,
  ShoppingBag,
  Plus,
  Minus,
  Menu,
  X,
  CalendarDays,
  PanelsTopLeft,
} from 'lucide-react';
import { themes, Kind } from '@/lib/model';
import './prototype.css';

export default function Prototype({
  kind,
  brand,
  tier,
  visual,
}: {
  kind: Kind;
  brand: string;
  tier: number;
  visual?: string;
}) {
  const theme = themes[kind],
    portfolio = kind === 'portfolio',
    digital = kind === 'digital',
    studio = kind === 'studio' || kind === 'services';
  const creative = portfolio || digital;
  const [page, setPage] = useState('Home'),
    [nav, setNav] = useState(false),
    [selected, pick] = useState(0);
  const [cart, setCart] = useState(() => theme.items.map(() => 0)),
    [slot, setSlot] = useState('Tomorrow · 10:00 AM');
  const [tasks, setTasks] = useState<string[]>([]),
    [history, record] = useState<string[]>([]);
  const scroll = useRef<HTMLDivElement>(null);
  const go = (p: string) => {
    setPage(p);
    setNav(false);
    scroll.current?.scrollTo(0, 0);
  };
  const count = cart.reduce((a, c) => a + c, 0),
    total = cart.reduce((a, c, i) => a + c * theme.prices[i], 0);
  const update = (i: number, n: number) =>
    setCart((old) => old.map((c, j) => (i === j ? Math.max(0, c + n) : c)));
  const cartName = digital ? 'Workspace' : portfolio ? 'Inquiry' : studio ? 'Booking' : 'Bag';
  const orderName = digital ? 'Activity' : portfolio ? 'Inquiries' : studio ? 'Bookings' : 'Orders';
  const submit = () => {
    record([
      `${creative ? cartName : `${count} ${studio ? 'session(s)' : 'item(s)'} · $${total}`} — ${creative && !portfolio ? 'Updated' : slot}`,
      ...history,
    ]);
    setCart(cart.map(() => 0));
    go('Done');
  };
  const action = (i: number) => {
    pick(i);
    if (tier === 0) go('Contact');
    else if (creative) go('Detail');
    else {
      update(i, 1);
      go(cartName);
    }
  };
  const listing = (
    <div className="products">
      <div className="flex justify-between items-center">
        <h4>{page === 'Home' ? theme.section : theme.menu}</h4>
        {page === 'Home' && (
          <button className="inline-flex items-center gap-1" onClick={() => go(theme.menu)}>
            View all <ArrowRight />
          </button>
        )}
      </div>
      <div className="product-grid">
        {theme.items.slice(0, page === 'Home' ? 4 : undefined).map((item, i) => (
          <button key={item} className="text-left" onClick={() => action(i)}>
            <img src={`/${theme.pictures[i]}.webp`} alt={item} />
            <b>{item}</b>
            <span className="flex items-center justify-between mt-1">
              {creative ? (tier ? 'Explore' : 'Contact us') : `$${theme.prices[i]}.00`}
              {tier > 0 ? <Plus /> : <ArrowRight />}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
  const links = ['Home', theme.menu, 'About', 'Contact', ...(tier === 2 ? [orderName] : [])];
  const style = /minimal|clean/i.test(visual || '')
    ? 'minimal'
    : /bold|editorial/i.test(visual || '')
      ? 'bold'
      : /warm|organic/i.test(visual || '')
        ? 'organic'
        : '';
  return (
    <div ref={scroll} className={`prototype ${kind} version-${tier} style-${style}`}>
      <div className="mini-nav flex items-center justify-between">
        <button className="mini-brand" onClick={() => go('Home')}>
          {kind === 'bakery' && <Croissant />}
          <span>{brand}</span>
        </button>
        <div className={'mini-links ' + (nav ? 'show' : '')}>
          {links.map((x) => (
            <button key={x} className={x === page ? 'current' : ''} onClick={() => go(x)}>
              {x}
            </button>
          ))}
        </div>
        <div className="flex gap-3 items-center">
          {tier > 0 && (
            <button className="bag" aria-label={cartName} onClick={() => go(cartName)}>
              {creative ? <PanelsTopLeft /> : studio ? <CalendarDays /> : <ShoppingBag />}
              {!creative && <span>{count}</span>}
            </button>
          )}
          <button className="toggle-nav" aria-label="Preview navigation" onClick={() => setNav(!nav)}>
            {nav ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {page === 'Home' && (
        <>
          {tier === 2 && (
            <div className="announcement">
              {creative
                ? 'Personalized support · Get in touch today'
                : studio
                  ? 'Private sessions now available'
                  : 'New! Delivery and live order tracking'}
            </div>
          )}
          <div className="mock-hero">
            <img src={`/${theme.image}.webp`} alt="" />
            <div className="relative">
              <h4>
                {theme.heading}
                {kind === 'bakery' && (
                  <svg
                    viewBox="0 0 42 40"
                    className="rays"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.4"
                    strokeLinecap="round"
                  >
                    <path d="M4 15 7 3M15 22 30 9M23 32 37 30" />
                  </svg>
                )}
              </h4>
              <button className="mock-button" onClick={() => go(theme.menu)}>
                {tier === 0 ? `View ${theme.menu.toLowerCase()}` : theme.action} <ArrowRight />
              </button>
            </div>
          </div>
          {listing}
        </>
      )}
      {page === theme.menu && listing}
      {!['Home', theme.menu].includes(page) && (
        <div className="inner-page">
          <button onClick={() => go('Home')} className="inline-flex gap-1 items-center mb-3">
            <ArrowLeft /> Back home
          </button>
          {page === 'About' && (
            <>
              <h4>About {brand}</h4>
              <p>
                {kind === 'bakery'
                  ? 'We bake in small batches every morning, with real butter and a little patience.'
                  : `Discover ${brand}. We bring thoughtful details and personal service to everything we do.`}
              </p>
              <button className="mock-button" onClick={() => go(theme.menu)}>
                Explore {theme.menu}
                <ArrowRight />
              </button>
            </>
          )}
          {page === 'Contact' && (
            <>
              <h4>Get in touch</h4>
              <p>
                Monday – Saturday · 9 AM to 6 PM
                <br />
                hello@{brand.toLowerCase().replace(/[^a-z0-9]/g, '')}.example
              </p>
              {tier > 0 && creative && (
                <button className="mock-button" onClick={() => go(cartName)}>
                  {cartName}
                  <ArrowRight />
                </button>
              )}
            </>
          )}
          {page === 'Detail' && (
            <>
              <h4>{theme.items[selected]}</h4>
              <p>
                {digital
                  ? 'Create a workspace and track your next task.'
                  : 'An independent design project exploring spaces, form and light.'}
              </p>
              <button className="mock-button" onClick={() => go(cartName)}>
                {cartName} <ArrowRight />
              </button>
            </>
          )}
          {page === orderName && (
            <>
              <h4>{orderName}</h4>
              {!history.length ? (
                <p>No activity yet. Try the interactive preview.</p>
              ) : (
                history.map((h, i) => (
                  <p key={i}>
                    {h} · {creative ? 'Saved' : studio ? 'Booked' : 'Preparing'}
                  </p>
                ))
              )}
            </>
          )}
          {page === cartName && (
            <>
              <h4>{cartName}</h4>
              {creative ? (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (digital) {
                        const task = String(new FormData(e.currentTarget).get('new'));
                        setTasks([...tasks, task]);
                        record([task, ...history]);
                        e.currentTarget.reset();
                      } else submit();
                    }}
                  >
                    <input
                      required
                      name="new"
                      placeholder={digital ? 'Add a task' : 'Tell us about your project'}
                      aria-label="Prototype message"
                    />
                    {tier === 2 && (
                      <input
                        type={digital ? 'email' : 'date'}
                        placeholder="Invite teammate by email"
                        aria-label={digital ? 'Invite teammate' : 'Consultation date'}
                        onChange={(e) => setSlot(e.target.value)}
                      />
                    )}
                    <button className="mock-button">{digital ? 'Add task' : 'Send inquiry'}</button>
                  </form>
                  {tasks.map((task, i) => (
                    <p key={i}>
                      <label>
                        <input type="checkbox" /> {task}
                      </label>
                    </p>
                  ))}
                </>
              ) : (
                <>
                  {cart.map(
                    (n, i) =>
                      n > 0 && (
                        <div className="bag-item" key={i}>
                          <img alt="" src={`/${theme.pictures[i]}.webp`} />
                          {theme.items[i]}
                          <button aria-label="Remove one" className="ml-auto" onClick={() => update(i, -1)}>
                            <Minus />
                          </button>
                          {n}
                          <button aria-label="Add one" onClick={() => update(i, 1)}>
                            <Plus />
                          </button>
                        </div>
                      ),
                  )}
                  {count > 0 ? (
                    <>
                      <select
                        aria-label="Fulfillment"
                        value={slot}
                        onChange={(e) => setSlot(e.target.value)}
                      >
                        <option>Tomorrow · 10:00 AM</option>
                        <option>Tomorrow · 2:00 PM</option>
                        {tier === 2 && <option>{studio ? 'Private session' : 'Home delivery'}</option>}
                      </select>
                      <div>
                        <button className="mock-button" onClick={submit}>
                          {studio ? 'Book' : 'Demo checkout'} · ${total}
                          <ArrowRight />
                        </button>
                      </div>
                    </>
                  ) : (
                    <p>Nothing added yet.</p>
                  )}
                  <button className="mt-3 underline block" onClick={() => go(theme.menu)}>
                    Browse {theme.menu}
                  </button>
                </>
              )}
            </>
          )}
          {page === 'Done' && (
            <>
              <Check />
              <h4>{cartName === 'Bag' ? 'Order' : cartName} confirmed!</h4>
              <p>Simulation only. No payment or message was sent.</p>
              {tier === 2 && (
                <button className="mock-button" onClick={() => go(orderName)}>
                  View {orderName}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

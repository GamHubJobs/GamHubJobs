import { useEffect, useRef, useState } from 'react';
import { money } from '../api.js';
import * as payments from '../services/payments.service.js';
import { Action, Load, useLoad } from '../ui.jsx';
import { GRID } from '../layout.js';

const TEAM_WHATSAPP = '2206371941'; // the same number the website uses

/** Opens ModemPay's own page. Shown only when the server has it set up. */
export function PayOnline({ order }) {
  const { data } = useLoad(payments.plans);
  return data?.onlinePayment ? <Action className="btn gold" run={async () => { window.location.assign((await payments.checkout(order.id)).link); }}>Pay online with ModemPay</Action> : null;
}

/** For people coming back from ModemPay. Being here proves nothing, so the server asks ModemPay. */
export function PaymentResult({ id, done }) {
  const [text, setText] = useState('Checking your payment with ModemPay…');
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    (async () => {
      for (let i = 0; i < 4; i++) {
        const { payment, waiting } = await payments.check(id);
        if (payment.status === 'paid') { setText('Payment received. Thank you! If your listing still waits for review, the plan starts when we approve it.'); done(); return; }
        if (!waiting && i > 0) break;
        await new Promise((r) => setTimeout(r, 4000));
      }
      setText('ModemPay has not confirmed a payment for this order. If you did pay, it can take a few minutes: reload this page later. Do not pay twice.');
    })().catch((err) => setText(err.message));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <p className="notice" role="status">{text}</p>;
}

/** Shows paid plans and creates an order. People pay online, or the team collects payment and confirms it. */
export function PlanPicker({ type, listing }) {
  const [order, setOrder] = useState(null);
  if (order) {
    const text = `Hello GamHub Jobs, I would like to pay for order ${order.id} (${type} plan, ${money(order.amount, order.currency)}).`;
    return (
      <div className="notice ok" role="status">
        <p>Order created: {money(order.amount, order.currency)}. Your plan starts after the payment arrives.</p>
        <PayOnline order={order} />
        <a className="btn ghost" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${TEAM_WHATSAPP}?text=${encodeURIComponent(text)}`}>Arrange payment on WhatsApp</a>
      </div>
    );
  }
  return <Load from={payments.plans}>{({ plans, currency }) => (
    <div className={`plans ${GRID} tw:my-4`}>{Object.entries(plans[type]).filter(([, p]) => p.price).map(([key, p]) => (
      <div key={key} className="card">
        <h3>{p.label}</h3>
        <p className="price">{money(p.price, currency)}</p>
        <ul>{p.jobPosts && <li>{p.jobPosts} job posts</li>}<li>{type === 'job' ? 'Each job is live' : 'Live'} for {p.days} days</li>{p.featured && <li>Shown as featured</li>}</ul>
        <Action run={async () => setOrder((await payments.order({ listingType: type, plan: key, ...(listing ? { listingId: listing.id } : {}) })).payment)}>Choose</Action>
      </div>
    ))}</div>
  )}</Load>;
}

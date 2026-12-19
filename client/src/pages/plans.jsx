import { useState } from 'react';
import { money, post } from '../api.js';
import { Action, Load } from '../ui.jsx';

const TEAM_WHATSAPP = '2206371941'; // the same number the website uses

/** Shows paid plans and creates an order. The team collects payment and confirms it. */
export function PlanPicker({ type, listing }) {
  const [order, setOrder] = useState(null);
  if (order) {
    const text = `Hello GamHub Jobs, I would like to pay for order ${order.id} (${type} plan, ${money(order.amount, order.currency)}).`;
    return (
      <div className="notice ok" role="status">
        <p>Order created: {money(order.amount, order.currency)}. Your plan starts after we confirm your payment.</p>
        <a className="btn gold" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${TEAM_WHATSAPP}?text=${encodeURIComponent(text)}`}>Arrange payment on WhatsApp</a>
      </div>
    );
  }
  return <Load path="/payments/plans">{({ plans, currency }) => (
    <div className="grid plans">{Object.entries(plans[type]).filter(([, p]) => p.price).map(([key, p]) => (
      <div key={key} className="card">
        <h3>{p.label}</h3>
        <p className="price">{money(p.price, currency)}</p>
        <ul>{p.jobPosts && <li>{p.jobPosts} job posts</li>}<li>{type === 'job' ? 'Each job is live' : 'Live'} for {p.days} days</li>{p.featured && <li>Shown as featured</li>}</ul>
        <Action run={async () => setOrder((await post('/payments/orders', { listingType: type, plan: key, ...(listing ? { listingId: listing.id } : {}) })).payment)}>Choose</Action>
      </div>
    ))}</div>
  )}</Load>;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { localAnalysis, mergeModel } from '../lib/analyze';

function extract(text: string) {
  const analysis = localAnalysis(text);
  assert.equal(analysis.engine, 'Local NLP');
  const fields = new Map(analysis.findings.map((f) => [f.label, f]));
  assert.equal(fields.size, analysis.findings.length);
  for (const f of fields.values()) {
    if (f.status === 'Missing') {
      assert.equal(f.start, -1);
      assert.equal(f.quote, '');
    } else {
      assert.ok(f.start >= 0 && f.quote.length > 0, f.label);
      assert.equal(text.slice(f.start, f.start + f.quote.length), f.quote, f.label);
    }
  }
  return fields;
}

test('a vague website confirms only the deliverable and asks both page questions', () => {
  const fields = extract('Build a modern website quickly');
  assert.deepEqual(
    [...fields.values()].filter((f) => f.status === 'Confirmed').map((f) => f.quote),
    ['website'],
  );
  assert.equal(fields.get('Page count')?.status, 'Missing');
  assert.match(fields.get('Page count')!.question, /how many pages/i);
  assert.equal(fields.get('Pages')?.status, 'Missing');
  assert.match(fields.get('Pages')!.question, /which pages/i);
  assert.equal(fields.get('Core features')?.status, 'Missing');
  assert.equal(fields.get('Timeline')?.status, 'Unclear');
  assert.equal(fields.get('Visual style')?.status, 'Unclear');
});

test('count, named pages and implementation constraints are separate decisions', () => {
  const fields = extract(
    'Build a 5-page website with a contact form. Use WordPress only. We will provide photos. Done means the form sends email. Launch June 15, 2027. Budget ₹40,000.',
  );
  for (const [label, quote] of [
    ['Page count', '5-page'],
    ['Contact form', 'contact form'],
    ['Technology', 'Use WordPress only'],
    ['Content owner', 'We will provide photos'],
    ['Acceptance criteria', 'Done means the form sends email'],
    ['Timeline', 'June 15, 2027'],
    ['Budget', '₹40,000'],
  ]) {
    assert.equal(fields.get(label)?.status, 'Confirmed', label);
    assert.equal(fields.get(label)?.quote, quote, label);
  }
  assert.equal(fields.get('Pages')?.status, 'Missing');
  const named = extract(
    'A mobile-friendly site with Home, About Us, Services and Contact. Stack: React + Node.js.',
  );
  assert.equal(named.get('Pages')?.quote, 'Home, About Us, Services and Contact');
  assert.equal(named.get('Page count')?.status, 'Missing');
  assert.equal(named.get('Technology')?.quote, 'React + Node.js');
  assert.equal(named.get('Mobile layout')?.status, 'Confirmed');
  assert.ok(!named.has('Visual style'));
  assert.ok(!extract('A mobile friendly app.').has('Pages'));
  assert.equal(extract('A website with a blog and gallery.').get('Pages')?.status, 'Missing');
  assert.equal(extract('A website. Pages: TBD.').get('Pages')?.status, 'Unclear');
});

test('requested design outputs are not missing website requirements or existing assets', () => {
  const fields = extract('Need a logo, brand guide, and three social posts by Friday.');
  for (const label of ['Logo design', 'Brand guide', 'Social posts'])
    assert.equal(fields.get(label)?.status, 'Confirmed', label);
  assert.equal(fields.get('Social posts')?.quote, 'three social posts');
  assert.equal(fields.get('Timeline')?.quote, 'Friday');
  for (const label of ['Deliverable', 'Pages', 'Page count', 'Core features'])
    assert.ok(!fields.has(label), label);
  const supplied = extract('We have a logo and need a website.');
  assert.equal(supplied.get('Logo')?.quote, 'We have a logo');
  assert.ok(!supplied.has('Logo design'));
});

test('ownership, revisions and support terms do not turn into launch deadlines', () => {
  const fields = extract(
    'Client supplies the copy and photos. The client owns the source files. Include two rounds of revisions and 4 weeks of maintenance.',
  );
  assert.equal(fields.get('Content owner')?.quote, 'Client supplies the copy and photos');
  assert.equal(fields.get('Ownership')?.quote, 'client owns the source files');
  assert.equal(fields.get('Revisions')?.quote, 'two rounds of revisions');
  assert.equal(fields.get('Maintenance')?.quote, '4 weeks of maintenance');
  assert.equal(fields.get('Timeline')?.status, 'Missing');
  const roles = 'We supply the photos; you write the copy';
  assert.equal(extract(roles).get('Content owner')?.quote, roles);
  assert.equal(
    extract('Content supplied by the client.').get('Content owner')?.status,
    'Confirmed',
  );
});

test('negative phrases remain visible and are never confirmed as features', () => {
  const fields = extract(
    'Build a website. Checkout is not needed. Delivery is out of scope. No login but add a blog. No maintenance.',
  );
  for (const [label, quote] of [
    ['Payments', 'Checkout is not needed'],
    ['Delivery', 'Delivery is out of scope'],
    ['Accounts', 'No login'],
    ['Maintenance', 'No maintenance'],
  ]) {
    const f = fields.get(label)!;
    assert.equal(f.status, 'Unclear', label);
    assert.equal(f.quote, quote, label);
    assert.match(f.question, /out of scope|exclude/i);
  }
  assert.equal(fields.get('Blog')?.status, 'Confirmed');
  const repeated = 'Delivery requested. Delivery is excluded.';
  assert.equal(extract(repeated).get('Delivery')?.start, repeated.lastIndexOf('Delivery'));
  const list = extract('Checkout and delivery are out of scope.');
  for (const label of ['Payments', 'Delivery']) assert.equal(list.get(label)?.status, 'Unclear');
});

test('a conditional offer to supply photos is not a commitment to provide copy', () => {
  const fields = extract('We need a website with a contact form. I can provide photos if needed.');
  const owner = fields.get('Content owner')!;
  assert.equal(owner.status, 'Unclear');
  assert.equal(owner.quote, 'I can provide photos if needed');
  assert.match(owner.question, /photos/i);
  assert.match(owner.question, /copy/i);
  assert.equal(fields.get('Contact form')?.status, 'Confirmed');
});

test('content deadline and launch are independent, with offsets into the unmasked source', () => {
  const text =
    'Date: June 15\nWe need a website with a blog. We will send photos by May 1. Launch by June 15. Budget is ₹40,000.';
  const fields = extract(text);
  assert.equal(fields.get('Blog')?.status, 'Confirmed');
  assert.equal(fields.get('Content deadline')?.quote, 'May 1');
  assert.equal(fields.get('Timeline')?.quote, 'June 15');
  assert.equal(fields.get('Timeline')?.start, text.lastIndexOf('June 15'));
  assert.equal(fields.get('Budget')?.quote, '₹40,000');
  assert.equal(extract('We will send photos by May 1.').get('Timeline')?.status, 'Missing');
  const reversed = extract('Launch June 15 and send the photos by May 1.');
  assert.equal(reversed.get('Timeline')?.quote, 'June 15');
  assert.equal(reversed.get('Content deadline')?.quote, 'May 1');
  const corrected = extract('Photos May 1, actually May 5. Launch June 15.');
  assert.equal(corrected.get('Content deadline')?.quote, 'May 5');
  assert.equal(corrected.get('Timeline')?.quote, 'June 15');
  assert.equal(extract('Photos next month.').get('Timeline')?.status, 'Missing');
  assert.equal(extract('May 1 photos, June 15 launch.').get('Timeline')?.quote, 'June 15');
  assert.equal(extract('A photo gallery by June 15.').get('Timeline')?.quote, 'June 15');
});

test('explicit corrections replace stale values but alternatives need a decision', () => {
  const fields = extract(
    'We need a website. Budget ₹50,000, actually ₹30,000. The client wants no login. Deadline June 1, actually June 15.',
  );
  assert.equal(fields.get('Budget')?.quote, '₹30,000');
  assert.equal(fields.get('Timeline')?.quote, 'June 15');
  assert.equal(fields.get('Accounts')?.status, 'Unclear');
  const conflicting = extract('Budget $3,000 or $5,000. Launch June 1 or June 15.');
  assert.equal(conflicting.get('Budget')?.status, 'Unclear');
  assert.equal(conflicting.get('Budget')?.quote, '$3,000 or $5,000');
  assert.equal(conflicting.get('Timeline')?.status, 'Unclear');
  assert.equal(conflicting.get('Timeline')?.quote, 'June 1 or June 15');
  assert.equal(extract('Budget $3,000–$5,000.').get('Budget')?.status, 'Confirmed');
});

test('model additions cannot turn an excluded phrase into a positive under a different label', () => {
  const base = localAnalysis('Build a website. Delivery is out of scope.');
  const merged = mergeModel(base, {
    kind: base.kind,
    brand: '',
    items: ['Delivery', 'Shipping'].map((label) => ({
      label,
      quote: 'Delivery',
      status: 'Confirmed',
      question: '',
    })),
  });
  assert.ok(!merged.findings.some((f) => f.status === 'Confirmed' && f.quote === 'Delivery'));
});

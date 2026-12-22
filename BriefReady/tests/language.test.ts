import test from 'node:test';
import assert from 'node:assert/strict';
import { localAnalysis, mergeModel } from '../lib/analyze';

function check(text: string) {
  const { findings } = localAnalysis(text);
  for (const field of findings) {
    if (field.status === 'Missing') {
      assert.equal(field.start, -1);
      assert.equal(field.quote, '');
    } else {
      assert.ok(field.start >= 0 && field.quote.length > 0);
      assert.equal(text.slice(field.start, field.start + field.quote.length), field.quote);
    }
  }
  return (label: string, quote: string, status = 'Confirmed') => {
    const field = findings.find((f) => f.label === label);
    assert.ok(field, label);
    assert.equal(field.quote, quote, label);
    assert.equal(field.status, status, label);
    return field;
  };
}

test('page corrections supersede earlier counts, not unresolved alternatives', () => {
  const text = 'Build a 5-page website. Actually make that 3 pages.';
  const field = check(text)('Page count', '3 pages');
  assert.equal(field.start, text.indexOf('3 pages'));
  assert.equal(field.excerpts, undefined);
  check('A 5-page site with 5 pages.')('Page count', '5-page');
  check('We need 3 or 5 pages.')('Page count', '3 or 5 pages', 'Unclear');
  const conflict = check('Build a 5-page website. We need 3 pages.');
  assert.deepEqual(conflict('Page count', '5-page website. We need 3 pages', 'Unclear').excerpts, [
    '5-page',
    '3 pages',
  ]);
});

test('different suppliers for the same asset conflict; split assignments do not', () => {
  const text = 'We will supply the copy. You will supply the copy.';
  const field = check(text)('Content owner', text.slice(0, -1), 'Unclear');
  assert.deepEqual(field.excerpts, ['We will supply the copy', 'You will supply the copy']);
  for (const assignment of ['We supply photos; you write copy', 'We provide copy. We write copy'])
    check(assignment)('Content owner', assignment);
  const overlap = 'We will send photos and copy. Images provided by you';
  check(overlap)('Content owner', overlap, 'Unclear');
});

test('languages, accessibility and performance have distinct evidence, not a deadline', () => {
  const field = check(
    'We need a bilingual website in English and Hindi. It must meet WCAG 2.2 AA and load in under 2 seconds.',
  );
  field('Languages', 'bilingual website in English and Hindi');
  field('Accessibility', 'WCAG 2.2 AA');
  field('Performance', 'load in under 2 seconds');
  field('Timeline', '', 'Missing');
  field('Content owner', '', 'Missing');
  check('Pages should load in 2 seconds.')('Timeline', '', 'Missing');
});

test('estimated and unapproved amounts keep the qualifying words', () => {
  for (const quote of ['around ₹30,000', '₹30,000, not final', 'approx. $450', '₹30k ke aas-paas'])
    check(`Budget ${quote}.`)('Budget', quote, 'Unclear');
  check('Budget ₹30,000.')('Budget', '₹30,000');
});

test('Hinglish: postposed negation ends at the clause; scope and split roles stay verbatim', () => {
  const field = check(
    '👋 5 page ki website chahiye. Login nahi chahiye, bas contact form aur booking chahiye. Shayad payment gateway. Photos hum denge, copy aap likhenge. Budget lagbhag 30 hazaar. 2 hafte mein launch.',
  );
  field('Page count', '5 page');
  field('Accounts', 'Login nahi chahiye', 'Unclear');
  field('Contact form', 'contact form');
  field('Booking', 'booking');
  field('Payments', 'Shayad payment gateway', 'Unclear');
  field('Content owner', 'Photos hum denge, copy aap likhenge');
  field('Budget', 'Budget lagbhag 30 hazaar', 'Unclear');
  field('Timeline', '2 hafte mein');
  check('Jaldi chahiye.')('Timeline', 'Jaldi', 'Unclear');
  const estimate = check('Budget 30k hai, final nahi hai. 2-3 hafte mein chahiye.');
  estimate('Budget', 'Budget 30k hai, final nahi hai', 'Unclear');
  estimate('Timeline', '2-3 hafte mein', 'Unclear');
});

test('Hindi uses source digits, danda boundaries and separate asset and launch dates', () => {
  const field = check(
    '📌 हमें ५ पेज की वेबसाइट चाहिए। लॉगिन और पेमेंट नहीं चाहिए लेकिन संपर्क फ़ॉर्म चाहिए। शायद गैलरी। फोटो हम १५ जून तक देंगे। लॉन्च ३० जून तक। बजट करीब ३०,००० रुपये है।',
  );
  field('Project type', 'वेबसाइट');
  field('Page count', '५ पेज');
  field('Accounts', 'लॉगिन और पेमेंट नहीं चाहिए', 'Unclear');
  field('Payments', 'पेमेंट नहीं चाहिए', 'Unclear');
  field('Contact form', 'संपर्क फ़ॉर्म');
  field('Gallery', 'शायद गैलरी', 'Unclear');
  field('Content owner', 'फोटो हम १५ जून तक देंगे');
  field('Content deadline', '१५ जून तक');
  field('Timeline', '३० जून तक');
  field('Budget', 'करीब ३०,००० रुपये', 'Unclear');
  check('दो हफ्ते में चाहिए।')('Timeline', 'दो हफ्ते में');
});

test('Spanish: an article is not a page count and “5 p” is not a time', () => {
  const field = check('Necesitamos una página web de 5 páginas con formulario de contacto.');
  field('Page count', '5 páginas');
  field('Project type', 'página web');
  field('Contact form', 'formulario de contacto');
  field('Timeline', '', 'Missing');
});

test('Spanish scope, tentative feature, supplier, amounts and timing stay in Spanish', () => {
  const field = check(
    'Una tienda online. Sin pagos, pero con reservas. Quizás una galería. Nosotros enviaremos las fotos el 5 de abril. Presupuesto de unos 1.500 €. Lanzamiento en dos semanas.',
  );
  field('Project type', 'tienda online');
  field('Payments', 'Sin pagos', 'Unclear');
  field('Booking', 'reservas');
  field('Gallery', 'Quizás una galería', 'Unclear');
  field('Content owner', 'Nosotros enviaremos las fotos');
  field('Content deadline', '5 de abril');
  field('Timeline', 'en dos semanas');
  field('Budget', 'unos 1.500 €', 'Unclear');
});

test('model aliases cannot restore old, excluded, approximate, conflicting or invented evidence', () => {
  const base = localAnalysis(
    'Build a 5-page website. Actually make that 3 pages. Budget around ₹30,000. लॉगिन नहीं चाहिए। Sin pagos. We will supply the copy. You will supply the copy.',
  );
  const merged = mergeModel(base, {
    kind: base.kind,
    brand: '',
    items: [
      '5-page website',
      '5-page',
      '₹30,000',
      'लॉगिन',
      'pagos',
      'You will supply the copy',
      'translation',
    ].map((quote, i) => ({ label: `Alias ${i}`, status: 'Confirmed', question: '', quote })),
  });
  assert.deepEqual(merged.findings, base.findings);
});

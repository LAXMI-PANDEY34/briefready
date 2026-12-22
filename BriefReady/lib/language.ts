// Match directly against the source: JS \b doesn't delimit Devanagari words or
// accented endings. Never transliterate the text used for quotes and offsets.
export function phrase(source: string) {
  return new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}])(?:${source})(?![\p{L}\p{M}\p{N}])`, 'iu');
}

export const website = phrase(
  'web ?site|site|online store|वेबसाइट|वेब साइट|साइट|ऑनलाइन (?:स्टोर|दुकान)|(?:sitio|p[aá]gina) web|(?<=una )web|tienda (?:online|en línea)',
);
export const projectType = phrase(
  `mobile app|web app|landing page|portfolio website|${website.source}|app|portfolio|dashboard|platform|application|software|portal|(?:मोबाइल )?ऐप|पोर्टफोलियो|aplicaci[oó]n(?: m[oó]vil)?|portafolio`,
);
export const count = String.raw`(?:[0-9०-९]+|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|chaar|char|paanch|panch|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)`;
const pageUnit = '(?:pages?|पेज|पन्ने|पृष्ठ|p[aá]ginas?(?! web))';
// Include both alternatives when only the second has a unit: “3 or 5 pages”.
export const pageCount = phrase(
  `(?:${count}|single)(?:[ -]${pageUnit}|(?= (?:or|ya|या|o) ${count} ${pageUnit}))`,
);
const page =
  '(?:होम|हमारे बारे में|सेवाएं|सेवाएँ|संपर्क|ब्लॉग|गैलरी|inicio|nosotros|servicios|contacto|galería|precios|productos)';
export const namedPages = phrase(`${page}(?:(?:, +| और | y )${page}){1,12}`);

const aliases: Record<string, string> = {
  Blog: 'ब्लॉग',
  'Menu browsing': 'मेन्यू|मेनू|menú',
  'Online ordering': 'ऑनलाइन ऑर्डर|pedidos (?:online|en línea)',
  'Product catalog': 'कैटलॉग|catálogo(?: de productos)?',
  Cart: 'कार्ट|carrito(?: de compras)?',
  Payments: '(?:ऑनलाइन )?(?:पेमेंट|भुगतान)|चेकआउट|pagos?(?: en línea| online)?|pasarela de pago',
  Delivery: 'डिलीवरी|envíos|envío (?:a domicilio|gratis)|entrega a domicilio',
  Booking: '(?:ऑनलाइन )?बुकिंग|अपॉइंटमेंट|reservas?(?: en línea| online)?|citas',
  Gallery: '(?:फोटो )?गैलरी|galer[ií]a(?: de fotos)?',
  'Contact form': '(?:संपर्क|कॉन्टैक्ट|कॉन्टेक्ट) फ़?[ॉा]र्म|formulario de contacto',
  Accounts: 'लॉग(?:िन| ?इन)|साइन अप|inicio de sesi[oó]n|registro de usuarios|cuentas de usuario',
  Search: 'खोज|सर्च|buscador|búsqueda',
  Messaging: 'व्हाट्सऐप|व्हाट्सएप|चैट|chat en vivo',
  'Mobile layout': 'मोबाइल फ्रेंडली|रेस्पॉन्सिव|adaptable a móviles',
  'Logo design': 'लोगो|logotipo',
};
export function localized(label: string, pattern: RegExp) {
  return aliases[label]
    ? new RegExp(`${pattern.source}|${phrase(aliases[label]).source}`, 'iu')
    : pattern;
}

const notNeeded = 'nahi+n?|nhi|नहीं|नही';
export const negative = phrase(
  `no(?! (?:more|later) than)|(?:do |does |will )?not|without|don['’]t|doesn['’]t|won['’]t|avoid|skip|omit|exclude[ds]?|excluding|out[ -]of[ -]scope|outside (?:the )?scope|leave out|${notNeeded}|mat (?:karo|rakhna)|मत|बिना|sin|excluir|fuera de alcance`,
);
const maybe =
  'sha?yad|shaayad|ho sakta hai|शायद|हो सकता है|वैकल्पिक|quiz[aá]s?|tal vez|opcional|si es posible';
export const tentative = phrase(
  `maybe|perhaps|might|could add|optional|possibly|if (?:needed|required|possible|necessary|there is time|budget allows)|${maybe}|agar (?:zaroorat|zarurat|possible) ho|ज़रूरत हो तो|posiblemente`,
);
const group = 'login|payments?|checkout|delivery|लॉगिन|पेमेंट|भुगतान|डिलीवरी|pagos?|reservas?';
export const localSuffix = new RegExp(
  String.raw`^\s*(?:(?:aur|और|y) (?:${group}) )?(?:` +
    `(?:(?:ki|की) (?:zaroorat|zarurat|ज़रूरत|जरूरत) )?(?:${notNeeded})` +
    `(?: (?:chahiye|chahie|chaiye|hai|chahte|rakhna|karna|चाहिए|चाहिये|है|चाहते|रखना|करना))?` +
    String.raw`|(?:es )?opcional|no (?:es necesario|se necesita|incluido)|fuera de alcance|baad mein?|बाद में|${maybe})(?![\p{L}\p{M}])`,
  'iu',
);
export const approximate = phrase(
  'around|about|roughly|approximately|approx|estimated?|ballpark|lagbhag|lagbhag se|kareeb|karib|takriban|aas[ -]?paas|लगभग|करीब|क़रीब|आसपास|अनुमानित|aproximadamente|aprox|alrededor de|unos|unas|cerca de',
);

// Track only the explicitly named speaker and asset categories. In particular,
// a first-person pronoun does not establish that the speaker is the client.
const assets = [
  'photos?|images?|pictures|फ़?ोटो|तस्वीरें|फोटोज|fotos?|imágenes',
  'copy|text|content|कॉपी|कंटेंट|सामग्री|टेक्स्ट|textos?|contenido',
  'videos?|वीडियो|vídeos?',
  'assets',
];
const asset = `(?:${assets.join('|')})`;
const list = `${asset}(?:(?:, (?:and )?| (?:and|aur|और|y|&) |/)(?:(?:the|las|los) )?${asset})*`;
const person = 'we|i|our team|you|your team|client|freelancer|designer|developer';
const hindiPerson = 'hum|ham|main|mai|aap|tum|client|हम|मैं|आप|तुम|क्लाइंट';
const hindiVerb =
  '(?:(?:provide|share|send|प्रोवाइड|शेयर) )?(?:denge|dega|dunga|dungi|bhejenge|bhejunga|bhejungi|karenge|karega|karunga|karungi|likhenge|de sakte hain|देंगे|देगा|दूँगा|दूंगा|दूंगी|भेजेंगे|भेजूंगा|भेजूंगी|करेंगे|लिखेंगे|दे सकते हैं)';
const spanishWe =
  'aporto|aportaré|aportamos|aportaremos|envío|enviamos|enviaremos|enviaré|proporciono|proporcionaré|proporcionamos|proporcionaremos|entregaremos|daremos|podemos enviar';
const supplies =
  '(?:sends?|provides?|suppl(?:y|ies)|writes?|creates?|handles?|delivers?|prepares?|uploads?|shares?)';
export const owner = phrase(
  `(?:${person})(?:['’]ll| will| can| may| might| must| to)? ${supplies}(?: (?:all|our|the|my|your|website|product|final|site|own)){0,4} ${list}` +
    `|${list} (?:will be |to be )?(?:(?:provided|supplied|written|sent) by|from) (?:the )?(?:${person}|us|me)` +
    `|(?:(?:${hindiPerson}) ${list}|${list} (?:${hindiPerson})) (?:[0-9०-९]{1,2} [\\p{L}\\p{M}]+ (?:tak|तक) )?(?:(?:${notNeeded}) )?${hindiVerb}` +
    `|(?:(?:(?:nosotros|yo) )?(?:${spanishWe})|(?:el )?cliente (?:aportará|enviará|proporcionará|escribirá)|(?:tú )?(?:escribirás|enviarás)) (?:las |los |el )?${list}`,
);
const roles = [
  phrase(`we|i|us|me|our team|hum|ham|main|mai|हम|मैं|nosotros|yo|${spanishWe}`),
  phrase('you|your team|aap|tum|आप|तुम|tú|enviarás|escribirás'),
  phrase('client|क्लाइंट|cliente'),
  phrase('designer'),
  phrase('developer'),
  phrase('freelancer'),
];
const assetKinds = assets.map(phrase);
export function conflictingOwners(quotes: string[]) {
  return assetKinds.some((asset) => {
    const providers = quotes
      .filter((q) => asset.test(q))
      .map((q) => roles.findIndex((role) => role.test(q)));
    return new Set(providers).size > 1;
  });
}

const months =
  'जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre';
const period = `(?:${count} *[-–—] *)?${count}`;
export const localDate = phrase(
  `(?:[0-9०-९]{1,2} (?:de )?(?:${months})(?: (?:de )?[0-9०-९]{4})?|आज|कल|परसों)(?: तक)?` +
    `|(?:aaj|kal|parso) tak|hoy|mañana|en ${period} (?:d[ií]as?|semanas?|mes(?:es)?)` +
    `|${period} (?:din(?:on)?|hafta|hafte|hafton|mahine|days?|weeks?|months?) (?:mein|me|tak|ke andar)` +
    `|${period} (?:दिनों|दिन|हफ्ते|हफ्तों|हफ़्ते|हफ़्तों|सप्ताह|महीने|महीनों) (?:में|तक|के अंदर|के भीतर)`,
);
export const vagueTime = phrase(
  `asap|soon|fast|quickly|urgent(?:ly)?|flexible|next month|this month|jaldi(?: se jaldi)?|agle (?:hafte|mahine)|जल्दी(?: से जल्दी)?|अगले (?:हफ्ते|सप्ताह|महीने)|pronto|urgente|la próxima semana|el próximo mes|${count} (?:weeks?|din|hafte|दिन|हफ्ते|सप्ताह|semanas?|días?)(?! (?:of )?maintenance)`,
);

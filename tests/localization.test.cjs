const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
function load(relativePath, mocks = {}, cache = new Map()) {
  const file = path.resolve(root, relativePath);
  if (cache.has(file)) return cache.get(file);
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const compiledModule = { exports: {} };
  cache.set(file, compiledModule.exports);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(code, {
    exports: compiledModule.exports,
    module: compiledModule,
    require: (name) => {
      if (name in mocks) return mocks[name];
      if (!name.startsWith('.')) return require(name);
      const target = path.resolve(path.dirname(file), name);
      return load(path.extname(target) ? target : target + '.ts', mocks, cache);
    },
  }, { filename: file });
  return compiledModule.exports;
}

const { languages, detectVisitorLanguage, languageFromLocale } = load('app/app/languages.ts');
const { translateText } = load('app/app/public-locales.ts');
const { translateDocumentText } = load('app/app/content-locales.ts');
const { siteCopy } = load('app/app/seo-copy.ts');
const { getManagerPremiumPrices, getManagerPremiumFaq } = load('lib/public-pricing.ts');
const newLanguages = ['PL', 'HU', 'CS', 'DA', 'SV', 'NO', 'IS', 'TR'];

test('player guide has complete localized content for every site language', () => {
  const { playerGuideCopy } = load('app/player/quick-start/guide-copy.ts');
  for (const { code } of languages) {
    const guide = playerGuideCopy[code];
    assert.ok(guide?.title && guide.intro && guide.tipsTitle, `${code}: missing guide heading`);
    assert.equal(guide.steps.length, 6, `${code}: missing guide steps`);
    assert.equal(guide.tips.length, 3, `${code}: missing guide tips`);
    const accessLabels = code === 'RO'
      ? ['Începe acum', 'Jucători', 'Web Browser']
      : ['Start now', 'Players', 'Web Browser'].map(key => translateText(code, key));
    for (const label of accessLabels) {
      assert.ok(guide.steps[0].body.includes(label), `${code}: guide does not match access button ${label}`);
    }
    const strings = [guide.title, guide.intro, guide.tipsTitle, ...guide.steps.flatMap(step => [step.title, step.body]), ...guide.tips];
    const english = playerGuideCopy.EN;
    const englishStrings = [english.title, english.intro, english.tipsTitle, ...english.steps.flatMap(step => [step.title, step.body]), ...english.tips];
    strings.forEach((value, index) => {
      assert.ok(value.trim(), `${code}: empty guide text`);
      if (code !== 'EN') assert.notEqual(value, englishStrings[index], `${code}: untranslated guide text`);
    });
  }
});

test('updated manager setup instructions are translated in every additional language', () => {
  for (const { code } of languages.filter(({ code }) => !['RO', 'EN'].includes(code))) {
    for (const key of [
      'Set up your first sports venue in 4 steps.',
      'Open or resume the setup guide from your dashboard.',
      'Enter the venue name, address, city, county or region and country, then mark its exact position on the map.',
      'slot price in the venue’s currency',
      'You can publish each court from the Sports venues and areas menu. Players can book in the app when app bookings are enabled for the venue; otherwise, they can contact you by phone.',
      'Turn on Publish online on a court card to show that court in SportMe Player. Turn it off to hide the court.',
    ]) {
      assert.notEqual(translateDocumentText(key, code), key, `${code}: untranslated manager correction`);
    }
  }
});

test('browser language takes priority over location, with country and English fallbacks', () => {
  assert.equal(detectVisitorLanguage('RO', ['pl-PL', 'en-US']), 'PL');
  assert.equal(detectVisitorLanguage('PL', ['ro-RO']), 'RO');
  assert.equal(detectVisitorLanguage('CH', ['fr-CH', 'de-CH']), 'FR');
  assert.equal(detectVisitorLanguage('CZ', ['xx-XX', 'cs-CZ']), 'CS');
  for (const [country, code] of Object.entries({ PL: 'PL', HU: 'HU', CZ: 'CS', DK: 'DA', SE: 'SV', NO: 'NO', IS: 'IS', TR: 'TR', LI: 'DE' })) {
    assert.equal(detectVisitorLanguage(country, ['xx-XX']), code);
  }
  assert.equal(detectVisitorLanguage('JP', ['ja-JP']), 'EN');
  assert.equal(detectVisitorLanguage(undefined, []), 'EN');
  assert.equal(languageFromLocale('nb-NO'), 'NO');
  assert.equal(languageFromLocale('nn-NO'), 'NO');
  assert.equal(languageFromLocale('no-NO'), 'NO');
  assert.equal(languageFromLocale('  cs_CZ  '), 'CS');
  assert.equal(languageFromLocale('tr-TR'), 'TR');
});

async function serverLanguage(cookieValues, headerValues) {
  const mocks = {
    react: { cache: (fn) => fn },
    'next/headers': {
      cookies: async () => ({ get: (name) => cookieValues[name] ? { value: cookieValues[name] } : undefined }),
      headers: async () => ({ get: (name) => headerValues[name] ?? null }),
    },
  };
  return load('app/app/server-language.ts', mocks).getServerLanguage();
}

test('server honours manual cookies, weighted browser preferences and rejected languages', async () => {
  assert.equal(await serverLanguage({ sportmeLanguage: 'HU' }, { 'accept-language': 'pl-PL', 'x-vercel-ip-country': 'RO' }), 'HU');
  assert.equal(await serverLanguage({}, { 'accept-language': 'en-US;q=0.5,sv-SE;q=0.9', 'x-vercel-ip-country': 'RO' }), 'SV');
  assert.equal(await serverLanguage({}, { 'accept-language': 'hu;q=0,tr-TR;q=1' }), 'TR');
  assert.equal(await serverLanguage({ sportmeLanguage: 'INVALID' }, { 'accept-language': 'nb-NO', 'x-vercel-ip-country': 'DK' }), 'NO');
  assert.equal(await serverLanguage({ sportmeVisitorCountry: 'IS' }, { 'accept-language': 'ja-JP' }), 'IS');
});

test('each added language covers public UI, guides, legal text, Romanian FAQ and metadata', () => {
  const oldDocuments = JSON.parse(fs.readFileSync(path.join(root, 'app/app/locales/fr.json'), 'utf8'));
  const publicKeys = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'app/app/locales/public-pl.json'), 'utf8')));
  const unchanged = new Set(['SportMe Manager', 'SportMe Player', 'Google Analytics', 'WhatsApp']);
  for (const code of newLanguages) {
    const dictionary = JSON.parse(fs.readFileSync(path.join(root, `app/app/locales/${code.toLowerCase()}.json`), 'utf8'));
    const ui = JSON.parse(fs.readFileSync(path.join(root, `app/app/locales/public-${code.toLowerCase()}.json`), 'utf8'));
    for (const key of publicKeys) {
      assert.ok(ui[key]?.trim(), `${code}: missing UI ${key}`);
      assert.equal(translateText(code, key), ui[key]);
    }
    for (const source of ['english', 'romanian']) {
      for (const key of Object.keys(oldDocuments[source])) {
        assert.ok(dictionary[source][key]?.trim(), `${code}: missing ${source} ${key}`);
        assert.equal(translateDocumentText(key, code, source), dictionary[source][key]);
      }
    }
    for (const page of Object.values(siteCopy)) {
      assert.ok(page[code].title && page[code].description);
      assert.notEqual(page[code].description, page.EN.description);
    }
    for (const key of ['Sports venue details', 'Enter the sports venue name, contact person, phone number and email address.', 'Google Play subscriptions are being prepared for the Android app. This option will be available after the version that includes it is released.']) {
      assert.notEqual(translateDocumentText(key, code), key, `${code}: untranslated guide`);
    }
    for (const [key, value] of Object.entries(dictionary.english)) {
      if (!unchanged.has(key)) assert.ok(value.length > 0);
      for (const literal of key.match(/https?:\/\/[^\s]+|office@sportme\.ro|\{\w+\}/g) ?? []) {
        assert.ok(value.includes(literal), `${code}: missing literal ${literal}`);
      }
    }
  }
});

test('all 15 languages have flags and visitor language detection is unchanged', () => {
  assert.equal(languages.length, 15);
  for (const language of languages) for (const flag of language.flags) {
    assert.ok(fs.existsSync(path.join(root, `public/flags/${flag}.svg`)));
  }
  assert.equal(detectVisitorLanguage('RO', ['tr-TR']), 'TR');
});

test('Manager Premium uses the visitor country for pricing in all 15 languages', () => {
  const euroCountries = ['AT', 'BE', 'BG', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE',
    'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES'];
  const localPrices = {
    LI: [5, 'CHF'], CH: [5, 'CHF'], CZ: [149, 'CZK'], DK: [49, 'DKK'], GB: [5.90, 'GBP'],
    HU: [2490, 'HUF'], IS: [6.90, 'USD'], NO: [79, 'NOK'], PL: [24.99, 'PLN'],
    RO: [36.49, 'RON'], SE: [79, 'SEK'], TR: [399.99, 'TRY'],
  };
  for (const { code, locale } of languages) {
    for (const country of [...euroCountries, ...Object.keys(localPrices), 'US', null, '', 'XX']) {
      const prices = getManagerPremiumPrices(code, country);
      const local = localPrices[country];
      if (!local) {
        assert.match(prices.amount, /^6[.,]90 €$/);
      } else if (country === 'RO') {
        assert.match(prices.amount, code === 'RO' ? /^36,49 lei$/ : /^36[.,]49 RON$/);
      } else {
        const [value, currency] = local;
        const formatted = new Intl.NumberFormat(locale, {
          style: 'currency', currency, minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
        }).format(value);
        assert.equal(prices.amount, formatted, `${country} in ${code}`);
      }
      assert.equal(prices.price, `${prices.amount}/${prices.period}`);
      assert.equal(prices.googlePlay, undefined);
      assert.equal(prices.appStore, undefined);
      assert.equal(getManagerPremiumFaq(code, country).answer, prices.price);
    }
  }
  assert.equal(getManagerPremiumPrices('RO', ' ro ').price, '36,49 lei/lună');
  assert.equal(getManagerPremiumPrices('EN', 'RO').price, '36.49 RON/month');
  assert.equal(getManagerPremiumPrices('RO', 'DE').price, '6,90 €/lună');
  assert.equal(getManagerPremiumPrices('EN', 'gb').price, '£5.90/month');
  assert.equal(getManagerPremiumPrices('constructor', 'XX').price, '6.90 €/month');
});

test('ECB reference data is parsed and only valid recent rates are used', () => {
  const { parseEcbRates, getLocalEquivalent, getCountryCurrency, getExchangeRateCycle, isRecentRateDate } = load('lib/public-exchange-rates.ts');
  const date = new Date().toISOString().slice(0, 10);
  const snapshot = parseEcbRates(`<Cube><Cube time='${date}'><Cube currency='RON' rate='5.30'/><Cube rate="0.84" currency="GBP"/><Cube currency='PLN' rate='4.4'/><Cube currency='HUF' rate='365'/><Cube currency='USD' rate='1.07'/><Cube currency='TRY' rate='0'/><Cube currency='BAD' rate='not-a-rate'/></Cube></Cube>`);
  assert.equal(snapshot.date, date);
  assert.equal(snapshot.rates.RON, 5.3);
  assert.equal(snapshot.rates.GBP, 0.84);
  assert.equal(snapshot.rates.TRY, undefined);
  assert.equal(snapshot.rates.BAD, undefined);
  assert.throws(() => parseEcbRates("<Cube/>"));
  assert.throws(() => parseEcbRates("<Cube time='2026-02-31'><Cube currency='RON' rate='5'/></Cube>"));
  assert.throws(() => parseEcbRates("<Cube time='2026-12-24'><Cube currency='RON' rate='0'/></Cube>"));
  assert.equal(getCountryCurrency(' ro '), 'RON');
  assert.equal(getCountryCurrency('BG'), undefined);
  assert.equal(getCountryCurrency('DE'), undefined);
  assert.equal(getCountryCurrency('constructor'), undefined);
  assert.equal(getCountryCurrency('XX'), undefined);
  assert.equal(isRecentRateDate('2026-12-24', new Date('2026-12-27T09:00:00Z')), true);
  assert.equal(isRecentRateDate('2026-12-01', new Date('2026-12-27T09:00:00Z')), false);
  assert.equal(isRecentRateDate('2026-12-28', new Date('2026-12-27T09:00:00Z')), false);
  assert.equal(getExchangeRateCycle(new Date('2026-12-24T15:59:00Z')), '2026-12-23');
  assert.equal(getExchangeRateCycle(new Date('2026-12-24T16:00:00Z')), '2026-12-24');
  assert.equal(getExchangeRateCycle(new Date('2026-07-07T14:59:00Z')), '2026-07-06');
  assert.equal(getExchangeRateCycle(new Date('2026-07-07T15:00:00Z')), '2026-07-07');
  assert.equal(getLocalEquivalent(1, 'RO', 'ro-RO', 'RO', snapshot), '≈ 5,30 lei');
  assert.equal(getLocalEquivalent(1, 'EN', 'en-GB', 'US', snapshot), '≈ 1.07 USD');
  assert.equal(getLocalEquivalent(1, 'EN', 'en-GB', 'RO', { date: '2000-01-01', rates: { RON: 5.30 } }), undefined);
  assert.equal(getLocalEquivalent(1, 'EN', 'en-GB', 'RO', { date, rates: { RON: -5.30 } }), undefined);
});

test('Both SportMe iOS apps are live in the public download and access menus', () => {
  const { appStoreUrls } = load('lib/public-app-links.ts');
  assert.equal(appStoreUrls.manager, 'https://apps.apple.com/ro/app/sportme-manager/id6836846860');
  assert.equal(appStoreUrls.player, 'https://apps.apple.com/ro/app/sportme-player/id6823907031');
  for (const product of ['Manager', 'Player']) {
    const source = fs.readFileSync(path.join(root, `app/components/${product}AccessModal.tsx`), 'utf8');
    assert.match(source, new RegExp(`href: appStoreUrls\\.${product.toLowerCase()},\\s*status: \\{ label: t\\("about.cta.live"\\), tone: "live" \\}`));
    assert.doesNotMatch(source, /about\.cta\.soon|disabled:\s*true/);
  }
  const platformModal = fs.readFileSync(path.join(root, 'app/components/PlatformDownloadModal.tsx'), 'utf8');
  assert.match(platformModal, /card\.id === "apple" \? appStoreUrls\[audience\]/);
  assert.doesNotMatch(platformModal, /available:\s*false|card\.available|text\("Soon"/);
  const seoContent = fs.readFileSync(path.join(root, 'app/components/SeoContentPage.tsx'), 'utf8');
  assert.match(seoContent, /href=\{appStoreUrls\.player\}/);
  for (const { code } of languages) {
    const platforms = translateText(code, '- Android, iOS, Web.', '- Android, iOS, Web.');
    const published = translateText(code, 'Google Play, App Store, Web.', 'Google Play, App Store, Web.');
    assert.match(platforms, /Android, iOS,/);
    assert.match(published, /Google Play, App Store,/);
    assert.doesNotMatch(platforms + published, /\([^)]*\)/);
  }
});

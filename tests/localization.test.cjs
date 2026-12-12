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

test('Manager Premium uses visitor country rather than site language for currency', () => {
  for (const [language, country, play, apple] of [
    ['RO', 'RO', /28,80 lei/, /28,49 lei/],
    ['EN', 'RO', /28\.80 RON/, /28\.49 RON/],
    ['RO', 'NL', /4,80 €/, /4,79 €/],
    ['EN', 'nl', /4\.80 €/, /4\.79 €/],
    ['EN', 'GB', /3\.80 GBP/, /3\.79 GBP/],
    ['EN', 'IS', /4\.80 €/, /4\.79 USD/],
    ['EN', 'SE', /54\.80 SEK/, /54 SEK/],
  ]) {
    const prices = getManagerPremiumPrices(language, country);
    assert.match(prices.googlePlay, play);
    assert.match(prices.appStore, apple);
    const answer = getManagerPremiumFaq(language, country).answer;
    assert.equal(answer, [prices.googlePlay, prices.appStore, prices.note].join(' '));
    assert.doesNotMatch(answer, /12[.,]99|2[.,]99|in Romania|în România/);
  }
});

test('Manager Premium never guesses an unlisted storefront rate', () => {
  for (const country of [null, '', 'US', 'XX', 'constructor']) {
    const prices = getManagerPremiumPrices('RO', country);
    assert.equal(prices.googlePlay, undefined);
    assert.equal(prices.appStore, undefined);
    assert.equal(getManagerPremiumFaq('RO', country).answer, prices.note);
  }
  const liechtenstein = getManagerPremiumPrices('EN', 'LI');
  assert.match(liechtenstein.googlePlay, /3\.80 CHF/);
  assert.equal(liechtenstein.appStore, undefined);
});

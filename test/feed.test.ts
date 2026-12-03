import assert from 'node:assert/strict';
import test from 'node:test';
import { parseCap, parseIndex, resolveAlerts, SACHET_ANDHRA_FEED } from '../lib/alerts.ts';
import { fetchBulletin } from '../lib/sachet.ts';

const now = new Date('2026-12-03T12:00:00Z');
const detail = (n: string) => 'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=' + n;
const feed = SACHET_ANDHRA_FEED;
const index = (links: string[] = []) => '<html><a href="' + feed + '">Andhra Pradesh: CAP Disaster Alert Feeds</a><dl>' +
  links.map((url) => '<dd><a href="' + url + '">CAP</a></dd>').join('') + '</dl></html>';
function cap(n: string, options: Partial<Record<'area'|'headline'|'status'|'type'|'sent'|'expires'|'refs'|'scope'|'lgdCode', string>> = {}) {
  const o = { area: 'Visakhapatnam district, Andhra Pradesh', headline: 'Synthetic warning near Visakhapatnam',
    status: 'Actual', scope: 'Public', type: 'Alert', sent: '2026-12-03T11:00:00Z', expires: '2026-12-03T13:00:00Z', refs: '', ...options };
  return `<cap:alert xmlns:cap="urn:oasis:names:tc:emergency:cap:1.2">
  <cap:identifier>IN-${n}</cap:identifier><cap:sender>IMD-Andhra</cap:sender>
  <cap:sent>${o.sent}</cap:sent><cap:status>${o.status}</cap:status>
  <cap:msgType>${o.type}</cap:msgType><cap:scope>${o.scope}</cap:scope><cap:references>${o.refs}</cap:references>
  <cap:info><cap:language>en-IN</cap:language><cap:category>Met</cap:category><cap:event>Cyclone</cap:event>
  <cap:urgency>Immediate</cap:urgency><cap:severity>Severe</cap:severity><cap:certainty>Observed</cap:certainty>
  <cap:effective>2026-12-03T11:00:00Z</cap:effective><cap:expires>${o.expires}</cap:expires>
  <cap:headline>${o.headline}</cap:headline><cap:area><cap:areaDesc>${o.area}</cap:areaDesc>${o.lgdCode ? `<cap:geocode><cap:valueName>LGD District Code</cap:valueName><cap:value>${o.lgdCode}</cap:value></cap:geocode>` : ''}</cap:area>
  </cap:info></cap:alert>`;
}
const parse = (n: string, o?: Parameters<typeof cap>[1]) => parseCap(cap(n, o), detail(n));
function actual(n: string, o?: Parameters<typeof cap>[1]) {
  const m = parse(n, o); assert.ok(m); return m;
}
test('the public Actual Vizag CAP produces its issuer, original notice, and valid dates', () => {
  const [a] = resolveAlerts([actual('100')], now);
  assert.ok(a);
  assert.equal(a.id, 'IN-100');
  assert.equal(a.issuer, 'IMD-Andhra');
  assert.deepEqual(a.areas, ['Visakhapatnam district, Andhra Pradesh']);
  assert.equal(a.issuedAt, '2026-12-03T11:00:00.000Z');
  assert.equal(a.expiresAt, '2026-12-03T13:00:00.000Z');
  assert.equal(a.url, detail('100'));
});
test('headline-only, broad areas, and other districts do not establish a Vizag match', () => {
  for (const area of ['Krishna district, Andhra Pradesh', 'Coastal areas of Andhra Pradesh']) {
    assert.deepEqual(resolveAlerts([actual('101', {area})], now), []);
  }
});
test('selected district scope accepts an explicit Tamil Nadu notice and rejects cross-state or broad areas', () => {
  const chennai = actual('118', { area: 'Chennai district, Tamil Nadu', headline: 'Headline also names Visakhapatnam' });
  assert.deepEqual(resolveAlerts([chennai], now, 'chennai').map(alert => alert.areas), [['Chennai district, Tamil Nadu']]);
  assert.deepEqual(resolveAlerts([chennai], now, 'visakhapatnam'), []);
  assert.deepEqual(resolveAlerts([actual('119', { area: 'Coastal areas of Tamil Nadu' })], now, 'chennai'), []);
  assert.deepEqual(resolveAlerts([actual('122', { area: 'Tamil Nadu' })], now, 'chennai').map(alert => alert.id), ['IN-122']);
  assert.deepEqual(resolveAlerts([actual('123', { area: 'Tamil Nadu and Puducherry' })], now, 'chennai'), []);
  assert.deepEqual(resolveAlerts([actual('120', { area: 'Visakhapatnam district, Andhra Pradesh' })], now, 'chennai'), []);
});
test('LGD geocodes can resolve a broad island notice to its named district', () => {
  const broadWithCode = actual('125', { area: '2 districts of Andaman and Nicobar Islands', lgdCode: '602' });
  assert.deepEqual(resolveAlerts([broadWithCode], now, 'south-andaman').map(alert => alert.id), ['IN-125']);
  assert.deepEqual(resolveAlerts([broadWithCode], now, 'nicobar'), []);
});
test('expired and future messages are not current', () => {
  assert.deepEqual(resolveAlerts([actual('103',{expires:'2026-12-03T12:00:00Z'}),
    actual('104',{sent:'2026-12-03T12:01:00Z'})], now), []);
});
test('Test and Exercise statuses are not live notices', () => {
  assert.equal(parse('105',{status:'Test'}),null);
  assert.equal(parse('106',{status:'Exercise'}),null);
});
test('Update supersedes its exact original, Cancel withdraws the update', () => {
  const old = actual('107',{sent:'2026-12-03T10:00:00Z'});
  const update = actual('108',{type:'Update',sent:'2026-12-03T11:30:00Z',refs:'IMD-Andhra,IN-107,2026-12-03T10:00:00Z'});
  assert.deepEqual(resolveAlerts([old,update],now).map(a=>a.id),['IN-108']);
  const cancel = actual('109',{type:'Cancel',sent:'2026-12-03T11:45:00Z',refs:'IMD-Andhra,IN-108,2026-12-03T11:30:00Z'});
  assert.deepEqual(resolveAlerts([old,update,cancel],now),[]);
});
test('an out-of-district update still supersedes the in-district original', () => {
  const old = actual('126', { sent: '2026-12-03T10:00:00Z' });
  const update = actual('127', { area: 'Krishna district, Andhra Pradesh', type: 'Update', sent: '2026-12-03T11:30:00Z', refs: 'IMD-Andhra,IN-126,2026-12-03T10:00:00Z' });
  assert.deepEqual(resolveAlerts([old, update], now, 'visakhapatnam'), []);
});
test('unknown feed, malformed CAP, or nonofficial notice links fail closed', () => {
  assert.deepEqual(parseIndex(index([detail('110')])),[detail('110')]);
  assert.deepEqual(parseIndex(index()),[]);
  assert.throws(()=>parseIndex(index(['https://invalid.example/FetchXMLFile?identifier=110'])));
  assert.throws(()=>parseIndex('<html><body>not a feed</body></html>'));
  assert.throws(()=>parseCap('<cap:alert>',detail('110')));
  assert.throws(()=>parseCap(cap('110'),'https://invalid.example/FetchXMLFile?identifier=110'));
});
test('regional feed indexes require the matching official SACHET title and retain official detail URLs', () => {
  const andamanFeed = 'https://sachet.ndma.gov.in/cap_public_website/rss/rss_andaman.xml';
  const body = `<html><a href="${andamanFeed}">Andaman and Nicobar Islands: CAP Disaster Alert Feeds</a><dl><dd><a href="${detail('121')}">CAP</a></dd></dl></html>`;
  assert.deepEqual(parseIndex(body, 'andaman'), [detail('121')]);
  assert.throws(() => parseIndex(body, 'goa'));
});
test('healthy upstream is timestamped and CAP detail supplies the matched warning', async () => {
  let calls=0;
  const testFetch: typeof fetch = async input => {
    calls++;
    if (String(input)===feed) return new Response(index([detail('112')]),{headers:{'content-type':'text/html'}});
    assert.equal(String(input),detail('112'));
    return new Response(cap('112'),{headers:{'content-type':'application/xml'}});
  };
  const result=await fetchBulletin(testFetch,now);
  assert.equal(result.state,'ok');
  assert.equal(result.checkedAt,now.toISOString());
  assert.equal(result.alerts[0]?.url,detail('112'));
  assert.equal(calls,2);
});
test('a non-default coastal district loads its matching official regional feed', async () => {
  const regionalFeed = 'https://sachet.ndma.gov.in/cap_public_website/rss/rss_tamil.xml';
  const regionalIndex = `<html><a href="${regionalFeed}">Tamil Nadu: CAP Disaster Alert Feeds</a><dl><dd><a href="${detail('124')}">CAP</a></dd></dl></html>`;
  const testFetch: typeof fetch = async input => String(input) === regionalFeed
    ? new Response(regionalIndex, {headers:{'content-type':'text/html'}})
    : String(input) === detail('124')
      ? new Response(cap('124', { area: 'Chennai district, Tamil Nadu' }), {headers:{'content-type':'application/xml'}})
      : new Response('unexpected request', {status:404});
  const result = await fetchBulletin(testFetch, now, 'chennai');
  assert.equal(result.state, 'ok');
  assert.equal(result.district, 'chennai');
  assert.deepEqual(result.alerts.map(alert => alert.id), ['IN-124']);
});
test('failed upstream and malformed CAP are unavailable, not healthy empty', async () => {
  const failure: typeof fetch = async ()=>new Response('unavailable',{status:503});
  const malformed: typeof fetch = async input => String(input)===feed
    ? new Response(index([detail('113')]),{headers:{'content-type':'text/html'}})
    : new Response('<cap:alert>',{headers:{'content-type':'application/xml'}});
  for (const testFetch of [failure,malformed]) {
    assert.equal((await fetchBulletin(testFetch,now)).state,'unavailable');
  }
});

test('malformed validity and ambiguous withdrawals cannot turn an explicit Vizag alert into an empty bulletin', () => {
  assert.throws(() => resolveAlerts([actual('114', {expires:'not-a-timestamp'})], now));
  assert.throws(() => parse('115', {type:'Update', refs:''}));
  assert.throws(() => parse('116', {type:'Cancel', refs:'invalid CAP reference'}));
});

test('unknown selected district fails closed before any upstream request', async () => {
  let calls = 0;
  const noFetch: typeof fetch = async () => { calls++; throw new Error('should not fetch'); };
  assert.equal((await fetchBulletin(noFetch, now, 'not-a-coastal-district')).state, 'unavailable');
  assert.equal(calls, 0);
});

test('warm checks send the official ETag and reuse matching 304 XML', async () => {
  let requested = 0;
  const testFetch: typeof fetch = async (url, init) => {
    if (String(url) === feed) {
      return new Response(index([detail('117')]), {headers:{'content-type':'text/html'}});
    }
    assert.equal(String(url), detail('117'));
    const requestTag = new Headers(init?.headers).get('If-None-Match');
    if (++requested === 1) {
      assert.equal(requestTag, null);
      return new Response(cap('117'), {headers:{'content-type':'text/xml','etag':'"test-xml"'}});
    }
    assert.equal(requestTag, '"test-xml"');
    return new Response(null, {status:304});
  };
  const first = await fetchBulletin(testFetch, now);
  const second = await fetchBulletin(testFetch, now);
  assert.equal(first.state,'ok');
  assert.deepEqual(first,second);
  assert.equal(requested,2);
});

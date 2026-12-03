import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COASTAL_DISTRICTS,
  COASTAL_REGIONS,
  DEFAULT_DISTRICT_ID,
  getCoastalDistrict,
  getCoastalRegion,
  matchesCoastalDistrict,
} from '../lib/coast.ts';

test('coastal catalog has stable unique ids and internally consistent region membership', () => {
  assert.deepEqual(COASTAL_REGIONS.map(region => region.id).sort(), [
    'andaman-and-nicobar-islands', 'andhra-pradesh', 'dadra-and-nagar-haveli-and-daman-and-diu',
    'goa', 'gujarat', 'karnataka', 'kerala', 'lakshadweep', 'maharashtra', 'odisha',
    'puducherry', 'tamil-nadu', 'west-bengal',
  ].sort());
  assert.ok(COASTAL_DISTRICTS.length >= 30);
  assert.equal(new Set(COASTAL_REGIONS.map(region => region.id)).size, COASTAL_REGIONS.length);
  assert.equal(new Set(COASTAL_DISTRICTS.map(district => district.id)).size, COASTAL_DISTRICTS.length);

  for (const region of COASTAL_REGIONS) {
    assert.ok(region.name.length > 0 && region.localName.length > 0);
    assert.ok(region.languages.length > 0);
    assert.ok(region.districts.length > 0);
    assert.ok(region.feedSlug.length > 0);
    for (const district of region.districts) {
      assert.equal(district.regionId, region.id);
      assert.equal(getCoastalDistrict(district.id)?.regionId, region.id);
      assert.ok(district.languages.length > 0);
    }
  }
  assert.equal(getCoastalDistrict(DEFAULT_DISTRICT_ID)?.name, 'Visakhapatnam');
  assert.equal(getCoastalRegion('andhra-pradesh')?.id, 'andhra-pradesh');
});

test('search-only hub names do not establish a district alert match', () => {
  const ernakulam = getCoastalDistrict('ernakulam');
  assert.ok(ernakulam);
  assert.ok(ernakulam.searchAliases.includes('Kochi'));
  assert.equal(matchesCoastalDistrict('Kochi', ernakulam), false);
  assert.equal(matchesCoastalDistrict('Kochi, Kerala', ernakulam), false);
});

test('district matching accepts explicit local and qualified names but rejects broad or cross-state mentions', () => {
  const vizag = getCoastalDistrict('visakhapatnam');
  const chennai = getCoastalDistrict('chennai');
  assert.ok(vizag && chennai);
  assert.equal(matchesCoastalDistrict('Visakhapatnam district, Andhra Pradesh', vizag), true);
  assert.equal(matchesCoastalDistrict('విశాఖపట్నం జిల్లా', vizag), true);
  assert.equal(matchesCoastalDistrict('Coastal areas of Andhra Pradesh', vizag), false);
  assert.equal(matchesCoastalDistrict('Krishna district, Andhra Pradesh', vizag), false);
  assert.equal(matchesCoastalDistrict('Chennai district, Tamil Nadu', vizag), false);
  assert.equal(matchesCoastalDistrict('Chennai district, Tamil Nadu', chennai), true);
  assert.equal(matchesCoastalDistrict('Chennai, Andhra Pradesh', chennai), false);
});

test('island territories are represented as selectable regions and district targets', () => {
  const lakshadweep = getCoastalRegion('lakshadweep');
  const andaman = getCoastalRegion('andaman-and-nicobar-islands');
  assert.ok(lakshadweep);
  assert.ok(andaman);
  assert.ok(lakshadweep.districts.length > 0);
  assert.ok(andaman.districts.length > 0);
  assert.ok(lakshadweep.districts.every(district => district.regionId === lakshadweep.id));
  assert.ok(andaman.districts.every(district => district.regionId === andaman.id));
});

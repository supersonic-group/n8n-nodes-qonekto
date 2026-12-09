// Booking (Buchung) operations: three read-only GETs on the Tenant API (mvp-connector
// routes/api/tenant/billable.php). The booking ID is a string such as "12345678901_S", and the
// contract route takes the contract's Ameise ID. Each filter must reach the query under the exact
// name BookingFilterRules validates, and the date filters send a plain calendar date.
// Runs against the compiled node: `npm run build` first.
const { test } = require('node:test');
const assert = require('node:assert');
const { Qonekto } = require('../dist/nodes/Qonekto/Qonekto.node.js');
const { DATE_ONLY_VALUE } = require('../dist/nodes/Qonekto/descriptions/Routing.js');

const description = new Qonekto().description;

const resource = description.properties.find((p) => p.name === 'resource');
const operations = description.properties.find(
	(p) => p.name === 'operation' && p.displayOptions?.show?.resource?.includes('Buchung'),
);
const shownFor = (operation) =>
	description.properties.filter(
		(p) =>
			p.displayOptions?.show?.resource?.includes('Buchung') &&
			p.displayOptions.show.operation?.includes(operation),
	);
const queryNames = (operation) =>
	shownFor(operation)
		.filter((p) => p.type === 'collection')
		.flatMap((c) => c.options ?? [])
		.filter((o) => o.routing?.send?.type === 'query')
		.map((o) => o.routing.send.property)
		.sort();
const operation = (value) => operations.options.find((o) => o.value === value);

test('Booking is a resource whose operations are all GET reads', () => {
	assert.ok(resource.options.some((o) => o.value === 'Buchung' && o.name === 'Booking'));
	assert.strictEqual(operations.options.length, 3);
	for (const o of operations.options) assert.strictEqual(o.routing.request.method, 'GET', o.value);
	assert.ok(operations.options.some((o) => o.value === operations.default));
});

test('the three operations call the documented routes', () => {
	assert.strictEqual(operation('List Buchungen').routing.request.url, '=/buchung');
	assert.strictEqual(
		operation('Show Buchung').routing.request.url,
		'=/buchung/{{$parameter["buchung_ameise_id"]}}',
	);
	assert.strictEqual(
		operation('List Buchungen By Contract').routing.request.url,
		'=/vertrag/{{$parameter["vertrag_ameise_id"]}}/buchungen',
	);
});

test('every path parameter has a required string field on its operation', () => {
	for (const [op, name] of [
		['Show Buchung', 'buchung_ameise_id'],
		['List Buchungen By Contract', 'vertrag_ameise_id'],
	]) {
		const field = shownFor(op).find((p) => p.name === name);
		assert.ok(field, `${op} has no ${name}`);
		assert.strictEqual(field.type, 'string');
		assert.strictEqual(field.required, true);
	}
});

test('List Buchungen sends exactly the filters the API validates, dates as plain dates', () => {
	assert.deepStrictEqual(queryNames('List Buchungen'), [
		'auszahldatum_from',
		'auszahldatum_to',
		'faelligkeit_from',
		'faelligkeit_to',
		'page',
		'per_page',
		'vertrag_id',
	]);
	const filters = shownFor('List Buchungen').find((p) => p.name === 'filters');
	for (const o of filters.options.filter((o) => /_(from|to)$/.test(o.name))) {
		assert.strictEqual(o.type, 'dateTime', o.name);
		assert.strictEqual(o.routing.send.value, DATE_ONLY_VALUE, o.name);
	}
});

test('the contract route takes paging only, since the API validates nothing else there', () => {
	assert.deepStrictEqual(queryNames('List Buchungen By Contract'), ['page', 'per_page']);
});

test('both list operations offer Return All; Show does not', () => {
	for (const op of ['List Buchungen', 'List Buchungen By Contract']) {
		assert.ok(shownFor(op).some((p) => p.name === 'returnAll'), op);
	}
	assert.ok(!shownFor('Show Buchung').some((p) => p.name === 'returnAll'));
});

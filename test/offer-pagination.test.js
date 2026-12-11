// Return All on the offer lists. The connector passes the Offer API's list shape through
// ({ items, total, page, perPage }, mvp-connector ADR 0513), which neither of the two envelopes
// the walk already knows. For a token with a Vermittler restriction `total` is null and a page
// can be empty while later pages still hold offers, so the walk must refuse rather than stop
// early and hand back a list that silently misses offers (ADR 0002).
// Runs against the compiled node: `npm run build` first.
const { test } = require('node:test');
const assert = require('node:assert');
const { Qonekto } = require('../dist/nodes/Qonekto/Qonekto.node.js');
const { paginateAllPages } = require('../dist/nodes/Qonekto/descriptions/Pagination.js');

const description = new Qonekto().description;

// Runs the walk against canned pages, keyed by the page number the walk asks for.
async function walk(pages, qs = { perPage: 10 }) {
	const requested = [];
	const context = {
		makeRoutingRequest: async (options) => {
			const page = options.options.qs.page;
			requested.push(page);
			return [{ json: pages[page] }];
		},
		getNode: () => ({ name: 'Qonekto', type: 'n8n-nodes-qonekto.qonekto', typeVersion: 1, parameters: {} }),
	};
	const items = await paginateAllPages.call(context, { options: { qs: { ...qs } } });
	return { ids: items.map((item) => item.json.id), items, requested };
}

const offers = (...ids) => ids.map((id) => ({ id, customerId: '1000123456', status: 'active' }));
const page = (page, total, ...ids) => ({ items: offers(...ids), total, page, perPage: 10 });

test('Return All walks the offer list to the last page that total implies, and no further', async () => {
	const first = Array.from({ length: 10 }, (_, i) => `a${i}`);
	const second = Array.from({ length: 10 }, (_, i) => `b${i}`);
	const { ids, requested } = await walk({
		1: page(1, 23, ...first),
		2: page(2, 23, ...second),
		3: page(3, 23, 'c0', 'c1', 'c2'),
		4: page(4, 23),
	});
	assert.deepStrictEqual(requested, [1, 2, 3]);
	assert.deepStrictEqual(ids, [...first, ...second, 'c0', 'c1', 'c2']);
});

// Upstream total can change between two page reads; an offer created meanwhile shifts the
// next page by one, and the last offer of page 1 comes back first on page 2.
test('an offer that a shifted page repeats is returned once', async () => {
	const { ids } = await walk({
		1: { items: offers('a', 'b'), total: 4, page: 1, perPage: 2 },
		2: { items: offers('b', 'c'), total: 4, page: 2, perPage: 2 },
	});
	assert.deepStrictEqual(ids, ['a', 'b', 'c']);
});

// A body that leaves out its own page number must not pin the walk to page 1, or it re-requests
// page 2 until the 500-page stop and reports a run-away list.
test('an offer page without its page number continues from the page the walk asked for', async () => {
	const strip = ({ page: _page, ...rest }) => rest;
	const { ids, requested } = await walk({
		1: strip(page(1, 12, 'a0', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9')),
		2: strip(page(2, 12, 'b0', 'b1')),
	});
	assert.deepStrictEqual(requested, [1, 2]);
	assert.strictEqual(ids.length, 12);
});

test('a page without a total stops Return All with an error that names the restriction', async () => {
	await assert.rejects(
		walk({ 1: { items: offers('a'), total: null, filteredOutCount: null, page: 1, perPage: 10 } }),
		/restricted to some brokers \(Vermittler\)/,
	);
});

// The Claims list shape was never observed; an items array alone must not be read as an offer
// page, or such a response would turn from one page into an error about a restriction.
test('an items list without total and perPage keeps the single-page fallback', async () => {
	const body = { items: offers('a', 'b') };
	const { items, requested } = await walk({ 1: body });
	assert.deepStrictEqual(requested, [1]);
	assert.deepStrictEqual(items, [{ json: body }]);
});

// The connector nulls numberOfPages and numberOfResults on every Tasks page for a restricted
// token (VermittlerScope::taskPageInScope), and a filtered page can be empty while later pages
// hold tasks. Returning the first page would silently miss tasks, so the rule of ADR 0002
// applies here too.
test('a Tasks page without a page count stops Return All with an error that names the restriction', async () => {
	await assert.rejects(
		walk({ 1: { items: offers('a'), currentPage: 1, numberOfPages: null, numberOfResults: null } }),
		(error) => {
			assert.match(error.message, /restricted to some brokers/);
			assert.doesNotMatch(error.message, /offer/i);
			return true;
		},
	);
});

test('the Tasks envelope is still walked by numberOfPages', async () => {
	const { ids, requested } = await walk({
		1: { items: offers('a'), currentPage: 1, numberOfPages: 2, numberOfResults: 2 },
		2: { items: offers('b'), currentPage: 2, numberOfPages: 2, numberOfResults: 2 },
	});
	assert.deepStrictEqual(requested, [1, 2]);
	assert.deepStrictEqual(ids, ['a', 'b']);
});

// Once the first page said more pages follow, a later page the walk cannot read must fail the
// run: returning what came so far would hand back a list that silently misses records.
for (const [envelope, first, broken] of [
	[
		'Laravel',
		{ data: offers('a'), meta: { current_page: 1, last_page: 2 } },
		{ data: offers('b'), meta: { current_page: 2 } },
	],
	[
		'Tasks',
		{ items: offers('a'), currentPage: 1, numberOfPages: 2, numberOfResults: 2 },
		{ items: offers('b'), currentPage: 2 },
	],
	['offer', page(1, 12, 'a'), { items: offers('b'), total: '12', page: 2, perPage: 10 }],
]) {
	test(`an unreadable later page of the ${envelope} envelope stops Return All with an error`, async () => {
		await assert.rejects(walk({ 1: first, 2: broken }), (error) => {
			assert.match(error.message, /page 2/);
			return true;
		});
	});
}

// The connector rejects every offer page size but 10, 20 and 50, while the walk's general
// default is 100, so the offer toggle must pick 50 itself when the user chose none.
async function returnAllPreSend(resource, operation, returnAll, qs) {
	const field = description.properties.find(
		(p) =>
			p.name === 'returnAll' &&
			p.displayOptions.show.resource.includes(resource) &&
			p.displayOptions.show.operation.includes(operation),
	);
	assert.ok(field, `no Return All on ${resource} / ${operation}`);
	let options = { method: 'GET', url: '/angebot', qs: { ...qs } };
	const context = { getNodeParameter: (name) => (name === 'returnAll' ? returnAll : undefined) };
	for (const preSend of field.routing.send.preSend ?? []) {
		options = await preSend.call(context, options);
	}
	return options.qs;
}

for (const [resource, operation] of [
	['Angebot', 'List Offers'],
	['Angebot', 'List Offers By Customer'],
	['AngebotVariante', 'List Offer Variants'],
]) {
	test(`${operation}: Return All without a Per Page requests 50 per page`, async () => {
		assert.deepStrictEqual(await returnAllPreSend(resource, operation, true, {}), { perPage: 50 });
	});

	test(`${operation}: a Per Page the user set wins over the Return All default`, async () => {
		assert.deepStrictEqual(await returnAllPreSend(resource, operation, true, { perPage: 20 }), {
			perPage: 20,
		});
	});

	// n8n runs the preSend once, before the pagination function (n8n-core RoutingNode.makeRequest),
	// so the walk must take the 50 as given and add none of its 100 defaults.
	test(`${operation}: the walk requests exactly what the Return All preSend set`, async () => {
		const qs = await returnAllPreSend(resource, operation, true, {});
		const sent = [];
		const context = {
			makeRoutingRequest: async (options) => {
				sent.push({ ...options.options.qs });
				return [{ json: page(1, 1, 'a') }];
			},
			getNode: () => ({}),
		};
		await paginateAllPages.call(context, { options: { qs } });
		assert.deepStrictEqual(sent, [{ perPage: 50, page: 1 }]);
	});

	test(`${operation}: with Return All off, no page size is added`, async () => {
		assert.deepStrictEqual(await returnAllPreSend(resource, operation, false, {}), {});
	});
}

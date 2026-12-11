// Offer and variant writes. The connector validates customerId, productLine, insuranceCompanyId
// and contractId as strings, but the customer search returns the Ameise id as a number, so a
// customer picked in the editor would be refused with a 422. And an Optional Field that the user
// added but left blank goes out as null or '' (Laravel turns '' into null), which clears the value
// upstream on a PATCH: the spec keeps clearing out of scope, so blanks are dropped.
// The connector answers most offer writes with 204 and no body; a workflow needs an item to go on.
// Runs against the compiled node: `npm run build` first.
const { test } = require('node:test');
const assert = require('node:assert');
const { Qonekto } = require('../dist/nodes/Qonekto/Qonekto.node.js');

const description = new Qonekto().description;

function operation(resource, value) {
	const selector = description.properties.find(
		(p) => p.name === 'operation' && p.displayOptions?.show?.resource?.includes(resource),
	);
	const option = selector?.options.find((o) => o.value === value);
	assert.ok(option, `no ${resource} / ${value}`);
	return option;
}

async function preSendBody(resource, value, body) {
	let options = { method: 'POST', url: '/angebot', body: { ...body } };
	for (const preSend of operation(resource, value).routing.send?.preSend ?? []) {
		options = await preSend.call({}, options);
	}
	return options.body;
}

async function output(resource, value, parameters, response) {
	const context = { getNodeParameter: (name, fallback) => (name in parameters ? parameters[name] : fallback) };
	let items = [{ json: response.body }];
	for (const postReceive of operation(resource, value).routing.output?.postReceive ?? []) {
		items = await postReceive.call(context, items, response);
	}
	return items;
}

test('Create Offer sends a customer picked from the search as a string id', async () => {
	const body = await preSendBody('Angebot', 'Create Offer', {
		customerId: 1000123456,
		productLine: 'KFZ',
		mode: 'draft',
	});
	assert.deepStrictEqual(body, { customerId: '1000123456', productLine: 'KFZ', mode: 'draft' });
});

test('Create Offer leaves out an optional field that was added but left blank', async () => {
	const body = await preSendBody('Angebot', 'Create Offer', {
		customerId: '1000123456',
		productLine: 'KFZ',
		mode: 'read_only',
		title: '',
		validUntil: null,
		externalId: 'crm-17',
	});
	assert.deepStrictEqual(body, {
		customerId: '1000123456',
		productLine: 'KFZ',
		mode: 'read_only',
		externalId: 'crm-17',
	});
});

test('Update Offer sends false and set values, and no blank one that would clear a field', async () => {
	const body = await preSendBody('Angebot', 'Update Offer', {
		title: '',
		validUntil: null,
		description: 'Neues Angebot',
		notifyCustomer: false,
	});
	assert.deepStrictEqual(body, { description: 'Neues Angebot', notifyCustomer: false });
});

for (const value of ['Delete Offer', 'Archive Offer', 'Update Offer']) {
	test(`${value}: a 204 without a body returns success and the offer id`, async () => {
		const items = await output('Angebot', value, { offerId: '3c9e7a52' }, { statusCode: 204, body: '', headers: {} });
		assert.deepStrictEqual(items, [{ json: { success: true, offerId: '3c9e7a52' } }]);
	});
}

test('Publish Offer: a 204 returns success and the offer id', async () => {
	const items = await output('Angebot', 'Publish Offer', { offerId: '3c9e7a52' }, { statusCode: 204, body: '', headers: {} });
	assert.deepStrictEqual(items, [{ json: { success: true, offerId: '3c9e7a52' } }]);
});

test('a replayed 204 still carries the replay marker', async () => {
	const items = await output(
		'Angebot',
		'Delete Offer',
		{ offerId: '3c9e7a52' },
		{ statusCode: 204, body: '', headers: { 'idempotency-replayed': 'true' } },
	);
	assert.deepStrictEqual(items, [{ json: { success: true, offerId: '3c9e7a52', _idempotency_replayed: true } }]);
});

test('Create Offer returns the upstream answer unchanged', async () => {
	const items = await output('Angebot', 'Create Offer', {}, { statusCode: 201, body: { id: 'new-offer' }, headers: {} });
	assert.deepStrictEqual(items, [{ json: { id: 'new-offer' } }]);
});

test('Create Offer Variant sends an insurer picked from the list as a string id, without blanks', async () => {
	const body = await preSendBody('AngebotVariante', 'Create Offer Variant', {
		insuranceCompanyId: 9001,
		premiumAmount: 42.5,
		premiumInterval: 'monthly',
		name: '',
		isRecommended: false,
	});
	assert.deepStrictEqual(body, {
		insuranceCompanyId: '9001',
		premiumAmount: 42.5,
		premiumInterval: 'monthly',
		isRecommended: false,
	});
});

test('Update Offer Variant drops a blank validUntil instead of clearing it', async () => {
	const body = await preSendBody('AngebotVariante', 'Update Offer Variant', { validUntil: null, priority: 0 });
	assert.deepStrictEqual(body, { priority: 0 });
});

test('Assign Offer Contract sends the contract id as a string', async () => {
	const body = await preSendBody('AngebotVariante', 'Assign Offer Contract', { contractId: 152122 });
	assert.deepStrictEqual(body, { contractId: '152122' });
});

for (const value of ['Update Offer Variant', 'Delete Offer Variant', 'Publish Offer Variant', 'Assign Offer Contract']) {
	test(`${value}: a 204 returns success with the offer and variant ids`, async () => {
		const items = await output(
			'AngebotVariante',
			value,
			{ offerId: '3c9e7a52', variantId: '7d1f' },
			{ statusCode: 204, body: '', headers: {} },
		);
		assert.deepStrictEqual(items, [{ json: { success: true, offerId: '3c9e7a52', variantId: '7d1f' } }]);
	});
}

test('Delete Offer Document: a 204 returns success with the offer and document ids', async () => {
	const items = await output('Angebot', 'Delete Offer Document', { offerId: '3c9e7a52', documentId: 'd9' }, { statusCode: 204, body: '', headers: {} });
	assert.deepStrictEqual(items, [{ json: { success: true, offerId: '3c9e7a52', documentId: 'd9' } }]);
});

test('Delete Offer Variant Document: a 204 returns success with all three ids', async () => {
	const items = await output(
		'AngebotVariante',
		'Delete Offer Variant Document',
		{ offerId: '3c9e7a52', variantId: '7d1f', documentId: 'd9' },
		{ statusCode: 204, body: '', headers: {} },
	);
	assert.deepStrictEqual(items, [{ json: { success: true, offerId: '3c9e7a52', variantId: '7d1f', documentId: 'd9' } }]);
});

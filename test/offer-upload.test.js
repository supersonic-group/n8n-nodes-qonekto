// Offer and variant document uploads. The connector takes the file as multipart, runs the tus upload
// and registers it at the offer (mvp-connector ADR 0517). PHP treats a file part with an empty file
// name as no upload at all, so a nameless binary needs a File Name, and the node says so instead of
// sending a request the connector refuses with "file is required".
// Runs against the compiled node: `npm run build` first.
const { test } = require('node:test');
const assert = require('node:assert');
const { Qonekto } = require('../dist/nodes/Qonekto/Qonekto.node.js');

const FILE = Buffer.from('%PDF-1.4\r\n\x00\xff binary', 'latin1');

const OPERATIONS = {
	offer: { resource: 'Angebot', operation: 'Upload Offer Document', url: 'angebot/3c9e7a52/dokument' },
	variant: {
		resource: 'AngebotVariante',
		operation: 'Upload Offer Variant Document',
		url: 'angebot/3c9e7a52/variante/7d1f/dokument',
	},
};

function runUpload(target, parameters = {}, binary = {}, response = {}) {
	const { resource, operation } = OPERATIONS[target];
	const file = binary.file ?? FILE;
	const fileName = 'fileName' in binary ? binary.fileName : 'Angebot.pdf';
	const params = {
		authentication: 'accessToken',
		offerId: '3c9e7a52',
		variantId: '7d1f',
		file: 'data',
		type: 'quote',
		'optional fields': {},
		idempotencyKey: '',
		...parameters,
	};
	const requests = [];
	const context = {
		getInputData: () => [{ json: {}, binary: { data: {} } }],
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getCredentials: async () => ({ tenant: 'demo', base_url: 'https://example.test/api/' }),
		getNode: () => ({ name: 'Qonekto', type: 'n8n-nodes-qonekto.qonekto', typeVersion: 1, parameters: {} }),
		continueOnFail: () => false,
		helpers: {
			assertBinaryData: () => ({ fileName, mimeType: 'application/pdf' }),
			getBinaryDataBuffer: async () => file,
			httpRequestWithAuthentication: async (_credentialType, options) => {
				requests.push(options);
				return { body: { id: 'doc-1' }, headers: {}, statusCode: 201, ...response };
			},
			returnJsonArray: (data) => [].concat(data).map((json) => ({ json })),
			constructExecutionMetaData: (items) => items,
		},
	};
	const run = new Qonekto().customOperations[resource][operation].call(context);
	return { run, requests };
}

function parseMultipart(request) {
	const boundary = /boundary=(.+)$/.exec(request.headers['Content-Type'])[1];
	return request.body
		.toString('latin1')
		.split(`--${boundary}`)
		.slice(1, -1)
		.map((chunk) => {
			const [head, ...rest] = chunk.slice(2, -2).split('\r\n\r\n');
			return {
				name: /name="([^"]*)"/.exec(head)[1],
				filename: /filename="([^"]*)"/.exec(head)?.[1],
				contentType: /Content-Type: (.*)/.exec(head)?.[1],
				value: Buffer.from(rest.join('\r\n\r\n'), 'latin1'),
			};
		});
}

const fields = (parts) =>
	Object.fromEntries(parts.filter((p) => p.name !== 'file').map((p) => [p.name, p.value.toString()]));

for (const target of Object.keys(OPERATIONS)) {
	test(`${target}: the PDF goes to the ${target} route with its type, and notifyCustomer false unless set`, async () => {
		const { run, requests } = runUpload(target);
		const [item] = (await run)[0];
		assert.strictEqual(requests.length, 1);
		assert.strictEqual(requests[0].method, 'POST');
		assert.strictEqual(requests[0].url, OPERATIONS[target].url);
		const parts = parseMultipart(requests[0]);
		const file = parts.find((p) => p.name === 'file');
		assert.ok(file.value.equals(FILE), 'file bytes changed in transit');
		assert.strictEqual(file.filename, 'Angebot.pdf');
		assert.strictEqual(file.contentType, 'application/pdf');
		assert.deepStrictEqual(fields(parts), { type: 'quote', notifyCustomer: 'false' });
		assert.deepStrictEqual(item.json, { id: 'doc-1' });
	});

	test(`${target}: a File Name names the document and the file part, and Notify Customer is sent`, async () => {
		const { run, requests } = runUpload(target, {
			type: 'terms',
			'optional fields': { fileName: 'AVB 2026.pdf', notifyCustomer: true },
		});
		await run;
		const parts = parseMultipart(requests[0]);
		assert.strictEqual(parts.find((p) => p.name === 'file').filename, 'AVB 2026.pdf');
		assert.deepStrictEqual(fields(parts), { type: 'terms', fileName: 'AVB 2026.pdf', notifyCustomer: 'true' });
	});

	test(`${target}: a binary without a name and no File Name fails before any request`, async () => {
		const { run, requests } = runUpload(target, {}, { fileName: undefined });
		await assert.rejects(run, /Set a File Name/);
		assert.strictEqual(requests.length, 0);
	});

	test(`${target}: a file over 10 MB fails before any request`, async () => {
		const { run, requests } = runUpload(target, {}, { file: Buffer.alloc(10 * 1024 * 1024 + 1) });
		await assert.rejects(run, /up to 10 MB/);
		assert.strictEqual(requests.length, 0);
	});

	test(`${target}: an Idempotency-Key is sent, and a replayed answer is marked`, async () => {
		const { run, requests } = runUpload(
			target,
			{ idempotencyKey: 'offer-doc-17' },
			{},
			{ headers: { 'idempotency-replayed': 'true' } },
		);
		const [item] = (await run)[0];
		assert.strictEqual(requests[0].headers['Idempotency-Key'], 'offer-doc-17');
		assert.strictEqual(item.json._idempotency_replayed, true);
	});
}

test('both uploads show the Idempotency Key field', () => {
	const field = new Qonekto().description.properties.find((p) => p.name === 'idempotencyKey');
	for (const { operation } of Object.values(OPERATIONS)) {
		assert.ok(field.displayOptions.show.operation.includes(operation), operation);
	}
});

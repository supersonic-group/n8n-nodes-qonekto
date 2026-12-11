import {
	IDataObject,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeProperties,
	NodeOperationError,
} from 'n8n-workflow';
import {
	DeclarativeRestApiSettings,
	IExecutePaginationFunctions,
	IExecuteSingleFunctions,
} from 'n8n-workflow/dist/esm/interfaces';

/**
 * A run-away Return All costs one billable API hit per page (every request is counted,
 * replays included — see EnsureWriteIdempotency in the connector), so an unfiltered list
 * of a large tenant is stopped rather than silently paged through. At the 100-per-page
 * size below this is 50,000 records, far past anything a workflow should be pulling in
 * one node.
 */
const MAX_PAGES = 500;

/** The page size requested when the user has not chosen one. 100 is the connector's cap. */
const DEFAULT_PAGE_SIZE = 100;

type PageInfo = {
	records: IDataObject[];
	currentPage: number;
	lastPage: number;
	dedupeById?: boolean;
};

/**
 * A page whose count the connector nulled for a Vermittler-restricted token: `total` on an offer
 * page, `numberOfPages` on an Ameise page (VermittlerScope in mvp-connector).
 */
type RestrictedPage = { restricted: 'offer' | 'ameise' };

/**
 * Reads whichever of the three paginated envelopes the response carries.
 *
 * The connector's own list endpoints answer with a Laravel paginator
 * (`{ data, links, meta: { current_page, last_page } }`). The Tasks and Claims endpoints
 * pass the upstream Ameise envelope through unchanged
 * (`{ items, currentPage, numberOfPages, numberOfResults }`). The offer lists pass the
 * Offer API's through (`{ items, total, page, perPage }`). A null `total` or `numberOfPages`
 * means a Vermittler-restricted token and is reported, not read (ADR 0002).
 *
 * Returns null for anything else, which is how an endpoint that stops paginating — or a
 * Claims response whose shape we have never been able to observe, see
 * `docs/verification/`  — degrades to the single-page behaviour instead of misreading a
 * body it does not understand.
 */
function readPage(
	body: unknown,
	requestedPage: number,
): PageInfo | RestrictedPage | null {
	if (body === null || typeof body !== 'object') {
		return null;
	}
	const envelope = body as IDataObject;

	const meta = envelope.meta as IDataObject | undefined;
	if (Array.isArray(envelope.data) && typeof meta?.last_page === 'number') {
		return {
			records: envelope.data as IDataObject[],
			currentPage: typeof meta.current_page === 'number' ? meta.current_page : 1,
			lastPage: meta.last_page,
		};
	}

	if (
		Array.isArray(envelope.items) &&
		'numberOfPages' in envelope &&
		envelope.numberOfPages === null
	) {
		return { restricted: 'ameise' };
	}
	if (Array.isArray(envelope.items) && typeof envelope.numberOfPages === 'number') {
		return {
			records: envelope.items as IDataObject[],
			currentPage: typeof envelope.currentPage === 'number' ? envelope.currentPage : 1,
			lastPage: envelope.numberOfPages,
		};
	}

	// The Offer API list the offer endpoints pass through (mvp-connector ADR 0513). Recognised by
	// its own keys, so an items list of another shape keeps the single-page fallback.
	if (Array.isArray(envelope.items) && 'total' in envelope && 'perPage' in envelope) {
		if (envelope.total === null) {
			return { restricted: 'offer' };
		}
		if (
			typeof envelope.total === 'number' &&
			typeof envelope.perPage === 'number' &&
			envelope.perPage > 0
		) {
			return {
				records: envelope.items as IDataObject[],
				currentPage: typeof envelope.page === 'number' ? envelope.page : requestedPage,
				lastPage: Math.max(1, Math.ceil(envelope.total / envelope.perPage)),
				// Upstream total can move between two reads and shift a record onto the next page.
				dedupeById: true,
			};
		}
	}

	return null;
}

/**
 * Walks every page of a list operation and returns one item per record.
 *
 * Declared once as the node's `requestOperations.pagination`, so it runs for whichever
 * operation resolved `routing.send.paginate` truthy — that is, the one whose Return All
 * is on — and never for the others.
 *
 * All three spellings of the page size go out on every request, because the endpoints
 * spell it differently and each ignores the others: Laravel's own list endpoints read
 * `per_page`, the Tasks and Claims passthroughs read `perPage`, and customer relations
 * reads `pageSize` — that last one is upstream's spelling on that endpoint alone, and
 * sending `perPage` there returns every record on a single page while claiming
 * `numberOfPages: 1`. Nothing leaks: the passthrough controllers whitelist their query
 * parameters (`$request->only([...])`), so a spelling an endpoint does not use is dropped
 * before it reaches Ameise. Sending all three avoids keeping a per-resource table in step
 * with the operations.
 */
export async function paginateAllPages(
	this: IExecutePaginationFunctions,
	requestOptions: DeclarativeRestApiSettings.ResultOptions,
): Promise<INodeExecutionData[]> {
	const query = (requestOptions.options.qs ??= {});
	if (
		query.per_page === undefined &&
		query.perPage === undefined &&
		query.pageSize === undefined
	) {
		query.per_page = DEFAULT_PAGE_SIZE;
		query.perPage = DEFAULT_PAGE_SIZE;
		query.pageSize = DEFAULT_PAGE_SIZE;
	}

	// Whatever page the user asked to start on; Return All continues from there.
	let page = Number(query.page) > 0 ? Number(query.page) : 1;
	const results: INodeExecutionData[] = [];
	const seenIds = new Set<unknown>();

	for (let requested = 0; requested < MAX_PAGES; requested++) {
		query.page = page;

		const items = await this.makeRoutingRequest(requestOptions);
		const info = readPage(items[0]?.json, page);
		if (info !== null && 'restricted' in info) {
			// ADR 0002: a restricted page can be empty while later pages hold records, so no page
			// can be taken as the last one.
			throw new NodeOperationError(
				this.getNode(),
				info.restricted === 'offer'
					? 'Return All cannot list every offer: the API token is restricted to some brokers (Vermittler), and the list then carries no total'
					: 'Return All cannot list every record: the API token is restricted to some brokers (Vermittler), and the list then carries no page count',
				{
					description:
						info.restricted === 'offer'
							? 'A restricted page can be empty while later pages still hold offers. Use List Offers By Customer (up to 250 offers in the tenant), or turn Return All off and page through the list yourself.'
							: 'A restricted page can be empty while later pages still hold records. Turn Return All off and page through the list yourself.',
				},
			);
		}
		if (info === null) {
			if (requested > 0) {
				// The earlier page announced more pages: stopping here would return a list that
				// silently misses records.
				throw new NodeOperationError(
					this.getNode(),
					`Return All stopped at page ${page}: the response is not a list page`,
					{
						description:
							'An earlier page said more pages follow, so the list is incomplete. Run it again, or turn Return All off and page through the list yourself.',
					},
				);
			}
			// Nothing to page through. Returning the response as-is keeps the operation
			// behaving exactly as it does with Return All off.
			return items;
		}

		for (const json of info.records) {
			if (info.dedupeById && json.id !== undefined) {
				if (seenIds.has(json.id)) {
					continue;
				}
				seenIds.add(json.id);
			}
			results.push({ json });
		}

		if (info.currentPage >= info.lastPage) {
			return results;
		}
		page = info.currentPage + 1;
	}

	throw new NodeOperationError(
		this.getNode(),
		`Return All stopped after ${MAX_PAGES} pages without reaching the end of the list`,
		{
			description:
				'Narrow the result set with the search or filter fields, or turn Return All off and page through the list yourself.',
		},
	);
}

/**
 * For an endpoint that rejects the walk's general default (the offer lists accept only 10, 20
 * and 50 as `perPage`). n8n runs every preSend on the merged request before the pagination,
 * so a Per Page the user set is already in the query here and wins.
 */
const setPerPageDefault = (perPage: number) =>
	async function (
		this: IExecuteSingleFunctions,
		requestOptions: IHttpRequestOptions,
	): Promise<IHttpRequestOptions> {
		if (this.getNodeParameter('returnAll', false) === true) {
			const query = (requestOptions.qs ??= {});
			query.perPage ??= perPage;
		}
		return requestOptions;
	};

/**
 * The Return All toggle for a paginated list operation. The page size stays in the
 * operation's own Pagination Fields collection: set there it is honoured, left unset the
 * pagination above picks one.
 */
export const returnAllField = (
	resource: string,
	operation: string,
	perPageDefault?: number,
): INodeProperties => ({
	displayName: 'Return All',
	name: 'returnAll',
	type: 'boolean',
	default: false,
	// The wording is fixed by n8n-nodes-base/node-param-description-wrong-for-return-all;
	// what it means for this node goes in the hint.
	description: 'Whether to return all results or only up to a given limit',
	hint: 'On, every page is walked and one item is returned per record. Off, the operation returns a single item holding one page and its pagination metadata.',
	routing: {
		send: {
			paginate: '={{ $value }}',
			...(perPageDefault === undefined ? {} : { preSend: [setPerPageDefault(perPageDefault)] }),
		},
	},
	displayOptions: {
		show: {
			resource: [resource],
			operation: [operation],
		},
	},
});

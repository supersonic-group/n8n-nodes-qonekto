import {
	IDataObject,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeProperties,
} from 'n8n-workflow';
import { IExecuteSingleFunctions, IN8nHttpFullResponse } from 'n8n-workflow/dist/esm/interfaces';
import { Shared } from '../Kunde/Shared';
import { DATE_ONLY_VALUE } from '../Routing';

/** Validated as strings by the connector, while the customer search hands over a number. */
const STRING_ID_FIELDS = ['customerId', 'productLine', 'insuranceCompanyId', 'contractId'];

/**
 * Runs on every offer and variant write. An Optional Field added but left blank arrives as
 * null or '' (Laravel turns '' into null), and a PATCH would forward that null upstream and
 * clear the value, which this node does not offer; so blanks are dropped. `false` is a value.
 */
export async function prepareOfferBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const body = requestOptions.body as IDataObject | undefined;
	if (body === undefined || body === null || typeof body !== 'object') {
		return requestOptions;
	}
	for (const key of Object.keys(body)) {
		if (body[key] === null || body[key] === undefined || body[key] === '') {
			delete body[key];
		} else if (STRING_ID_FIELDS.includes(key) && typeof body[key] === 'number') {
			body[key] = String(body[key]);
		}
	}
	return requestOptions;
}

/**
 * The connector answers most offer writes with 204 and no body. Returns an item a workflow can
 * go on from: `success` and the IDs the request named.
 */
export const reportNoContent = (...idParameters: string[]) =>
	async function (
		this: IExecuteSingleFunctions,
		items: INodeExecutionData[],
		response: IN8nHttpFullResponse,
	): Promise<INodeExecutionData[]> {
		const body = response.body;
		if (body !== undefined && body !== null && body !== '') {
			return items;
		}
		const json: IDataObject = { success: true };
		for (const name of idParameters) {
			json[name] = this.getNodeParameter(name, '') as string;
		}
		return [{ json }];
	};

const queryValue = (property: string) => ({
	send: {
		type: 'query' as const,
		property,
		value: '={{ $value }}',
		propertyInDotNotation: false,
	},
});

export const OFFER_STATUSES = [
	{ name: 'Accepted (Signed)', value: 'accepted_signed' },
	{ name: 'Accepted (Unsigned)', value: 'accepted_unsigned' },
	{ name: 'Active', value: 'active' },
	{ name: 'Expired', value: 'expired' },
	{ name: 'Pending', value: 'pending' },
];

/** The Offer API accepts only 10, 20 and 50 as page size (mvp-connector OfferRules::PER_PAGE). */
export const OFFER_PER_PAGE_DEFAULT = 50;

export const bodyValue = (property: string, value = '={{ $value }}') => ({
	send: {
		property,
		propertyInDotNotation: false,
		type: 'body' as const,
		value,
	},
});

/** Every mode but qualified_order, which the connector refuses until Blaudirekt releases signing. */
const WRITE_MODES = [
	{ name: 'Draft', value: 'draft' },
	{ name: 'Read Only', value: 'read_only' },
	{ name: 'Simple Order', value: 'simple_order' },
];

export const PUBLISH_MODES = WRITE_MODES.filter((mode) => mode.value !== 'draft');

/** The fields of an offer or variant document upload; a custom operation reads them itself. */
export const documentUploadFields = (displayOptions: INodeProperties['displayOptions']): INodeProperties[] => [
	{
		displayName: 'File',
		name: 'file',
		type: 'string',
		default: 'data',
		required: true,
		description: 'Name of the binary property holding the PDF, at most 10 MB',
		displayOptions,
	},
	{
		displayName: 'Type',
		name: 'type',
		type: 'options',
		default: 'quote',
		required: true,
		options: [
			{ name: 'Other', value: 'other' },
			{ name: 'Quote', value: 'quote' },
			{ name: 'Supplement', value: 'supplement' },
			{ name: 'Terms', value: 'terms' },
		],
		displayOptions,
	},
	{
		displayName: 'Optional Fields',
		name: 'optional fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'File Name',
				name: 'fileName',
				type: 'string',
				default: '',
				description: 'The name the document gets. Left empty, the binary keeps its own name.',
			},
			{
				displayName: 'Notify Customer',
				name: 'notifyCustomer',
				type: 'boolean',
				default: false,
				description: 'Whether the Offer API notifies the customer of the new document',
			},
		],
		displayOptions,
	},
];

export const OfferShared: Record<string, INodeProperties> = {
	'Document ID': {
		displayName: 'Document ID',
		name: 'documentId',
		type: 'string',
		default: '',
		required: true,
		description: 'The ID of the document in the Offer API',
	},
	Description: {
		displayName: 'Description',
		name: 'description',
		type: 'string',
		default: '',
		routing: bodyValue('description'),
	},
	Division: {
		...Shared['Sparte ID'],
		name: 'productLine',
		description: 'The division (Sparte) of the offer',
		routing: bodyValue('productLine'),
	},
	'External ID': {
		displayName: 'External ID',
		name: 'externalId',
		type: 'string',
		default: '',
		description: 'Your own reference for this record, at most 36 characters',
		routing: bodyValue('externalId'),
	},
	Label: {
		displayName: 'Label',
		name: 'offerLabel',
		type: 'string',
		default: '',
		routing: bodyValue('offerLabel'),
	},
	Mode: {
		displayName: 'Mode',
		name: 'mode',
		type: 'options',
		default: 'draft',
		description:
			'Sent as shown once added. Draft takes a published offer back from the customer.',
		options: WRITE_MODES,
		routing: bodyValue('mode'),
	},
	'Notify Customer': {
		displayName: 'Notify Customer',
		name: 'notifyCustomer',
		type: 'boolean',
		default: false,
		description: 'Whether the Offer API notifies the customer of the change',
		routing: bodyValue('notifyCustomer'),
	},
	Title: {
		displayName: 'Title',
		name: 'title',
		type: 'string',
		default: '',
		routing: bodyValue('title'),
	},
	'Valid Until': {
		displayName: 'Valid Until',
		name: 'validUntil',
		type: 'dateTime',
		default: '',
		routing: bodyValue('validUntil', DATE_ONLY_VALUE),
	},
	'Offer ID': {
		displayName: 'Offer ID',
		name: 'offerId',
		type: 'string',
		default: '',
		required: true,
		description: 'The ID (UUID) of the offer in the Offer API',
	},
	'List Filter Fields': {
		displayName: 'Filter Fields',
		name: 'filter fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'Mode',
				name: 'mode',
				type: 'options',
				default: 'draft',
				description: 'Only offers in this mode',
				options: [
					{ name: 'Draft', value: 'draft' },
					{ name: 'Qualified Order', value: 'qualified_order' },
					{ name: 'Read Only', value: 'read_only' },
					{ name: 'Simple Order', value: 'simple_order' },
				],
				routing: queryValue('mode'),
			},
			{
				displayName: 'Show Archived',
				name: 'showArchived',
				type: 'boolean',
				default: false,
				description: 'Whether to include archived offers',
				routing: queryValue('showArchived'),
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'active',
				description: 'Only offers in this status',
				options: OFFER_STATUSES,
				routing: queryValue('status'),
			},
		],
	},
	'List Pagination Fields': {
		displayName: 'Pagination Fields',
		name: 'pagination fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'Page',
				name: 'page',
				type: 'number',
				default: 1,
				description: 'Returns result of given page number',
				routing: queryValue('page'),
			},
			{
				displayName: 'Per Page',
				name: 'perPage',
				type: 'options',
				default: 50,
				// The Offer API accepts no other page size; the connector answers anything else with a 422.
				description: 'Number of results per page',
				options: [
					{ name: '10', value: 10 },
					{ name: '20', value: 20 },
					{ name: '50', value: 50 },
				],
				routing: queryValue('perPage'),
			},
		],
	},
};

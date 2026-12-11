import { INodeProperties } from 'n8n-workflow';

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

export const OfferShared: Record<string, INodeProperties> = {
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

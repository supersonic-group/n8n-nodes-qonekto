import { INodeProperties } from 'n8n-workflow';
import { Shared } from '../Kunde/Shared';
import { DATE_ONLY_VALUE } from '../Routing';
import { returnAllField } from '../Pagination';

const paginationFields = (operation: string): INodeProperties => ({
	displayName: 'Pagination Fields',
	name: 'pagination fields',
	type: 'collection',
	placeholder: 'Add Field',
	default: {},
	options: [
		{
			displayName: 'Per Page',
			name: 'per_page',
			description: 'Changes per_page used for pagination from default 25 to max 100',
			default: 50,
			type: 'number',
			routing: {
				send: {
					type: 'query',
					property: 'per_page',
					value: '={{ $value }}',
					propertyInDotNotation: false,
				},
			},
		},
		{
			displayName: 'Page',
			name: 'page',
			description: 'Returns result of given page number',
			default: 1,
			type: 'number',
			routing: {
				send: {
					type: 'query',
					property: 'page',
					value: '={{ $value }}',
					propertyInDotNotation: false,
				},
			},
		},
	],
	displayOptions: {
		show: {
			resource: ['Buchung'],
			operation: [operation],
		},
	},
});

const dateFilter = (displayName: string, name: string, description: string): INodeProperties => ({
	displayName,
	name,
	type: 'dateTime',
	default: '',
	description,
	routing: {
		send: {
			type: 'query',
			property: name,
			value: DATE_ONLY_VALUE,
			propertyInDotNotation: false,
		},
	},
});

export const ListBuchungen: INodeProperties[] = [
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		options: [
			dateFilter('Paid Out From', 'auszahldatum_from', 'Only bookings paid out on or after this date'),
			dateFilter('Paid Out To', 'auszahldatum_to', 'Only bookings paid out on or before this date'),
			dateFilter('Due From', 'faelligkeit_from', 'Only bookings due on or after this date'),
			dateFilter('Due To', 'faelligkeit_to', 'Only bookings due on or before this date'),
			{
				displayName: 'Contract Ameise ID',
				name: 'vertrag_id',
				type: 'string',
				default: '',
				description: 'Only bookings of the contract with this Ameise ID',
				routing: {
					send: {
						type: 'query',
						property: 'vertrag_id',
						value: '={{ $value }}',
						propertyInDotNotation: false,
					},
				},
			},
		],
		displayOptions: {
			show: {
				resource: ['Buchung'],
				operation: ['List Buchungen'],
			},
		},
	},
	returnAllField('Buchung', 'List Buchungen'),
	paginationFields('List Buchungen'),
];

export const ShowBuchung: INodeProperties[] = [
	{
		displayName: 'Ameise Booking ID',
		name: 'buchung_ameise_id',
		type: 'string',
		default: '',
		required: true,
		description: 'The ID of the booking in Ameise, for example 12345678901_S',
		displayOptions: {
			show: {
				resource: ['Buchung'],
				operation: ['Show Buchung'],
			},
		},
	},
];

export const ListBuchungenByContract: INodeProperties[] = [
	{
		...Shared['Vertrag Ameise ID'],
		displayOptions: {
			show: {
				resource: ['Buchung'],
				operation: ['List Buchungen By Contract'],
			},
		},
	},
	returnAllField('Buchung', 'List Buchungen By Contract'),
	paginationFields('List Buchungen By Contract'),
];

export const Fields: INodeProperties[] = [
	...ListBuchungen,
	...ShowBuchung,
	...ListBuchungenByContract,
];

export default Fields;

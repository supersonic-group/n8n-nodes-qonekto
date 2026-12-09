import { INodeProperties } from 'n8n-workflow';

export const Buchung: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['Buchung'],
			},
		},
		options: [
			{
				name: 'Get Booking',
				value: 'Show Buchung',
				action: 'Get booking',
				routing: {
					request: {
						method: 'GET',
						url: '=/buchung/{{$parameter["buchung_ameise_id"]}}',
					},
				},
			},
			{
				name: 'List Bookings',
				value: 'List Buchungen',
				action: 'List bookings',
				routing: {
					request: {
						method: 'GET',
						url: '=/buchung',
					},
				},
			},
			{
				name: 'List Bookings of Contract',
				value: 'List Buchungen By Contract',
				action: 'List bookings of contract',
				routing: {
					request: {
						method: 'GET',
						url: '=/vertrag/{{$parameter["vertrag_ameise_id"]}}/buchungen',
					},
				},
			},
		],
		default: 'List Buchungen',
	},
];

export default Buchung;

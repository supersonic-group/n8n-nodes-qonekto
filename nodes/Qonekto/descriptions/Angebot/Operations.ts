import { INodeProperties } from 'n8n-workflow';

export const Angebot: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['Angebot'],
			},
		},
		options: [
			{
				name: 'Get Offer',
				value: 'Get Offer',
				action: 'Get offer',
				description: 'Get an offer with its variants',
				routing: {
					request: {
						method: 'GET',
						url: '=/angebot/{{$parameter["offerId"]}}',
					},
				},
			},
			{
				name: 'List Offers',
				value: 'List Offers',
				action: 'List offers',
				routing: {
					request: {
						method: 'GET',
						url: '=/angebot',
					},
				},
			},
			{
				name: 'List Offers By Customer',
				value: 'List Offers By Customer',
				action: 'List offers by customer',
				routing: {
					request: {
						method: 'GET',
						url: '=/kunde/{{$parameter["kunde_ameise_id"]}}/angebot',
					},
				},
			},
		],
		default: 'List Offers',
	},
];

export default Angebot;

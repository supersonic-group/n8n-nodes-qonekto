import { INodeProperties } from 'n8n-workflow';
import { prepareOfferBody, reportNoContent } from './Shared';

const OFFER_URL = '=/angebot/{{$parameter["offerId"]}}';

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
				name: 'Archive Offer',
				value: 'Archive Offer',
				action: 'Archive offer',
				routing: {
					request: { method: 'PATCH', url: OFFER_URL + '/archive' },
					output: { postReceive: [reportNoContent('offerId')] },
				},
			},
			{
				name: 'Create Offer',
				value: 'Create Offer',
				action: 'Create offer',
				routing: {
					request: { method: 'POST', url: '=/angebot' },
					send: { preSend: [prepareOfferBody] },
				},
			},
			{
				name: 'Delete Offer',
				value: 'Delete Offer',
				action: 'Delete offer',
				routing: {
					request: { method: 'DELETE', url: OFFER_URL },
					output: { postReceive: [reportNoContent('offerId')] },
				},
			},
			{
				name: 'Delete Offer Document',
				value: 'Delete Offer Document',
				action: 'Delete offer document',
				routing: {
					request: { method: 'DELETE', url: OFFER_URL + '/dokument/{{$parameter["documentId"]}}' },
					output: { postReceive: [reportNoContent('offerId', 'documentId')] },
				},
			},
			{
				name: 'Get Offer',
				value: 'Get Offer',
				action: 'Get offer',
				description: 'Get an offer with its variants',
				routing: {
					request: { method: 'GET', url: OFFER_URL },
				},
			},
			{
				name: 'List Offers',
				value: 'List Offers',
				action: 'List offers',
				routing: {
					request: { method: 'GET', url: '=/angebot' },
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
			{
				name: 'Publish Offer',
				value: 'Publish Offer',
				action: 'Publish offer',
				routing: {
					request: { method: 'PATCH', url: OFFER_URL + '/publish' },
					send: { preSend: [prepareOfferBody] },
					output: { postReceive: [reportNoContent('offerId')] },
				},
			},
			{
				name: 'Update Offer',
				value: 'Update Offer',
				action: 'Update offer',
				routing: {
					request: { method: 'PATCH', url: OFFER_URL },
					send: { preSend: [prepareOfferBody] },
					output: { postReceive: [reportNoContent('offerId')] },
				},
			},
			{
				name: 'Upload Offer Document',
				value: 'Upload Offer Document',
				action: 'Upload offer document',
				description: 'Upload a PDF to the offer',
			},
		],
		default: 'List Offers',
	},
];

export default Angebot;

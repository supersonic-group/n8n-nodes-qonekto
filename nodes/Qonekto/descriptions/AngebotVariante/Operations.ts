import { INodeProperties } from 'n8n-workflow';
import { prepareOfferBody, reportNoContent } from '../Angebot/Shared';

const VARIANTS_URL = '=/angebot/{{$parameter["offerId"]}}/variante';
const VARIANT_URL = VARIANTS_URL + '/{{$parameter["variantId"]}}';
const noContent = { postReceive: [reportNoContent('offerId', 'variantId')] };

export const AngebotVariante: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['AngebotVariante'],
			},
		},
		options: [
			{
				name: 'Assign Offer Contract',
				value: 'Assign Offer Contract',
				action: 'Assign a contract to an accepted offer variant',
				routing: {
					request: { method: 'PATCH', url: VARIANT_URL + '/contract' },
					send: { preSend: [prepareOfferBody] },
					output: noContent,
				},
			},
			{
				name: 'Create Offer Variant',
				value: 'Create Offer Variant',
				action: 'Create offer variant',
				routing: {
					request: { method: 'POST', url: VARIANTS_URL },
					send: { preSend: [prepareOfferBody] },
				},
			},
			{
				name: 'Delete Offer Variant',
				value: 'Delete Offer Variant',
				action: 'Delete offer variant',
				routing: {
					request: { method: 'DELETE', url: VARIANT_URL },
					output: noContent,
				},
			},
			{
				name: 'Delete Offer Variant Document',
				value: 'Delete Offer Variant Document',
				action: 'Delete offer variant document',
				routing: {
					request: { method: 'DELETE', url: VARIANT_URL + '/dokument/{{$parameter["documentId"]}}' },
					output: { postReceive: [reportNoContent('offerId', 'variantId', 'documentId')] },
				},
			},
			{
				name: 'List Offer Variants',
				value: 'List Offer Variants',
				action: 'List offer variants',
				routing: {
					request: { method: 'GET', url: VARIANTS_URL },
				},
			},
			{
				name: 'Publish Offer Variant',
				value: 'Publish Offer Variant',
				action: 'Publish offer variant',
				routing: {
					request: { method: 'PATCH', url: VARIANT_URL + '/publish' },
					output: noContent,
				},
			},
			{
				name: 'Update Offer Variant',
				value: 'Update Offer Variant',
				action: 'Update offer variant',
				routing: {
					request: { method: 'PATCH', url: VARIANT_URL },
					send: { preSend: [prepareOfferBody] },
					output: noContent,
				},
			},
			{
				name: 'Upload Offer Variant Document',
				value: 'Upload Offer Variant Document',
				action: 'Upload offer variant document',
				description: 'Upload a PDF to the offer variant',
			},
		],
		default: 'List Offer Variants',
	},
];

export default AngebotVariante;

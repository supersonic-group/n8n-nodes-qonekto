import { INodeProperties } from 'n8n-workflow';
import { Shared } from '../Kunde/Shared';
import { returnAllField } from '../Pagination';
import {
	bodyValue,
	documentUploadFields,
	OFFER_STATUSES,
	OfferShared,
	PUBLISH_MODES,
} from './Shared';

/** The Offer API accepts no page size above 50 (mvp-connector OfferRules::PER_PAGE). */
const OFFER_PER_PAGE_DEFAULT = 50;

const show = (operation: string) => ({ show: { resource: ['Angebot'], operation: [operation] } });

export const GetOffer: INodeProperties[] = [
	{ ...OfferShared['Offer ID'], displayOptions: show('Get Offer') },
];

export const ListOffers: INodeProperties[] = [
	{ ...OfferShared['List Filter Fields'], displayOptions: show('List Offers') },
	returnAllField('Angebot', 'List Offers', OFFER_PER_PAGE_DEFAULT),
	{ ...OfferShared['List Pagination Fields'], displayOptions: show('List Offers') },
];

export const ListOffersByCustomer: INodeProperties[] = [
	{
		...Shared['Kunde Ameise ID'],
		hint: 'Over 250 offers fail with 400 OFFER_LIST_CAP_EXCEEDED. Each page costs up to 5 Offer API requests.',
		displayOptions: show('List Offers By Customer'),
	},
	{ ...OfferShared['List Filter Fields'], displayOptions: show('List Offers By Customer') },
	returnAllField('Angebot', 'List Offers By Customer', OFFER_PER_PAGE_DEFAULT),
	{ ...OfferShared['List Pagination Fields'], displayOptions: show('List Offers By Customer') },
];

export const CreateOffer: INodeProperties[] = [
	{
		...Shared['Kunde Ameise ID'],
		name: 'customerId',
		routing: bodyValue('customerId'),
		displayOptions: show('Create Offer'),
	},
	{
		...OfferShared['Division'],
		required: true,
		displayOptions: show('Create Offer'),
	},
	{
		...OfferShared['Mode'],
		required: true,
		description:
			'Draft keeps the offer from the customer. Read Only and Simple Order publish it at once.',
		displayOptions: show('Create Offer'),
	},
	{
		displayName: 'Optional Fields',
		name: 'optional fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{ ...OfferShared['Description'] },
			{ ...OfferShared['External ID'] },
			{ ...OfferShared['Label'] },
			{ ...OfferShared['Title'] },
			{ ...OfferShared['Valid Until'] },
		],
		displayOptions: show('Create Offer'),
	},
];

export const UpdateOffer: INodeProperties[] = [
	{ ...OfferShared['Offer ID'], displayOptions: show('Update Offer') },
	{
		displayName: 'Optional Fields',
		name: 'optional fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{ ...OfferShared['Description'] },
			{ ...OfferShared['Division'] },
			{ ...OfferShared['Label'] },
			{ ...OfferShared['Mode'] },
			{ ...OfferShared['Notify Customer'] },
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				default: 'active',
				description: 'Sent as shown once added',
				options: OFFER_STATUSES,
				routing: bodyValue('status'),
			},
			{ ...OfferShared['Title'] },
			{ ...OfferShared['Valid Until'] },
		],
		displayOptions: show('Update Offer'),
	},
];

export const PublishOffer: INodeProperties[] = [
	{ ...OfferShared['Offer ID'], displayOptions: show('Publish Offer') },
	{
		displayName: 'Mode',
		name: 'mode',
		type: 'options',
		default: 'read_only',
		required: true,
		description:
			'Read Only shows the offer to the customer. Simple Order lets the customer accept it with one click.',
		options: PUBLISH_MODES,
		routing: bodyValue('mode'),
		displayOptions: show('Publish Offer'),
	},
];

export const DeleteOffer: INodeProperties[] = [
	{ ...OfferShared['Offer ID'], displayOptions: show('Delete Offer') },
];

export const ArchiveOffer: INodeProperties[] = [
	{ ...OfferShared['Offer ID'], displayOptions: show('Archive Offer') },
];

export const UploadOfferDocument: INodeProperties[] = [
	{ ...OfferShared['Offer ID'], displayOptions: show('Upload Offer Document') },
	...documentUploadFields(show('Upload Offer Document')),
];

export const DeleteOfferDocument: INodeProperties[] = [
	{ ...OfferShared['Offer ID'], displayOptions: show('Delete Offer Document') },
	{ ...OfferShared['Document ID'], displayOptions: show('Delete Offer Document') },
];

export default [
	...ArchiveOffer,
	...CreateOffer,
	...DeleteOffer,
	...DeleteOfferDocument,
	...GetOffer,
	...ListOffers,
	...ListOffersByCustomer,
	...PublishOffer,
	...UpdateOffer,
	...UploadOfferDocument,
];

import { INodeProperties } from 'n8n-workflow';
import { Shared } from '../Kunde/Shared';
import { returnAllField } from '../Pagination';
import { OfferShared } from './Shared';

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
		description:
			'The ID of the customer in Ameise. The API reads at most 250 offers per customer and refuses the list with OFFER_LIST_CAP_EXCEEDED past that.',
		hint: 'One page of this list costs up to five requests to the Offer API',
		displayOptions: show('List Offers By Customer'),
	},
	{ ...OfferShared['List Filter Fields'], displayOptions: show('List Offers By Customer') },
	returnAllField('Angebot', 'List Offers By Customer', OFFER_PER_PAGE_DEFAULT),
	{ ...OfferShared['List Pagination Fields'], displayOptions: show('List Offers By Customer') },
];

export default [...GetOffer, ...ListOffers, ...ListOffersByCustomer];

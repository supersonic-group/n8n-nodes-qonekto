import { INodeProperties } from 'n8n-workflow';
import {
	bodyValue,
	documentUploadFields,
	OFFER_PER_PAGE_DEFAULT,
	OfferShared,
} from '../Angebot/Shared';
import { returnAllField } from '../Pagination';
import { variantOptionalFields, VariantShared } from './Shared';

const show = (operation: string) => ({
	show: { resource: ['AngebotVariante'], operation: [operation] },
});

const ids = (operation: string, withVariant = true): INodeProperties[] => [
	{ ...OfferShared['Offer ID'], displayOptions: show(operation) },
	...(withVariant ? [{ ...VariantShared['Variant ID'], displayOptions: show(operation) }] : []),
];

export const ListOfferVariants: INodeProperties[] = [
	...ids('List Offer Variants', false),
	returnAllField('AngebotVariante', 'List Offer Variants', OFFER_PER_PAGE_DEFAULT),
	{ ...OfferShared['List Pagination Fields'], displayOptions: show('List Offer Variants') },
];

export const CreateOfferVariant: INodeProperties[] = [
	...ids('Create Offer Variant', false),
	{ ...VariantShared['Insurer'], required: true, displayOptions: show('Create Offer Variant') },
	{ ...VariantShared['Premium Amount'], required: true, displayOptions: show('Create Offer Variant') },
	{ ...VariantShared['Premium Interval'], required: true, displayOptions: show('Create Offer Variant') },
	{
		displayName: 'Optional Fields',
		name: 'optional fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: variantOptionalFields(),
		displayOptions: show('Create Offer Variant'),
	},
];

export const UpdateOfferVariant: INodeProperties[] = [
	...ids('Update Offer Variant'),
	{
		displayName: 'Optional Fields',
		name: 'optional fields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			...variantOptionalFields(),
			{ ...VariantShared['Insurer'] },
			{ ...OfferShared['Notify Customer'] },
			{ ...VariantShared['Premium Amount'] },
			{ ...VariantShared['Premium Interval'] },
		].sort((a, b) => a.displayName.localeCompare(b.displayName)),
		displayOptions: show('Update Offer Variant'),
	},
];

export const DeleteOfferVariant: INodeProperties[] = [...ids('Delete Offer Variant')];

export const PublishOfferVariant: INodeProperties[] = [...ids('Publish Offer Variant')];

export const AssignOfferContract: INodeProperties[] = [
	...ids('Assign Offer Contract'),
	{
		displayName: 'Ameise Contract Number',
		name: 'contractId',
		type: 'string',
		default: '',
		required: true,
		description:
			'The ID of the contract in Ameise. It must belong to the offer\'s customer, and the variant must be accepted.',
		routing: bodyValue('contractId'),
		displayOptions: show('Assign Offer Contract'),
	},
];

export const UploadOfferVariantDocument: INodeProperties[] = [
	...ids('Upload Offer Variant Document'),
	...documentUploadFields(show('Upload Offer Variant Document')),
];

export const DeleteOfferVariantDocument: INodeProperties[] = [
	...ids('Delete Offer Variant Document'),
	{ ...OfferShared['Document ID'], displayOptions: show('Delete Offer Variant Document') },
];

export default [
	...AssignOfferContract,
	...CreateOfferVariant,
	...DeleteOfferVariant,
	...DeleteOfferVariantDocument,
	...ListOfferVariants,
	...PublishOfferVariant,
	...UpdateOfferVariant,
	...UploadOfferVariantDocument,
];

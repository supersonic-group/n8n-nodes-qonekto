import { INodeProperties } from 'n8n-workflow';
import { bodyValue, OfferShared } from '../Angebot/Shared';

export const VariantShared: Record<string, INodeProperties> = {
	'Variant ID': {
		displayName: 'Variant ID',
		name: 'variantId',
		type: 'string',
		default: '',
		required: true,
		description: 'The ID (UUID) of the offer variant in the Offer API',
	},
	Insurer: {
		displayName: 'Insurer',
		name: 'insuranceCompanyId',
		type: 'resourceLocator',
		default: '',
		description: 'The insurer (Gesellschaft) of the variant',
		modes: [
			{
				displayName: 'List',
				name: 'list',
				type: 'list',
				typeOptions: { searchListMethod: 'getGesellschaften', searchable: true },
			},
			{ displayName: 'ID', name: 'id', type: 'string' },
		],
		routing: bodyValue('insuranceCompanyId'),
	},
	'Premium Amount': {
		displayName: 'Premium Amount',
		name: 'premiumAmount',
		type: 'number',
		default: 0,
		description: 'The premium in EUR, greater than 0',
		typeOptions: { numberPrecision: 2 },
		routing: bodyValue('premiumAmount'),
	},
	'Premium Interval': {
		displayName: 'Premium Interval',
		name: 'premiumInterval',
		type: 'options',
		default: 'monthly',
		options: [
			{ name: 'Annual', value: 'annual' },
			{ name: 'Monthly', value: 'monthly' },
			{ name: 'Quarterly', value: 'quarterly' },
			{ name: 'Semiannual', value: 'semiannual' },
			{ name: 'Single', value: 'single' },
		],
		routing: bodyValue('premiumInterval'),
	},
	Description: {
		displayName: 'Description',
		name: 'variantDescription',
		type: 'string',
		default: '',
		routing: bodyValue('variantDescription'),
	},
	'External Tariff ID': {
		displayName: 'External Tariff ID',
		name: 'externalTariffId',
		type: 'string',
		default: '',
		routing: bodyValue('externalTariffId'),
	},
	'Is Recommended': {
		displayName: 'Is Recommended',
		name: 'isRecommended',
		type: 'boolean',
		default: false,
		description: 'Whether the customer sees this variant as the recommended one',
		routing: bodyValue('isRecommended'),
	},
	Name: {
		displayName: 'Name',
		name: 'name',
		type: 'string',
		default: '',
		description: 'At most 255 characters',
		routing: bodyValue('name'),
	},
	Priority: {
		displayName: 'Priority',
		name: 'priority',
		type: 'number',
		default: 0,
		description: 'Sort order among the variants, 0 to 255',
		typeOptions: { minValue: 0, maxValue: 255 },
		routing: bodyValue('priority'),
	},
};

/** The optional variant fields shared by create and update, alphabetical by label. */
export const variantOptionalFields = (): INodeProperties[] => [
	{ ...VariantShared['Description'] },
	{ ...OfferShared['External ID'] },
	{ ...VariantShared['External Tariff ID'] },
	{ ...VariantShared['Is Recommended'] },
	{ ...VariantShared['Name'] },
	{ ...VariantShared['Priority'] },
	{ ...OfferShared['Valid Until'] },
];

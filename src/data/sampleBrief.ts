import type { ResearchInput } from '../types/intelligence';

export const DEMONSTRATION_SAMPLE_INPUT: ResearchInput = {
  businessObjective:
    'Evaluate regional hospitality procurement groups and boutique hotel operators for a B2B smart energy-management and preventive maintenance SaaS partnership.',
  targetIndustry: 'Hospitality & Commercial Real Estate Operations',
  geographicalMarket: 'Lagos & Abuja, Nigeria (Tier-1 Urban Hospitality Corridor)',
  structuredProspects: [
    {
      id: 'demo-1',
      name: 'Vanguard Meridian Suites (Demonstration)',
      industry: 'Boutique Business Hotels',
      location: 'Victoria Island, Lagos',
      contactInfo: 'Adaobi Okafor, Head of Engineering · engineering@vanguardmeridian.example',
      notes:
        'Operates 4 boutique properties (260 rooms total). Supplied internal memo notes diesel generator spend rose 34% YoY and maintenance ticketing is currently tracked via spreadsheets. Actively evaluating vendor pilots for Q1.',
    },
    {
      id: 'demo-2',
      name: 'Crescent Harbor Hospitality Group (Demonstration)',
      industry: 'Multi-Property Resort & Conference Centers',
      location: 'Ikoyi, Lagos & Maitama, Abuja',
      contactInfo: 'General switchboard only (no direct procurement contact supplied)',
      notes:
        'Manages 6 mid-to-upscale conference hotels. Recently announced sustainability goals in a supplied press brief, though no engineering budget, software stack, or decision-maker contact details were included in the brief.',
    },
    {
      id: 'demo-3',
      name: 'Savanna Crest Logistics & Warehousing (Demonstration)',
      industry: 'General Freight & Dry Storage',
      location: 'Ikeja Industrial Estate, Lagos',
      contactInfo: 'No contact details supplied',
      notes:
        'Primarily runs ambient dry-goods warehousing with minimal HVAC load. Included in our raw lead sheet from an industry expo, but core operations sit outside hospitality energy management.',
    },
  ],
  prospectsText:
    'Additional context supplied by user: We are prioritizing partners open to a 90-day metered pilot where energy savings can be documented clearly before multi-year rollout.',
};

import { create } from 'zustand';
import type { Tables } from '@tripslip/database';
import { logger } from '@tripslip/utils';


type Experience = Tables<'experiences'>;
type Student = Tables<'students'>;

export interface VenueInfo {
  id: string;
  name: string;
  address: any;
  contact_email: string;
  contact_phone: string | null;
  website: string | null;
}

export interface VenueForm {
  id: string;
  name: string;
  category: string;
  file_url: string;
  required: boolean;
}

export interface TransportationDetails {
  type: 'district_bus' | 'charter_bus' | 'parent_dropoff' | 'walking' | 'public_transit' | 'other' | '';
  departureTime: string;
  returnTime: string;
  pickupLocation: string;
  companyName: string;
  companyPhone: string;
  estimatedCostCents: number;
  notes: string;
  estimatedBuses: number;
}

export interface ConfiguredAddOn {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  required: boolean;
  category: 'gift_shop' | 'food_snacks' | 'souvenirs' | 'activity_upgrade' | 'other';
}

export type FundingModel = 'parents_pay' | 'school_funded' | 'school_upfront' | 'sponsored';

export interface TripDetails {
  name: string;
  date: string;
  time: string;
  timezone: string;
  description: string;
  specialRequirements?: string;
  transportation?: TransportationDetails;
  isFree?: boolean;
  fundingModel?: FundingModel;
  sponsorName?: string;
}

export interface TripCreationState {
  // Current step (1-4)
  currentStep: number;
  
  // Step 1: Trip Details
  tripDetails: TripDetails | null;
  
  // Step 2: Experience Selection
  selectedExperience: Experience | null;
  
  // Step 3: Student Selection
  selectedStudents: Student[];
  
  // Venue integration (pre-populated from venue listing)
  venueInfo: VenueInfo | null;
  venueForms: VenueForm[];
  
  // Add-on configuration
  configuredAddons: ConfiguredAddOn[];
  
  // Draft management
  isDraft: boolean;
  draftId: string | null;
  lastSaved: Date | null;
  teacherId: string | null;
  
  // Actions
  setTeacherId: (id: string | null) => void;
  setCurrentStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  
  setTripDetails: (details: TripDetails) => void;
  setSelectedExperience: (experience: Experience) => void;
  setSelectedStudents: (students: Student[]) => void;
  setVenueInfo: (venue: VenueInfo | null) => void;
  setVenueForms: (forms: VenueForm[]) => void;
  setConfiguredAddons: (addons: ConfiguredAddOn[]) => void;
  
  // Pre-populate from venue/experience
  prePopulateFromVenue: (venue: VenueInfo, experience: Experience, forms: VenueForm[]) => void;
  
  saveDraft: () => Promise<void>;
  loadDraft: (teacherId: string) => Promise<void>;
  clearDraft: (teacherId: string) => Promise<void>;
  
  reset: () => void;
}

export const useTripCreationStore = create<TripCreationState>((set, get) => ({
  currentStep: 1,
  tripDetails: null,
  selectedExperience: null,
  selectedStudents: [],
  venueInfo: null,
  venueForms: [],
  configuredAddons: [],
  isDraft: false,
  draftId: null,
  lastSaved: null,
  teacherId: null,
  
  setTeacherId: (id) => set({ teacherId: id }),
  
  setCurrentStep: (step) => set({ currentStep: step }),
  
  nextStep: () => set((state) => ({ 
    currentStep: Math.min(state.currentStep + 1, 4) 
  })),
  
  prevStep: () => set((state) => ({ 
    currentStep: Math.max(state.currentStep - 1, 1) 
  })),
  
  setTripDetails: (details) => set({ tripDetails: details }),
  
  setSelectedExperience: (experience) => set({ selectedExperience: experience }),
  
  setSelectedStudents: (students) => set({ selectedStudents: students }),
  
  setVenueInfo: (venue) => set({ venueInfo: venue }),
  
  setVenueForms: (forms) => set({ venueForms: forms }),
  
  setConfiguredAddons: (addons) => set({ configuredAddons: addons }),
  
  prePopulateFromVenue: (venue, experience, forms) => set({
    venueInfo: venue,
    selectedExperience: experience,
    venueForms: forms,
    tripDetails: {
      name: `${venue.name} - ${experience.title}`,
      date: '',
      time: '',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/New_York',
      description: experience.description || '',
      specialRequirements: '',
    },
  }),
  
  saveDraft: async () => {
    const state = get();
    const teacherId = state.teacherId;
    
    if (!teacherId) {
      logger.warn('Cannot save draft: no teacher ID');
      return;
    }
    
    try {
      const draftData = {
        currentStep: state.currentStep,
        tripDetails: state.tripDetails,
        selectedExperience: state.selectedExperience,
        selectedStudents: state.selectedStudents,
        venueInfo: state.venueInfo,
        venueForms: state.venueForms,
        configuredAddons: state.configuredAddons,
      };

      const draftKey = `tripslip_draft_${teacherId}`;
      localStorage.setItem(draftKey, JSON.stringify(draftData));
      
      set({ 
        isDraft: true, 
        draftId: draftKey,
        lastSaved: new Date() 
      });
      
      logger.info('Draft saved successfully', { draftId: draftKey });
    } catch (error) {
      logger.error('Failed to save draft', error as Error);
    }
  },
  
  loadDraft: async (teacherId: string) => {
    try {
      const draftKey = `tripslip_draft_${teacherId}`;
      const stored = localStorage.getItem(draftKey);
      
      if (!stored) {
        logger.debug('No draft found for teacher', { teacherId });
        return;
      }
      
      const draft = JSON.parse(stored);
      
      set({
        currentStep: draft.currentStep || 1,
        tripDetails: draft.tripDetails || null,
        selectedExperience: draft.selectedExperience || null,
        selectedStudents: draft.selectedStudents || [],
        venueInfo: draft.venueInfo || null,
        venueForms: draft.venueForms || [],
        configuredAddons: draft.configuredAddons || [],
        isDraft: true,
        draftId: draftKey,
        lastSaved: new Date(),
        teacherId,
      });
      
      logger.info('Draft loaded successfully', { draftId: draftKey });
    } catch (error) {
      logger.error('Failed to load draft', error as Error);
    }
  },

  clearDraft: async (teacherId: string) => {
    try {
      const draftKey = `tripslip_draft_${teacherId}`;
      localStorage.removeItem(draftKey);
      
      set({ 
        isDraft: false, 
        draftId: null,
        lastSaved: null 
      });
      
      logger.info('Draft cleared successfully');
    } catch (error) {
      logger.error('Failed to clear draft', error as Error);
    }
  },
  
  reset: () => set({
    currentStep: 1,
    tripDetails: null,
    selectedExperience: null,
    selectedStudents: [],
    venueInfo: null,
    venueForms: [],
    configuredAddons: [],
    isDraft: false,
    draftId: null,
    lastSaved: null,
  }),
}));

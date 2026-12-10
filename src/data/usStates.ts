// US states + DC for the application's State dropdowns (WI-1).
export interface UsState {
  code: string;
  name: string;
}

export const US_STATES: UsState[] = [
  { code: "AL", name: "Alabama" },
  { code: "AK", name: "Alaska" },
  { code: "AZ", name: "Arizona" },
  { code: "AR", name: "Arkansas" },
  { code: "CA", name: "California" },
  { code: "CO", name: "Colorado" },
  { code: "CT", name: "Connecticut" },
  { code: "DE", name: "Delaware" },
  { code: "DC", name: "District of Columbia" },
  { code: "FL", name: "Florida" },
  { code: "GA", name: "Georgia" },
  { code: "HI", name: "Hawaii" },
  { code: "ID", name: "Idaho" },
  { code: "IL", name: "Illinois" },
  { code: "IN", name: "Indiana" },
  { code: "IA", name: "Iowa" },
  { code: "KS", name: "Kansas" },
  { code: "KY", name: "Kentucky" },
  { code: "LA", name: "Louisiana" },
  { code: "ME", name: "Maine" },
  { code: "MD", name: "Maryland" },
  { code: "MA", name: "Massachusetts" },
  { code: "MI", name: "Michigan" },
  { code: "MN", name: "Minnesota" },
  { code: "MS", name: "Mississippi" },
  { code: "MO", name: "Missouri" },
  { code: "MT", name: "Montana" },
  { code: "NE", name: "Nebraska" },
  { code: "NV", name: "Nevada" },
  { code: "NH", name: "New Hampshire" },
  { code: "NJ", name: "New Jersey" },
  { code: "NM", name: "New Mexico" },
  { code: "NY", name: "New York" },
  { code: "NC", name: "North Carolina" },
  { code: "ND", name: "North Dakota" },
  { code: "OH", name: "Ohio" },
  { code: "OK", name: "Oklahoma" },
  { code: "OR", name: "Oregon" },
  { code: "PA", name: "Pennsylvania" },
  { code: "RI", name: "Rhode Island" },
  { code: "SC", name: "South Carolina" },
  { code: "SD", name: "South Dakota" },
  { code: "TN", name: "Tennessee" },
  { code: "TX", name: "Texas" },
  { code: "UT", name: "Utah" },
  { code: "VT", name: "Vermont" },
  { code: "VA", name: "Virginia" },
  { code: "WA", name: "Washington" },
  { code: "WV", name: "West Virginia" },
  { code: "WI", name: "Wisconsin" },
  { code: "WY", name: "Wyoming" },
];

// MOCK county data for the prototype's County dropdowns. The real app will be
// backed by a live county-by-state dataset; this is just enough to demo the
// "select from a list" UX with consistent values. Demo-relevant states are
// fleshed out; everything else falls back to common US county names.
const GENERIC_COUNTIES = [
  "Adams",
  "Franklin",
  "Jackson",
  "Jefferson",
  "Lincoln",
  "Madison",
  "Marion",
  "Washington",
];

const COUNTIES_BY_STATE: Record<string, string[]> = {
  IA: [
    "Johnson",
    "Linn",
    "Polk",
    "Story",
    "Black Hawk",
    "Scott",
    "Dubuque",
    "Cerro Gordo",
    "Woodbury",
    "Pottawattamie",
    // The retailer demo personas farm around Pella and Knoxville, and the sample
    // paper-app scan reads "Marion", so both must be selectable.
    "Marion",
    "Mahaska",
  ],
  MN: ["Hennepin", "Ramsey", "Dakota", "Anoka", "Washington", "Olmsted", "Stearns", "Blue Earth"],
  IL: ["Cook", "DuPage", "Lake", "Will", "McLean", "Champaign", "Sangamon", "Macon"],
  NE: ["Douglas", "Lancaster", "Sarpy", "Hall", "Buffalo", "Lincoln"],
};

// Mock counties for a given state code (falls back to common names).
export const countiesForState = (stateCode: string): string[] =>
  COUNTIES_BY_STATE[stateCode] ?? GENERIC_COUNTIES;

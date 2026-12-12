// Shared by the Library info picker (client) and the details autofill route.
export const CUISINE_OPTIONS = [
  // Singapore dish styles
  { value: "Hokkien", label: "Hokkien", group: "Singapore dish styles" },
  { value: "Teochew", label: "Teochew", group: "Singapore dish styles" },
  { value: "Cantonese", label: "Cantonese", group: "Singapore dish styles" },
  { value: "Hakka", label: "Hakka", group: "Singapore dish styles" },
  { value: "Hainanese", label: "Hainanese", group: "Singapore dish styles" },
  { value: "Nyonya", label: "Nyonya / Peranakan", group: "Singapore dish styles" },
  { value: "Peranakan", label: "Peranakan", group: "Singapore dish styles" },
  { value: "Malay Kampung", label: "Malay Kampung", group: "Singapore dish styles" },
  { value: "Tamil", label: "Tamil", group: "Singapore dish styles" },
  { value: "Punjabi", label: "Punjabi", group: "Singapore dish styles" },
  { value: "Eurasian", label: "Eurasian", group: "Singapore dish styles" },
  // Asian
  { value: "Chinese", label: "Chinese", group: "Asian" },
  { value: "Malay", label: "Malay", group: "Asian" },
  { value: "Indian", label: "Indian", group: "Asian" },
  { value: "Japanese", label: "Japanese", group: "Asian" },
  { value: "Korean", label: "Korean", group: "Asian" },
  { value: "Thai", label: "Thai", group: "Asian" },
  { value: "Vietnamese", label: "Vietnamese", group: "Asian" },
  { value: "Indonesian", label: "Indonesian", group: "Asian" },
  { value: "Filipino", label: "Filipino", group: "Asian" },
  { value: "Burmese", label: "Burmese", group: "Asian" },
  // European
  { value: "Italian", label: "Italian", group: "European" },
  { value: "French", label: "French", group: "European" },
  { value: "Spanish", label: "Spanish", group: "European" },
  { value: "Greek", label: "Greek", group: "European" },
  { value: "Portuguese", label: "Portuguese", group: "European" },
  { value: "German", label: "German", group: "European" },
  { value: "British", label: "British", group: "European" },
  { value: "Scandinavian", label: "Scandinavian", group: "European" },
  { value: "Eastern European", label: "Eastern European", group: "European" },
  // Americas
  { value: "American", label: "American", group: "Americas" },
  { value: "Mexican", label: "Mexican", group: "Americas" },
  { value: "Brazilian", label: "Brazilian", group: "Americas" },
  { value: "Peruvian", label: "Peruvian", group: "Americas" },
  { value: "Caribbean", label: "Caribbean", group: "Americas" },
  // Middle East & Africa
  { value: "Middle Eastern", label: "Middle Eastern", group: "Middle East & Africa" },
  { value: "Turkish", label: "Turkish", group: "Middle East & Africa" },
  { value: "Lebanese", label: "Lebanese", group: "Middle East & Africa" },
  { value: "Mediterranean", label: "Mediterranean", group: "Middle East & Africa" },
  { value: "North African", label: "North African", group: "Middle East & Africa" },
  { value: "Ethiopian", label: "Ethiopian", group: "Middle East & Africa" },
  // Other
  { value: "Fusion", label: "Fusion", group: "Other" },
  { value: "Other", label: "Other", group: "Other" },
];

export const CUISINE_VALUES: readonly string[] = CUISINE_OPTIONS.map((o) => o.value);

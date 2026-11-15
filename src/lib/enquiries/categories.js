// The reasons someone can choose in the postcard's "About" dropdown.
//
// Shared by the browser (dropdown options) and the server (validation, email templates,
// follow-up forms). Keep this file small and free of secrets: it ships to the browser.
// The `id` is what the form submits and what the server validates; never rename an id once
// enquiries have been received, because email filters and the spreadsheet use it.

export const ENQUIRY_CATEGORIES = [
  { id: 'hello', label: 'Just saying hello' },
  { id: 'project', label: 'Start a project' },
  { id: 'process', label: 'Process & pricing' },
  { id: 'collab', label: 'Collaborate or partner' },
  { id: 'careers', label: 'Join the team' },
  { id: 'press', label: 'Press & media' },
  { id: 'other', label: 'Something else' },
];

export const DEFAULT_CATEGORY = 'hello';

export const CATEGORY_IDS = new Set(ENQUIRY_CATEGORIES.map((c) => c.id));

export const categoryLabel = (id) => ENQUIRY_CATEGORIES.find((c) => c.id === id)?.label ?? id;

// Field limits, shared so the browser and the server agree.
export const LIMITS = {
  name: 80,
  email: 254,
  message: 1200,
};
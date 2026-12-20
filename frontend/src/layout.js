// Responsive layouts, written with Tailwind CSS. The `tw:` prefix keeps Tailwind's classes apart from
// the site's own ones (btn, card, row…), which keep the colours and fonts of the main website.
// Small screens get one column; more columns appear at Tailwind's sm (640px), md (768px) and lg (1024px) widths.

/** Cards: one column on phones, two on tablets, three on computers. */
export const GRID = 'tw:grid tw:gap-4 tw:sm:grid-cols-2 tw:lg:grid-cols-3 tw:in-[.card]:mt-4';
/** Wider cards: one column, then two from tablet width. */
export const WIDE_GRID = 'tw:grid tw:gap-4 tw:md:grid-cols-2 tw:in-[.card]:mt-4';
/** Figures on a dashboard: two side by side on phones, up to five on computers. */
export const STATS = 'tw:grid tw:gap-4 tw:mb-4 tw:grid-cols-2 tw:md:grid-cols-3 tw:lg:grid-cols-5';
/** A page with a side panel: the panel moves under the main text on smaller screens. */
export const DETAIL = 'tw:grid tw:gap-6 tw:items-start tw:lg:grid-cols-[1fr_340px] tw:[&_section]:mb-6';
/** Form fields: side by side where the form has room for two 240px fields, one under another otherwise.
    This follows the form's own width, not the screen's, because some forms sit in narrow columns. */
export const FIELDS = 'tw:grid tw:gap-4 tw:mt-3 tw:mb-4 tw:grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))]';

// ============================================================================
// Location redaction for the Free VIP teaser.
//
// Free members see the opportunity blurb but must not be able to find the
// property — so street addresses, suburbs, postcodes and named landmarks are
// stripped out of the text. The Region column (state) is deliberately left
// alone; it's shown to free members anyway and reveals nothing specific.
//
// This is a heuristic, not a guarantee — it catches the common markers. If a
// stronger guarantee is needed, generate a location-free summary with the LLM
// at import time instead.
// ============================================================================

const STREET_SUFFIX =
  "street|st|road|rd|avenue|ave|av|drive|dr|lane|ln|court|ct|parade|pde|" +
  "highway|hwy|place|pl|terrace|tce|way|close|cl|crescent|cres|boulevard|blvd|" +
  "esplanade|esp|circuit|cct|quay|square|sq|mall|walk|loop|link|rise|grove";

const PLACE_SUFFIX =
  "Highway|Motorway|Freeway|Airport|Port|Station|Junction|Estate|Bridge|" +
  "Beach|Bay|Harbour|Precinct|Interchange|Parklands|Point|Heads|Creek";

const STATES =
  "qld|nsw|vic|sa|wa|tas|act|nt|queensland|new south wales|victoria|" +
  "south australia|western australia|tasmania|australian capital territory|" +
  "northern territory";

// Major cities / regions that commonly appear by name in a blurb and give the
// location away even without a street. Not exhaustive (there are thousands of
// suburbs) — the big hints only. For a hard guarantee, scrub with the LLM.
const CITIES =
  "sydney|melbourne|brisbane|perth|adelaide|canberra|darwin|hobart|" +
  "gold coast|sunshine coast|newcastle|wollongong|geelong|cairns|townsville|" +
  "toowoomba|ballarat|bendigo|launceston|mackay|rockhampton|bundaberg|" +
  "gladstone|hervey bay|noosa|byron bay|ipswich|logan|redland|moreton bay|" +
  "central coast|illawarra|hunter valley|mornington peninsula|yarra valley";

/**
 * Remove location markers from a free-text blurb. Returns null for empty input.
 */
export function redactLocation(text: string | null | undefined): string | null {
  if (!text) return null;
  let t = text;

  // Street addresses: "123 Beattie Street", "12/5 Riverland Road".
  t = t.replace(
    new RegExp(
      `\\b\\d+[a-z]?([-/]\\d+[a-z]?)?\\s+([A-Z][A-Za-z']+\\s+){1,3}(${STREET_SUFFIX})\\b`,
      "gi",
    ),
    "",
  );

  // Named landmarks: "Gateway Motorway", "Bondi Junction", "Port of Brisbane".
  t = t.replace(
    new RegExp(`\\b([A-Z][A-Za-z']+\\s+){1,3}(${PLACE_SUFFIX})\\b`, "g"),
    "",
  );
  t = t.replace(/\b(Port|Gateway|University)\s+of\s+[A-Z][A-Za-z']+\b/g, "");

  // "located/positioned/situated/… in/on/at/near <Proper Noun(s)>" — keep the
  // verb, drop the place.
  t = t.replace(
    /\b(located|positioned|situated|nestled|set|based|sitting)\s+(just\s+)?(in|on|at|near|off|within|close to)\s+[A-Z][A-Za-z']+(\s+[A-Z][A-Za-z']+){0,3}/gi,
    "$1",
  );

  // Possessive suburb: "in Murarrie's", "near Newstead".
  t = t.replace(/\b(in|at|near|off|around)\s+[A-Z][A-Za-z']+('s)?\b/g, "");

  // Postcodes, state names and major city/region names.
  t = t.replace(/\b\d{4}\b/g, "");
  t = t.replace(new RegExp(`\\b(${STATES})\\b`, "gi"), "");
  t = t.replace(new RegExp(`\\b(${CITIES})\\b`, "gi"), "");

  // Tidy up the gaps left behind.
  t = t
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/([,;:])\s*\1/g, "$1")
    .replace(/,\s*\./g, ".")
    .replace(/^[\s,.;:–—-]+/, "")
    .trim();

  return t || null;
}

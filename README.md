# Mapbox Workflow API

Add Mapbox address autocomplete to a Nutrient Workflow form and populate a single long text field with a confirmed address using [Mapbox Search Box API](https://docs.mapbox.com/api/search/search-box/) (`suggest` → `retrieve`).

**Link to Form:**
[https://plus-salesdemo.integrify.com/workflow/admin/forms/194877d2-d75e-4f0e-8134-f17b9c6ddee5](https://plus-salesdemo.integrify.com/workflow/admin/forms/194877d2-d75e-4f0e-8134-f17b9c6ddee5)

## What This Implementation Does

1. User types an address in a normal text field.
2. Workflow calls Mapbox Search Box `suggest`.
3. Script converts the returned suggestions into Select List options.
4. User selects an option.
5. Workflow calls Mapbox Search Box `retrieve` using the selected `mapbox_id`.
6. The returned formatted address is written into one final long text field.

## Why We Built It This Way (Key Lessons)

1. **Search Box API requires `session_token`.** If it is missing, Mapbox returns a 400.
2. **Workflow's Search Box question type kept trying to run its own DB/SWORM query**, so it was not a good UI control for Mapbox suggestions. We replaced it with a Select List and controlled its options via JavaScript.
3. **`retrieve` expects the `mapbox_id` in the URL path**, not as a query param. If you send `mapbox_id` as a query param, Mapbox returns: `"unknown field 'mapbox_id' … expected one of 'access_token', 'session_token', …"`.

## Requirements

- A Mapbox access token that can call Search Box API.
- Workflow form scripting enabled (we use `intForm`).
- Ability to create RESTful Elements and store a credential.

## Setup

### Step 1 — Create Form Fields

Create these fields on the form:

| # | Label | Type | Client ID | Notes |
|---|-------|------|-----------|-------|
| 1 | Search for an address | Short Text | `addressQuery` | User types here |
| 2 | Pick an address | Select List | `addressSelect` | User selects suggestion |
| 3 | Mapbox Session Token | Short Text | `sessionToken` | Hidden — make visible while debugging |
| 4 | Mapbox ID | Short Text | `mapboxId` | Hidden |
| 5 | Address | Long Text | `finalAddress` | The only field you use downstream |

### Step 2 — Store Mapbox Token as a Credential

1. Go to **Administration → Credential Center** (or Credentials).
2. Add credential.
3. Name: `mapbox_search_token` (or similar).
4. Paste your Mapbox access token.
5. Save.

### Step 3 — RESTful Element #1: Search Box Suggest

Create a RESTful Element with the following settings:

**Basics**
- Client ID: `restSuggest`

**Request Settings**
- Method: `GET`
- URL: `https://api.mapbox.com/search/searchbox/v1/suggest`

**Query Params**

| Param | Source | Value |
|-------|--------|-------|
| `q` | Form Field | `addressQuery` |
| `access_token` | Credential | `mapbox_search_token` |
| `session_token` | Form Field | `sessionToken` |
| `limit` *(optional)* | Fixed Value | `5` |
| `country` *(optional)* | Fixed Value | `US` |
| `language` *(optional)* | Fixed Value | `en` |

**Response Mapping**
- You do not need to map suggestions into a field here.
- Suggestions are rendered via JavaScript by setting `addressSelect.Choices`.

> **Testing:** During design-time Test Request, if you use "Form Field" sources, set Test Values or temporarily switch `q` to a Fixed Value.

### Step 4 — RESTful Element #2: Search Box Retrieve

Create a second RESTful Element.

**Basics**
- Client ID: `restRetrieve`

**Request Settings**
- Method: `GET`
- URL: `https://api.mapbox.com/search/searchbox/v1/retrieve/__MAPBOX_ID__`

**Variables Tab (Important)**

Define variable replacement so the placeholder gets replaced in the URL path:

| Variable Name | Source | Field |
|---------------|--------|-------|
| `__MAPBOX_ID__` | Form Field | `mapboxId` |

**Query Params** (keep this clean)

| Param | Source | Value |
|-------|--------|-------|
| `access_token` | Credential | `mapbox_search_token` |
| `session_token` | Form Field | `sessionToken` |

> **Do not** include `mapbox_id` as a query param.

**Response Mapping**
- Option A *(recommended)*: map a formatted address string into `finalAddress`.
- Option B: skip response mapping and set `finalAddress` in JS using the retrieve response.

> **Testing:** Use a real `mapbox_id` as the variable test value. Ensure `session_token` has a non-empty test value.

### Step 5 — JavaScript (Glue)

Paste the contents of [`src/mapbox-address-autocomplete.js`](src/mapbox-address-autocomplete.js) into the form's **JAVASCRIPT** tab.

This script:

- Generates a random `sessionToken` if blank (using `.Answer` per Workflow scripting).
- Calls `restSuggest` when `addressQuery` changes.
- Populates `addressSelect` with suggestion Label/Value pairs.
- When the user selects, writes the selected `mapbox_id` into `mapboxId`.
- Executes `restRetrieve`.
- Writes a formatted address into `finalAddress` when available.

> **Note:** If your Select List ever returns objects instead of strings for `ddl.Answer`, add a normalization helper (we did this while debugging). For the final working version, string answers are typically fine with a single-select list.

## Troubleshooting

### Suggest returns 200 but `suggestions: []`
- Your `q` is empty at runtime.
- Use a Fixed Value in Test Request to confirm the endpoint works.
- Ensure `q` is sourced from `addressQuery`.

### Search Box returns "Session Token is required"
- `session_token` query param is missing or blank.
- Ensure `sessionToken` is set by JS and `restSuggest` / `restRetrieve` use it.

### Retrieve returns 400 with "unknown field `mapbox_id`…"
- You mistakenly passed `mapbox_id` as a query param.
- **Fix:** remove the query param and put the id in the URL path via `__MAPBOX_ID__`.

### Can't test in Preview mode
- RESTful element test UI supports "Test Values"; Preview/runtime does not show the REST element test panel.
- Use JS + field visibility to observe values.

## Final Checklist

- [ ] `sessionToken` fills on form load.
- [ ] Typing in `addressQuery` triggers Suggest.
- [ ] `addressSelect` shows suggestions.
- [ ] Selecting an option sets `mapboxId`.
- [ ] Retrieve runs and fills `finalAddress`.

## License

MIT

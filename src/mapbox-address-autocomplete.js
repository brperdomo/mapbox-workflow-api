;(() => {
  if (intForm.formState === "completed") return;

  const QUERY_ID = "addressQuery";
  const SELECT_ID = "addressSelect";
  const SESSION_TOKEN_FIELD = "sessionToken";
  const MAPBOX_ID_FIELD = "mapboxId";
  const FINAL_ADDRESS_FIELD = "finalAddress";
  const SUGGEST_REST_ID = "restSuggest";
  const RETRIEVE_REST_ID = "restRetrieve";

  function uuidv4() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getEl(id) {
    return intForm.getElementByClientID(id);
  }

  const query = getEl(QUERY_ID);
  const ddl = getEl(SELECT_ID);
  const sessionToken = getEl(SESSION_TOKEN_FIELD);
  const mapboxId = getEl(MAPBOX_ID_FIELD);
  const finalAddress = getEl(FINAL_ADDRESS_FIELD);
  const suggestEl = getEl(SUGGEST_REST_ID);
  const retrieveEl = getEl(RETRIEVE_REST_ID);

  if (!query || !ddl || !sessionToken || !mapboxId || !finalAddress || !suggestEl || !retrieveEl) {
    console.log("[Mapbox] Missing element(s). Check Client IDs.");
    return;
  }

  const runId = intForm.generateUniqueID();

  // Ensure session token exists (Search Box requires it)
  if (!sessionToken.Answer || String(sessionToken.Answer).trim() === "") {
    sessionToken.Answer = uuidv4();
  }

  // Suggest response -> dropdown choices
  suggestEl.events = suggestEl.events || {};
  suggestEl.events.onResponse = (resp) => {
    const body = resp?.data || resp?.body || resp?.response?.body || resp;
    const suggestions = body?.suggestions || [];

    ddl.Choices = suggestions.map(s => ({
      Label: s.full_address || s.name || s.address,
      Value: s.mapbox_id
    }));

    // Clear selection when list refreshes
    ddl.Answer = "";
    mapboxId.Answer = "";
    finalAddress.Answer = "";
  };

  // Trigger suggest on typing (debounced)
  let suggestTimer = null;
  query.events = query.events || {};
  query.events.onChange = () => {
    const q = (query.Answer || "").toString().trim();

    if (suggestTimer) clearTimeout(suggestTimer);
    suggestTimer = setTimeout(() => {
      if (q.length < 3) {
        ddl.Choices = [];
        ddl.Answer = "";
        mapboxId.Answer = "";
        finalAddress.Answer = "";
        return;
      }
      suggestEl.request.executeRequest(runId);
    }, 250);
  };

  // Retrieve response -> finalAddress
  retrieveEl.events = retrieveEl.events || {};
  retrieveEl.events.onResponse = (resp) => {
    if (resp?.status && resp.status >= 400) {
      console.log("[Mapbox] retrieve failed:", resp);
      return;
    }

    const body = resp?.data || resp?.body || resp?.response?.body || resp;

    const formatted =
      body?.features?.[0]?.properties?.full_address ||
      body?.features?.[0]?.properties?.place_formatted ||
      body?.properties?.full_address ||
      body?.properties?.place_formatted ||
      body?.full_address ||
      body?.place_formatted;

    if (formatted) {
      finalAddress.Answer = formatted;
    } else {
      console.log("[Mapbox] retrieve succeeded but no formatted address found; map it in restRetrieve.");
    }
  };

  // Dropdown selection -> mapboxId -> retrieve
  ddl.events = ddl.events || {};
  ddl.events.onChange = () => {
    const selected = (ddl.Answer || "").toString().trim();
    mapboxId.Answer = selected;
    if (!selected) return;
    retrieveEl.request.executeRequest(runId);
  };
})();

// Liste commune des formations (catalogue multi-sources de data/pharma-training-map.js)
// et filtre par domaine, partagés par les pages Panorama et Formations.
window.TrainingCatalog = (() => {
  function load() {
    const catalog = window.PHARMA_TRAINING_MAP;
    if (!catalog || !Array.isArray(catalog.records)) {
      throw new Error("Le catalogue des formations est introuvable.");
    }
    const offers = catalog.records
      .filter((offer) => Array.isArray(offer.coordinates) && offer.coordinates.length === 2)
      .map((offer, index) => ({
        ...offer,
        id: `formation-${index}`,
        name: offer.formation || offer.title || "Formation",
      }));
    return {
      offers,
      total: catalog.totalRecords ?? offers.length,
      generatedAt: catalog.generatedAt,
    };
  }

  function searchText(offer) {
    return [
      offer.formation,
      offer.title,
      offer.pathway,
      offer.institution,
      offer.city,
      offer.region,
      offer.domain,
      offer.category,
      offer.modality,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase("fr");
  }

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
    } catch {
      return null;
    }
  }

  // Remplit `container` avec une liste dépliable de cases à cocher, une par domaine.
  function createDomainFilter(container, offers, onChange) {
    const counts = new Map();
    for (const offer of offers) {
      counts.set(offer.domain, (counts.get(offer.domain) ?? 0) + 1);
    }
    const domains = [...counts.keys()].sort((left, right) => left.localeCompare(right, "fr"));
    const inputs = [];

    const details = document.createElement("details");
    details.className = "domain-filter";
    const summary = document.createElement("summary");
    const summaryLabel = document.createElement("span");
    summaryLabel.textContent = "Domaines de formation";
    const summaryCount = document.createElement("span");
    summaryCount.className = "domain-filter-summary-count";
    summary.append(summaryLabel, summaryCount);

    const toggleAll = document.createElement("button");
    toggleAll.type = "button";
    toggleAll.className = "domain-filter-toggle";

    const list = document.createElement("div");
    list.className = "domain-filter-list";
    for (const domain of domains) {
      const label = document.createElement("label");
      label.className = "domain-filter-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = true;
      input.value = domain;
      const name = document.createElement("span");
      name.textContent = domain;
      const count = document.createElement("span");
      count.className = "domain-filter-count";
      count.textContent = counts.get(domain).toLocaleString("fr-FR");
      label.append(input, name, count);
      list.append(label);
      inputs.push(input);
    }

    details.append(summary, toggleAll, list);
    container.replaceChildren(details);

    function selected() {
      return new Set(inputs.filter((input) => input.checked).map((input) => input.value));
    }

    function refresh() {
      const checked = selected().size;
      summaryCount.textContent = `${checked}/${inputs.length}`;
      toggleAll.textContent = checked === inputs.length ? "Tout désélectionner" : "Tout sélectionner";
    }

    list.addEventListener("change", () => {
      refresh();
      onChange();
    });
    toggleAll.addEventListener("click", () => {
      const checkAll = selected().size !== inputs.length;
      for (const input of inputs) input.checked = checkAll;
      refresh();
      onChange();
    });
    refresh();
    return { selected };
  }

  return { load, searchText, safeUrl, createDomainFilter };
})();

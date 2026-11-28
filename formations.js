const snapshot = window.PHARMA_STATIC_DATA;
const LIST_PAGE_SIZE = 100;
const courses = new Map();
const companies = new Map();
const sites = new Map();
const courseMarkers = new Map();
const companyMarkers = new Map();
const siteMarkers = new Map();

const mapError = document.querySelector("#map-error");
const courseList = document.querySelector("#course-list");
const courseSearch = document.querySelector("#course-search");
const courseCount = document.querySelector("#course-count");
const courseCaption = document.querySelector("#course-caption");
const visibleCount = document.querySelector("#visible-count");
const visibleCourseCount = document.querySelector("#visible-course-count");
const companyCount = document.querySelector("#company-count");
const siteCount = document.querySelector("#site-count");
const mapResultCount = document.querySelector("#map-result-count");
const showTrainingInput = document.querySelector("#show-training");
const showCompaniesInput = document.querySelector("#show-companies");
const showSitesInput = document.querySelector("#show-sites");
let domainFilter;
let listLimit = LIST_PAGE_SIZE;
const map = window.PharmaMap.create(
  document.querySelector("#map"),
  document.querySelector("#map-popup"),
  document.querySelector(".map-panel"),
);

function getVisibleCourses() {
  const query = courseSearch.value.trim().toLocaleLowerCase("fr");
  const domains = domainFilter.selected();
  return [...courses.values()].filter(
    (course) =>
      domains.has(course.domain) &&
      (!query || window.TrainingCatalog.searchText(course).includes(query)),
  );
}

function createCourseRow(course) {
  const button = document.createElement("button");
  button.className = "company-row ecosystem-course-row";
  button.type = "button";
  button.setAttribute(
    "aria-label",
    `${course.name}, ${course.institution}, ${course.city}`,
  );

  const avatar = document.createElement("span");
  avatar.className = "company-avatar";
  avatar.textContent = "F";
  button.append(avatar);

  const copy = document.createElement("span");
  copy.className = "ecosystem-course-row-copy";

  const title = document.createElement("strong");
  title.textContent = course.name;
  copy.append(title);

  const location = document.createElement("small");
  location.textContent = [course.institution, course.city, course.domain]
    .filter(Boolean)
    .join(" · ");
  copy.append(location);
  button.append(copy);

  const arrow = document.createElement("span");
  arrow.className = "company-row-arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "›";
  button.append(arrow);

  button.addEventListener("click", () => {
    map.focus(course.coordinates, 3.5);
    map.open(courseMarkers.get(course.id));
  });
  return button;
}

function updateView() {
  const visibleCourses = getVisibleCourses();
  const visibleCourseIds = new Set(visibleCourses.map((course) => course.id));

  for (const [id, marker] of courseMarkers) {
    map.setVisible(marker, showTrainingInput.checked && visibleCourseIds.has(id));
  }
  for (const marker of companyMarkers.values()) {
    map.setVisible(marker, showCompaniesInput.checked);
  }
  for (const marker of siteMarkers.values()) {
    map.setVisible(marker, showSitesInput.checked);
  }

  courseList.replaceChildren();
  if (visibleCourses.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "list-state";
    emptyState.textContent = "Aucune formation ne correspond à cette recherche.";
    courseList.append(emptyState);
  } else {
    const fragment = document.createDocumentFragment();
    for (const course of visibleCourses.slice(0, listLimit)) {
      fragment.append(createCourseRow(course));
    }
    const remaining = visibleCourses.length - listLimit;
    if (remaining > 0) {
      const showMore = document.createElement("button");
      showMore.type = "button";
      showMore.className = "list-state list-more";
      showMore.textContent = `Afficher plus (${remaining.toLocaleString("fr-FR")} restantes)`;
      showMore.addEventListener("click", () => {
        listLimit += LIST_PAGE_SIZE;
        updateView();
      });
      fragment.append(showMore);
    }
    courseList.append(fragment);
  }

  visibleCount.textContent = visibleCourses.length.toLocaleString("fr-FR");
  visibleCourseCount.textContent = visibleCourses.length.toLocaleString("fr-FR");
  const visibleCoursesCount = showTrainingInput.checked
    ? visibleCourses.length
    : 0;
  const visibleCompaniesCount = showCompaniesInput.checked
    ? companyMarkers.size
    : 0;
  const visibleSitesCount = showSitesInput.checked ? siteMarkers.size : 0;
  const points =
    visibleCoursesCount + visibleCompaniesCount + visibleSitesCount;
  mapResultCount.textContent = `${points.toLocaleString("fr-FR")} ${
    points > 1 ? "points affichés" : "point affiché"
  }`;
}

function loadSnapshot() {
  if (
    !snapshot ||
    !Array.isArray(snapshot.companies) ||
    !Array.isArray(snapshot.sites)
  ) {
    throw new Error("Le jeu de données statique de la carte est introuvable.");
  }

  const catalog = window.TrainingCatalog.load();
  const catalogDate = catalog.generatedAt
    ? new Date(catalog.generatedAt).toLocaleDateString("fr-FR")
    : "date non renseignée";
  for (const course of catalog.offers) {
    courses.set(course.id, course);
    const marker = map.addMarker({
      coordinates: course.coordinates,
      title: course.name,
      details: [
        "Cursus",
        `Lieu de formation · ${course.institution || "établissement non renseigné"}`,
        [course.city, course.region].filter(Boolean).join(" · "),
        [course.domain, course.modality].filter(Boolean).join(" · "),
        `Source · mise à jour : ${course.source || "catalogue multi-sources"} · ${catalogDate}`,
      ],
      href: window.TrainingCatalog.safeUrl(course.url) ?? "",
      linkLabel: "Voir la fiche de formation ↗",
      layer: "training",
      color: "#7554a8",
      radius: 6,
    });
    if (marker) courseMarkers.set(course.id, marker);
  }

  for (const company of snapshot.companies) {
    if (!company.siren || !company.nom_complet) continue;
    const marker = map.addMarker({
      coordinates: company.siege?.coordonnees,
      title: company.nom_complet,
      details: [
        "Siège social",
        [company.siege?.libelle_commune, company.siege?.code_postal]
          .filter(Boolean)
          .join(" · "),
        company.activityCodes?.join(" · "),
      ],
      href: `https://annuaire-entreprises.data.gouv.fr/entreprise/${encodeURIComponent(company.siren)}`,
      linkLabel: "Voir la fiche entreprise ↗",
      layer: "company",
      color: "#16745c",
      radius: 6.5,
    });
    if (marker) {
      companies.set(company.siren, company);
      companyMarkers.set(company.siren, marker);
    }
  }

  for (const site of snapshot.sites) {
    if (!["21.10Z", "21.20Z"].includes(site.etablissement?.activite_principale)) {
      continue;
    }
    const marker = map.addMarker({
      coordinates: site.coordinates,
      title: site.companyName,
      details: [
        "Site industriel",
        [site.etablissement.adresse, site.etablissement.libelle_commune]
          .filter(Boolean)
          .join(" · "),
        `${site.etablissement.activite_principale} · SIRET ${site.siret}`,
      ],
      href: `https://annuaire-entreprises.data.gouv.fr/etablissement/${encodeURIComponent(site.siret)}`,
      linkLabel: "Voir la fiche établissement ↗",
      layer: "site",
      color: "#334d71",
      radius: 5,
    });
    if (marker) {
      sites.set(site.siret, site);
      siteMarkers.set(site.siret, marker);
    }
  }

  domainFilter = window.TrainingCatalog.createDomainFilter(
    document.querySelector("#course-domain-filter"),
    catalog.offers,
    () => {
      listLimit = LIST_PAGE_SIZE;
      updateView();
    },
  );
  courseCount.textContent = catalog.total.toLocaleString("fr-FR");
  courseCaption.textContent =
    `dont ${courseMarkers.size.toLocaleString("fr-FR")} situées sur la carte · catalogue multi-sources du ${catalogDate}`;
  companyCount.textContent = companyMarkers.size.toLocaleString("fr-FR");
  siteCount.textContent = siteMarkers.size.toLocaleString("fr-FR");
  document.querySelector("#company-caption").textContent =
    `${snapshot.companies.length.toLocaleString("fr-FR")} entreprises, dont ${companyMarkers.size.toLocaleString("fr-FR")} situées sur la carte`;
  document.querySelector("#site-caption").textContent =
    `${snapshot.sites.length.toLocaleString("fr-FR")} sites, dont ${siteMarkers.size.toLocaleString("fr-FR")} situés sur la carte`;
  updateView();
}

courseSearch.addEventListener("input", () => {
  listLimit = LIST_PAGE_SIZE;
  updateView();
});
showTrainingInput.addEventListener("change", updateView);
showCompaniesInput.addEventListener("change", updateView);
showSitesInput.addEventListener("change", updateView);

try {
  loadSnapshot();
} catch (error) {
  console.error("Échec de l’affichage du jeu de données statique.", error);
  mapError.textContent = error.message;
  mapError.hidden = false;
}

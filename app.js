const DATA_FILES = {
  states: "data/processed/states.geojson",
  parliamentary: "data/processed/parliamentary.geojson",
  assembly: "data/processed/assembly.geojson",
  manifest: "data/processed/manifest.json",
};

const dom = {
  resetViewBtn: document.getElementById("resetViewBtn"),
  clearSelectionBtn: document.getElementById("clearSelectionBtn"),
  crumbState: document.getElementById("crumbState"),
  crumbPc: document.getElementById("crumbPc"),
  countStates: document.getElementById("countStates"),
  countPc: document.getElementById("countPc"),
  countAc: document.getElementById("countAc"),
  stateList: document.getElementById("stateList"),
  pcList: document.getElementById("pcList"),
  acList: document.getElementById("acList"),
  pcListHint: document.getElementById("pcListHint"),
  acListHint: document.getElementById("acListHint"),
  sourceNote: document.getElementById("sourceNote"),
};

let map;
let statesData;
let pcData;
let acData;
let manifest;

let selectedStateId = null;
let selectedPcId = null;

let stateLayer;
let pcLayer = null;
let acLayer = null;

const stateLayerById = new Map();
let pcLayerById = new Map();
let acLayerById = new Map();

const stateById = new Map();
const pcsByState = new Map();
const acsByPc = new Map();

const INDIA_BOUNDS = L.latLngBounds(
  L.latLng(6.2, 67.4),
  L.latLng(37.6, 97.4)
);

init().catch((error) => {
  console.error(error);
  dom.sourceNote.textContent = "Failed to load map datasets. Check browser console.";
});

async function init() {
  [statesData, pcData, acData, manifest] = await Promise.all([
    fetchJson(DATA_FILES.states),
    fetchJson(DATA_FILES.parliamentary),
    fetchJson(DATA_FILES.assembly),
    fetchJson(DATA_FILES.manifest),
  ]);

  buildIndexes();
  setupMap();
  bindUi();
  renderTopCounts();
  renderStateList();
  renderPcList([]);
  renderAcList([]);
  writeSourceNote();
}

async function fetchJson(path) {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${path}: ${response.status}`);
  }
  return response.json();
}

function buildIndexes() {
  for (const feature of statesData.features) {
    stateById.set(feature.properties.state_lgd, feature);
  }

  for (const feature of pcData.features) {
    const stateId = feature.properties.state_lgd;
    if (!pcsByState.has(stateId)) {
      pcsByState.set(stateId, []);
    }
    pcsByState.get(stateId).push(feature);
  }

  for (const value of pcsByState.values()) {
    value.sort((a, b) => a.properties.pc_no - b.properties.pc_no);
  }

  for (const feature of acData.features) {
    const pcId = feature.properties.pc_id;
    if (!acsByPc.has(pcId)) {
      acsByPc.set(pcId, []);
    }
    acsByPc.get(pcId).push(feature);
  }

  for (const value of acsByPc.values()) {
    value.sort((a, b) => a.properties.ac_no - b.properties.ac_no);
  }
}

function setupMap() {
  map = L.map("map", {
    zoomControl: false,
    minZoom: 4,
    maxZoom: 14,
    maxBounds: INDIA_BOUNDS.pad(0.3),
  });

  L.control.zoom({ position: "bottomright" }).addTo(map);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);

  stateLayer = L.geoJSON(statesData, {
    style: styleState,
    onEachFeature: (feature, layer) => {
      stateLayerById.set(feature.properties.state_lgd, layer);
      layer.bindTooltip(feature.properties.state_name, { sticky: true });

      layer.on({
        click: () => selectState(feature.properties.state_lgd, true),
        mouseover: () => {
          if (selectedStateId !== feature.properties.state_lgd) {
            layer.setStyle({ weight: 1.8, fillOpacity: 0.5 });
          }
        },
        mouseout: () => {
          if (selectedStateId !== feature.properties.state_lgd) {
            stateLayer.resetStyle(layer);
          }
        },
      });
    },
  }).addTo(map);

  map.fitBounds(INDIA_BOUNDS, { padding: [14, 14] });
}

function bindUi() {
  dom.resetViewBtn.addEventListener("click", () => {
    map.fitBounds(INDIA_BOUNDS, { padding: [14, 14] });
  });

  dom.clearSelectionBtn.addEventListener("click", clearSelection);
}

function renderTopCounts() {
  dom.countStates.textContent = String(statesData.features.length);
  dom.countPc.textContent = String(pcData.features.length);
  dom.countAc.textContent = String(acData.features.length);
}

function writeSourceNote() {
  const releaseDate = manifest.source_release.release_published_at;
  dom.sourceNote.innerHTML = [
    `<strong>Data source:</strong> ${manifest.source_release.repository}`,
    `<br /><strong>Release:</strong> ${manifest.source_release.release_tag} (${releaseDate})`,
    "<br /><strong>Lineage:</strong> LGD constituency/state assets with ECI reference metadata.",
    "<br /><strong>Boundary note:</strong> Survey of India remains the authoritative legal map reference.",
  ].join("");
}

function clearSelection() {
  selectedStateId = null;
  selectedPcId = null;

  if (pcLayer) {
    map.removeLayer(pcLayer);
    pcLayer = null;
  }
  if (acLayer) {
    map.removeLayer(acLayer);
    acLayer = null;
  }

  pcLayerById = new Map();
  acLayerById = new Map();

  stateLayer.eachLayer((layer) => stateLayer.resetStyle(layer));

  dom.crumbState.textContent = "No state selected";
  dom.crumbPc.textContent = "No Lok Sabha selected";

  renderStateList();
  renderPcList([]);
  renderAcList([]);

  dom.pcListHint.textContent = "Select a state first";
  dom.acListHint.textContent = "Select a Lok Sabha constituency";
}

function selectState(stateId, fitToState) {
  if (stateId == null) {
    return;
  }

  selectedStateId = stateId;
  selectedPcId = null;

  if (pcLayer) {
    map.removeLayer(pcLayer);
  }
  if (acLayer) {
    map.removeLayer(acLayer);
  }

  pcLayerById = new Map();
  acLayerById = new Map();

  const stateFeature = stateById.get(stateId);
  const pcs = pcsByState.get(stateId) || [];

  stateLayer.eachLayer((layer) => {
    const id = layer.feature.properties.state_lgd;
    if (id === stateId) {
      layer.setStyle({
        color: "#8b3d00",
        weight: 2.4,
        fillColor: "#f2a65a",
        fillOpacity: 0.54,
      });
      layer.bringToFront();
    } else {
      stateLayer.resetStyle(layer);
    }
  });

  pcLayer = L.geoJSON(
    { type: "FeatureCollection", features: pcs },
    {
      style: stylePc,
      onEachFeature: (feature, layer) => {
        const id = feature.properties.pc_id;
        pcLayerById.set(id, layer);
        layer.bindTooltip(`${feature.properties.pc_no}. ${feature.properties.pc_name}`, {
          sticky: true,
        });
        layer.on({
          click: () => selectPc(id, true),
          mouseover: () => {
            if (selectedPcId !== id) {
              layer.setStyle({ fillOpacity: 0.38, weight: 1.6 });
            }
          },
          mouseout: () => {
            if (selectedPcId !== id) {
              pcLayer.resetStyle(layer);
            }
          },
        });
      },
    }
  ).addTo(map);

  renderStateList();
  renderPcList(pcs);
  renderAcList([]);

  dom.crumbState.textContent = stateFeature.properties.state_name;
  dom.crumbPc.textContent = "No Lok Sabha selected";
  dom.pcListHint.textContent = `${pcs.length} Lok Sabha constituencies`;
  dom.acListHint.textContent = "Select a Lok Sabha constituency";

  if (fitToState) {
    const target = L.geoJSON(stateFeature).getBounds();
    map.fitBounds(target, { padding: [18, 18] });
  }
}

function selectPc(pcId, fitToPc) {
  if (selectedStateId == null || pcId == null) {
    return;
  }

  selectedPcId = pcId;

  if (acLayer) {
    map.removeLayer(acLayer);
  }
  acLayerById = new Map();

  const pcFeature = (pcsByState.get(selectedStateId) || []).find(
    (item) => item.properties.pc_id === pcId
  );
  if (!pcFeature) {
    return;
  }

  const acCandidates = acsByPc.get(pcId) || [];
  const acs = acCandidates.filter((item) => item.properties.state_lgd === selectedStateId);

  pcLayer.eachLayer((layer) => {
    const id = layer.feature.properties.pc_id;
    if (id === pcId) {
      layer.setStyle({
        color: "#0b5a58",
        weight: 2.2,
        fillColor: "#17a39f",
        fillOpacity: 0.44,
      });
      layer.bringToFront();
    } else {
      pcLayer.resetStyle(layer);
    }
  });

  acLayer = L.geoJSON(
    { type: "FeatureCollection", features: acs },
    {
      style: styleAc,
      onEachFeature: (feature, layer) => {
        const id = feature.properties.ac_id;
        acLayerById.set(id, layer);
        layer.bindTooltip(`${feature.properties.ac_no}. ${feature.properties.ac_name}`, {
          sticky: true,
        });
      },
    }
  ).addTo(map);

  renderPcList(pcsByState.get(selectedStateId) || []);
  renderAcList(acs);

  dom.crumbPc.textContent = `${pcFeature.properties.pc_no}. ${pcFeature.properties.pc_name}`;
  dom.acListHint.textContent = `${acs.length} assembly constituencies`;

  if (fitToPc) {
    map.fitBounds(L.geoJSON(pcFeature).getBounds(), { padding: [14, 14] });
  }
}

function renderStateList() {
  const sorted = [...statesData.features].sort((a, b) =>
    a.properties.state_name.localeCompare(b.properties.state_name)
  );

  dom.stateList.innerHTML = "";
  for (let i = 0; i < sorted.length; i += 1) {
    const f = sorted[i];
    const stateId = f.properties.state_lgd;
    const count = (pcsByState.get(stateId) || []).length;

    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item-btn";

    if (selectedStateId === stateId) {
      btn.classList.add("active");
    }

    btn.innerHTML = `<span>${f.properties.state_name}</span><span class="badge">${count}</span>`;
    btn.addEventListener("click", () => selectState(stateId, true));

    li.appendChild(btn);
    dom.stateList.appendChild(li);
  }
}

function renderPcList(pcs) {
  dom.pcList.innerHTML = "";

  if (!pcs.length) {
    const li = document.createElement("li");
    li.innerHTML = '<button class="item-btn" type="button" disabled>Select a state to list Lok Sabha constituencies</button>';
    dom.pcList.appendChild(li);
    return;
  }

  for (const f of pcs) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item-btn";

    if (selectedPcId === f.properties.pc_id) {
      btn.classList.add("active");
    }

    btn.innerHTML = `<span>${f.properties.pc_no}. ${f.properties.pc_name}</span>`;
    btn.addEventListener("click", () => selectPc(f.properties.pc_id, true));
    li.appendChild(btn);
    dom.pcList.appendChild(li);
  }
}

function renderAcList(acs) {
  dom.acList.innerHTML = "";

  if (!acs.length) {
    const li = document.createElement("li");
    li.innerHTML = '<button class="item-btn" type="button" disabled>Select a Lok Sabha constituency to list assembly segments</button>';
    dom.acList.appendChild(li);
    return;
  }

  for (const f of acs) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item-btn";

    btn.innerHTML = `<span>${f.properties.ac_no}. ${f.properties.ac_name}</span>`;
    btn.addEventListener("click", () => {
      const layer = acLayerById.get(f.properties.ac_id);
      if (layer) {
        map.fitBounds(layer.getBounds(), { padding: [24, 24] });
        layer.setStyle({ fillOpacity: 0.55 });
        setTimeout(() => {
          if (acLayer && acLayerById.get(f.properties.ac_id)) {
            layer.setStyle({ fillOpacity: 0.2 });
          }
        }, 360);
      }
    });

    li.appendChild(btn);
    dom.acList.appendChild(li);
  }
}

function styleState() {
  return {
    color: "#915220",
    weight: 1.2,
    fillColor: "#f7cd93",
    fillOpacity: 0.35,
  };
}

function stylePc() {
  return {
    color: "#0f7f7c",
    weight: 1.1,
    fillColor: "#44bdb6",
    fillOpacity: 0.18,
  };
}

function styleAc() {
  return {
    color: "#2363c6",
    weight: 0.9,
    fillColor: "#82aef2",
    fillOpacity: 0.2,
  };
}

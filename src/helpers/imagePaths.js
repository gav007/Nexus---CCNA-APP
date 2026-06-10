// imagePaths.js
// Maps source_id values to their local public/assets folder paths.
//
// When new sources are added to the manifest and their images are copied
// into public/assets/, add a new entry to ASSET_FOLDER_MAP below.
// The key is the source_id from source_manifest.json.

const ASSET_FOLDER_MAP = {
  checkpoint_ccna2_m1_m4_switching_vlans_intervlan:
    '/assets/checkpoints/ccna2_m1_m4_switching_vlans_intervlan',
  checkpoint_ccna2_m9_m11_available_networks:
    '/assets/checkpoints/ccna2_m9_m11_available_networks',
  checkpoint_ccna2_m12_m13_l2_security_wlan:
    '/assets/checkpoints/ccna2_m12_m13_l2_security_wlan',
  checkpoint_ccna2_routing_concepts_and_config:
    '/assets/checkpoints/ccna2_routing_concepts_and_config',
  checkpoint_ccna3_ospf_concepts_and_configuration:
    '/assets/checkpoints/ccna3_ospf_concepts_and_configuration',
  checkpoint_ccna3_network_security:
    '/assets/checkpoints/ccna3_network_security',
  checkpoint_ccna3_wan_concepts:
    '/assets/checkpoints/ccna3_wan_concepts',
  checkpoint_ccna3_optimize_monitor_troubleshoot_networks:
    '/assets/checkpoints/ccna3_optimize_monitor_troubleshoot_networks',
  checkpoint_ccna3_emerging_network_technologies:
    '/assets/checkpoints/ccna3_emerging_network_technologies',
};

// Returns the URL path for an image asset, e.g. /assets/checkpoints/.../foo.png
// Returns null if the source_id has no mapped folder or filename is empty.
export function getImagePath(sourceId, imageFilename) {
  const folder = ASSET_FOLDER_MAP[sourceId];

  if (!folder || !imageFilename) {
    return null;
  }

  const path = `${folder}/${imageFilename}`;
  console.log(`[imagePaths] Resolved: ${path}`);
  return path;
}

// Returns true if a source_id has a known asset folder mapping.
export function sourceHasAssets(sourceId) {
  return Boolean(ASSET_FOLDER_MAP[sourceId]);
}

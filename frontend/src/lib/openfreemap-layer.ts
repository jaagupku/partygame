import 'maplibre-gl/dist/maplibre-gl.css';
import { maplibreGL } from '@maplibre/maplibre-gl-leaflet';
import { setWorkerUrl } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { createOpenFreeMapStyle, OPEN_FREE_MAP_ATTRIBUTION } from './openfreemap-style';

// The library looks for this file next to its own, where the build does not put it.
setWorkerUrl(workerUrl);

export function createOpenFreeMapLayer() {
	return maplibreGL({
		style: createOpenFreeMapStyle(),
		interactive: false,
		attributionControl: { customAttribution: OPEN_FREE_MAP_ATTRIBUTION }
	});
}
